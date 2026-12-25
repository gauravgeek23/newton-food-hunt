export const OFFICE = { lat: 12.9224568, lon: 77.6001283, name: 'Newton School', building: 'Adwitiya Knowledge Park' }
export const MAX_KM = 6
export const MAX_BUDGET = 1300
/** Where the budget slider goes when someone picks "Cheap & good". */
export const CHEAP = 250

export type Kind = 'eat' | 'cafe' | 'sweet' | 'bar' | 'club'

export interface Place {
  id: string; name: string; kn?: string; lat: number; lon: number; km: number
  kind: Kind; area: string; street?: string
  cuisines: string[]; diet?: 'veg' | 'both'; alcohol?: boolean
  rating?: number; votes?: number; ratingSrc?: string
  /** Listed cost for two. */
  two?: number; src?: string
  why?: string; order: string[]; vibes: string[]; check?: true
  /** The pin is on the right street, not the exact door. */
  approx?: true
  hours?: [number, number][]; phone?: string; web?: string
}

export const KINDS: Record<Kind, { label: string; color: string }> = {
  eat: { label: 'Restaurant', color: '#0b6b4f' },
  cafe: { label: 'Café', color: '#7a4a2a' },
  sweet: { label: 'Bakery & desserts', color: '#c2255c' },
  bar: { label: 'Bar & brewery', color: '#6d28a8' },
  club: { label: 'Club', color: '#3730c9' },
}

export type Occasion = 'all' | 'cheap' | 'quick' | 'lunch' | 'dinner' | 'drinks' | 'clubs' | 'coffee' | 'sweet'
export const OCCASIONS: { id: Occasion; label: string; hint: string }[] = [
  { id: 'all', label: 'Best picks', hint: 'Every place here made the list on ratings or a good write-up' },
  { id: 'cheap', label: 'Cheap & good', hint: 'Proper food at everyday prices. Slide the budget to suit' },
  { id: 'quick', label: 'Near office', hint: 'Within 2.5 km, for when the next meeting is close' },
  { id: 'lunch', label: 'Team lunch', hint: 'Places that suit a group, without the bar crowd. Call ahead for a table' },
  { id: 'dinner', label: 'Team dinner', hint: 'Places that suit a group, breweries included. Call ahead for a table' },
  { id: 'drinks', label: 'Drinks', hint: 'Breweries, pubs and bars' },
  { id: 'clubs', label: 'Clubs', hint: 'Dance floors and DJ nights' },
  { id: 'coffee', label: 'Coffee', hint: 'Cafés for a break or a one-on-one' },
  { id: 'sweet', label: 'Dessert', hint: 'Ice cream, cakes and mithai' },
]

export const CUISINES: { group: string; items: string[] }[] = [
  { group: 'Indian', items: ['South Indian', 'North Indian', 'Punjabi', 'Biryani', 'Andhra', 'Kerala & coastal', 'Mughlai & kebabs', 'Rajasthani & Gujarati', 'Bengali', 'Goan', 'Street food'] },
  { group: 'Asian', items: ['Chinese', 'Thai', 'Japanese', 'Korean', 'Tibetan', 'Pan-Asian'] },
  { group: 'Western and more', items: ['Italian', 'American', 'European', 'Mexican', 'Middle Eastern', 'Bar food'] },
  { group: 'Café and dessert', items: ['Cafe', 'Bakery & desserts'] },
]
export const ALL_CUISINES = CUISINES.flatMap((c) => c.items)
export const AREAS = ['JP Nagar', 'Jayanagar', 'BTM Layout', 'Bannerghatta Road', 'Koramangala', 'HSR Layout', 'Basavanagudi', 'Banashankari', 'Central Bengaluru']
export const VIBES = ['Good for groups', 'Outdoor seating', 'Rooftop', 'Buffet', 'Breakfast', 'Quick bite', 'Work friendly', 'Good for a date', 'Live music', 'Sports screening', 'Dance floor', 'Open late', 'Private room', 'Quiet', 'Kid friendly']

