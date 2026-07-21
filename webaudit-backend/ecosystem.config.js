module.exports = {
  apps: [
    {
      name: 'webaudit-api',
      script: './server.js',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
      },
      max_memory_restart: '400M',
      autorestart: true,
      watch: false,
      out_file: './logs/api-out.log',
      error_file: './logs/api-error.log',
      merge_logs: true,
      time: true,
    },
    {
      name: 'webaudit-worker',
      script: './src/queue/audit.worker.js',
      cwd: __dirname,
      instances: 2,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
      },
      max_memory_restart: '600M',
      autorestart: true,
      watch: false,
      out_file: './logs/worker-out.log',
      error_file: './logs/worker-error.log',
      merge_logs: true,
      time: true,
      kill_timeout: 8000,
    },
  ],
};