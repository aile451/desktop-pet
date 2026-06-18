import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  root: path.resolve(__dirname, 'src/renderer'),
  base: './',
  build: {
    outDir: path.resolve(__dirname, 'dist/renderer'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        pet: path.resolve(__dirname, 'src/renderer/pet/index.html'),
        chat: path.resolve(__dirname, 'src/renderer/chat/index.html'),
        settings: path.resolve(__dirname, 'src/renderer/settings/index.html'),
      },
    },
  },
  server: {
    port: 8080,
    strictPort: true,
  },
});