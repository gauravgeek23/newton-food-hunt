import { openState, perHead, score, weekMinute, type Place } from './lib'

export type Want = 'meal' | 'light' | 'coffee' | 'dessert' | 'drinks'
export type Who = 'solo' | 'two' | 'small' | 'big'
export type Where = 'walk' | 'near' | 'any'
export type Must = 'veg' | 'cheap' | 'open'
export interface Answers { want: Want; who: Who; where: Where; must: Must[] }

export const CHEAP_HEAD = 300
const REACH: Record<Where, number> = { walk: 1.2, near: 2.5, any: Infinity }

const serves: Record<Want, (p: Place) => boolean> = {
  meal: (p) => p.kind === 'eat' && !p.vibes.includes('Quick bite'),
  light: (p) => p.kind === 'cafe' || (p.kind === 'eat' && (p.vibes.includes('Quick bite') || p.vibes.includes('Breakfast') || p.cuisines.includes('Street food'))),
  coffee: (p) => p.kind === 'cafe',
  dessert: (p) => p.kind === 'sweet' || p.cuisines.includes('Bakery & desserts'),
  drinks: (p) => p.kind === 'bar' || p.alcohol === true,
}

/** Small nudges for the company you are in. They settle close calls and never beat a clearly better place. */
function suits(p: Place, a: Answers) {
  const has = (...v: string[]) => v.some((x) => p.vibes.includes(x))
  let n = 0
  if (a.who === 'solo' && has('Work friendly', 'Quiet', 'Quick bite')) n += 0.2
  if (a.who === 'two' && has('Good for a date', 'Quiet', 'Outdoor seating', 'Rooftop')) n += 0.2
  if (a.who === 'small' && p.team) n += 0.2
  if (a.who === 'big' && p.team) n += p.team.sure ? 0.3 : p.team.thin ? -0.3 : 0
  // Someone who asks for coffee or dessert wants the specialist, not a restaurant that also does it.
  if (a.want === 'dessert' && p.kind === 'sweet') n += 0.3
  if (a.want === 'drinks' && p.kind === 'bar') n += 0.3
  if (p.gem || p.editor) n += 0.1
  return n
}

type Limit = 'open' | 'cheap' | 'where' | 'who'
export const EASED: Record<Limit, string> = {
  open: 'some may be closed now, or do not list their hours', cheap: `they may cost more than ₹${CHEAP_HEAD} a head`,
  where: 'they are further than you asked', who: 'we have no proof they can seat a big team, so call first',
}

/**
 * Best places for the answers, best first. When nothing fits, it eases one answer at a time and says which.
 * It never eases what they want to have, or pure veg.
 */
export function suggest(all: Place[], a: Answers, now = weekMinute()): { places: Place[]; eased: Limit[] } {
  const limits: Partial<Record<Limit, (p: Place) => boolean>> = {
    ...(a.must.includes('open') && { open: (p: Place) => !!openState(p, now)?.open }),
    ...(a.must.includes('cheap') && { cheap: (p: Place) => (perHead(p) ?? Infinity) <= CHEAP_HEAD }),
    ...(a.where !== 'any' && { where: (p: Place) => p.km <= REACH[a.where] }),
    ...(a.who === 'big' && { who: (p: Place) => !!p.team }),
  }
  const base = all.filter((p) => !p.check && serves[a.want](p) && (!a.must.includes('veg') || p.diet === 'veg'))
  const rank = (ps: Place[]) => {
    const worth = (p: Place) => score(p) + suits(p, a) - p.km * 0.05
    return [...ps].sort((x, y) => worth(y) - worth(x) || x.km - y.km)
  }
  const on = Object.keys(limits) as Limit[]
  const fits = (skip: Limit[]) => base.filter((p) => on.every((k) => skip.includes(k) || limits[k]!(p)))
  // Fewest answers eased first, and the least important ones before the rest.
  const sets = Array.from({ length: 2 ** on.length }, (_, bits) => on.filter((_, i) => bits & (1 << i))).sort((x, y) => x.length - y.length)
  for (const eased of sets) {
    const found = fits(eased)
    if (found.length) return { places: rank(found), eased }
  }
  return { places: [], eased: [] }
}
