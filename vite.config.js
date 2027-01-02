// Site à plusieurs pages : l'accueil et une page « étude de cas » par projet.
import { defineConfig } from 'vite'
import { resolve } from 'node:path'

const pages = ['index', 'projets/innovevents', 'projets/ressort', 'projets/studio-dac', 'projets/luch-vintage']

export default defineConfig({
  build: {
    // Aucun fichier intégré en « data: » : la politique de sécurité du serveur les refuse.
    assetsInlineLimit: 0,
    rollupOptions: {
      input: Object.fromEntries(pages.map(p => [p.replace('/', '-'), resolve(import.meta.dirname, `${p}.html`)])),
    },
  },
})
