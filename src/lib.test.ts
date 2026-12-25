import raw from '../public/places.json?raw'
import { describe, expect, it } from 'vitest'
import { AREAS, DEFAULTS, EDITOR, OCCASIONS, applied, fromParams, openState, search, toParams, understand, wayOut, weekMinute, type Filters, type Place } from './lib'

const place = (over: Partial<Place>): Place => ({ id: 'n1', name: 'X', lat: 0, lon: 0, km: 1, kind: 'eat', area: 'Jayanagar', cuisines: [], order: [], vibes: [], ...over })
const all = [
  place({ id: 'n1', name: 'Taaza Thindi', two: 100, cuisines: ['South Indian'], diet: 'veg', alcohol: false, rating: 4.6, votes: 9000 }),
  place({ id: 'n2', name: 'Nagarjuna', two: 800, km: 3, cuisines: ['Andhra', 'South Indian'], diet: 'both', alcohol: false, rating: 4.3, votes: 5000, team: { lunch: true, dinner: true, note: 'Big tables' } }),
  place({ id: 'n3', name: 'Tuk Tuk', two: 900, cuisines: ['Thai'], diet: 'both', alcohol: true, rating: 4.9, votes: 8, area: 'Koramangala' }),
  place({ id: 'n4', name: 'Pump House', kind: 'bar', two: 2000, cuisines: ['Bar food'], diet: 'both', alcohol: true, vibes: ['Good for groups', 'Rooftop'], team: { dinner: true, note: 'Zones for groups', sure: true } }),
  place({ id: 'n5', name: 'Mystery', cuisines: ['Italian'] }),
]
const ids = (f: Partial<Filters>) => search(all, { ...DEFAULTS, ...f }).map((p) => p.id)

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
  it('any of the chosen types', () => expect(ids({ kinds: ['bar'] })).toEqual(['n4']))
  it('near office stops at 1.5 km', () => {
    const list = [place({ id: 'in', km: 1.5 }), place({ id: 'out', km: 1.51 })]
    expect(search(list, { ...DEFAULTS, occasion: 'quick' }).map((p) => p.id)).toEqual(['in'])
  })
  it('any of the chosen cuisines, all of the chosen extras', () => {
    expect(ids({ cuisines: ['Thai', 'Italian'] }).sort()).toEqual(['n3', 'n5'])
    expect(ids({ vibes: ['Good for groups', 'Rooftop'] })).toEqual(['n4'])
  })
  it('budget is per head and leaves out places with no price', () => expect(ids({ budget: 450 }).sort()).toEqual(['n1', 'n2', 'n3']))
  it('keeps the higher rating first for a team, and settles equal ratings by proof', () => {
    const list = [place({ id: 'a', rating: 4.7, votes: 9000, team: { dinner: true, note: '', thin: true } }), place({ id: 'b', rating: 4.4, votes: 9000, team: { dinner: true, note: '', sure: true } })]
    const dinner = { ...DEFAULTS, occasion: 'dinner' as const }
    expect(search(list, dinner).map((p) => p.id)).toEqual(['a', 'b'])
    expect(search(list.map((p) => ({ ...p, rating: 4.5 })), dinner).map((p) => p.id)).toEqual(['b', 'a'])
  })
  it('team lunch and team dinner each go by their own evidence', () => {
    expect(ids({ occasion: 'lunch' })).toEqual(['n2'])
    expect(ids({ occasion: 'dinner' }).sort()).toEqual(['n2', 'n4'])
  })
})

it('every tab lists places with a photo first, each part by the rating it shows', () => {
  const real = (JSON.parse(raw).places as Place[])
  for (const o of OCCASIONS) {
    const r = search(real, { ...DEFAULTS, occasion: o.id }).map((p) => (p.img ? 10 : 0) + (p.votes !== undefined && p.votes < 20 ? 0 : p.rating ?? 0))
    expect(r, o.id).toEqual([...r].sort((a, b) => b - a))
  }
})

