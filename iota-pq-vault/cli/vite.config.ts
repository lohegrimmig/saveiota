import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  root: resolve(__dirname, 'ui'),
  envDir: resolve(__dirname),
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 5173,
  },
  resolve: {
    alias: {
      '@cli': resolve(__dirname, 'src'),
    },
  },
  build: {
    outDir: resolve(__dirname, 'ui-dist'),
    emptyOutDir: true,
  },
});