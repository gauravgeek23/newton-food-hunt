// Joins OpenStreetMap places with researched prices and writes public/places.json.
// Run with: npm run data
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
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

// Every neighbourhood in OSM rolls up to a name people actually use for the area.
const AREA_GROUPS = [
  ['JP Nagar', /^(jp nagar|marenahalli|puttenahalli|sarakki|ksrtc layout|lic colony|dollars colony|k r layout|ramappa|jagruthi|sri rama layout|rbi layout)/i],
  ['Jayanagar', /^(jayanagar|tilak nagar|canara bank colony|byrasandra|yediyuru|dk naik|geetha colony|ias officers colony|someshwaranagar|siddapura|kankanpalya)/i],
  ['BTM Layout', /^(btm|mico layout|tavarekere|maruthi|ns palya|bismillah|nal layout|gurappana|balaji layout|bhbcs|sfhs|madiwala|kuvempu nagar|sidhartha colony|jai bheema|dollar scheme|n\. g\. r|mahadeshwara|madeena|roopena|mchs)/i],
  ['Bannerghatta Road', /^(arekere|mico arekere|bilekahalli|hulimavu|panduranga|vijaya bank layout|kodichikkanahalli|govinda reddy|lakkasandra|m s ramaiah|nobo)/i],
  ['Koramangala', /^(koramangala|adugodi|ejipura|jakkasandra|venkatpura|st bed|sbi colony|jogi colony|sadgunte|green leaf|chandra reddy|maistri|rajendranagar|l\.r\. nagar|r d layout|munniswamy|indira gandhi)/i],
  ['HSR Layout', /^(hsr|sector|agara|iblur|teacher|shbcs|somasundara|mangamman|iti layout|yellukunte|parangi|bommanahalli|hongasandra)/i],
  ['Basavanagudi', /^(basavanagudi|gandhi bazaar|nr colony|hanumantha|gavipuram|mount joy|thyagaraja|shankarapuram|vv puram|mavalli|chamarajapete|srinagar|ashokanagara)/i],
  ['Banashankari', /^(banashankari|padmanabha|kumaraswamy|kadirenahalli|jhbcs|shakambari|katriguppe|yelachenahalli|ilyas|isro layout|bendre|chandra nagar|hosakerehalli|chikkalasandra|seven hills|minaz|rajotsava|bhuvaneshwari|vikram)/i],
]
const areaPoints = read('osm-areas.json').map(([name, lat, lon]) => ({
  lat, lon, group: AREA_GROUPS.find(([, re]) => re.test(name))?.[0] ?? (lat > 12.95 ? 'Central Bengaluru' : null),
})).filter((a) => a.group)
const areaOf = (p) => areaPoints.reduce((best, a) => {
  const d = km(p, a)
  return d < best.d ? { d, group: a.group } : best
}, { d: Infinity, group: '' }).group

const norm = (s) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '')
const research = new Map()
for (const f of ['research-budget.json', 'research-team.json', 'research-drinks.json']) {
  if (!existsSync(new URL(`../data/${f}`, import.meta.url))) { console.warn('missing', f); continue }
  for (const r of read(f)) research.set(norm(r.name), r)
}

const curation = read('curation.json')
const setOf = (names) => new Set(names.map(norm))
const dropPrice = setOf(curation.dropPrice)
const vegUnsure = setOf(curation.vegUnsure)
const teamByFormat = setOf(curation.teamByFormat)
// Same restaurant, spelled differently in OSM and in the listings.
const ALIASES = { empire: 'empirerestaurant', naturals: 'naturalsicecreamstore', maiyas: 'maiyas', shanthisagar: 'shantisagar', absolutebarbeque: 'absolutebarbecues', bluetokai: 'bluetokaicoffeeroasters', thirdwavecoffeeroasters: 'thirdwavecoffee', adigas: 'vasudevadigas', nandhinidelux: 'nandhinideluxe', cafesangammaiyas: 'maiyas', houseofcommonsrestobar: 'houseofcommons', mtr: 'mavallitiffinrooms' }

