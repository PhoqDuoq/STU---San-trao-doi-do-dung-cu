import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import { shouldOmitDevOrigin } from './devProxy';
export default defineConfig({
  envDir: '..',
  plugins: [react()], resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { host: '127.0.0.1', port: 5176, strictPort: true, proxy: { '/api': {
    target: 'http://127.0.0.1:8080', changeOrigin: true, ws: true,
    configure: proxy => {
      proxy.on('proxyReq', (outgoing, incoming) => {
        if (shouldOmitDevOrigin(incoming.headers.origin, incoming.headers.host)) outgoing.removeHeader('origin');
      });
    },
  } } },
  test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}'], setupFiles: ['./src/test-setup.ts'] },
});
