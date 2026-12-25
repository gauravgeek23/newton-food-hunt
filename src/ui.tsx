import { Beer, Check, Coffee, Footprints, Heart, IceCreamCone, Minus, Music2, Plus, Star, Users, Utensils, UtensilsCrossed, Wallet, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { MAX_BUDGET, rupees, type Kind, type Occasion } from './lib'

export const KIND_ICON: Record<Kind, LucideIcon> = { eat: Utensils, cafe: Coffee, sweet: IceCreamCone, bar: Beer, club: Music2 }
export const OCCASION_ICON: Record<Occasion, LucideIcon> = { all: Star, cheap: Wallet, quick: Footprints, lunch: Users, dinner: UtensilsCrossed, drinks: Beer, clubs: Music2, coffee: Coffee, sweet: IceCreamCone }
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

export function Heartbeat({ on, onClick, name }: { on: boolean; onClick: () => void; name: string }) {
  return (
    <button type="button" className="heart" aria-pressed={on} aria-label={`${on ? 'Remove' : 'Save'} ${name}`} title={on ? 'Remove from shortlist' : 'Save to shortlist'}
      onClick={(e) => { e.stopPropagation(); onClick() }}>
      <Heart size={19} aria-hidden /><span className="heart-ring" aria-hidden />
    </button>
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

/** What a budget buys nearby. The plate on the slider changes as the money goes up. */
const PLATES: { upTo: number; what: string; art: ReactNode }[] = [
  { upTo: 90, what: 'Idli, vada and a filter coffee', art: <><ellipse cx="13" cy="17" rx="6" ry="4.5" fill="#fff" stroke="#c9d6cf" /><ellipse cx="20" cy="19" rx="6" ry="4.5" fill="#fff" stroke="#c9d6cf" /><circle cx="18" cy="10" r="3" fill="#d9822b" /></> },
  { upTo: 180, what: 'A masala dosa breakfast', art: <><path d="M6 20 22 7c3 1 4 4 3 6L10 25c-3 0-5-2-4-5z" fill="#d9912f" stroke="#a9661a" /><circle cx="10" cy="12" r="2.6" fill="#fff" stroke="#c9d6cf" /></> },
  { upTo: 350, what: 'A full thali or a biryani', art: <><circle cx="16" cy="16" r="4.5" fill="#fff" stroke="#c9d6cf" /><circle cx="9" cy="12" r="2.8" fill="#e8a31a" /><circle cx="16" cy="7.5" r="2.8" fill="#5a9e3a" /><circle cx="23" cy="12" r="2.8" fill="#c0392b" /><path d="M9 21a8 8 0 0 0 14 0z" fill="#e2b36b" /></> },
  { upTo: 700, what: 'A sit-down dinner or a pizza', art: <><path d="M7 9c6-4 13-4 18 0l-9 17z" fill="#f2c14e" stroke="#b9691c" strokeWidth="1.6" /><circle cx="14" cy="13" r="2" fill="#c0392b" /><circle cx="19" cy="13" r="2" fill="#c0392b" /><circle cx="16" cy="19" r="1.8" fill="#c0392b" /></> },
  { upTo: Infinity, what: 'A buffet, or a brewery evening', art: <><rect x="9" y="10" width="11" height="15" rx="2" fill="#f0a81f" stroke="#a9661a" /><path d="M20 13h3a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-3" fill="none" stroke="#a9661a" strokeWidth="1.8" /><path d="M8 11a3 3 0 0 1 3-4 4 4 0 0 1 7 0 3 3 0 0 1 3 4z" fill="#fff" stroke="#c9d6cf" /></> },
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
        <span className="plate" aria-hidden><svg key={i} viewBox="0 0 32 32">{PLATES[i].art}</svg></span>
      </div>
      <p className="budget-what">{any ? 'The bars show how many places charge that much' : PLATES[i].what}</p>
    </div>
  )
}
