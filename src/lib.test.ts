import raw from '../public/places.json?raw'
import { describe, expect, it } from 'vitest'
import { DEFAULTS, OCCASIONS, applied, fromParams, openState, search, toParams, understand, wayOut, weekMinute, type Filters, type Place } from './lib'

const place = (over: Partial<Place>): Place => ({ id: 'n1', name: 'X', lat: 0, lon: 0, km: 1, kind: 'eat', area: 'Jayanagar', cuisines: [], order: [], vibes: [], ...over })
const none = new Set<string>()
const all = [
  place({ id: 'n1', name: 'Taaza Thindi', two: 100, cuisines: ['South Indian'], diet: 'veg', alcohol: false, rating: 4.6, votes: 9000 }),
  place({ id: 'n2', name: 'Nagarjuna', two: 800, km: 3, cuisines: ['Andhra', 'South Indian'], diet: 'both', alcohol: false, rating: 4.3, votes: 5000, vibes: ['Good for groups'] }),
  place({ id: 'n3', name: 'Tuk Tuk', two: 900, cuisines: ['Thai'], diet: 'both', alcohol: true, rating: 4.9, votes: 8, area: 'Koramangala' }),
  place({ id: 'n4', name: 'Pump House', kind: 'bar', two: 2000, cuisines: ['Bar food'], diet: 'both', alcohol: true, vibes: ['Good for groups', 'Rooftop'] }),
  place({ id: 'n5', name: 'Mystery', cuisines: ['Italian'] }),
]
const ids = (f: Partial<Filters>) => search(all, { ...DEFAULTS, ...f }, none).map((p) => p.id)

describe('filters', () => {
  it('ranks by rating, but does not let a handful of votes win', () => expect(ids({})[0]).toBe('n1'))
  it('splits veg from non-veg and leaves unknowns out of both', () => {
    expect(ids({ diet: 'veg' })).toEqual(['n1'])
    expect(ids({ diet: 'both' }).sort()).toEqual(['n2', 'n3', 'n4'])
  })
  it('splits places that serve alcohol from those that do not', () => {
    expect(ids({ drinks: 'yes' }).sort()).toEqual(['n3', 'n4'])
    expect(ids({ drinks: 'no' }).sort()).toEqual(['n1', 'n2'])
  })
  it('any of the chosen cuisines, all of the chosen extras', () => {
    expect(ids({ cuisines: ['Thai', 'Italian'] }).sort()).toEqual(['n3', 'n5'])
    expect(ids({ vibes: ['Good for groups', 'Rooftop'] })).toEqual(['n4'])
  })
  it('budget is per head and leaves out places with no price', () => expect(ids({ budget: 450 }).sort()).toEqual(['n1', 'n2', 'n3']))
  it('team lunch leaves out bars, team dinner keeps them', () => {
    expect(ids({ occasion: 'lunch' })).toEqual(['n2'])
    expect(ids({ occasion: 'dinner' }).sort()).toEqual(['n2', 'n4'])
  })
})

describe('typed search', () => {
  it('reads cuisine, price and drinks out of a sentence', () => {
    expect(understand('thai food under ₹500 with beer')).toEqual({ patch: { budget: 500, drinks: 'yes', cuisines: ['Thai'] }, labels: ['Up to ₹500 a head', 'Serves alcohol', 'Thai'], words: [] })
    expect(ids({ q: 'thai under 500 with beer' })).toEqual(['n3'])
  })
  it('tells veg from non-veg', () => {
    expect(understand('non-veg').patch.diet).toBe('both')
    expect(understand('pure veg south indian').patch).toEqual({ diet: 'veg', cuisines: ['South Indian'] })
  })
  it('finds a dish through its cuisine, and a place by name', () => {
    expect(ids({ q: 'dosa' }).sort()).toEqual(['n1', 'n2'])
    expect(ids({ q: 'pump house' })).toEqual(['n4'])
  })
  it('narrows the filters and never widens them', () => expect(ids({ q: 'under 1000', budget: 100 })).toEqual(['n1']))
  it('keeps Kannada words whole', () => expect(understand('ಶಾಂತಿ ಸಾಗರ್').words).toEqual(['ಶಾಂತಿ', 'ಸಾಗರ್']))
})

it('offers the one filter that is in the way', () => {
  const f: Filters = { ...DEFAULTS, cuisines: ['Thai'], diet: 'veg' }
  expect(wayOut(all, f, none).map((x) => [x.label, x.n])).toEqual([['Pure veg', 1], ['Thai', 1]])
  expect(applied(f)).toHaveLength(2)
})

describe('opening hours', () => {
  it('reads Bengaluru time', () => expect(weekMinute(new Date('2026-12-28T03:30:00Z'))).toBe(9 * 60))
  const p = place({ hours: [[0, 60], [720, 1500], [10000, 10080]] })
  it('says open until, across midnight and the week end', () => {
    expect(openState(p, 800)).toEqual({ open: true, text: 'Open until 1 am' })
    expect(openState(p, 10050)).toEqual({ open: true, text: 'Open until 1 am' })
  })
  it('says when it next opens', () => expect(openState(p, 600)).toEqual({ open: false, text: 'Closed, opens 12 pm' }))
  it('says nothing when hours are unknown', () => expect(openState(place({}), 5)).toBeUndefined())
})

describe('links', () => {
  it('round-trips filters', () => {
    const f: Filters = { ...DEFAULTS, occasion: 'lunch', diet: 'both', drinks: 'no', budget: 500, km: 3, areas: ['JP Nagar'], cuisines: ['Thai', 'Kerala & coastal'], vibes: ['Rooftop'], rating: 4.3 }
    expect(fromParams(toParams(f, 'n5', ['n1', 'w2']))).toEqual({ filters: f, place: 'n5', list: ['n1', 'w2'] })
  })
  it('ignores junk', () => {
    const r = fromParams('for=zzz&budget=abc&km=-4&area=Mars&diet=meat&rated=9&list=<script>.n1')
    expect(r.filters).toEqual({ ...DEFAULTS, km: 0.5 })
    expect(r.list).toEqual(['n1'])
  })
})

it('an empty typed search offers to drop one part of it, not the whole thing', () => {
  const list = JSON.parse(raw).places as Place[]
  const f: Filters = { ...DEFAULTS, q: 'thai under 300 with beer' }
  expect(search(list, f, new Set())).toHaveLength(0)
  const ways = wayOut(list, f, new Set())
  expect(ways.length).toBeGreaterThan(0)
  for (const w of ways) expect(search(list, w.clear, new Set())).toHaveLength(w.n)
})

it('the example in the search box and every occasion find something', () => {
  const list = JSON.parse(raw).places as Place[]
  expect(search(list, { ...DEFAULTS, q: 'pure veg under 300' }, new Set()).length).toBeGreaterThan(4)
  for (const o of OCCASIONS) expect(search(list, { ...DEFAULTS, occasion: o.id }, new Set()).length, o.id).toBeGreaterThan(2)
})
