export const OFFICE = { lat: 12.9224568, lon: 77.6001283, name: 'Newton School', building: 'Adwitiya Knowledge Park' }
export const MAX_BUDGET = 1300
/** Where the budget slider goes when someone picks "Cheap & good". */
export const CHEAP = 250

export type Kind = 'eat' | 'cafe' | 'sweet' | 'bar'

export interface Place {
  id: string; name: string; kn?: string; lat: number; lon: number; km: number
  kind: Kind; area: string; street?: string
  cuisines: string[]; diet?: 'veg' | 'both'; alcohol?: boolean
  rating?: number; votes?: number; ratingSrc?: string
  /** Listed cost for two. */
  two?: number; src?: string
  /** The part of Gaurav's list it is on. */
  editor?: keyof typeof EDITOR
  /** Where it comes in its section, and Gaurav's own words on it. */
  rank?: number
  says?: string
  /** A write-up that recommends it. */
  gem?: string
  /** Preview photo that the listing page publishes for links to it, and that page. */
  img?: string
  imgSrc?: string
  /** The restaurant's own Instagram account. */
  ig?: string
  why?: string; order: string[]; vibes: string[]; check?: true
  /** Suits a team of about 8 to 20, and why. `sure` means the evidence is strong, `thin` that it is weak. */
  team?: { lunch?: true; dinner?: true; note: string; sure?: true; thin?: true; src?: string }
  /** The pin is on the right street, not the exact door. */
  approx?: true
  hours?: [number, number][]; phone?: string; web?: string
}

/** Colours tell the types apart on the map: `color` by day, `glow` on the night map. */
export const KINDS: Record<Kind, { label: string; many: string; color: string; glow: string }> = {
  eat: { label: 'Restaurant', many: 'Restaurants', color: '#157a4a', glow: '#74d6a0' },
  cafe: { label: 'Café', many: 'Coffee', color: '#8f4a1c', glow: '#e6ad7c' },
  sweet: { label: 'Bakery & desserts', many: 'Desserts', color: '#d4367a', glow: '#ff9ac2' },
  bar: { label: 'Bar, brewery & club', many: 'Bars & clubs', color: '#6a3ec2', glow: '#c0a5ff' },
}

/** Gaurav's own list, in his order. A place joins it with `editor` in picks.json. */
export const EDITOR = {
  veg: 'Veg so good, nobody misses the chicken', south: 'South Indian, done right', military: 'Military hotel, the real deal',
  asian: 'Asian, from easy to hardcore', pizza: 'Pizza. Unmatched.', brunch: 'Brunch worth setting an alarm for',
  coffee: 'Coffee worth crossing the road for', sweet: 'Sugar craving? Sorted.', party: 'Big night out? Start here',
  brew: 'Fresh beer, long evenings', dance: 'DJ on. Phone away. Dance.',
}

export type Occasion = 'all' | 'editor' | 'cheap' | 'quick' | 'lunch' | 'dinner'
export const OCCASIONS: { id: Occasion; label: string; hint: string }[] = [
  { id: 'all', label: 'Best picks', hint: 'Picked on ratings and local write-ups' },
  { id: 'editor', label: 'Editor’s picks', hint: 'Gaurav’s own list' },
  { id: 'cheap', label: 'Cheap eats', hint: 'Proper food at everyday prices' },
  { id: 'quick', label: 'Near office', hint: 'Within 1.5 km, for when the next meeting is close' },
  { id: 'lunch', label: 'Team lunch', hint: 'Room for a team, and open for lunch. Call ahead for a table' },
  { id: 'dinner', label: 'Team dinner', hint: 'Room for a team, breweries included. Call ahead for a table' },
]

