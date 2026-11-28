// PM2 config untuk menjalankan server.js (endpoint AI) di VPS.
//   pm2 startOrReload ecosystem.config.js && pm2 save
module.exports = {
  apps: [
    {
      name: 'porto-api',
      script: 'server.js',
      cwd: __dirname,
      env: {
        NODE_ENV: 'production',
        PORT: 5000,
        HOST: '127.0.0.1',
      },
      max_memory_restart: '300M',
    },
  ],
};
