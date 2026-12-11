import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Клиент собирается в полностью статический сайт: никаких секретов и серверной логики в бандле.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: 'dist',
    sourcemap: false,
    assetsInlineLimit: 2048,
  },
  server: {
    port: 5173,
    proxy: {
      // В dev-режиме API живёт на отдельном порту (см. server/index.ts).
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: false,
      },
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    reporters: ['default'],
  },
});
