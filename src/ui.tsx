import { Beer, Check, ChevronDown, Coffee, IceCreamCone, Minus, Plus, Utensils, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { MAX_BUDGET, photoUrl, rupees, type Filters, type Kind, type Place } from './lib'

export const KIND_ICON: Record<Kind, LucideIcon> = { eat: Utensils, cafe: Coffee, sweet: IceCreamCone, bar: Beer }
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Rolls from the old number to the new one, so a filter's effect is visible. */
export function Count({ value, format = (n: number) => Math.round(n).toLocaleString('en-IN') }: { value: number; format?: (n: number) => string }) {
  const [shown, setShown] = useState(value)
  const at = useRef(value)
  useEffect(() => {
    const from = at.current
    if (from === value) return
    if (reduced()) { at.current = value; setShown(value); return }
    const start = performance.now()
    let raf = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, (now - start) / 320)
      at.current = t === 1 ? value : from + (value - from) * (1 - (1 - t) ** 3)
      setShown(at.current)
      if (t < 1) raf = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(raf)
  }, [value])
  return <span className="num">{format(shown)}</span>
}

const SORTS: { id: Filters['sort']; label: string }[] = [{ id: 'best', label: 'Top rated' }, { id: 'near', label: 'Nearest' }, { id: 'cheap', label: 'Cheapest' }]