describe('typed search', () => {
  it('finds the clubs', () => {
    const names = search(JSON.parse(raw).places, { ...DEFAULTS, q: 'club' }).map((p) => p.name)
    expect(names).toEqual(expect.arrayContaining(['Levels Pub & Kitchen', 'Jungle Feast Bar & Restaurant', 'JP Nagara Social']))
  })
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
  it('forgives a misspelt name, but only when nothing matches as typed', () => {
    const list = [place({ id: 'k', name: 'Kalpaney' }), place({ id: 't', name: 'Toscano' }), place({ id: 'z', name: 'Toscana' })]
    const hits = (q: string) => search(list, { ...DEFAULTS, q }).map((p) => p.id)
    expect(hits('Kalpana')).toEqual(['k'])
    expect(hits('toscano')).toEqual(['t'])
    expect(hits('xyzzy')).toEqual([])
  })
  it('puts a place named like the search first', () => {
    const list = [place({ id: 'a', name: 'Other Coffee', rating: 4.9, votes: 9000, street: '9th Main, 2nd Block' }), place({ id: 'b', name: 'Block Two Coffee' })]
    expect(search(list, { ...DEFAULTS, q: 'block 2 coffee' }).map((p) => p.id)).toEqual(['b', 'a'])
  })
  it('narrows the filters and never widens them', () => expect(ids({ q: 'under 1000', budget: 100 })).toEqual(['n1']))
  it('keeps Kannada words whole', () => expect(understand('ಶಾಂತಿ ಸಾಗರ್').words).toEqual(['ಶಾಂತಿ', 'ಸಾಗರ್']))
})

it('offers the one filter that is in the way', () => {
  const f: Filters = { ...DEFAULTS, cuisines: ['Thai'], diet: 'veg' }
  expect(wayOut(all, f).map((x) => [x.label, x.n])).toEqual([['Pure veg', 1], ['Thai', 1]])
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

it('every section of the editor’s list has places, in a set order', () => {
  const real = JSON.parse(raw).places as Place[]
  for (const k of Object.keys(EDITOR)) expect(real.filter((p) => p.editor === k).map((p) => p.rank).sort(), k).toEqual(real.filter((p) => p.editor === k).map((_, i) => i + 1))
  expect(real.filter((p) => p.editor)).toHaveLength(24)
})

describe('links', () => {
  it('opens links to the old drinks, coffee and dessert tabs', () => expect(fromParams('for=drinks').filters).toEqual({ ...DEFAULTS, kinds: ['bar'] }))
  it('round-trips filters', () => {
    const f: Filters = { ...DEFAULTS, occasion: 'lunch', diet: 'both', drinks: 'no', budget: 500, kinds: ['bar', 'cafe'], areas: ['JP Nagar'], cuisines: ['Thai', 'Kerala & coastal'], vibes: ['Rooftop'], rating: 4.3 }
    expect(fromParams(toParams(f, 'n5'))).toEqual({ filters: f, place: 'n5' })
  })
  it('ignores junk', () => {
    const r = fromParams('for=zzz&budget=abc&area=Mars&diet=meat&rated=9')
    expect(r.filters).toEqual(DEFAULTS)
  })
})

it('an empty typed search offers to drop one part of it, not the whole thing', () => {
  const list = JSON.parse(raw).places as Place[]
  const f: Filters = { ...DEFAULTS, q: 'thai under 300 with beer' }
  expect(search(list, f)).toHaveLength(0)
  const ways = wayOut(list, f)
  expect(ways.length).toBeGreaterThan(0)
  for (const w of ways) expect(search(list, w.clear)).toHaveLength(w.n)
})

it('covers only JP Nagar and Jayanagar', () => {
  const list = JSON.parse(raw).places as Place[]
  expect(new Set(list.map((p) => p.area))).toEqual(new Set(AREAS))
})

it('the example in the search box and every occasion find something', () => {
  const list = JSON.parse(raw).places as Place[]
  expect(search(list, { ...DEFAULTS, q: 'pure veg under 300' }).length).toBeGreaterThan(4)
  for (const o of OCCASIONS) expect(search(list, { ...DEFAULTS, occasion: o.id }).length, o.id).toBeGreaterThan(2)
})
