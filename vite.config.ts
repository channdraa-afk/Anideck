import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { anideckLocalApi } from './server/anideckApi.ts';

export default defineConfig({
  plugins: [react(), anideckLocalApi()],
  optimizeDeps: {
    include: ['lucide-react', 'canvas-confetti'],
  },
  server: {
    port: 5177,
    strictPort: true,
    watch: {
      ignored: [
        '**/anime/**',
        '**/.watch_later/**',
        '**/anideck-state.json',
        '**/anideck-state.json.tmp',
        '**/DOKUMENTASI.md',
      ],
    },
  },
});
