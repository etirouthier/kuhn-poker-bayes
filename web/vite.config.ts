import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vitest/config'

// Base du sous-chemin GitHub Pages : sans elle, les assets sont demandes hors de /kuhn-poker-bayes/ (404).
// VITE_BASE permet de la surcharger (smoke test, autre hebergement).
export default defineConfig({
  base: process.env.VITE_BASE ?? '/kuhn-poker-bayes/',
  plugins: [svelte()],
  // Delai par defaut de 30 s (au lieu de 5 s) : les tests qui rendent la page entiere depassaient 5 s sous la charge de la
  // suite parallele (liveplay-board, live-section, estimation-store). Les budgets de temps restent mesures explicitement.
  test: { include: ['tests/**/*.test.ts'], environment: 'node', testTimeout: 30_000 },
})
