/**
 * Shared logic for the "generate project description" endpoint.
 * Used by server.js (self-hosted / VPS) and api/generate-description.js (Vercel).
 *
 * Requires Node 18+ (global fetch).
 */
const dns = require('dns');
const https = require('https');

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const REQUEST_TIMEOUT_MS = 30000;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const env = (name, fallback = '') => (process.env[name] || fallback).replace(/\u0000/g, '').trim();

/* ------------------------------------------------------------------ */
/* HTTP helpers                                                        */
/* ------------------------------------------------------------------ */

// Optional: resolve hosts through public DNS (some ISPs break api.github.com
// lookups). Enable with USE_PUBLIC_DNS=true; servers normally do not need it.
const publicResolver = new dns.Resolver();
publicResolver.setServers(['8.8.8.8', '1.1.1.1']);

function fetchViaPublicDns(url, options = {}) {
  return new Promise((resolve, reject) => {
    const target = new URL(url);
    publicResolver.resolve4(target.hostname, (dnsError, addresses) => {
      if (dnsError) return reject(dnsError);
      const body = options.body || '';
      const req = https.request(
        {
          hostname: addresses[0],
          servername: target.hostname,
          port: 443,
          path: target.pathname + target.search,
          method: options.method || 'GET',
          headers: { ...options.headers, Host: target.hostname, ...(body ? { 'Content-Length': Buffer.byteLength(body) } : {}) },
        },
        (res) => {
          let data = '';
          res.on('data', (chunk) => (data += chunk));
          res.on('end', () =>
            resolve({
              ok: res.statusCode >= 200 && res.statusCode < 300,
              status: res.statusCode,
              text: async () => data,
              json: async () => JSON.parse(data),
            })
          );
        }
      );
      req.setTimeout(REQUEST_TIMEOUT_MS, () => req.destroy(new Error('Request timed out')));
      req.on('error', reject);
      if (body) req.write(body);
      req.end();
      return undefined;
    });
  });
}

