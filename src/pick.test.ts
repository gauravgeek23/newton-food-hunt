import raw from '../public/places.json?raw'
import { describe, expect, it } from 'vitest'
import type { Place } from './lib'
import { suggest, type Answers, type Must, type Want, type Where, type Who } from './pick'

const list = JSON.parse(raw).places as Place[]
const ask = (over: Partial<Answers>): Answers => ({ want: 'meal', who: 'two', where: 'any', must: [], ...over })
const place = (over: Partial<Place>): Place => ({ id: 'a', name: 'X', lat: 0, lon: 0, km: 1, kind: 'eat', area: 'Jayanagar', cuisines: [], order: [], vibes: [], ...over })

describe('find your best pick', () => {
  it('gives every mix of answers without a must-have at least one place', () => {
    for (const want of ['meal', 'light', 'coffee', 'dessert', 'drinks'] as Want[]) for (const who of ['solo', 'two', 'small', 'big'] as Who[]) for (const where of ['walk', 'near', 'any'] as Where[])
      expect(suggest(list, { want, who, where, must: [] }).places.length, `${want} ${who} ${where}`).toBeGreaterThan(0)
  })
  it('keeps to every answer it does not say it eased', () => {
    const r = suggest(list, ask({ who: 'big', where: 'near' }))
    expect(r.eased).toEqual([])
    expect(r.places.every((p) => p.team && p.km <= 2.5)).toBe(true)
  })
  it('eases distance, and says so, but never pure veg', () => {
    const near = place({ id: 'near', diet: 'both', km: 0.5 })
    const far = place({ id: 'far', diet: 'veg', km: 3 })
    const r = suggest([near, far], ask({ where: 'walk', must: ['veg'] as Must[] }))
    expect(r.places.map((p) => p.id)).toEqual(['far'])
    expect(r.eased).toEqual(['where'])
  })
  it('never suggests a place we could not confirm is open', () => expect(suggest([place({ check: true })], ask({})).places).toEqual([]))
  it('sends coffee to cafés and drinks to places that serve them', () => {
    expect(suggest(list, ask({ want: 'coffee' })).places.every((p) => p.kind === 'cafe')).toBe(true)
    expect(suggest(list, ask({ want: 'drinks' })).places.every((p) => p.kind === 'bar' || p.alcohol)).toBe(true)
  })
})