const DISHES = [
  ['South Indian', /south_indian|dosa|idli|udupi|udipi|thindi|tiffin|darshini|sagar|bhavan|brahmin|upahar|\bmtr\b|adiga|amudham|rameshwaram|kamat|paakashala|maiyas|karnataka|andhra|kerala|tamil/i],
  ['North Indian', /north_indian|punjab|dhaba|mughlai|rajasthan|gujarati|thali|tandoor|paratha|chole/i],
  ['Biryani', /bir[iy]+ani|kebab|empire|meghana|nagarjuna|nandhini|nandhana/i],
  ['Chinese & Asian', /chinese|asian|japanese|korean|thai|tibetan|momo|sushi|noodle|ramen|vietnam|wok|khmer|burmese/i],
  ['Pizza & pasta', /pizza|italian|pasta/i],
  ['Burgers & sandwiches', /burger|sandwich|american|truffles|subway|wrap/i],
  ['Barbecue', /barbe[cq]ue|bbq|\bgrill\b/i],
]
const KIND = (t) => {
  if (t.amenity === 'nightclub') return 'club'
  if (/^(bar|pub|biergarten)$/.test(t.amenity) || t.craft) return 'bar'
  if (/ice cream|corner house|polar bear|naturals/i.test(t.name) || t.amenity === 'ice_cream' || t.shop) return 'sweet'
  if (t.amenity === 'cafe') return /darshini|udupi|tiffin|thindi|dosa|idli|bhavan|upahar/i.test(t.name) ? 'eat' : 'cafe'
  if (t.amenity === 'fast_food') return 'quick'
  return 'eat'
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

const { osmBase, elements } = read('osm-places.json')
const seen = []
const places = []
for (const e of elements) {
  const t = e.tags
  const d = km(OFFICE, e)
  if (d > 6 || t['disused:amenity'] || /wine (shop|baron|in progress)|liquor paradise/i.test(t.name)) continue
  const key = norm(t.name)
  if (seen.some((s) => s.key === key && km(s, e) < 0.08)) continue
  seen.push({ key, lat: e.lat, lon: e.lon })
  const area = areaOf(e)
  const r = research.get(key) ?? research.get(ALIASES[key])
  const priced = r?.cost_for_two && !dropPrice.has(norm(r.name))
  const sameOutlet = !r?.area || r.area.toLowerCase().includes(area.toLowerCase()) || (area === 'BTM Layout' && /btm/i.test(r.area))
  if (r?.closed) continue
  const text = `${t.name} ${t.cuisine ?? ''}`
  let kind = KIND(t)
  if (kind === 'bar' && r?.dance) kind = 'club'
  const ig = t['contact:instagram']
  places.push({
    id: e.id, name: t.name, kn: t['name:kn'], lat: +e.lat.toFixed(6), lon: +e.lon.toFixed(6),
    km: +d.toFixed(2), kind, area,
    street: [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(', ') || undefined,
    food: DISHES.filter(([, re]) => re.test(text)).map(([n]) => n),
    veg: (r?.veg === true && !vegUnsure.has(key)) || t['diet:vegetarian'] === 'only' || undefined,
    hours: weekly(t.opening_hours), phone: t.phone ?? t['contact:phone'],
    web: url(t.website ?? t['contact:website']) ?? url(ig),
    outdoor: t.outdoor_seating === 'yes' || undefined,
    two: priced ? r.cost_for_two : undefined,
    src: priced ? url(r.source) : undefined,
    from: priced && !sameOutlet ? r.area : undefined,
    known: r?.known_for || undefined,
    team: r?.team || teamByFormat.has(key) || (r && teamByFormat.has(norm(r.name))) || undefined,
    // One listing site marks it closed. Kept, but the app says to call first.
    check: /closed/i.test(r?.note ?? '') || undefined,
  })
}
places.sort((a, b) => a.km - b.km)
writeFileSync(new URL('../public/places.json', import.meta.url), JSON.stringify({ osmBase, places }))
const matched = new Set(places.map((p) => norm(p.name)))
console.log(`${places.length} places, ${places.filter((p) => p.two).length} with a price, ${places.filter((p) => p.team).length} for teams`)
console.log(Object.entries(Object.groupBy(places, (p) => p.area)).map(([k, v]) => `${k} ${v.length}`).join(', '))
console.log(Object.entries(Object.groupBy(places, (p) => p.kind)).map(([k, v]) => `${k} ${v.length}`).join(', '))
console.log('researched but not on the map:', [...research.values()].filter((r) => !r.closed && !matched.has(norm(r.name))).map((r) => r.name).join(', ') || 'none')
