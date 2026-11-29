/**
 * Production / self-hosted server.
 *
 *   node server.js
 *
 * - POST /api/generate-description  (admin only, rate limited)
 * - POST /api/generate-cv-text      (admin only, rate limited; uses lib/cv-writing-guide.md)
 * - GET  /api/health
 * - Serves the React build (./build) with SPA fallback when SERVE_STATIC=true,
 *   so a single Node process can host the whole site behind Nginx.
 */
const path = require('path');
const fs = require('fs');

// .env.local overrides .env (same as Create React App).
require('dotenv').config({ path: path.join(__dirname, '.env.local'), quiet: true });
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });

const express = require('express');
const cors = require('cors');
const { handleGenerateDescription } = require('./lib/generateDescription');
const { handleGenerateCvText } = require('./lib/generateCvText');

const PORT = Number(process.env.PORT) || 5000;
const HOST = process.env.HOST || '127.0.0.1';
const BUILD_DIR = path.join(__dirname, 'build');
const SERVE_STATIC = process.env.SERVE_STATIC === 'true';
const isProduction = process.env.NODE_ENV === 'production';

const app = express();
app.disable('x-powered-by');
// Behind Nginx / Cloudflare: use the real client IP for rate limiting.
app.set('trust proxy', process.env.TRUST_PROXY || 'loopback');

/* ---------------- CORS ---------------- */
const allowedOrigins = (process.env.CORS_ORIGINS || (isProduction ? '' : 'http://localhost:3000,http://127.0.0.1:3000'))
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  '/api',
  cors({
    origin: (origin, callback) => callback(null, !origin || allowedOrigins.includes(origin)),
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  })
);

app.use(express.json({ limit: '10kb' }));

/* ---------------- Rate limit (in memory, per IP) ---------------- */
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = Number(process.env.AI_RATE_LIMIT) || 20;
// "Generate CV with AI" makes one call per project/experience, so it gets its own, larger budget.
const CV_RATE_MAX = Number(process.env.AI_CV_RATE_LIMIT) || 80;
const hits = new Map();

const rateLimit = (req, res, next) => limitBy(req, res, next, 'desc', RATE_MAX);
const cvRateLimit = (req, res, next) => limitBy(req, res, next, 'cv', CV_RATE_MAX);

function limitBy(req, res, next, bucket, max) {
  const now = Date.now();
  const key = `${bucket}:${req.ip}`;
  const entry = hits.get(key) || { count: 0, reset: now + RATE_WINDOW_MS };
  if (now > entry.reset) {
    entry.count = 0;
    entry.reset = now + RATE_WINDOW_MS;
  }
  entry.count += 1;
  hits.set(key, entry);
  if (entry.count > max) {
    res.setHeader('Retry-After', Math.ceil((entry.reset - now) / 1000));
    return res.status(429).json({ error: 'Too many requests, try again later' });
  }
  return next();
}

setInterval(() => {
  const now = Date.now();
  hits.forEach((entry, key) => {
    if (now > entry.reset) hits.delete(key);
  });
}, RATE_WINDOW_MS).unref();

/* ---------------- API ---------------- */
app.get('/api/health', (_req, res) => res.json({ ok: true }));

const generateDescription = async (req, res) => {
  const result = await handleGenerateDescription({ authorization: req.get('authorization'), body: req.body });
  res.status(result.status).json(result.body);
};

app.post('/api/generate-description', rateLimit, generateDescription);
// Legacy path used by older frontend builds.
app.post('/generate-description', rateLimit, generateDescription);

app.post('/api/generate-cv-text', cvRateLimit, async (req, res) => {
  const result = await handleGenerateCvText({ authorization: req.get('authorization'), body: req.body });
  res.status(result.status).json(result.body);
});

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

/* ---------------- Static React build ---------------- */
if (SERVE_STATIC) {
  if (!fs.existsSync(path.join(BUILD_DIR, 'index.html'))) {
    console.warn('SERVE_STATIC=true but ./build is missing. Run `npm run build` first.');
  }

  // Hashed assets can be cached forever; index.html and sw.js must never be cached.
  app.use(
    '/static',
    express.static(path.join(BUILD_DIR, 'static'), { immutable: true, maxAge: '1y', index: false })
  );
  app.use(
    express.static(BUILD_DIR, {
      index: false,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('sw.js') || filePath.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
      },
    })
  );
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    res.setHeader('Cache-Control', 'no-cache');
    return res.sendFile(path.join(BUILD_DIR, 'index.html'));
  });
}

/* ---------------- Errors ---------------- */
// Malformed JSON and other unexpected errors.
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request body too large' });
  console.error(err);
  return res.status(500).json({ error: 'Internal Server Error' });
});

app.listen(PORT, HOST, () => {
  console.log(`Server running on http://${HOST}:${PORT}`);
  console.log(`  OpenRouter key: ${process.env.OPENROUTER_API_KEY ? 'set' : 'MISSING'}`);
  console.log(`  Model:          ${process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini'}`);
  console.log(`  Static build:   ${SERVE_STATIC ? BUILD_DIR : 'disabled (SERVE_STATIC=false)'}`);
  console.log(`  CORS origins:   ${allowedOrigins.join(', ') || '(same-origin only)'}`);
});