async function httpFetch(url, options = {}) {
  if (env('USE_PUBLIC_DNS') === 'true') return fetchViaPublicDns(url, options);
  return fetch(url, { ...options, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
}

/* ------------------------------------------------------------------ */
/* Auth: only the signed-in portfolio admin may spend AI credits       */
/* ------------------------------------------------------------------ */

const getSupabaseConfig = () => ({
  // VPS (self-hosted, same-origin frontend): REACT_APP_SUPABASE_URL is empty, so fall back
  // to the local Supabase gateway.
  url: env('SUPABASE_URL', env('REACT_APP_SUPABASE_URL', 'http://127.0.0.1:8000')).replace(/\/$/, ''),
  anonKey: env('SUPABASE_ANON_KEY', env('REACT_APP_SUPABASE_ANON_KEY')),
});

async function verifyAdmin(authorizationHeader) {
  const token = String(authorizationHeader || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) throw new HttpError(401, 'Login required');

  const { url, anonKey } = getSupabaseConfig();
  if (!url || !anonKey) throw new HttpError(500, 'Supabase is not configured on the server');

  const res = await httpFetch(`${url}/auth/v1/user`, { headers: { apikey: anonKey, Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new HttpError(401, 'Session expired, please log in again');
  const user = await res.json();

  // Optional allow-list: ADMIN_EMAILS=me@example.com,other@example.com
  const allowed = env('ADMIN_EMAILS')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  if (allowed.length && !allowed.includes(String(user.email || '').toLowerCase())) {
    throw new HttpError(403, 'Not allowed');
  }
  return user;
}

/* ------------------------------------------------------------------ */
/* GitHub + OpenRouter                                                  */
/* ------------------------------------------------------------------ */

function parseGithubRepo(input) {
  let parsed;
  try {
    parsed = new URL(String(input || '').trim());
  } catch (error) {
    throw new HttpError(400, 'Invalid GitHub URL');
  }
  if (!['github.com', 'www.github.com'].includes(parsed.hostname)) throw new HttpError(400, 'Invalid GitHub URL');
  const [owner, rawRepo] = parsed.pathname.split('/').filter(Boolean);
  const repo = (rawRepo || '').replace(/\.git$/, '');
  const validPart = /^[A-Za-z0-9_.-]{1,100}$/;
  if (!validPart.test(owner || '') || !validPart.test(repo)) throw new HttpError(400, 'Invalid GitHub URL');
  return { owner, repo };
}

async function readRepository(owner, repo) {
  const headers = { 'User-Agent': 'porto-web-server', ...(env('GITHUB_TOKEN') ? { Authorization: `Bearer ${env('GITHUB_TOKEN')}` } : {}) };
  const base = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;

  const readmeRes = await httpFetch(`${base}/readme`, { headers: { ...headers, Accept: 'application/vnd.github.v3.raw' } });
  if (readmeRes.ok) {
    const readme = await readmeRes.text();
    if (readme && readme.trim().length >= 20) return readme;
  }

  const repoRes = await httpFetch(base, { headers: { ...headers, Accept: 'application/vnd.github.v3+json' } });
  if (repoRes.status === 404) throw new HttpError(404, 'Repository not found (is it public?)');
  if (!repoRes.ok) throw new HttpError(502, 'Could not read the repository from GitHub');
  const data = await repoRes.json();
  return [
    `Repository: ${data.name}`,
    `Description: ${data.description || 'No description'}`,
    `Language: ${data.language || 'Unknown'}`,
    `Topics: ${(data.topics || []).join(', ') || 'None'}`,
  ].join('\n');
}

// Baca balasan chat completion: JSON biasa, atau SSE stream ("data: {...}") yang
// dikirim sebagian provider (mis. 9router) walaupun stream=false.
function parseChatResponse(text) {
  const trimmed = String(text || '').trim();
  if (!trimmed.startsWith('data:')) {
    const data = JSON.parse(trimmed);
    return data?.choices?.[0]?.message?.content?.trim() || '';
  }
  let out = '';
  for (const line of trimmed.split('\n')) {
    if (!line.startsWith('data:')) continue;
    const payload = line.slice(5).trim();
    if (!payload || payload === '[DONE]') continue;
    try {
      const choice = JSON.parse(payload)?.choices?.[0];
      out += choice?.delta?.content ?? choice?.message?.content ?? '';
    } catch (error) {
      /* abaikan baris yang bukan JSON */
    }
  }
  return out.trim();
}

/**
 * Provider AI (OpenAI-compatible):
 * - AI_BASE_URL / AI_API_KEY / AI_MODEL  -> mis. 9router di VPS (http://127.0.0.1:20128/v1)
 * - kalau AI_BASE_URL kosong              -> OpenRouter (OPENROUTER_API_KEY / OPENROUTER_MODEL)
 */
function getAiConfig() {
  const baseUrl = env('AI_BASE_URL').replace(/\/+$/, '');
  if (baseUrl) {
    return { url: `${baseUrl}/chat/completions`, apiKey: env('AI_API_KEY'), model: env('AI_MODEL'), name: 'AI', openRouter: false };
  }
  return {
    url: OPENROUTER_URL,
    apiKey: env('OPENROUTER_API_KEY'),
    model: env('OPENROUTER_MODEL', 'openai/gpt-4o-mini'),
    name: 'OpenRouter',
    openRouter: true,
  };
}

/** One chat completion against the configured provider. Returns the reply text. */
async function chatCompletion(messages, { temperature = 0.4, maxTokens = 350, model } = {}) {
  const ai = getAiConfig();
  if (model) ai.model = model;
  if (ai.openRouter && !ai.apiKey) throw new HttpError(500, 'OPENROUTER_API_KEY is not configured on the server');

  const body = JSON.stringify({ model: ai.model, stream: false, messages, temperature, max_tokens: maxTokens });
  const headers = {
    'Content-Type': 'application/json',
    ...(ai.apiKey ? { Authorization: `Bearer ${ai.apiKey}` } : {}),
    ...(ai.openRouter ? { 'X-Title': 'Porto Web Portfolio' } : {}),
    ...(ai.openRouter && env('OPENROUTER_SITE_URL') ? { 'HTTP-Referer': env('OPENROUTER_SITE_URL') } : {}),
  };

  let res = await httpFetch(ai.url, { method: 'POST', headers, body });
  if (!res.ok && (res.status === 429 || res.status === 503)) {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    res = await httpFetch(ai.url, { method: 'POST', headers, body });
  }
  if (!res.ok) {
    console.error(`${ai.name} HTTP error:`, res.status, (await res.text()).slice(0, 500));
    throw new HttpError(502, res.status === 429 ? 'AI is busy, try again in a minute' : 'AI request failed');
  }

  const reply = parseChatResponse(await res.text());
  if (!reply) throw new HttpError(502, 'AI returned an empty response');
  return reply;
}

function askAi(documentation) {
  return chatCompletion([
    {
      role: 'system',
      content:
        'Tulis deskripsi proyek portofolio profesional dalam bahasa Indonesia. Gunakan hanya informasi yang didukung oleh dokumentasi repositori; jangan mengarang fitur atau metrik. Kembalikan hanya teks deskripsinya dalam teks polos tanpa format markdown.',
    },
    { role: 'user', content: `Buat deskripsi proyek portofolio berdasarkan dokumentasi GitHub berikut:\n\n${documentation}` },
  ]);
}

/**
 * Full flow. Returns { status, body } so both Express and Vercel can send it.
 */
async function handleGenerateDescription({ authorization, body }) {
  try {
    await verifyAdmin(authorization);
    const { owner, repo } = parseGithubRepo(body?.github_url);
    const documentation = (await readRepository(owner, repo)).slice(0, 2000);
    const description = await askAi(documentation);
    return { status: 200, body: { description } };
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500;
    if (status >= 500) console.error('generate-description failed:', error);
    return { status, body: { error: status >= 500 && !(error instanceof HttpError) ? 'Failed to generate description' : error.message } };
  }
}

module.exports = { handleGenerateDescription, parseGithubRepo, parseChatResponse, chatCompletion, verifyAdmin, HttpError };
