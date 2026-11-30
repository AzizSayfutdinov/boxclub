// @ts-check
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  
  // Current project under github.io
  site: 'https://azizsayfutdinov.github.io',
  base: '/boxclub',

  // Later after buying URL, swap to these
  // site: 'https://www.boxclub-lustenau.at',
  // base: '/',
  
  vite: {
    plugins: [tailwindcss()]
  }
});