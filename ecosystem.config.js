// PM2 config: server.js melayani /api/generate-description (dan, kalau
// SERVE_STATIC=true, juga hasil build React).
// Di VPS dengan deploy/ (Nginx menyajikan build sendiri) SERVE_STATIC tidak perlu.
//   pm2 startOrReload ecosystem.config.js && pm2 save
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
  ],
};