export interface Filters {
  q: string; occasion: Occasion; diet: 'any' | 'veg' | 'both'; drinks: 'any' | 'yes' | 'no'
  cuisines: string[]; budget: number; km: number; areas: string[]; vibes: string[]
  rating: number; open: boolean; saved: boolean; sort: 'best' | 'near' | 'cheap'
}
export const DEFAULTS: Filters = {
  q: '', occasion: 'all', diet: 'any', drinks: 'any', cuisines: [], budget: MAX_BUDGET, km: MAX_KM,
  areas: [], vibes: [], rating: 0, open: false, saved: false, sort: 'best',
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
  take(/ (near me|nearby|near office|near|walkable|walking)(?= )/, () => { patch.km = 2; labels.push('Within 2 km') })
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
  const group = p.vibes.some((v) => v === 'Good for groups' || v === 'Buffet' || v === 'Private room')
  const bar = p.kind === 'bar' || p.kind === 'club'
  switch (o) {
    case 'all': return true
    case 'cheap': return p.kind === 'eat'
    case 'quick': return p.km <= 2.5 && !bar
    case 'lunch': return group && !bar
    case 'dinner': return group
    case 'drinks': return bar
    case 'clubs': return p.kind === 'club'
    case 'coffee': return p.kind === 'cafe'
    case 'sweet': return p.kind === 'sweet'
  }
}

/** A 4.9 from 12 people should not beat a 4.4 from 9,000, so small counts lean towards the average. */
export const score = (p: Place) => {
  const votes = p.votes ?? 40
  return ((p.rating ?? 4) * votes + 4.1 * 300) / (votes + 300) - (p.check ? 0.4 : 0)
}

const any = (want: string[], have: string[]) => !want.length || want.some((x) => have.includes(x))

export function search(all: Place[], f: Filters, saved: Set<string>, now = weekMinute()): Place[] {
  const { patch, words } = understand(f.q)
  // Typed limits narrow what the filters already say. They never widen it.
  const g: Filters = { ...f, ...patch, budget: Math.min(f.budget, patch.budget ?? MAX_BUDGET), km: Math.min(f.km, patch.km ?? MAX_KM), vibes: f.vibes, cuisines: f.cuisines }
  // Nobody crosses town for a weekday lunch, so distance counts for more there.
  const far = f.occasion === 'lunch' ? 0.12 : 0.04
  const found = all.filter((p) => {
    if (g.saved && !saved.has(p.id)) return false
    if (p.km > g.km || !occasionFits(p, g.occasion)) return false
    if (g.diet !== 'any' && p.diet !== g.diet) return false
    if (g.drinks !== 'any' && p.alcohol !== (g.drinks === 'yes')) return false
    if (!any(g.cuisines, p.cuisines) || !any(patch.cuisines ?? [], p.cuisines) || !any(g.areas, [p.area])) return false
    // Every chosen extra has to hold: "rooftop" and "live music" means both.
    if (![...g.vibes, ...(patch.vibes ?? [])].every((v) => p.vibes.includes(v))) return false
    if (g.rating && (p.rating ?? 0) < g.rating) return false
    if (g.open && !openState(p, now)?.open) return false
    const pp = perHead(p)
    if (g.budget < MAX_BUDGET && (pp === undefined || pp > g.budget)) return false
    if (words.length) {
      const hay = plain([p.name, p.kn, p.area, KINDS[p.kind].label, p.why, p.street, ...p.cuisines, ...p.order, ...p.vibes].filter(Boolean).join(' '))
      if (!words.every((w) => hay.includes(w) || DISH.some(([re, c]) => re.test(w) && p.cuisines.includes(c)))) return false
    }
    return true
  })
  const cost = (p: Place) => p.two ?? Infinity
  return found.sort((a, b) =>
    f.sort === 'near' ? a.km - b.km
    : f.sort === 'cheap' ? (cost(a) === cost(b) ? a.km - b.km : cost(a) - cost(b))
    : score(b) - b.km * far - (score(a) - a.km * far) || a.km - b.km)
}

export interface Applied { key: string; label: string; clear: Partial<Filters> }

