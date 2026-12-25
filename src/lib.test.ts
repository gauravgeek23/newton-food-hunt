import { describe, expect, it } from 'vitest'
import { DEFAULTS, fromParams, openState, search, toParams, weekMinute, type Place } from './lib'

const place = (over: Partial<Place>): Place => ({ id: 'n1', name: 'X', lat: 0, lon: 0, km: 1, kind: 'eat', area: 'Jayanagar', food: [], ...over })
const none = new Set<string>()

describe('search', () => {
  const cheap = place({ id: 'n1', name: 'Taaza Thindi', two: 100, food: ['South Indian'], veg: true })
  const mid = place({ id: 'n2', name: 'Nagarjuna', two: 800, km: 2, team: true })
  const blank = place({ id: 'n3', name: 'Udupi Thindi', km: 0.5, food: ['South Indian'] })
  const pub = place({ id: 'n4', name: 'Pump House', kind: 'bar', two: 2000, team: true })
  const all = [cheap, mid, blank, pub]
  const ids = (f: Partial<typeof DEFAULTS>) => search(all, { ...DEFAULTS, ...f }, none).places.map((p) => p.id)

  it('budget is per head and hides places with no price, but counts them', () => {
    const r = search(all, { ...DEFAULTS, budget: 400 }, none)
    expect(r.places.map((p) => p.id)).toEqual(['n1', 'n2'])
    expect(r.hiddenUnpriced).toBe(1)
    expect(ids({ budget: 400, unpriced: true })).toContain('n3')
  })
  it('cheap keeps to food places and follows the slider', () => {
    expect(ids({ mood: 'cheap', budget: 250 })).toEqual(['n1'])
    expect(ids({ mood: 'cheap', budget: 400 })).toEqual(['n1', 'n2'])
  })
  it('team lunch leaves out bars, team dinner keeps them', () => {
    expect(ids({ mood: 'lunch' })).toEqual(['n2'])
    expect(ids({ mood: 'dinner' }).sort()).toEqual(['n2', 'n4'])
  })
  it('matches every word typed, in any order', () => {
    expect(ids({ q: 'jayanagar thindi' }).sort()).toEqual(['n1', 'n3'])
    expect(ids({ q: 'thindi koramangala' })).toEqual([])
  })
  it('sorts by price with unpriced places last', () => {
    expect(ids({ sort: 'cheap' })).toEqual(['n1', 'n2', 'n4', 'n3'])
  })
})

describe('opening hours', () => {
  it('reads Bengaluru time', () => {
    expect(weekMinute(new Date('2026-12-28T03:30:00Z'))).toBe(9 * 60) // Monday 9:00 IST
  })
  const p = place({ hours: [[0, 60], [720, 1500], [10000, 10080]] })
  it('says open until, across midnight and the week end', () => {
    expect(openState(p, 800)).toEqual({ open: true, text: 'Open until 1 am' })
    expect(openState(p, 10050)).toEqual({ open: true, text: 'Open until 1 am' })
  })
  it('says when it next opens', () => {
    expect(openState(p, 600)).toEqual({ open: false, text: 'Closed, opens 12 pm' })
  })
  it('says nothing when hours are unknown', () => expect(openState(place({}), 5)).toBeUndefined())
})

describe('links', () => {
  it('round-trips filters', () => {
    const f = { ...DEFAULTS, mood: 'lunch' as const, budget: 500, km: 3, areas: ['JP Nagar', 'Jayanagar'], veg: true }
    expect(fromParams(toParams(f, 'n5', ['n1', 'w2']))).toEqual({ filters: f, place: 'n5', list: ['n1', 'w2'] })
  })
  it('ignores junk', () => {
    const r = fromParams('for=zzz&budget=abc&km=-4&area=Mars&list=<script>.n1')
    expect(r.filters).toEqual({ ...DEFAULTS, km: 0.5, budget: 1300 })
    expect(r.list).toEqual(['n1'])
  })
})
