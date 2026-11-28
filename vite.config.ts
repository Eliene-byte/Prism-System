import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import school from './server/vite-plugin.mjs';

export default defineConfig({
  worker: { format: 'es' },
  plugins: [react(), school()],
  server: {
    fs: {
      deny: [
        '.env',
        '.env.*',
        '*.{crt,pem}',
        '**/.git/**',
        '**/server/**',
        '**/*.sqlite*',
        '**/tests/**',
      ],
    },
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true,
  },
  preview: { host: '0.0.0.0', port: 4173, allowedHosts: true },
});