export const CUISINES: { group: string; items: string[] }[] = [
  { group: 'Indian', items: ['South Indian', 'North Indian', 'Punjabi', 'Biryani', 'Andhra', 'Kerala & coastal', 'Mughlai & kebabs', 'Rajasthani & Gujarati', 'Bengali', 'Goan', 'Street food'] },
  { group: 'Asian', items: ['Chinese', 'Thai', 'Japanese', 'Korean', 'Tibetan', 'Pan-Asian'] },
  { group: 'Western and more', items: ['Italian', 'American', 'European', 'Mexican', 'Middle Eastern', 'Bar food'] },
  { group: 'Café and dessert', items: ['Cafe', 'Bakery & desserts'] },
]
export const ALL_CUISINES = CUISINES.flatMap((c) => c.items)
export const AREAS = ['Jayanagar', 'JP Nagar']
export const VIBES = ['Good for groups', 'Outdoor seating', 'Rooftop', 'Buffet', 'Breakfast', 'Quick bite', 'Work friendly', 'Good for a date', 'Live music', 'Sports screening', 'Dance floor', 'Open late', 'Private room', 'Quiet', 'Kid friendly']

export interface Filters {
  q: string; occasion: Occasion; diet: 'any' | 'veg' | 'both'; drinks: 'any' | 'yes' | 'no'
  kinds: string[]; cuisines: string[]; budget: number; areas: string[]; vibes: string[]
  rating: number; open: boolean; sort: 'best' | 'near' | 'cheap'
}
export const DEFAULTS: Filters = {
  q: '', occasion: 'all', diet: 'any', drinks: 'any', kinds: [], cuisines: [], budget: MAX_BUDGET,
  areas: [], vibes: [], rating: 0, open: false, sort: 'best',
}

export const perHead = (p: Place) => (p.two ? Math.round(p.two / 2) : undefined)
export const rupees = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`

const IST = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Minutes since Monday 00:00 in Bengaluru, wherever the viewer is. */
export function weekMinute(at = new Date()) {
  const part = Object.fromEntries(IST.formatToParts(at).map((x) => [x.type, x.value]))
  return DAYS.indexOf(part.weekday) * 1440 + Number(part.hour) * 60 + Number(part.minute)
}

const clock = (m: number) => {
  const t = m % 1440
  const h = Math.floor(t / 60)
  return `${h % 12 || 12}${t % 60 ? `:${String(t % 60).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`
}

export function openState(p: Place, now = weekMinute()): { open: boolean; text: string } | undefined {
  if (!p.hours) return undefined
  const span = p.hours.find(([a, b]) => now >= a && now < b)
  if (span) {
    // A span cut at Sunday midnight carries on into Monday's first span.
    const end = span[1] === 10080 && p.hours[0][0] === 0 ? p.hours[0][1] : span[1]
    if (span[1] - span[0] >= 10080) return { open: true, text: 'Open 24 hours' }
    return { open: true, text: `Open until ${clock(end)}` }
  }
  const next = p.hours.find(([a]) => a > now) ?? p.hours[0]
  const day = Math.floor(next[0] / 1440)
  const today = Math.floor(now / 1440)
  const when = day === today ? '' : day === (today + 1) % 7 ? ' tomorrow' : ` ${DAYS[day]}`
  return { open: false, text: `Closed, opens ${clock(next[0])}${when}` }
}

/** Rough walk from a straight line: streets add about 30%, at 4.8 km/h. */
export const walkMinutes = (km: number) => Math.max(1, Math.round((km * 1.3 * 60) / 4.8))
export const distanceText = (km: number) => (km < 1 ? `${Math.round(km * 100) * 10} m` : `${km.toFixed(1)} km`)

const plain = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}\p{M} ]/gu, ' ').replace(/ +/g, ' ').trim()

