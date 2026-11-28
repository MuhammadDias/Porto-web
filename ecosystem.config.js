// PM2 process file:  pm2 start ecosystem.config.js && pm2 save
module.exports = {
  apps: [
    {
      name: 'porto-web',
      script: 'server.js',
      cwd: __dirname,
      instances: 1,
      autorestart: true,
      max_memory_restart: '300M',
      env: {
        NODE_ENV: 'production',
        SERVE_STATIC: 'true',
        PORT: 5000,
        HOST: '127.0.0.1',
      },
    },
  ],
};
