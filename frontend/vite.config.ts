import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

/** The team's shared backend, used when nothing else is set. */
const SHARED_BACKEND = 'http://192.168.2.24:8082';

export default defineConfig(({ mode }) => {
  // Reads API_TARGET from .env, .env.local, .env.[mode] or the shell. Nobody edits this file to switch backends.
  const env = loadEnv(mode, __dirname, '');
  const target = env.API_TARGET || SHARED_BACKEND;
  const proxy = Object.fromEntries(
    ['/api', '/locations', '/uploads'].map((route) => [route, { target, changeOrigin: true }]),
  );

  return {
    plugins: [react()],
    resolve: { alias: { '@': path.resolve(__dirname, './src') } },
    server: {
      host: '0.0.0.0',
      port: 3000,
      proxy,
    },
    preview: { proxy },
  };
});
