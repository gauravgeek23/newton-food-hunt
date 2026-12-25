// Runs after `vite build`. Writes the list into dist/index.html, so it shows before any script has run and
// search engines can read it, then fills in everything that depends on the site's address.
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

// Vercel says which address is the main one. The GitHub Pages copy points search engines to it too.
const SITE = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? 'newton-food-hunt.vercel.app'}/`
const TYPE = { eat: 'Restaurant', cafe: 'CafeOrCoffeeShop', sweet: 'Bakery', bar: 'BarOrPub' }

const out = 'node_modules/.prerender'
const { html, data } = await import(pathToFileURL(`${out}/prerender.js`).href)
rmSync(out, { recursive: true, force: true })

const assets = readdirSync('dist/assets')
const find = (re) => assets.find((f) => re.test(f)) ?? (() => { throw new Error(`No ${re} in dist/assets`) })()
let page = readFileSync('dist/index.html', 'utf8')
const swap = (from, to) => {
  if (!(typeof from === 'string' ? page.includes(from) : from.test(page))) throw new Error(`index.html has no ${from}`)
  page = page.replace(from, () => to)
}

// The page's own styles go in the page, which saves a round trip before the first paint.
const sheet = page.match(/<link rel="stylesheet"[^>]*href="\.\/assets\/([^"]+)"[^>]*>/)
swap(sheet[0], `<style>${readFileSync(`dist/assets/${sheet[1]}`, 'utf8').replace(/url\((["']?)(?:\.\/)?(?!["']?data:)/g, 'url($1./assets/')}</style>`)

const places = data.places.map((p, i) => ({
  '@type': 'ListItem', position: i + 1,
  item: {
    '@type': TYPE[p.kind], name: p.name,
    address: { '@type': 'PostalAddress', ...(p.street ? { streetAddress: p.street } : {}), addressLocality: `${p.area}, Bengaluru`, addressRegion: 'Karnataka', addressCountry: 'IN' },
    geo: { '@type': 'GeoCoordinates', latitude: p.lat, longitude: p.lon },
    ...(p.cuisines.length ? { servesCuisine: p.cuisines } : {}),
  },
}))
const ld = { '@context': 'https://schema.org', '@graph': [
  { '@type': 'WebSite', '@id': `${SITE}#site`, name: 'Newton Food Hunt', url: SITE, inLanguage: 'en-IN' },
  { '@type': 'ItemList', name: 'Places to eat and drink in Jayanagar and JP Nagar, Bengaluru', numberOfItems: places.length, itemListElement: places },
] }
swap('</head>', `  <link rel="preload" href="./assets/${find(/kannada-latin-standard.*woff2$/)}" as="font" type="font/woff2" crossorigin />
    <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
  </head>`)
swap('<div id="root"></div>', `<div id="root">${html}</div>`)
page = page.replaceAll('%SITE%', SITE)
writeFileSync('dist/index.html', page)

writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`)
writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE}</loc><lastmod>${new Date(data.checked).toISOString().slice(0, 10)}</lastmod></url>\n</urlset>\n`)
console.log(`Wrote ${data.places.length} places into index.html (${Math.round(page.length / 1024)} KB) for ${SITE}`)
