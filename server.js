require('dotenv').config();
const express = require('express');
const cors = require('cors');
const dns = require('dns');
const https = require('https');

const app = express();
app.use(cors());
app.use(express.json());

// Google DNS resolver (fixes ISP DNS issues)
const resolver = new dns.Resolver();
resolver.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);

function dnsResolve(hostname) {
  return new Promise((resolve, reject) => {
    resolver.resolve4(hostname, (err, addresses) => {
      if (err) reject(err);
      else resolve(addresses[0]);
    });
  });
}

// HTTPS fetch with Google DNS + proper TLS SNI
function safeFetch(url, options = {}) {
  return new Promise(async (resolve, reject) => {
    try {
      const urlObj = new URL(url);
      const hostname = urlObj.hostname;
      const ip = await dnsResolve(hostname);
      console.log(`🌐 DNS: ${hostname} -> ${ip}`);

      const bodyStr = options.body || '';
      const reqOptions = {
        hostname: ip,
        port: 443,
        path: urlObj.pathname + urlObj.search,
        method: options.method || 'GET',
        headers: {
          ...options.headers,
          Host: hostname,
          Connection: 'close',
          ...(bodyStr ? { 'Content-Length': Buffer.byteLength(bodyStr) } : {}),
        },
        servername: hostname,
      };

      const req = https.request(reqOptions, (res) => {
        console.log(`📡 Response Status: ${res.statusCode}`);
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          resolve({
            ok: res.statusCode >= 200 && res.statusCode < 300,
            status: res.statusCode,
            json: () => Promise.resolve(JSON.parse(data)),
            text: () => Promise.resolve(data),
          });
        });
      });

      req.setTimeout(30000, () => {
        req.destroy();
        reject(new Error('Request Timeout (30s)'));
      });

      req.on('error', (err) => {
        console.error('❌ Request Error:', err.message);
        reject(err);
      });
      if (bodyStr) req.write(bodyStr);
      req.end();
    } catch (err) {
      reject(err);
    }
  });
}

// HuggingFace API Key
const HF_API_KEY = process.env.HF_API_KEY;

if (!HF_API_KEY || HF_API_KEY === 'YOUR_HF_TOKEN_HERE') {
  console.error('❌ HF_API_KEY NOT SET!');
}

// AI OpenAI-compatible (9router, Hermes, Groq, Gemini, dll). Kalau AI_BASE_URL diisi,
// ini yang dipakai; kalau kosong, pakai HuggingFace seperti sebelumnya.
//   AI_BASE_URL=http://127.0.0.1:20128/v1
//   AI_API_KEY=...
//   AI_MODEL=nama-model
const AI_BASE_URL = (process.env.AI_BASE_URL || '').replace(/\/+$/, '');
const AI_API_KEY = process.env.AI_API_KEY || '';
const AI_MODEL = process.env.AI_MODEL || '';

// Baca balasan chat completion: JSON biasa, atau SSE stream ("data: {...}") yang
// dikirim sebagian provider walaupun stream=false.
function parseChatResponse(text) {
  const trimmed = text.trim();
  if (!trimmed.startsWith('data:')) {
    const data = JSON.parse(trimmed);
    return data?.choices?.[0]?.message?.content?.trim() || '';
  }
  let out = '';
  for (const line of trimmed.split('\n')) {
    const payload = line.replace(/^data:\s*/, '').trim();
    if (!line.startsWith('data:') || !payload || payload === '[DONE]') continue;
    try {
      const chunk = JSON.parse(payload);
      const choice = chunk?.choices?.[0];
      out += choice?.delta?.content ?? choice?.message?.content ?? '';
    } catch {
      /* abaikan baris yang bukan JSON */
    }
  }
  return out.trim();
}

