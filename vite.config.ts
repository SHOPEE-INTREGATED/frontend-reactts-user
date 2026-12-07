import http from 'node:http';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type ProxyOptions } from 'vite';

// Disable HTTP keep-alive on Vite proxy connections to PHP's single-process dev server.
const backendProxyAgent = new http.Agent({
  keepAlive: false,
});

function createBackendProxy(): ProxyOptions {
  return {
    target: 'http://127.0.0.1:8000',
    changeOrigin: false,
    agent: backendProxyAgent,
    headers: {
      connection: 'close',
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': createBackendProxy(),
      '/sanctum': createBackendProxy(),
    },
  },
});
