import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Changes with the list, so a browser never pairs a new app with an old cached list.
const places = createHash('sha256').update(readFileSync('public/places.json')).digest('hex').slice(0, 10)

// Relative base, so the build works at a domain root or under a sub-path such as GitHub Pages.
export default defineConfig({
  base: './',
  plugins: [react(), { name: 'places-version', transformIndexHtml: (html) => html.replace('%PLACES%', places) }],
  define: { __PLACES__: JSON.stringify(places) },
  server: { port: 5180, strictPort: true },
  preview: { port: 5181, strictPort: true },
  optimizeDeps: { exclude: ['maplibre-gl'] },
})