/** Our own menu: the system's select opens wherever it likes, in its own colours. */
export function SortMenu({ value, onChange }: { value: Filters['sort']; onChange: (sort: Filters['sort']) => void }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const items = () => [...box.current!.querySelectorAll<HTMLButtonElement>('[role=menuitemradio]')]
  useEffect(() => {
    if (!open) return
    items().find((x) => x.ariaChecked === 'true')?.focus({ preventScroll: true })
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', away, true)
    return () => document.removeEventListener('pointerdown', away, true)
  }, [open])
  const close = () => { setOpen(false); button.current?.focus({ preventScroll: true }) }
  return (
    <div className="sort" ref={box} onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}
      onKeyDown={(e) => {
        if (!open) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setOpen(true) } return }
        const all = items(), at = all.indexOf(document.activeElement as HTMLButtonElement)
        const to = { ArrowDown: (at + 1) % all.length, ArrowUp: (at - 1 + all.length) % all.length, Home: 0, End: all.length - 1 }[e.key]
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close() }
        else if (e.key === 'Tab') setOpen(false)
        else if (to !== undefined) { e.preventDefault(); all[to].focus() }
      }}>
      <button type="button" ref={button} className="sort-button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="sr">Sort by </span>{SORTS.find((s) => s.id === value)!.label}<ChevronDown size={15} aria-hidden />
      </button>
      {open && (
        <div className="sort-menu" role="menu" aria-label="Sort by">
          {SORTS.map((s) => (
            <button key={s.id} type="button" role="menuitemradio" aria-checked={s.id === value} tabIndex={-1} onClick={() => { onChange(s.id); close() }}>
              {s.label}{s.id === value && <Check size={16} strokeWidth={2.6} aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function Chip({ on, n, onClick, children }: { on: boolean; n?: number; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="chip" aria-pressed={on} disabled={n === 0 && !on} onClick={onClick}>
      <span className="chip-tick" aria-hidden><Check size={14} strokeWidth={3} /></span>{children}{n !== undefined && <span className="chip-n">{n}</span>}
    </button>
  )
}

/** The square veg and non-veg marks printed on every food packet in India. */
export function DietMark({ diet, label = true }: { diet: 'veg' | 'both'; label?: boolean }) {
  return (
    <svg className={`diet diet-${diet}`} viewBox="0 0 16 16" width="15" height="15" role={label ? 'img' : undefined} aria-label={label ? (diet === 'veg' ? 'Pure veg' : 'Serves non-veg') : undefined} aria-hidden={!label || undefined}>
      <rect x="1" y="1" width="14" height="14" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
      {diet === 'veg' ? <circle cx="8" cy="8" r="3.6" fill="currentColor" /> : <path d="M8 4.2 12 11.4H4z" fill="currentColor" />}
    </svg>
  )
}

export function Segments<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; label: ReactNode; n?: number }[]; onChange: (v: T) => void }) {
  const at = options.findIndex((o) => o.id === value)
  return (
    <div className="segments" role="group" aria-label={label} style={{ '--n': options.length, '--i': Math.max(0, at) } as React.CSSProperties}>
      <span className="segments-thumb" aria-hidden />
      {options.map((o) => <button key={o.id} type="button" aria-pressed={o.id === value} disabled={o.n === 0 && o.id !== value} onClick={() => onChange(o.id)}><span>{o.label}</span>{o.n !== undefined && <small>{o.n}</small>}</button>)}
    </div>
  )
}

export function Stepper({ value, min, max, onChange, label }: { value: number; min: number; max: number; onChange: (n: number) => void; label: string }) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" aria-label="One fewer" disabled={value <= min} onClick={() => onChange(value - 1)}><Minus size={17} aria-hidden /></button>
      <output><Count value={value} /></output>
      <button type="button" aria-label="One more" disabled={value >= max} onClick={() => onChange(value + 1)}><Plus size={17} aria-hidden /></button>
    </div>
  )
}

/** What a budget buys nearby. */
const PLATES: { upTo: number; what: string }[] = [
  { upTo: 90, what: 'Idli, vada and a filter coffee' },
  { upTo: 180, what: 'A masala dosa breakfast' },
  { upTo: 350, what: 'A full thali or a biryani' },
  { upTo: 700, what: 'A sit-down dinner or a pizza' },
  { upTo: Infinity, what: 'A buffet, or a brewery evening' },
]

export function BudgetSlider({ value, prices, onChange }: { value: number; prices: number[]; onChange: (n: number) => void }) {
  const bars = Array.from({ length: 13 }, (_, b) => prices.filter((x) => (b === 12 ? x > 1200 : x > b * 100 && x <= (b + 1) * 100)).length)
  const tall = Math.max(1, ...bars)
  const min = 50
  const any = value >= MAX_BUDGET
  const i = PLATES.findIndex((p) => value <= p.upTo)
  const at = (value - min) / (MAX_BUDGET - min)
  return (
    <div className="budget">
      <div className="field-head"><h3><label htmlFor="budget">Budget per person</label></h3><strong>{any ? 'Any' : `Up to ${rupees(value)}`}</strong></div>
      <div className="bars" aria-hidden>{bars.map((n, b) => <i key={b} data-in={any || b * 100 < value} style={{ transform: `scaleY(${n ? 0.12 + (0.88 * n) / tall : 0.03})` }} />)}</div>
      <div className="budget-track" style={{ '--at': at } as React.CSSProperties}>
        <input id="budget" type="range" min={min} max={MAX_BUDGET} step={25} value={value} aria-valuetext={any ? 'Any budget' : `Up to ${rupees(value)} per person`} onChange={(e) => onChange(+e.target.value)} />
        <span className="plate" aria-hidden />
      </div>
      <p className="budget-what">{any ? 'The bars show how many places charge that much' : PLATES[i].what}</p>
    </div>
  )
}

/** The place's photo. Without one, or if it will not load, its kind stands in on brand pink. */
export function Photo({ place: p, big = false, soon = false, tag = false }: { place: Place; big?: boolean; soon?: boolean; tag?: boolean }) {
  const [broken, setBroken] = useState(false)
  const Icon = KIND_ICON[p.kind]
  return (
    <span className="photo">
      {p.img && !broken ? <img src={big ? photoUrl(p.img, 800, 500) : photoUrl(p.img, 240, 240)} width={big ? 800 : 240} height={big ? 500 : 240} alt={big ? p.name : ''} loading={big || soon ? 'eager' : 'lazy'} fetchPriority={soon ? 'high' : undefined} decoding="async" referrerPolicy="no-referrer" onError={() => setBroken(true)} /> : <Icon size={big ? 56 : 28} strokeWidth={1.75} aria-hidden />}
      {tag && p.editor && <span className="photo-tag">Editor’s pick</span>}
    </span>
  )
}