async function generateWithOpenAICompatible(readme, owner, repo) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);
  try {
    const r = await fetch(`${AI_BASE_URL}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(AI_API_KEY ? { Authorization: `Bearer ${AI_API_KEY}` } : {}),
      },
      body: JSON.stringify({
        model: AI_MODEL,
        stream: false,
        temperature: 0.7,
        max_tokens: 400,
        messages: [
          {
            role: 'system',
            content:
              'You write concise, professional portfolio project descriptions. ' +
              'Reply with only the description (one paragraph, 60-120 words, English), no headings, no markdown.',
          },
          {
            role: 'user',
            content: `GitHub project ${owner}/${repo}. README:\n\n${readme}`,
          },
        ],
      }),
    });
    const text = await r.text();
    if (!r.ok) {
      console.error('❌ AI HTTP ERROR:', r.status, text.slice(0, 500));
      return { error: `AI request failed: HTTP ${r.status}` };
    }
    const content = parseChatResponse(text);
    return content ? { description: content } : { error: 'AI returned empty response' };
  } catch (err) {
    console.error('❌ AI error:', err.message);
    return { error: 'AI request error: ' + err.message };
  } finally {
    clearTimeout(timer);
  }
}

// '/api/...' dipakai di production (Nginx), '/generate-description' untuk dev lokal
app.post(['/generate-description', '/api/generate-description'], async (req, res) => {
  try {
    const { github_url } = req.body;

    if (!github_url || !github_url.includes('github.com/')) {
      return res.status(400).json({ error: 'Invalid GitHub URL' });
    }

    const parts = github_url.split('github.com/')[1].split('/');
    const owner = parts[0];
    const repo = parts[1];

    console.log(`\n📦 Fetching README for ${owner}/${repo}...`);

    // --- STEP 1: Get README from GitHub ---
    let readme = '';

    const readmeRes = await safeFetch(`https://api.github.com/repos/${owner}/${repo}/readme`, {
      headers: { Accept: 'application/vnd.github.v3.raw', 'User-Agent': 'porto-web-server' },
    });

    if (!readmeRes.ok) {
      console.warn('⚠️  README not found, falling back to repo info...');

      const repoRes = await safeFetch(`https://api.github.com/repos/${owner}/${repo}`, {
        headers: { Accept: 'application/vnd.github.v3+json', 'User-Agent': 'porto-web-server' },
      });
      const repoData = await repoRes.json();
      readme = `Repository: ${repoData.name}\nDescription: ${repoData.description || 'No description'}\nLanguage: ${repoData.language || 'Unknown'}\nTopics: ${(repoData.topics || []).join(', ') || 'None'}`;
    } else {
      readme = await readmeRes.text();
    }

    // --- STEP 2: Validate README ---
    if (!readme || readme.length < 20) {
      readme = `GitHub project called ${repo} by ${owner}. No detailed README available.`;
    }

    // HuggingFace BART has a strict token limit. Keep input around ~2000 chars.
    const truncatedReadme = readme.substring(0, 2000);
    console.log(`📄 README length: ${truncatedReadme.length} chars`);

    if (AI_BASE_URL) {
      console.log(`🤖 Sending to ${AI_BASE_URL} (model: ${AI_MODEL || 'default'})...`);
      const out = await generateWithOpenAICompatible(readme.substring(0, 6000), owner, repo);
      console.log(out.description ? '✅ Description generated' : `❌ ${out.error}`);
      return res.json({ description: out.description || out.error });
    }

    // --- STEP 3: Send to HuggingFace ---
    console.log('🤖 Sending to HuggingFace AI...');

    // Use a FASTER distilbart model
    const hfUrl = 'https://router.huggingface.co/hf-inference/models/sshleifer/distilbart-cnn-12-6';

    let aiRes = await safeFetch(hfUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${HF_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        inputs: `Summarize this GitHub project into a long professional portfolio description :\n\n${truncatedReadme}`
      }),
    });

    // --- STEP 4: Handle HuggingFace Response ---
    if (!aiRes.ok) {
      const errorText = await aiRes.text();
      console.error('❌ HF HTTP ERROR:', aiRes.status, errorText);

      // Model loading (503) - wait and retry once
      if (aiRes.status === 503) {
        console.log('⏳ Model is loading, retrying in 10s...');
        await new Promise((r) => setTimeout(r, 10000));

        aiRes = await safeFetch(hfUrl, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${HF_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            inputs: `Summarize this GitHub project into a long professional portfolio description :\n\n${truncatedReadme}`
          }),
        });

        if (!aiRes.ok) {
          return res.json({ description: 'AI model is loading. Please try again in a few seconds.' });
        }
      } else {
        return res.json({ description: 'AI request failed: HTTP ' + aiRes.status });
      }
    }

    const aiData = await aiRes.json();
    console.log('🔍 HF RESPONSE:', JSON.stringify(aiData, null, 2));

    if (aiData.error) {
      console.error('❌ HF ERROR:', aiData.error);
      return res.json({ description: 'AI error: ' + aiData.error });
    }

    // --- STEP 5: Parse response ---
    let description = 'No description generated';

    // HuggingFace returns an array: [{ "summary_text": "..." }]
    if (Array.isArray(aiData) && aiData.length > 0 && aiData[0].summary_text) {
      description = aiData[0].summary_text;
    }

    console.log('✅ Description:', description);
    res.json({ description });
  } catch (err) {
    console.error('❌ Error:', err);
    res.status(500).json({ error: 'Failed to generate description' });
  }
});

const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || '0.0.0.0';

app.listen(PORT, HOST, () => {
  console.log(`🚀 Server running on http://${HOST}:${PORT}`);
  console.log('🤖 AI:', AI_BASE_URL ? `${AI_BASE_URL} (model: ${AI_MODEL || 'default'})` : 'HuggingFace');
  console.log('🔑 HuggingFace Key:', HF_API_KEY && HF_API_KEY !== 'YOUR_HF_TOKEN_HERE' ? 'SET ✅' : 'MISSING ❌');
  console.log('🌐 DNS: Google (8.8.8.8)');
  console.log('🧠 Model: facebook/bart-large-cnn (via new HF router)');
});