// PM2 config: server.js melayani /api/generate-description (dan, kalau
// SERVE_STATIC=true, juga hasil build React).
// Di VPS dengan deploy/ (Nginx menyajikan build sendiri) SERVE_STATIC tidak perlu.
//   pm2 startOrReload ecosystem.config.js && pm2 save
const fs = require('fs');
const os = require('os');
const path = require('path');

// "Pintu deploy" untuk Hermes (deploy/hook) hanya dijalankan kalau tokennya sudah dibuat
// oleh deploy/install-auto-deploy.sh.
const deployConfig = path.join(os.homedir(), '.config', 'porto-deploy.env');
const hasDeployHook = (() => {
  try {
    return /^DEPLOY_HOOK_TOKEN=.{24,}/m.test(fs.readFileSync(deployConfig, 'utf8'));
  } catch (e) {
    return false;
  }
})();

module.exports = {
  apps: [
    {
      name: 'porto-api',
      script: 'server.js',
      cwd: __dirname,
      instances: 1,
      autorestart: true,
      max_memory_restart: '300M',
      env: {
        NODE_ENV: 'production',
        PORT: 5000,
        HOST: '127.0.0.1',
      },
    },
    ...(hasDeployHook
      ? [
          {
            name: 'porto-deploy-hook',
            script: 'deploy/hook/deploy-hook.js',
            cwd: __dirname,
            autorestart: true,
            restart_delay: 5000,
            max_memory_restart: '100M',
          },
        ]
      : []),
  ],
};
