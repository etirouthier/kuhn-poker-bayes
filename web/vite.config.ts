import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vitest/config'

// Base du sous-chemin GitHub Pages : sans elle, les assets sont demandes hors de /kuhn-poker-bayes/ (404).
// VITE_BASE permet de la surcharger (smoke test, autre hebergement).
export default defineConfig({
  base: process.env.VITE_BASE ?? '/kuhn-poker-bayes/',
  plugins: [svelte()],
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
})
