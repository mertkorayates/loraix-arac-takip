module.exports = {
  apps: [{
    name: 'loraix-console',
    cwd: __dirname,
    script: 'backend/src/index.js',
    interpreter: 'node',
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '400M',
    env: {
      NODE_ENV: 'production',
      HOST: '0.0.0.0',
      PORT: '3001',
    },
  }],
};
