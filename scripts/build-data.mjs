// Joins the curated picks (data/picks.json) with OpenStreetMap locations, hours and
// Kannada names, and writes public/places.json.
// Run with: npm run data
import { readFileSync, writeFileSync } from 'node:fs'
import OpeningHours from 'opening_hours'

const read = (p) => JSON.parse(readFileSync(new URL(`../data/${p}`, import.meta.url), 'utf8'))
const OFFICE = { lat: 12.9224568, lon: 77.6001283 }
const rad = Math.PI / 180
export const km = (a, b) => {
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}

// Opening hours become [start, end] minutes since Monday 00:00, so the app needs no parser.
const WEEK = 7 * 24 * 60
const weekly = (spec) => {
  if (!spec) return undefined
  try {
    const oh = new OpeningHours(spec, { lat: OFFICE.lat, lon: OFFICE.lon, address: { country_code: 'in', state: 'Karnataka' } })
    const from = new Date(2027, 1, 1) // a Monday in a week without public holidays
    const to = new Date(2027, 1, 8)
    const min = (d) => Math.round((d - from) / 60000)
    const spans = oh.getOpenIntervals(from, to).map(([a, b]) => [Math.max(0, min(a)), Math.min(WEEK, min(b))])
    return spans.length ? spans : undefined
  } catch { return undefined }
}
const url = (u) => (u && /^https?:\/\//i.test(u) ? u : undefined)

const osm = new Map(read('osm-places.json').elements.map((e) => [e.id, e]))
const { checked, picks } = read('picks.json')
// A search for the wider cuisine should find the narrower one.
const ALSO = { Punjabi: 'North Indian', 'Mughlai & kebabs': 'North Indian', Andhra: 'South Indian', 'Kerala & coastal': 'South Indian' }

const kindOf = (p) => {
  const c = p.cuisines
  if (p.vibes.includes('Dance floor')) return 'bar'
  if (c[0] === 'Bar food') return 'bar'
  if (c[0] === 'Cafe') return 'cafe'
  if (c[0] === 'Bakery & desserts') return 'sweet'
  return 'eat'
}

// The map covers these two neighbourhoods. The other picks stay in picks.json, ready to switch on.
const AREAS = ['JP Nagar', 'Jayanagar']

const places = []
const skipped = []
const shut = []
picks.forEach((p, i) => {
  if (!AREAS.includes(p.area)) return
  if (p.closed) { shut.push(p.name); return }
  const e = p.osm_id && osm.get(p.osm_id)
  const at = e ?? p.at
  if (!at) { skipped.push(`${p.name} (no location)`); return }
  const d = km(OFFICE, at)
  const t = e?.tags ?? {}
  places.push({
    id: p.osm_id ?? `x${p.key ?? i}`, name: p.name, kn: t['name:kn'], lat: +at.lat.toFixed(6), lon: +at.lon.toFixed(6),
    km: +d.toFixed(2), kind: kindOf(p), area: p.area, approx: p.at?.approx || undefined,
    street: p.address ?? ([t['addr:housenumber'], t['addr:street']].filter(Boolean).join(', ') || undefined),
    cuisines: [...new Set([...p.cuisines, ...p.cuisines.map((c) => ALSO[c]).filter(Boolean)])],
    diet: p.diet ?? undefined, alcohol: p.alcohol ?? undefined,
    rating: p.rating ?? undefined, votes: p.rating_count ?? undefined, ratingSrc: p.rating ? url(p.rating_source) : undefined,
    two: p.cost_for_two ?? undefined, src: p.cost_for_two ? url(p.price_source) : undefined,
    why: p.why || undefined, gem: url(p.gem), editor: p.editor, rank: p.editor_rank, says: p.editor_note, img: url(p.photo?.url), imgSrc: url(p.photo?.page), ig: /^[\w.]{1,30}$/.test(p.instagram ?? '') ? p.instagram : undefined, order: p.order, vibes: p.vibes, team: p.team?.lunch || p.team?.dinner ? { lunch: p.team.lunch || undefined, dinner: p.team.dinner || undefined, note: p.team.note, sure: p.team.sure || undefined, thin: p.team.thin, src: url(p.team.source) } : undefined, check: p.check || undefined,
    hours: weekly(t.opening_hours ?? p.hours), phone: t.phone ?? t['contact:phone'] ?? p.phone, web: url(t.website ?? t['contact:website']) ?? url(t['contact:instagram']) ?? url(p.website),
  })
})
places.sort((a, b) => a.km - b.km)
writeFileSync(new URL('../public/places.json', import.meta.url), JSON.stringify({ checked, places }))
const has = (k) => places.filter((p) => p[k] !== undefined).length
console.log(`${places.length} places. Known: diet ${has('diet')}, alcohol ${has('alcohol')}, price ${has('two')}, rating ${has('rating')}, hours ${has('hours')}`)
const tally = (fn) => Object.entries(places.flatMap(fn).reduce((o, k) => ({ ...o, [k]: (o[k] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')
console.log(tally((p) => p.area)); console.log(tally((p) => p.kind)); console.log(tally((p) => p.cuisines)); console.log(tally((p) => p.vibes))
if (shut.length) console.log('closed, left out:', shut.join('; '))
if (skipped.length) console.log('skipped:', skipped.join('; '))
