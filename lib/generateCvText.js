/**
 * "Generate CV text" endpoint: turns one project / experience / profile into
 * ATS-ready CV text, following lib/cv-writing-guide.md (used as the system prompt).
 *
 * Request body: { type, cv_language, candidate, item }  (see cv-writing-guide.md)
 * Response:     { summary: string, bullets: string[] }
 */
const fs = require('fs');
const path = require('path');
const { chatCompletion, verifyAdmin, HttpError } = require('./generateDescription');

const GUIDE_PATH = path.join(__dirname, 'cv-writing-guide.md');
const TYPES = ['project', 'experience', 'profile_summary'];
const MAX_BULLETS = 4;

let guideCache = null;
function readGuide() {
  if (!guideCache) {
    try {
      guideCache = fs.readFileSync(GUIDE_PATH, 'utf8');
    } catch (error) {
      throw new HttpError(500, 'CV writing guide (lib/cv-writing-guide.md) is missing on the server');
    }
  }
  return guideCache;
}

/* ---------------- Input: keep only known fields, with length caps ---------------- */

const str = (value, max = 300) => (typeof value === 'string' ? value.replace(/\u0000/g, '').trim().slice(0, max) : '');
const strList = (value, maxItems = 30, maxLen = 80) =>
  (Array.isArray(value) ? value : [])
    .map((item) => str(item, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
const date = (value) => (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null);

function sanitizeRequest(body) {
  const type = body?.type;
  if (!TYPES.includes(type)) throw new HttpError(400, 'Unknown type');
  const raw = body.item || {};

  const candidate = {
    headline: str(body.candidate?.headline),
    target_role: str(body.candidate?.target_role),
    summary: str(body.candidate?.summary, 1500),
    location: str(body.candidate?.location),
    skills: strList(body.candidate?.skills),
  };

  let item;
  if (type === 'project') {
    item = { title: str(raw.title), role: str(raw.role, 120), tags: strList(raw.tags, 20, 50), description: str(raw.description, 4000), role_notes: str(raw.role_notes, 1500) };
    if (!item.title && !item.description) throw new HttpError(400, 'Project needs a title or description');
  } else if (type === 'experience') {
    item = {
      title: str(raw.title),
      organization: str(raw.organization),
      start_date: date(raw.start_date),
      end_date: date(raw.end_date),
      current: Boolean(raw.current),
      description: str(raw.description, 4000),
    };
    if (!item.title && !item.description) throw new HttpError(400, 'Experience needs a title or description');
  } else {
    item = { bio: str(raw.bio, 2000), recent_titles: strList(raw.recent_titles, 8, 150), education: strList(raw.education, 5, 150) };
  }

  return { type, cv_language: body.cv_language === 'id' ? 'id' : 'en', candidate, item };
}

/* ---------------- Output: parse and normalise the model's JSON ---------------- */

const cleanLine = (value) =>
  String(value || '')
    .replace(/\s*\n+\s*/g, ' ')
    .replace(/^\s*([-*•]|\d+[.)])\s+/, '')
    .trim();

function parseReply(text, type) {
  const unfenced = String(text || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```\s*$/, '');
  const start = unfenced.indexOf('{');
  const end = unfenced.lastIndexOf('}');
  if (start === -1 || end <= start) return null;

  let data;
  try {
    data = JSON.parse(unfenced.slice(start, end + 1));
  } catch (error) {
    return null;
  }
  if (!data || typeof data !== 'object') return null;

  let summary = type === 'experience' ? '' : cleanLine(data.summary);
  if (type === 'project') summary = summary.replace(/\.$/, '');
  const bullets =
    type === 'profile_summary'
      ? []
      : (Array.isArray(data.bullets) ? data.bullets : [])
          .map(cleanLine)
          .map((line) => line.replace(/\.$/, ''))
          .filter(Boolean)
          .slice(0, MAX_BULLETS);

  if (type === 'profile_summary' ? !summary : bullets.length === 0) return null;
  return { summary, bullets };
}

// Optional: a stronger model just for CV writing, e.g. AI_CV_MODEL=cc/claude-sonnet-5-5
const cvModel = () => (process.env.AI_CV_MODEL || '').trim() || undefined;

async function generate(request) {
  const messages = [
    { role: 'system', content: readGuide() },
    { role: 'user', content: JSON.stringify(request) },
  ];

  const first = await chatCompletion(messages, { temperature: 0.3, maxTokens: 600, model: cvModel() });
  const parsed = parseReply(first, request.type);
  if (parsed) return parsed;

  // One retry: remind the model of the exact output contract.
  const second = await chatCompletion(
    [
      ...messages,
      { role: 'assistant', content: first.slice(0, 2000) },
      { role: 'user', content: 'That reply was not valid. Reply again with ONLY one JSON object: {"summary": "string", "bullets": ["string"]}' },
    ],
    { temperature: 0.1, maxTokens: 600, model: cvModel() }
  );
  const retried = parseReply(second, request.type);
  if (retried) return retried;
  throw new HttpError(502, 'AI returned an invalid answer, please try again');
}

async function handleGenerateCvText({ authorization, body }) {
  try {
    await verifyAdmin(authorization);
    const request = sanitizeRequest(body);
    const result = await generate(request);
    return { status: 200, body: result };
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500;
    if (status >= 500) console.error('generate-cv-text failed:', error);
    return { status, body: { error: status >= 500 && !(error instanceof HttpError) ? 'Failed to generate CV text' : error.message } };
  }
}

module.exports = { handleGenerateCvText, generate, parseReply, sanitizeRequest };
