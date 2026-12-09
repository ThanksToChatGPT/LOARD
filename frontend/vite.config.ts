import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // En GitHub Pages el sitio vive en /LOARD/; el workflow define BASE_PATH. En local queda en "/".
  base: process.env.BASE_PATH ?? '/',
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  // En desarrollo, /api va al Django local (python manage.py runserver). En Docker lo hace Nginx.
  server: { proxy: { '/api': { target: process.env.API_PROXY ?? 'http://127.0.0.1:8000', changeOrigin: true } } },
  test: { environment: 'node' },
});
