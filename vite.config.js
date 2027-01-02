// Site à plusieurs pages : l'accueil et une page « étude de cas » par projet.
import { defineConfig } from 'vite'
import { resolve } from 'node:path'

const pages = ['index', '3d', 'projets/innovevents', 'projets/ressort', 'projets/studio-dac', 'projets/luch-vintage']

export default defineConfig({
  build: {
    rollupOptions: {
      input: Object.fromEntries(pages.map(p => [p.replace('/', '-'), resolve(import.meta.dirname, `${p}.html`)])),
    },
  },
})
