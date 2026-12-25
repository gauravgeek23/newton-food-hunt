import { X } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { AREAS, CUISINES, KINDS, MAX_BUDGET, RATINGS, VIBES, perHead, search, type Filters, type Place } from './lib'
import { phone, useDismiss } from './sheet'
import { BudgetSlider, Chip, Count, DietMark, Segments } from './ui'

export type Facet = 'all' | 'diet' | 'drinks' | 'cuisines' | 'budget' | 'rating' | 'areas'

/**
 * Every filter in one place. On desktop it opens beside the list and the map updates behind it.
 * On a phone it is a modal sheet. Opening it from a pill scrolls straight to that filter.
 */
export function FilterPanel({ facet, f, all, count, set, onClose, onClear }: {
  facet?: Facet; f: Filters; all: Place[]; count: number
  set: (p: Partial<Filters>) => void; onClose: () => void; onClear: () => void
}) {
  const box = useRef<HTMLDialogElement>(null)
  const swipe = useDismiss(box, onClose)
  const open = !!facet

  useEffect(() => {
    const d = box.current!
    d.style.transform = ''
    d.style.transition = ''
    if (!open) { if (d.open) d.close(); return }
    if (!d.open) { if (phone()) d.showModal(); else d.show() }
    const target = d.querySelector<HTMLElement>(`[data-facet="${facet}"]`)
    const body = d.querySelector<HTMLElement>('.filter-body')!
    body.scrollTop = facet === 'all' || !target ? 0 : target.offsetTop - body.offsetTop - 12
    target?.animate([{ backgroundColor: 'color-mix(in srgb, var(--marigold) 26%, transparent)' }, { backgroundColor: 'transparent' }], { duration: 900, easing: 'ease-out' })
  }, [open, facet])

  // Each count answers "how many would I see if I tapped this?"
  const n = useMemo(() => {
    if (!open) return undefined
    const count = (patch: Partial<Filters>) => search(all, { ...f, ...patch }).length
    return {
      diet: { any: count({ diet: 'any' }), veg: count({ diet: 'veg' }), both: count({ diet: 'both' }) },
      drinks: { any: count({ drinks: 'any' }), yes: count({ drinks: 'yes' }), no: count({ drinks: 'no' }) },
      cuisine: Object.fromEntries(CUISINES.flatMap((g) => g.items).map((c) => [c, count({ cuisines: [c] })])),
      kind: Object.fromEntries(Object.keys(KINDS).map((k) => [k, count({ kinds: [k] })])),
      anywhere: count({ areas: [] }),
      area: Object.fromEntries(AREAS.map((a) => [a, count({ areas: [a] })])),
      vibe: Object.fromEntries(VIBES.map((v) => [v, count({ vibes: f.vibes.includes(v) ? f.vibes : [...f.vibes, v] })])),
      rating: Object.fromEntries(RATINGS.map((r) => [r, count({ rating: r })])),
      prices: search(all, { ...f, budget: MAX_BUDGET }).map(perHead).filter((x) => x !== undefined),
    }
  }, [open, f, all])

  const flip = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

  return (
    <dialog ref={box} className="filter-panel" aria-label="Filters" onCancel={(e) => { e.preventDefault(); onClose() }} onClick={(e) => { if (e.target === box.current) onClose() }}>
      <header {...swipe}>
        <span className="grab" aria-hidden />
        <h2>Filters</h2>
        <button type="button" className="round" aria-label="Close filters" onClick={onClose}><X size={19} aria-hidden /></button>
      </header>
      <div className="filter-body">
        {n && <>
          <section>
            <h3>Type of place</h3>
            <div className="chips">{Object.entries(KINDS).map(([k, x]) => <Chip key={k} on={f.kinds.includes(k)} n={n.kind[k]} onClick={() => set({ kinds: flip(f.kinds, k) })}>{x.many}</Chip>)}</div>
          </section>
          <section data-facet="areas">
            <h3>Area</h3>
            <Segments label="Area" value={f.areas.length === 1 ? f.areas[0] : 'both'} onChange={(a) => set({ areas: a === 'both' ? [] : [a] })} options={[
              { id: 'both', label: 'Both', n: n.anywhere }, ...AREAS.map((a) => ({ id: a, label: a, n: n.area[a] })),
            ]} />
          </section>
          <section data-facet="diet">
            <h3>Veg or non-veg</h3>
            <Segments label="Veg or non-veg" value={f.diet} onChange={(diet) => set({ diet })} options={[
              { id: 'any', label: 'Either', n: n.diet.any },
              { id: 'veg', label: <><DietMark diet="veg" label={false} /> Pure veg</>, n: n.diet.veg },
              { id: 'both', label: <><DietMark diet="both" label={false} /> Non-veg</>, n: n.diet.both },
            ]} />
          </section>
          <section data-facet="drinks">
            <h3>Drinks</h3>
            <Segments label="Drinks" value={f.drinks} onChange={(drinks) => set({ drinks })} options={[
              { id: 'any', label: 'Either', n: n.drinks.any }, { id: 'yes', label: 'Alcohol', n: n.drinks.yes }, { id: 'no', label: 'No alcohol', n: n.drinks.no },
            ]} />
          </section>
          <section data-facet="cuisines">
            <h3>Cuisine</h3>
            {CUISINES.map((g) => {
              const items = g.items.filter((c) => all.some((p) => p.cuisines.includes(c)))
              const every = g.items.every((c) => f.cuisines.includes(c))
              return (
                <div key={g.group} className="cuisine-group">
                  <h4>{g.group}<button type="button" onClick={() => set({ cuisines: every ? f.cuisines.filter((c) => !g.items.includes(c)) : [...new Set([...f.cuisines, ...g.items])] })}>{every ? 'None' : 'All'}<span className="sr"> {g.group}</span></button></h4>
                  <div className="chips">{items.map((c) => <Chip key={c} on={f.cuisines.includes(c)} n={n.cuisine[c]} onClick={() => set({ cuisines: flip(f.cuisines, c) })}>{c === 'Cafe' ? 'Café' : c}</Chip>)}</div>
                </div>
              )
            })}
          </section>
          <section data-facet="budget"><BudgetSlider value={f.budget} prices={n.prices} onChange={(budget) => set({ budget })} /></section>
          <section data-facet="rating">
            <h3>Rating</h3>
            <Segments label="Rating" value={f.rating} onChange={(rating) => set({ rating })} options={RATINGS.map((r) => ({ id: r, label: r ? `${r}+` : 'Any', n: n.rating[r] }))} />
          </section>
          <section>
            <h3>Good to have</h3>
            <div className="chips">
              <Chip on={f.open} onClick={() => set({ open: !f.open })}>Open now</Chip>
              {VIBES.filter((v) => all.some((p) => p.vibes.includes(v))).map((v) => <Chip key={v} on={f.vibes.includes(v)} n={n.vibe[v]} onClick={() => set({ vibes: flip(f.vibes, v) })}>{v}</Chip>)}
            </div>
            {f.open && <p className="fine">Only places that list their hours can show here, so some open ones are missing.</p>}
          </section>
        </>}
      </div>
      <footer className="filter-foot">
        <button type="button" className="btn" onClick={onClear}>Clear all</button>
        <button type="button" className="btn solid" onClick={onClose}>{count ? <>Show <Count value={count} /> {count === 1 ? 'place' : 'places'}</> : 'No places fit'}</button>
      </footer>
    </dialog>
  )
}