/** Dishes people type, and the cuisine that serves them. */
const DISH: [RegExp, string][] = [
  [/^(dosa|dose|idli|idly|vada|pongal|upma|thindi|darshini)s?$/, 'South Indian'], [/^(pizza|pasta|risotto|lasagn[ea])s?$/, 'Italian'],
  [/^(burger|wings?|steak|hotdog)s?$/, 'American'], [/^(sushi|ramen|bento|udon)$/, 'Japanese'], [/^(momo|thukpa)s?$/, 'Tibetan'],
  [/^(noodle|manchurian|dimsum|wonton)s?$/, 'Chinese'], [/^(taco|burrito|nacho|quesadilla)s?$/, 'Mexican'],
  [/^(shawarma|hummus|falafel|mandi)s?$/, 'Middle Eastern'], [/^(kebab|kabab|tikka)s?$/, 'Mughlai & kebabs'], [/^(kimchi|bibimbap)$/, 'Korean'],
  [/^(chaat|panipuri|golgappa|samosa)s?$/, 'Street food'], [/^(coffee|espresso|latte)$/, 'Cafe'], [/^(icecream|cake|dessert|pastry|pastries)s?$/, 'Bakery & desserts'],
  [/^(paratha|naan|chole|butter)s?$/, 'North Indian'], [/^(appam|fish|seafood)$/, 'Kerala & coastal'],
]

/**
 * Reads filters out of a typed search, so "thai under 500 with beer" works.
 * What it recognised comes back as labels, and the rest is matched as text.
 */
export function understand(q: string): { patch: Partial<Filters>; labels: string[]; words: string[] } {
  let t = ` ${plain(q.replace(/,(?=\d{3})/g, ''))} `
  const patch: Partial<Filters> = {}
  const labels: string[] = []
  const take = (re: RegExp, fn: (m: RegExpMatchArray) => void) => { const m = t.match(re); if (m) { t = t.replace(m[0], ' '); fn(m) } }
  take(/ (?:under|below|within|upto|up to|less than|max|rs|inr) (?:rs |inr )?(\d{2,4})(?: rs| rupees)?(?= )/, (m) => { patch.budget = Math.min(MAX_BUDGET, Math.max(50, +m[1])); labels.push(`Up to ${rupees(patch.budget)} a head`) })
  take(/ (cheap|budget|affordable)(?= )/, () => { if (!patch.budget) { patch.budget = CHEAP; labels.push(`Up to ${rupees(CHEAP)} a head`) } })
  take(/ (non ?veg|nonvegetarian|chicken|mutton)(?= )/, (m) => { patch.diet = 'both'; labels.push('Serves non-veg'); if (/chicken|mutton/.test(m[1])) return })
  take(/ (pure veg|vegetarian|veg)(?= )/, () => { if (!patch.diet) { patch.diet = 'veg'; labels.push('Pure veg') } })
  take(/ (no (?:alcohol|drinks|bar)|alcohol free|without (?:alcohol|drinks))(?= )/, () => { patch.drinks = 'no'; labels.push('No alcohol') })
  take(/ (beers?|alcohol|cocktails?|drinks?|booze|wine|whisky)(?= )/, () => { if (!patch.drinks) { patch.drinks = 'yes'; labels.push('Serves alcohol') } })
  take(/ (near me|nearby|near office|near|walkable|walking)(?= )/, () => { patch.occasion = 'quick'; labels.push('Near office') })
  take(/ open now(?= )/, () => { patch.open = true; labels.push('Open now') })
  take(/ (team|group|groups)(?: (?:lunch|dinner|outing))?(?= )/, () => { patch.vibes = ['Good for groups']; labels.push('Good for groups') })
  for (const v of ['Rooftop', 'Live music', 'Buffet', 'Breakfast']) take(new RegExp(` ${v.toLowerCase()}(?= )`), () => { patch.vibes = [...(patch.vibes ?? []), v]; labels.push(v) })
  for (const c of [...ALL_CUISINES].sort((a, b) => b.length - a.length)) {
    const name = plain(c)
    if (['cafe', 'biryani'].includes(name)) continue // also common in place names, so left to the text match
    take(new RegExp(` ${name}(?= )`), () => { patch.cuisines = [...(patch.cuisines ?? []), c]; labels.push(c) })
  }
  take(/ asian(?= )/, () => { if (!patch.cuisines) { patch.cuisines = CUISINES[1].items; labels.push('Asian') } })
  const words = t.split(' ').filter((w) => w && !/^(a|an|and|the|in|for|with|at|of|place|places|food|restaurants?|best|good|some|something|somewhere|to|eat|serves?|serving)$/.test(w))
  return { patch, labels, words }
}

