import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      'shared': path.resolve(__dirname, '../shared/src')
    }
  },
  server: {
    port: 3000,
    host: '0.0.0.0',
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5001',
        changeOrigin: true,
        secure: false,
        timeout: 0,
        proxyTimeout: 0,
        configure: (proxy) => {
          proxy.on('error', (err, req, res) => {
            if (res && 'writeHead' in res && !res.headersSent) {
              const isSse = req.url?.includes('/stream') || req.headers.accept?.includes('text/event-stream');
              if (isSse) {
                res.writeHead(503, {
                  'Content-Type': 'text/event-stream',
                  'Cache-Control': 'no-cache',
                  'Retry-After': '2',
                });
                res.end('retry: 2000\n\n');
                return;
              }
              res.writeHead(502, { 'Content-Type': 'application/json' });
              res.end(
                JSON.stringify({
                  success: false,
                  message: `API server unavailable (${err.message}). Ensure backend is running on port 5001.`,
                })
              );
            }
          });
        },
      }
    }
  }
});