/** What is switched on, in words, each with the change that undoes it. */
export function applied(f: Filters): Applied[] {
  const out: Applied[] = []
  if (f.diet !== 'any') out.push({ key: 'diet', label: f.diet === 'veg' ? 'Pure veg' : 'Serves non-veg', clear: { diet: 'any' } })
  if (f.drinks !== 'any') out.push({ key: 'drinks', label: f.drinks === 'yes' ? 'Serves alcohol' : 'No alcohol', clear: { drinks: 'any' } })
  if (f.cuisines.length) out.push({ key: 'cuisines', label: summary(f.cuisines), clear: { cuisines: [] } })
  if (f.budget < MAX_BUDGET) out.push({ key: 'budget', label: `Up to ${rupees(f.budget)}`, clear: { budget: MAX_BUDGET } })
  if (f.km < MAX_KM) out.push({ key: 'km', label: `Within ${distanceText(f.km)}`, clear: { km: MAX_KM } })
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
export function wayOut(all: Place[], f: Filters, saved: Set<string>) {
  // Spell a typed search out as filters, so "thai under 300 with beer" can lose just the beer.
  const { patch, words } = understand(f.q)
  const base: Filters = { ...f, ...patch, q: words.join(' '), budget: Math.min(f.budget, patch.budget ?? MAX_BUDGET), km: Math.min(f.km, patch.km ?? MAX_KM),
    cuisines: f.cuisines.length ? f.cuisines : patch.cuisines ?? [], vibes: [...new Set([...f.vibes, ...(patch.vibes ?? [])])] }
  const options = applied(base)
  if (f.occasion !== 'all') options.push({ key: 'occasion', label: OCCASIONS.find((o) => o.id === f.occasion)!.label, clear: { occasion: 'all' } })
  if (base.q) options.push({ key: 'q', label: `“${base.q}”`, clear: { q: '' } })
  return options.map((o) => ({ ...o, clear: { ...base, ...o.clear } })).map((o) => ({ ...o, n: search(all, o.clear, saved).length })).filter((o) => o.n).sort((a, b) => b.n - a.n).slice(0, 3)
}

export function toParams(f: Filters, place?: string, list?: string[]) {
  const q = new URLSearchParams()
  if (f.q) q.set('q', f.q)
  if (f.occasion !== 'all') q.set('for', f.occasion)
  if (f.diet !== 'any') q.set('diet', f.diet)
  if (f.drinks !== 'any') q.set('drinks', f.drinks)
  if (f.budget < MAX_BUDGET) q.set('budget', String(f.budget))
  if (f.km < MAX_KM) q.set('km', String(f.km))
  if (f.rating) q.set('rated', String(f.rating))
  if (f.cuisines.length) q.set('cuisine', f.cuisines.join('|'))
  if (f.areas.length) q.set('area', f.areas.join('|'))
  if (f.vibes.length) q.set('with', f.vibes.join('|'))
  if (f.open) q.set('open', '1')
  if (f.sort !== 'best') q.set('sort', f.sort)
  if (place) q.set('place', place)
  if (list?.length) q.set('list', list.join('.'))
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
    budget: num('budget', 50, MAX_BUDGET), km: num('km', 0.5, MAX_KM), rating: RATINGS.find((r) => String(r) === q.get('rated')) ?? 0,
    cuisines: pick('cuisine', ALL_CUISINES), areas: pick('area', AREAS), vibes: pick('with', VIBES),
    open: q.has('open'), sort: one('sort', ['best', 'near', 'cheap'], 'best'),
  }
  return { filters, place: q.get('place') ?? undefined, list: (q.get('list') ?? '').split('.').filter((x) => /^[nwrx]\d+$/.test(x)).slice(0, 60) }
}
export const RATINGS = [0, 4, 4.3, 4.5]

export const directionsUrl = (p: Place) =>
  `https://www.google.com/maps/dir/?api=1&origin=${OFFICE.lat},${OFFICE.lon}&destination=${p.approx ? encodeURIComponent(`${p.name}, ${p.area}, Bengaluru`) : `${p.lat},${p.lon}`}`
export const reviewsUrl = (p: Place) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name}, ${p.area}, Bengaluru`)}`
