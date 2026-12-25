export const OFFICE = { lat: 12.9224568, lon: 77.6001283, name: 'Newton School', building: 'Adwitiya Knowledge Park' }
export const MAX_KM = 6
export const MAX_BUDGET = 1300

export type Kind = 'eat' | 'quick' | 'cafe' | 'sweet' | 'bar' | 'club'

export interface Place {
  id: string; name: string; kn?: string; lat: number; lon: number; km: number
  kind: Kind; area: string; street?: string; food: string[]
  veg?: true; outdoor?: true; team?: true; check?: true
  hours?: [number, number][]; phone?: string; web?: string
  /** Listed cost for two, where it was listed, and which outlet it was for if not this one. */
  two?: number; src?: string; from?: string; known?: string
}

export const KINDS: Record<Kind, { label: string; color: string }> = {
  eat: { label: 'Restaurant', color: '#0b6b4f' },
  quick: { label: 'Quick bites', color: '#b45309' },
  cafe: { label: 'Café', color: '#7a4a2a' },
  sweet: { label: 'Bakery & sweets', color: '#c2255c' },
  bar: { label: 'Bar & brewery', color: '#6d28a8' },
  club: { label: 'Club', color: '#3730c9' },
}

export type Mood = 'all' | 'cheap' | 'lunch' | 'dinner' | 'drinks' | 'clubs' | 'coffee' | 'sweet'

export const MOODS: { id: Mood; label: string; hint: string }[] = [
  { id: 'all', label: 'Everything', hint: 'Every food and drink place within 6 km' },
  { id: 'cheap', label: 'Cheap & good', hint: 'Idli, dosa, thali and more at everyday prices. Slide the budget to suit' },
  { id: 'lunch', label: 'Team lunch', hint: 'Buffets and big dining rooms. Call ahead to confirm a table' },
  { id: 'dinner', label: 'Team dinner', hint: 'Group-sized places, breweries included. Call ahead to confirm a table' },
  { id: 'drinks', label: 'Drinks', hint: 'Bars, pubs and breweries' },
  { id: 'clubs', label: 'Clubs', hint: 'Dance floors and DJ nights' },
  { id: 'coffee', label: 'Coffee', hint: 'Cafés for a break or a one-on-one' },
  { id: 'sweet', label: 'Sweet', hint: 'Ice cream, bakeries and mithai' },
]

export const AREAS = ['JP Nagar', 'Jayanagar', 'BTM Layout', 'Bannerghatta Road', 'Koramangala', 'HSR Layout', 'Basavanagudi', 'Banashankari', 'Central Bengaluru']
export const FOODS = ['South Indian', 'North Indian', 'Biryani', 'Chinese & Asian', 'Pizza & pasta', 'Burgers & sandwiches', 'Barbecue']

export interface Filters {
  q: string; mood: Mood; budget: number; km: number; areas: string[]; foods: string[]
  veg: boolean; open: boolean; saved: boolean; unpriced: boolean; sort: 'best' | 'near' | 'cheap'
}
export const DEFAULTS: Filters = {
  q: '', mood: 'all', budget: MAX_BUDGET, km: MAX_KM, areas: [], foods: [],
  veg: false, open: false, saved: false, unpriced: false, sort: 'best',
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

/** Where the budget slider goes when someone picks "Cheap & good". */
export const CHEAP = 250
const plain = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N} ]/gu, '')

function moodFits(p: Place, mood: Mood) {
  switch (mood) {
    case 'all': return true
    case 'cheap':
      if (p.kind !== 'eat' && p.kind !== 'quick') return false
      return !!p.two || p.food.includes('South Indian') || p.food.includes('North Indian')
    case 'lunch': return !!p.team && p.kind !== 'bar' && p.kind !== 'club'
    case 'dinner': return !!p.team
    case 'drinks': return p.kind === 'bar' || p.kind === 'club'
    case 'clubs': return p.kind === 'club'
    case 'coffee': return p.kind === 'cafe'
    case 'sweet': return p.kind === 'sweet'
  }
}

export interface Result { places: Place[]; /** Places that fit everything except having no listed price. */ hiddenUnpriced: number }

export function search(all: Place[], f: Filters, saved: Set<string>, now = weekMinute()): Result {
  const words = plain(f.q).split(' ').filter(Boolean)
  const needsPrice = f.budget < MAX_BUDGET
  let hiddenUnpriced = 0
  const places = all.filter((p) => {
    if (p.km > f.km || !moodFits(p, f.mood)) return false
    if (f.saved && !saved.has(p.id)) return false
    if (f.areas.length && !f.areas.includes(p.area)) return false
    if (f.foods.length && !f.foods.some((x) => p.food.includes(x))) return false
    if (f.veg && !p.veg) return false
    if (f.open && !openState(p, now)?.open) return false
    if (words.length) {
      const hay = plain([p.name, p.kn, p.area, KINDS[p.kind].label, p.known, p.street, ...p.food].filter(Boolean).join(' '))
      if (!words.every((w) => hay.includes(w))) return false
    }
    const pp = perHead(p)
    if (needsPrice && pp === undefined) {
      if (!f.unpriced) hiddenUnpriced++
      return f.unpriced
    }
    return !(pp !== undefined && f.budget < MAX_BUDGET && pp > f.budget)
  })
  const cost = (p: Place) => p.two ?? Infinity
  // "Best match" puts places with a price and a dish note first, since those can be judged.
  const known = (p: Place) => (p.two ? 2 : 0) + (p.known ? 1 : 0) - (p.check ? 2 : 0)
  places.sort((a, b) =>
    f.sort === 'near' ? a.km - b.km
    : f.sort === 'cheap' ? (cost(a) === cost(b) ? a.km - b.km : cost(a) - cost(b))
    : known(b) - known(a) || a.km - b.km)
  return { places, hiddenUnpriced }
}

export function toParams(f: Filters, place?: string, list?: string[]) {
  const q = new URLSearchParams()
  if (f.q) q.set('q', f.q)
  if (f.mood !== 'all') q.set('for', f.mood)
  if (f.budget < MAX_BUDGET) q.set('budget', String(f.budget))
  if (f.km < MAX_KM) q.set('km', String(f.km))
  if (f.areas.length) q.set('area', f.areas.join('|'))
  if (f.foods.length) q.set('food', f.foods.join('|'))
  for (const k of ['veg', 'open', 'unpriced'] as const) if (f[k]) q.set(k, '1')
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
  const mood = MOODS.find((m) => m.id === q.get('for'))?.id ?? 'all'
  const sort = q.get('sort')
  const filters: Filters = {
    ...DEFAULTS, q: (q.get('q') ?? '').slice(0, 80), mood,
    budget: num('budget', 50, MAX_BUDGET), km: num('km', 0.5, MAX_KM),
    areas: pick('area', AREAS), foods: pick('food', FOODS),
    veg: q.has('veg'), open: q.has('open'), unpriced: q.has('unpriced'),
    sort: sort === 'near' || sort === 'cheap' ? sort : 'best',
  }
  return { filters, place: q.get('place') ?? undefined, list: (q.get('list') ?? '').split('.').filter((x) => /^[nwr]\d+$/.test(x)).slice(0, 60) }
}

export const directionsUrl = (p: Place) =>
  `https://www.google.com/maps/dir/?api=1&origin=${OFFICE.lat},${OFFICE.lon}&destination=${p.lat},${p.lon}`
export const reviewsUrl = (p: Place) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name}, ${p.area}, Bengaluru`)}`
