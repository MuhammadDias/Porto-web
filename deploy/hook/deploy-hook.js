/**
 * "Pintu deploy" kecil untuk agent yang jalan di sandbox Docker (mis. Hermes).
 * Hanya 4 aksi, semuanya wajib pakai token:
 *
 *   GET  /check   -> ada update di GitHub atau tidak
 *   POST /deploy  -> pull + build + deploy di background (hasil dikirim ke Telegram)
 *   GET  /status  -> 10 baris terakhir log deploy
 *   GET  /url     -> alamat website saat ini
 *
 * Header: Authorization: Bearer <DEPLOY_HOOK_TOKEN>
 * Listen di IP bridge Docker (default 172.17.0.1:9876), jadi tidak terbuka ke internet.
 * Token dibaca dari ~/.config/porto-deploy.env (DEPLOY_HOOK_TOKEN=...).
 */
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');

const CONFIG = process.env.PORTO_DEPLOY_CONFIG || path.join(os.homedir(), '.config', 'porto-deploy.env');
const REPO = path.resolve(__dirname, '..', '..');
const SCRIPT = path.join(REPO, 'deploy', 'auto-deploy.sh');
const LOG = path.join(os.homedir(), '.porto-deploy', 'cron.log');
const URL_FILE = '/var/lib/porto-tunnel/url';

function readConfig() {
  const out = {};
  try {
    for (const line of fs.readFileSync(CONFIG, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)=(.*)$/);
      if (m) out[m[1]] = m[2].trim().replace(/^['"]|['"]$/g, '');
    }
  } catch (e) {
    /* tidak ada config */
  }
  return out;
}

const cfg = readConfig();
const TOKEN = process.env.DEPLOY_HOOK_TOKEN || cfg.DEPLOY_HOOK_TOKEN || '';
const HOST = process.env.DEPLOY_HOOK_HOST || cfg.DEPLOY_HOOK_HOST || '172.17.0.1';
const PORT = Number(process.env.DEPLOY_HOOK_PORT || cfg.DEPLOY_HOOK_PORT || 9876);

if (TOKEN.length < 24) {
  console.error(`DEPLOY_HOOK_TOKEN belum ada/terlalu pendek di ${CONFIG}. Jalankan deploy/install-auto-deploy.sh`);
  process.exit(1);
}

function authorized(req) {
  const given = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const a = Buffer.from(given);
  const b = Buffer.from(TOKEN);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function run(args, timeoutMs) {
  return new Promise((resolve) => {
    execFile('bash', [SCRIPT, ...args], { cwd: REPO, timeout: timeoutMs, maxBuffer: 1024 * 1024 }, (err, stdout, stderr) => {
      const text = `${stdout || ''}${stderr || ''}`.trim();
      resolve({ ok: !err, text: text || (err ? String(err.message) : 'OK') });
    });
  });
}

function send(res, status, text) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(`${text}\n`);
}

const server = http.createServer(async (req, res) => {
  const route = `${req.method} ${req.url.split('?')[0]}`;
  if (!authorized(req)) return send(res, 401, 'Unauthorized');
  console.log(new Date().toISOString(), route);

  switch (route) {
    case 'GET /check': {
      const r = await run(['--check'], 60000);
      return send(res, r.ok ? 200 : 500, r.text);
    }
    case 'POST /deploy': {
      const r = await run(['--force', '--bg'], 60000);
      return send(res, r.ok ? 202 : 500, r.text);
    }
    case 'GET /status': {
      try {
        const lines = fs.readFileSync(LOG, 'utf8').trim().split('\n').slice(-10).join('\n');
        return send(res, 200, lines || 'Belum ada riwayat deploy.');
      } catch (e) {
        return send(res, 200, 'Belum ada riwayat deploy.');
      }
    }
    case 'GET /url': {
      try {
        return send(res, 200, fs.readFileSync(URL_FILE, 'utf8').trim());
      } catch (e) {
        return send(res, 404, 'Alamat tunnel belum tersedia.');
      }
    }
    default:
      return send(res, 404, 'Aksi tersedia: GET /check, POST /deploy, GET /status, GET /url');
  }
});

server.listen(PORT, HOST, () => console.log(`deploy-hook listening on http://${HOST}:${PORT}`));
