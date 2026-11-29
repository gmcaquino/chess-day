import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

// Same headers as customHttp.yml, so `npm run dev` and `npm run preview`
// are cross-origin isolated like the Amplify site (needed for threaded Stockfish).
const isolationHeaders = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

export default defineConfig({
  plugins: [svelte()],
  server: { headers: isolationHeaders },
  preview: { headers: isolationHeaders },
  test: { environment: 'node', include: ['src/**/*.test.js'] },
});