function occasionFits(p: Place, o: Occasion) {
  switch (o) {
    case 'all': return true
    case 'editor': return !!p.editor
    case 'cheap': return p.kind === 'eat'
    case 'quick': return p.km <= 1.5
    case 'lunch': return !!p.team?.lunch
    case 'dinner': return !!p.team?.dinner
  }
}

/** A 4.9 from 12 people should not beat a 4.4 from 9,000, so small counts lean towards the average. */
export const score = (p: Place) => {
  const votes = p.votes ?? 40
  return ((p.rating ?? 4) * votes + 4.1 * 300) / (votes + 300) - (p.check ? 0.4 : 0)
}

/** Letters to add, drop or change to turn one word into the other. */
function edits(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    row = next
  }
  return row[b.length]
}
/** Close enough to be the same name spelled by ear: "Kalpana" for "Kalpaney". Short words must match. */
const soundsLike = (w: string, name: string) => {
  const slack = w.length >= 7 ? 2 : w.length >= 5 ? 1 : 0
  return slack > 0 && name.split(' ').some((n) => n[0] === w[0] && edits(w, n) <= slack)
}

const DIGIT: Record<string, string> = { 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five' }
/** Every typed word is in the name itself, reading "2" and "two" as the same. */
const namedBy = (words: string[], p: Place) => {
  const name = plain(p.name)
  return words.length > 0 && words.every((w) => name.includes(w) || (DIGIT[w] !== undefined && name.split(' ').includes(DIGIT[w])))
}

const any = (want: string[], have: string[]) => !want.length || want.some((x) => have.includes(x))

export function search(all: Place[], f: Filters, now = weekMinute()): Place[] {
  const { patch, words } = understand(f.q)
  // Typed limits narrow what the filters already say. They never widen it.
  const g: Filters = { ...f, ...patch, budget: Math.min(f.budget, patch.budget ?? MAX_BUDGET), occasion: f.occasion === 'all' ? patch.occasion ?? 'all' : f.occasion, vibes: f.vibes, cuisines: f.cuisines }
  // Nobody crosses town for a weekday lunch, so distance counts for more there.
  const matching = (loose: boolean) => all.filter((p) => {
    if (!occasionFits(p, g.occasion)) return false
    if (g.diet !== 'any' && p.diet !== g.diet) return false
    if (g.drinks !== 'any' && p.alcohol !== (g.drinks === 'yes')) return false
    if (!any(g.cuisines, p.cuisines) || !any(patch.cuisines ?? [], p.cuisines) || !any(g.areas, [p.area]) || !any(g.kinds, [p.kind])) return false
    // Every chosen extra has to hold: "rooftop" and "live music" means both.
    if (![...g.vibes, ...(patch.vibes ?? [])].every((v) => p.vibes.includes(v))) return false
    if (g.rating && (p.rating ?? 0) < g.rating) return false
    if (g.open && !openState(p, now)?.open) return false
    const pp = perHead(p)
    if (g.budget < MAX_BUDGET && (pp === undefined || pp > g.budget)) return false
    if (words.length) {
      const hay = plain([p.name, p.kn, p.area, p.vibes.includes('Dance floor') ? 'club' : '', p.kind === 'bar' ? 'bar brewery' : KINDS[p.kind].label, p.why, p.street, ...p.cuisines, ...p.order, ...p.vibes].filter(Boolean).join(' '))
      if (!words.every((w) => hay.includes(w) || namedBy([w], p) || (loose && soundsLike(w, plain(p.name))) || DISH.some(([re, c]) => re.test(w) && p.cuisines.includes(c)))) return false
    }
    return true
  })
  const exact = matching(false)
  // Only guess at spelling when what they typed finds nothing.
  const found = exact.length || !words.length ? exact : matching(true)
  // The list goes by the rating it shows. A rating from a handful of people waits behind the rest.
  const stars = (p: Place) => (p.votes !== undefined && p.votes < 20 ? 0 : p.rating ?? 0)
  // Among equal ratings, a place proven to work for a team comes first.
  const proven = (p: Place) => ((f.occasion === 'lunch' || f.occasion === 'dinner') ? (p.team?.sure ? 0.3 : p.team?.thin ? -0.3 : 0) : 0)
  const cost = (p: Place) => p.two ?? Infinity
  return found.sort((a, b) =>
    Number(namedBy(words, b)) - Number(namedBy(words, a)) || (
    f.sort === 'near' ? a.km - b.km
    : f.sort === 'cheap' ? (cost(a) === cost(b) ? a.km - b.km : cost(a) - cost(b))
    // Places with a photo lead. Nearest and Cheapest stay true to their names.
    : Number(!!b.img) - Number(!!a.img) || stars(b) - stars(a) || proven(b) - proven(a) || score(b) - score(a) || a.km - b.km))
}

export interface Applied { key: string; label: string; clear: Partial<Filters> }

/** What is switched on, in words, each with the change that undoes it. */
export function applied(f: Filters): Applied[] {
  const out: Applied[] = []
  if (f.kinds.length) out.push({ key: 'kinds', label: summary(f.kinds.map((k) => KINDS[k as Kind].many)), clear: { kinds: [] } })
  if (f.diet !== 'any') out.push({ key: 'diet', label: f.diet === 'veg' ? 'Pure veg' : 'Serves non-veg', clear: { diet: 'any' } })
  if (f.drinks !== 'any') out.push({ key: 'drinks', label: f.drinks === 'yes' ? 'Serves alcohol' : 'No alcohol', clear: { drinks: 'any' } })
  if (f.cuisines.length) out.push({ key: 'cuisines', label: summary(f.cuisines), clear: { cuisines: [] } })
  if (f.budget < MAX_BUDGET) out.push({ key: 'budget', label: `Up to ${rupees(f.budget)}`, clear: { budget: MAX_BUDGET } })
  if (f.rating) out.push({ key: 'rating', label: `Rated ${f.rating}+`, clear: { rating: 0 } })
  if (f.areas.length) out.push({ key: 'areas', label: summary(f.areas), clear: { areas: [] } })
  if (f.vibes.length) out.push({ key: 'vibes', label: summary(f.vibes), clear: { vibes: [] } })
  if (f.open) out.push({ key: 'open', label: 'Open now', clear: { open: false } })
  return out
}
export const summary = (xs: string[]) => {
  const group = CUISINES.find((c) => c.items.length === xs.length && c.items.every((x) => xs.includes(x)))
  if (group) return `All ${group.group}`
  return xs.length > 1 ? `${xs[0]} +${xs.length - 1}` : xs[0]
}

/** For an empty result: the single filters whose removal brings places back, most places first. */
export function wayOut(all: Place[], f: Filters) {
  // Spell a typed search out as filters, so "thai under 300 with beer" can lose just the beer.
  const { patch, words } = understand(f.q)
  const base: Filters = { ...f, ...patch, q: words.join(' '), budget: Math.min(f.budget, patch.budget ?? MAX_BUDGET),
    occasion: f.occasion === 'all' ? patch.occasion ?? 'all' : f.occasion,
    cuisines: f.cuisines.length ? f.cuisines : patch.cuisines ?? [], vibes: [...new Set([...f.vibes, ...(patch.vibes ?? [])])] }
  const options = applied(base)
  if (base.occasion !== 'all') options.push({ key: 'occasion', label: OCCASIONS.find((o) => o.id === base.occasion)!.label, clear: { occasion: 'all' } })
  if (base.q) options.push({ key: 'q', label: `“${base.q}”`, clear: { q: '' } })
  return options.map((o) => ({ ...o, clear: { ...base, ...o.clear } })).map((o) => ({ ...o, n: search(all, o.clear).length })).filter((o) => o.n).sort((a, b) => b.n - a.n).slice(0, 3)
}

export function toParams(f: Filters, place?: string) {
  const q = new URLSearchParams()
  if (f.q) q.set('q', f.q)
  if (f.occasion !== 'all') q.set('for', f.occasion)
  if (f.kinds.length) q.set('type', f.kinds.join('|'))
  if (f.diet !== 'any') q.set('diet', f.diet)
  if (f.drinks !== 'any') q.set('drinks', f.drinks)
  if (f.budget < MAX_BUDGET) q.set('budget', String(f.budget))
  if (f.rating) q.set('rated', String(f.rating))
  if (f.cuisines.length) q.set('cuisine', f.cuisines.join('|'))
  if (f.areas.length) q.set('area', f.areas.join('|'))
  if (f.vibes.length) q.set('with', f.vibes.join('|'))
  if (f.open) q.set('open', '1')
  if (place) q.set('place', place)
  return q.toString()
}

export function fromParams(text: string) {
  const q = new URLSearchParams(text)
  const num = (k: string, min: number, max: number) => {
    const n = Number(q.get(k))
    return q.has(k) && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : max
  }
  const pick = (k: string, from: string[]) => (q.get(k) ?? '').split('|').filter((x) => from.includes(x))
  const one = <T extends string>(k: string, from: readonly T[], or: T) => from.find((x) => x === q.get(k)) ?? or
  const filters: Filters = {
    ...DEFAULTS, q: (q.get('q') ?? '').slice(0, 80),
    occasion: one('for', OCCASIONS.map((o) => o.id), 'all'),
    diet: one('diet', ['any', 'veg', 'both'], 'any'), drinks: one('drinks', ['any', 'yes', 'no'], 'any'),
    budget: num('budget', 50, MAX_BUDGET), rating: RATINGS.find((r) => String(r) === q.get('rated')) ?? 0,
    // Drinks, coffee and dessert were tabs once. Links to them open the matching type.
    kinds: ({ drinks: ['bar'], coffee: ['cafe'], sweet: ['sweet'] } as Record<string, string[]>)[q.get('for') ?? ''] ?? pick('type', Object.keys(KINDS)), cuisines: pick('cuisine', ALL_CUISINES), areas: pick('area', AREAS), vibes: pick('with', VIBES),
    open: q.has('open'),
  }
  return { filters, place: q.get('place') ?? undefined }
}
export const RATINGS = [0, 4, 4.3, 4.5]

/** The photo cropped to the size it is shown at, by the server it lives on. */
export function photoUrl(url: string, w: number, h: number) {
  const { origin, pathname, host } = new URL(url)
  if (host === 'b.zmtcdn.com') return `${origin}${pathname}?fit=around%7C${w}:${h}&crop=${w}:${h};*,*`
  if (host === 'dt4l9bx31tioh.cloudfront.net') return `${origin}${pathname}?width=${w}&height=${h}&mode=crop`
  // WordPress keeps a small copy beside the large one.
  if (host === 'www.designpataki.com' && w <= 240) return url.replace('-755x1024.', '-221x300.')
  return url
}

export const directionsUrl = (p: Place) =>
  `https://www.google.com/maps/dir/?api=1&origin=${OFFICE.lat},${OFFICE.lon}&destination=${p.approx ? encodeURIComponent(`${p.name}, ${p.area}, Bengaluru`) : `${p.lat},${p.lon}`}`
export const reviewsUrl = (p: Place) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name}, ${p.area}, Bengaluru`)}`
