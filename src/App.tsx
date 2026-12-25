import { Box, Check, ChevronDown, Copy, Dices, ExternalLink, Footprints, Globe, Leaf, LocateFixed, Building2, Clock, Info, Map as MapIcon, MapPin, Minus, Moon, Navigation, Phone, Plus, Satellite, Search, Share2, SlidersHorizontal, Star, TriangleAlert, Users, X, Heart } from 'lucide-react'
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { AREAS, CHEAP, DEFAULTS, FOODS, KINDS, MAX_BUDGET, MAX_KM, MOODS, directionsUrl, distanceText, fromParams, openState, perHead, reviewsUrl, rupees, search, toParams, walkMinutes, type Filters, type Place } from './lib'
import { FoodMap, type View } from './map'
import { BudgetSlider, Chip, Count, Heartbeat, KIND_ICON, MOOD_ICON, Stepper, reduced } from './ui'

const start = fromParams(location.hash.slice(1))
const read = <T,>(key: string, fallback: T): T => {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback } catch { return fallback }
}
const write = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* private mode */ } }
const phone = () => matchMedia('(max-width: 719px)').matches
const isTeam = (f: Filters) => f.mood === 'lunch' || f.mood === 'dinner'
const VIEWS: { id: View; label: string; Icon: typeof MapIcon }[] = [
  { id: 'map', label: 'Map', Icon: MapIcon }, { id: 'satellite', label: 'Satellite', Icon: Satellite }, { id: 'night', label: 'Night', Icon: Moon },
]

export function App() {
  const [data, setData] = useState<{ osmBase: string; places: Place[] }>()
  const [failed, setFailed] = useState(false)
  const [f, setF] = useState<Filters>(start.filters)
  const [shared, setShared] = useState(start.list)
  const [saved, setSaved] = useState(() => new Set(read<string[]>('hunt.saved', [])))
  const [people, setPeople] = useState(() => Math.min(60, Math.max(1, read('hunt.people', 6))))
  const [view, setView] = useState<View>(() => read<View>('hunt.view', matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'map'))
  const [tilted, setTilted] = useState(true)
  const [picked, setPicked] = useState(start.place)
  const [hover, setHover] = useState<string>()
  const [spin, setSpin] = useState<{ place: Place; n: number }>()
  const [won, setWon] = useState<string>()
  const [toast, setToast] = useState<{ text: string; n: number }>()
  const [mapError, setMapError] = useState<string>()
  const [more, setMore] = useState(false)
  const [snap, setSnap] = useState<'low' | 'mid' | 'high'>('mid')

  const box = useRef<HTMLDivElement>(null)
  const map = useRef<FoodMap>(null)
  const panel = useRef<HTMLElement>(null)
  const query = useRef<HTMLInputElement>(null)
  const spinning = useRef(0)

  const set = useCallback((patch: Partial<Filters>) => {
    if ('mood' in patch || 'q' in patch || 'saved' in patch || 'areas' in patch || 'foods' in patch) { setPicked(undefined); setWon(undefined) }
    setF((x) => ({ ...x, ...patch }))
  }, [])
  const say = useCallback((text: string) => setToast((t) => ({ text, n: (t?.n ?? 0) + 1 })), [])
  const byId = useMemo(() => new Map(data?.places.map((p) => [p.id, p])), [data])
  const later = useDeferredValue(f)
  const showing = shared.length > 0
  const result = useMemo(() => {
    if (!data) return { places: [], hiddenUnpriced: 0 }
    if (showing) return search(data.places, { ...DEFAULTS, saved: true }, new Set(shared))
    return search(data.places, later, saved)
  }, [data, later, saved, shared, showing])
  const place = picked ? byId.get(picked) : undefined

  const loadPlaces = useCallback(() => {
    setFailed(false)
    fetch('./places.json').then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() }).then(setData).catch(() => setFailed(true))
  }, [])
  useEffect(loadPlaces, [loadPlaces])

  const stopSpin = useCallback(() => { clearTimeout(spinning.current); setSpin(undefined) }, [])
  const choose = useCallback((id?: string) => { stopSpin(); setWon(undefined); setPicked(id) }, [stopSpin])

  // The map lives outside React. It is created once and told about changes.
  useEffect(() => {
    const m = new FoodMap(box.current!, view, {
      onPick: (id) => choose(id), onHover: setHover, onEmpty: () => choose(undefined), onError: setMapError,
    })
    map.current = m
    m.padding = phone() ? { top: 60, right: 0, bottom: innerHeight * 0.48, left: 0 } : { top: 0, right: 0, bottom: 0, left: 420 }
    m.map.once('style.load', () => { if (!start.place) m.intro() })
    return () => { m.destroy(); map.current = null }
    // eslint-disable-next-line
  }, [])
  const firstView = useRef(true)
  useEffect(() => {
    document.documentElement.dataset.theme = view === 'night' ? 'dark' : 'light'
    if (firstView.current) { firstView.current = false; return }
    write('hunt.view', view)
    void map.current?.setView(view)
  }, [view])
  useEffect(() => { map.current?.setPlaces(result.places) }, [result])
  useEffect(() => { map.current?.setRing(f.km) }, [f.km])
  // A new kind of search moves the map to its results, once typing has paused.
  const what = [f.q, f.mood, f.areas, f.foods, f.saved, shared].join('~')
  const framed = useRef(start.list.length ? '' : what)
  useEffect(() => {
    if (!data || framed.current === what) return
    const t = setTimeout(() => {
      framed.current = what
      if (f.q || f.mood !== 'all' || f.areas.length || f.foods.length || f.saved || showing) map.current?.frame(result.places)
      else map.current?.toOffice()
    }, 320)
    return () => clearTimeout(t)
    // eslint-disable-next-line
  }, [what, data, result])
  useEffect(() => {
    if (spin) { map.current?.setFocus(spin.place); return }
    const h = hover ? byId.get(hover) : undefined
    if (h && h.id !== picked) map.current?.setFocus(h)
    else map.current?.setFocus(place, true)
  }, [hover, place, picked, spin, byId])
  useEffect(() => {
    const m = map.current
    if (!m) return
    const wide = innerWidth >= 1100
    m.padding = phone()
      ? { top: 60, right: 0, bottom: place ? innerHeight * 0.55 : snap === 'low' ? 190 : innerHeight * 0.48, left: 0 }
      : { top: 0, right: 0, bottom: 0, left: place && wide ? 800 : 420 }
    if (place) m.flyTo(place)
    // eslint-disable-next-line
  }, [place])

  useEffect(() => {
    const q = toParams(f, picked, shared)
    history.replaceState(null, '', q ? `#${q}` : location.pathname + location.search)
  }, [f, picked, shared])
  useEffect(() => write('hunt.saved', [...saved]), [saved])
  useEffect(() => write('hunt.people', people), [people])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(undefined), 3200)
    return () => clearTimeout(t)
  }, [toast])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement && e.target.type === 'search'
      if (e.key === '/' && !typing) { e.preventDefault(); query.current?.focus() }
      if (e.key === 'Escape') { if (typing) (e.target as HTMLElement).blur(); else choose(undefined) }
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [choose])

  const toggleSave = (p: Place) => {
    say(saved.has(p.id) ? `Removed ${p.name}` : `Saved ${p.name}`)
    setSaved((old) => {
      const next = new Set(old)
      if (!next.delete(p.id)) next.add(p.id)
      return next
    })
  }
  const copy = async (text: string, done: string) => {
    try { await navigator.clipboard.writeText(text); say(done); return true } catch { say('Could not copy. Your browser blocked the clipboard'); return false }
  }
  const linkTo = (hash: string) => `${location.origin}${location.pathname}#${hash}`
  const copyPlace = (p: Place) => {
    const pp = perHead(p)
    return copy([
      `${p.name}, ${p.area}`,
      [pp && `About ${rupees(pp)} a head`, `${distanceText(p.km)} from the office`].filter(Boolean).join(', '),
      p.known, `Directions: ${directionsUrl(p)}`, `On the food map: ${linkTo(toParams(DEFAULTS, p.id))}`,
    ].filter(Boolean).join('\n'), 'Copied. Paste it in Slack')
  }

  // "Decide for us": names flick past, slowing down, until one sign is left hanging.
  const decide = () => {
    stopSpin()
    setPicked(undefined)
    setWon(undefined)
    const good = result.places.filter((p) => !p.check && (p.two || p.known))
    const pool = good.length > 2 ? good : result.places
    if (!pool.length) return
    const winner = pool[Math.floor(Math.random() * pool.length)]
    const land = () => { setSpin(undefined); setPicked(winner.id); setWon(winner.id) }
    if (reduced() || pool.length === 1) { land(); return }
    if (phone()) setSnap('low')
    const steps = 16
    const tick = (n: number) => {
      if (n === steps) { spinning.current = window.setTimeout(land, 420); setSpin({ place: winner, n }); return }
      setSpin({ place: pool[Math.floor(Math.random() * pool.length)], n })
      spinning.current = window.setTimeout(() => tick(n + 1), 55 + 210 * (n / steps) ** 3)
    }
    tick(0)
  }

  const locate = () => {
    if (!navigator.geolocation) { say('This browser cannot share your location'); return }
    navigator.geolocation.getCurrentPosition(
      (at) => map.current?.showMe(at.coords.latitude, at.coords.longitude),
      () => say('Location is off. Allow it in your browser to see yourself on the map'),
    )
  }

  const extra = [f.km < MAX_KM, f.veg, f.open].filter(Boolean).length + f.areas.length + f.foods.length
  const pickMood = (mood: Filters['mood']) => {
    // Cheap & good sets the slider, and moving on puts it back unless they have changed it.
    const budget = mood === 'cheap' ? Math.min(f.budget, CHEAP) : f.mood === 'cheap' && f.budget === CHEAP ? MAX_BUDGET : f.budget
    set({ mood, budget, saved: false })
  }
  const toggle = (key: 'areas' | 'foods', v: string) => set({ [key]: f[key].includes(v) ? f[key].filter((x) => x !== v) : [...f[key], v] })
  const mood = MOODS.find((m) => m.id === f.mood)!
  const drag = useSheet(panel, snap, setSnap)

  return (
    <div className="app" data-detail={!!place} data-snap={snap}>
      <div ref={box} className="map" role="region" aria-label="Map of places to eat and drink near the office" />

      <aside ref={panel} className="panel" aria-label="Find a place">
        <header className="board" {...drag}>
          <span className="grab" aria-hidden />
          <div className="board-top">
            <div>
              <h1><span lang="kn">ಊಟ ಆಯ್ತಾ?</span></h1>
              <p>Oota aytha? Find a meal near the office.</p>
            </div>
            <button type="button" className="board-saved" aria-pressed={f.saved} onClick={() => { setShared([]); set({ ...DEFAULTS, saved: !f.saved }) }} aria-label={`Shortlist, ${saved.size} saved`}>
              <Heart size={18} aria-hidden /><span key={saved.size} className="bump">{saved.size}</span>
            </button>
          </div>
          <div className="search">
            <Search size={18} aria-hidden />
            <input ref={query} type="search" enterKeyHint="search" autoComplete="off" placeholder="Try dosa, biryani or a place name" aria-label="Search places" value={f.q}
              onFocus={() => phone() && setSnap('high')} onChange={(e) => { setShared([]); set({ q: e.target.value }) }} />
            {f.q ? <button type="button" aria-label="Clear search" onClick={() => { set({ q: '' }); query.current?.focus() }}><X size={17} aria-hidden /></button> : <kbd>/</kbd>}
          </div>
        </header>

        <div className="scroll">
          <div className="moods" role="group" aria-label="What are you after?">
            {MOODS.map((m) => {
              const Icon = MOOD_ICON[m.id]
              return (
                <button key={m.id} type="button" className="mood" aria-pressed={f.mood === m.id} onClick={(e) => { setShared([]); pickMood(m.id); e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }) }}>
                  <span className="mood-plate"><Icon size={22} aria-hidden /></span>{m.label}
                </button>
              )
            })}
          </div>
          <p className="hint">{mood.hint}</p>

          <section className="filters" aria-label="Filters">
            <BudgetSlider value={f.budget} onChange={(budget) => set({ budget })} />
            {isTeam(f) && (
              <div className="team">
                <span><Users size={18} aria-hidden /> People coming</span>
                <Stepper value={people} min={1} max={60} onChange={setPeople} label="People coming" />
              </div>
            )}
            <button type="button" className="more" aria-expanded={more} onClick={() => setMore(!more)}>
              <SlidersHorizontal size={17} aria-hidden /> Distance, area, food and more
              {extra > 0 && <span className="badge">{extra}</span>}
              <ChevronDown size={18} className="more-arrow" aria-hidden />
            </button>
            <div className="fold" data-open={more} inert={!more}>
              <div>
                <div className="field-head"><label htmlFor="km">Distance from office</label><strong>{f.km < MAX_KM ? `Within ${distanceText(f.km)}` : 'Within 6 km'}</strong></div>
                <input id="km" className="range" type="range" min={0.5} max={MAX_KM} step={0.5} value={f.km} style={{ '--at': (f.km - 0.5) / (MAX_KM - 0.5) } as React.CSSProperties}
                  onChange={(e) => set({ km: +e.target.value })} onPointerUp={() => map.current?.fitRing()} onKeyUp={() => map.current?.fitRing()} />
                <div className="chips"><Chip on={f.veg} onClick={() => set({ veg: !f.veg })}>Pure veg</Chip><Chip on={f.open} onClick={() => set({ open: !f.open })}>Open now</Chip></div>
                {f.open && <p className="fine">Only about 1 in 9 places lists its hours, so this hides many that may be open.</p>}
                <h2>Area</h2>
                <div className="chips">{AREAS.map((a) => <Chip key={a} on={f.areas.includes(a)} onClick={() => toggle('areas', a)}>{a}</Chip>)}</div>
                <h2>Food</h2>
                <div className="chips">{FOODS.map((a) => <Chip key={a} on={f.foods.includes(a)} onClick={() => toggle('foods', a)}>{a}</Chip>)}</div>
              </div>
            </div>
          </section>

          <div className="results-bar">
            <p role="status"><strong><Count value={result.places.length} /></strong> {showing ? 'places shared with you' : f.saved ? 'on your shortlist' : result.places.length === 1 ? 'place' : 'places'}</p>
            {!showing && <label className="sort"><span className="sr">Sort by</span>
              <select value={f.sort} onChange={(e) => set({ sort: e.target.value as Filters['sort'] })}>
                <option value="best">Best known</option><option value="near">Nearest</option><option value="cheap">Cheapest</option>
              </select><ChevronDown size={15} aria-hidden /></label>}
            <button type="button" className="decide" onClick={decide} disabled={!result.places.length || !!spin}><Dices size={19} aria-hidden /> Decide for us</button>
          </div>

          {showing && <div className="note-row">
            <button type="button" className="btn" onClick={() => { setSaved(new Set([...saved, ...shared.filter((id) => byId.has(id))])); setShared([]); set({ ...DEFAULTS, saved: true }); say('Added to your shortlist') }}><Heart size={16} aria-hidden /> Save all</button>
            <button type="button" className="btn" onClick={() => setShared([])}>See every place</button>
          </div>}
          {f.saved && !showing && saved.size > 0 && <div className="note-row">
            <button type="button" className="btn" onClick={() => copy(linkTo(toParams(DEFAULTS, undefined, [...saved].slice(0, 60))), 'Shortlist link copied')}><Share2 size={16} aria-hidden /> Copy shortlist link</button>
          </div>}
          {(result.hiddenUnpriced > 0 || f.unpriced) && !showing && (
            <p className="note"><Info size={16} aria-hidden /><span>
              {f.unpriced ? 'Including places with no listed price.' : `${result.hiddenUnpriced.toLocaleString('en-IN')} more fit, but have no listed price.`}{' '}
              <button type="button" onClick={() => set({ unpriced: !f.unpriced })}>{f.unpriced ? 'Hide them' : 'Show them'}</button></span></p>
          )}

          {failed ? <Empty title="The places did not load" action="Try again" onAction={loadPlaces}>Check your connection.</Empty>
            : !data ? <ul className="list" aria-label="Loading places">{Array.from({ length: 6 }, (_, i) => <li key={i} className="bone" />)}</ul>
            : result.places.length === 0
              ? f.saved && !saved.size
                ? <Empty title="Your shortlist is empty" action="See every place" onAction={() => set({ saved: false })}>Tap the heart on any place to keep it here, then share the list with your team.</Empty>
                : <Empty title="Nothing fits all of that" action="Clear filters" onAction={() => setF({ ...DEFAULTS, sort: f.sort })}>Try a bigger budget, a wider distance or fewer filters.</Empty>
              : <List places={result.places} picked={picked} hover={hover} saved={saved} people={isTeam(f) ? people : 0} onHover={setHover} onPick={choose} onSave={toggleSave} />}

          {data && <footer>
            <p>Places from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>, as of {new Date(data.osmBase).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}. Prices are half of the cost for two shown on listing sites, so treat them as a guide.</p>
          </footer>}
        </div>
      </aside>

      {place && <Detail key={place.id} place={place} won={won === place.id} saved={saved.has(place.id)} people={people} setPeople={setPeople} onSave={() => toggleSave(place)} onCopy={() => copyPlace(place)} onClose={() => choose(undefined)} onAgain={decide} />}

      <div className="views" role="group" aria-label="Map view">
        <span className="views-thumb" aria-hidden style={{ transform: `translateX(${VIEWS.findIndex((v) => v.id === view) * 100}%)` }} />
        {VIEWS.map(({ id, label, Icon }) => <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}><Icon size={17} aria-hidden />{label}</button>)}
      </div>

      <div className="controls">
        <button type="button" className="ctl zoomer" aria-label="Zoom in" onClick={() => map.current?.zoom(1)}><Plus size={20} aria-hidden /></button>
        <button type="button" className="ctl zoomer" aria-label="Zoom out" onClick={() => map.current?.zoom(-1)}><Minus size={20} aria-hidden /></button>
        <button type="button" className="ctl" aria-label="Tilt the map" title="Tilt the map" aria-pressed={tilted} onClick={() => { map.current?.tilt(!tilted); setTilted(!tilted) }}><Box size={20} aria-hidden /></button>
        <button type="button" className="ctl" aria-label="Go to the office" title="Go to the office" onClick={() => map.current?.toOffice()}><Building2 size={20} aria-hidden /></button>
        <button type="button" className="ctl" aria-label="Show where I am" title="Show where I am" onClick={locate}><LocateFixed size={20} aria-hidden /></button>
      </div>

      {spin && <div className="spin" role="status" aria-label="Choosing a place">
        <div className="sign spin-sign" style={{ '--paint': KINDS[spin.place.kind].color } as React.CSSProperties}>
          <strong key={spin.n}>{spin.place.name}</strong><span>{spin.place.area}, {distanceText(spin.place.km)}</span>
        </div>
      </div>}

      {mapError && <p className="map-error" role="alert"><TriangleAlert size={17} aria-hidden /> {mapError}</p>}
      <div className="toasts" aria-live="polite">{toast && <p key={toast.n} className="toast"><Check size={16} strokeWidth={3} aria-hidden /> {toast.text}</p>}</div>
    </div>
  )
}

function Empty({ title, action, onAction, children }: { title: string; action: string; onAction: () => void; children: string }) {
  return <div className="empty"><span className="empty-plate" aria-hidden /><h2>{title}</h2><p>{children}</p><button type="button" className="btn solid" onClick={onAction}>{action}</button></div>
}

const PAGE = 40
function List({ places, picked, hover, saved, people, onHover, onPick, onSave }: { places: Place[]; picked?: string; hover?: string; saved: Set<string>; people: number; onHover: (id?: string) => void; onPick: (id: string) => void; onSave: (p: Place) => void }) {
  const [shown, setShown] = useState(PAGE)
  const end = useRef<HTMLLIElement>(null)
  useEffect(() => setShown(PAGE), [places])
  useEffect(() => {
    if (!end.current) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setShown((n) => n + PAGE), { rootMargin: '600px' })
    io.observe(end.current)
    return () => io.disconnect()
  }, [shown, places])
  return (
    <ul className="list">
      {places.slice(0, shown).map((p) => {
        const Icon = KIND_ICON[p.kind]
        const pp = perHead(p)
        return (
          <li key={p.id} className="row" data-on={p.id === picked} data-hover={p.id === hover} onMouseEnter={() => onHover(p.id)} onMouseLeave={() => onHover(undefined)}>
            <button type="button" className="row-main" onClick={() => onPick(p.id)} aria-current={p.id === picked || undefined}>
              <span className="tile" style={{ '--paint': KINDS[p.kind].color } as React.CSSProperties}><Icon size={19} aria-hidden /></span>
              <span className="row-text">
                <span className="row-name">{p.name}{p.veg && <Leaf size={14} className="veg" aria-label="Pure veg" />}</span>
                <span className="row-meta">{p.area}, {distanceText(p.km)}</span>
                {p.known && <span className="row-known">{p.known}</span>}
              </span>
              <span className="row-price">{pp ? <><b>{rupees(people ? pp * people : pp)}</b><small>{people ? `for ${people}` : 'a head'}</small></> : null}</span>
            </button>
            <Heartbeat on={saved.has(p.id)} name={p.name} onClick={() => onSave(p)} />
          </li>
        )
      })}
      {shown < places.length && <li ref={end} className="bone" aria-hidden />}
    </ul>
  )
}

function Detail({ place: p, won, saved, people, setPeople, onSave, onCopy, onClose, onAgain }: { place: Place; won: boolean; saved: boolean; people: number; setPeople: (n: number) => void; onSave: () => void; onCopy: () => Promise<boolean>; onClose: () => void; onAgain: () => void }) {
  const [copied, setCopied] = useState(false)
  const card = useRef<HTMLElement>(null)
  const burst = useRef<HTMLDivElement>(null)
  const pp = perHead(p)
  const hours = openState(p)
  const source = p.src ? new URL(p.src).hostname.replace(/^www\./, '') : undefined
  const swipe = useDismiss(card, onClose)

  useEffect(() => {
    const el = burst.current
    if (!won || !el || reduced()) return
    const colors = ['#ffb81c', '#ffffff', '#e5484d', '#5a9e3a', '#1f5eff']
    for (let i = 0; i < 26; i++) {
      const bit = document.createElement('i')
      bit.style.background = colors[i % colors.length]
      el.append(bit)
      const a = (i / 26) * Math.PI * 2
      const far = 70 + Math.random() * 110
      bit.animate([
        { transform: 'translate(0,0) rotate(0)', opacity: 1 },
        { transform: `translate(${Math.cos(a) * far}px, ${Math.sin(a) * far * 0.7 - 30}px) rotate(${200 + i * 20}deg)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${Math.cos(a) * far * 1.15}px, ${Math.sin(a) * far * 0.7 + 90}px) rotate(${420 + i * 30}deg)`, opacity: 0 },
      ], { duration: 1100 + Math.random() * 400, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'forwards' }).onfinish = () => bit.remove()
    }
    return () => el.replaceChildren()
  }, [won])

  return (
    <article ref={card} className="detail" aria-label={p.name}>
      <div className="sign" style={{ '--paint': KINDS[p.kind].color } as React.CSSProperties} {...swipe}>
        <span className="grab" aria-hidden />
        <div ref={burst} className="burst" aria-hidden />
        <button type="button" className="sign-close" aria-label="Close" onClick={onClose}><X size={19} aria-hidden /></button>
        {p.kn && p.kn !== p.name && <span className="sign-kn" lang="kn">{p.kn}</span>}
        <h2>{p.name}</h2>
        <span className="sign-kind">{KINDS[p.kind].label} in {p.area}</span>
      </div>
      <div className="detail-body">
        {won && <div className="won"><strong>That settles it.</strong><button type="button" className="btn" onClick={onAgain}><Dices size={16} aria-hidden /> Spin again</button></div>}
        {pp ? (
          <div className="bill">
            <div><b>{rupees(pp)}</b> a head</div>
            <Stepper value={people} min={1} max={60} onChange={setPeople} label="People" />
            <div className="bill-total">{people === 1 ? 'Just you' : `For ${people}`}<b><Count value={pp * people} format={rupees} /></b></div>
          </div>
        ) : <p className="bill-none">No listed price. The Google Maps reviews usually show a menu.</p>}
        {p.check && <p className="warn"><TriangleAlert size={17} aria-hidden /> One listing site marks this place as closed. Call or check Google Maps before you go.</p>}
        <ul className="facts">
          <li><Footprints size={18} aria-hidden /><span>{distanceText(p.km)} from the office{p.km <= 2 && `, about ${walkMinutes(p.km)} min on foot`}</span></li>
          {hours && <li data-open={hours.open}><Clock size={18} aria-hidden /><span>{hours.text}</span></li>}
          {p.known && <li><Star size={18} aria-hidden /><span>{p.known}</span></li>}
          {p.veg && <li><Leaf size={18} aria-hidden /><span>Pure veg</span></li>}
          {p.team && <li><Users size={18} aria-hidden /><span>The format suits a group. Call to confirm a table</span></li>}
          {p.street && <li><MapPin size={18} aria-hidden /><span>{p.street}</span></li>}
        </ul>
        <div className="actions">
          <a className="btn solid" href={directionsUrl(p)} target="_blank" rel="noreferrer"><Navigation size={17} aria-hidden /> Directions</a>
          <a className="btn" href={reviewsUrl(p)} target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden /> Reviews</a>
          <button type="button" className="btn save" aria-pressed={saved} onClick={onSave}><Heart size={16} aria-hidden /> {saved ? 'Saved' : 'Save'}</button>
          <button type="button" className="btn" onClick={async () => { if (await onCopy()) { setCopied(true); setTimeout(() => setCopied(false), 1800) } }}>{copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />} {copied ? 'Copied' : 'Copy for Slack'}</button>
          {p.phone && <a className="btn" href={`tel:${p.phone.split(/[;,]/)[0].replace(/[^+\d]/g, '')}`}><Phone size={16} aria-hidden /> Call</a>}
          {p.web && <a className="btn" href={p.web} target="_blank" rel="noreferrer"><Globe size={16} aria-hidden /> Website</a>}
        </div>
        {source && <p className="fine">Listed at {rupees(p.two!)} for two on <a href={p.src} target="_blank" rel="noreferrer">{source}</a>{p.from ? `, for the ${p.from} outlet` : ''}. Prices may have changed.</p>}
      </div>
    </article>
  )
}

/** Phone bottom sheet: follows the finger, then settles on the nearest of three heights, or the way it was flicked. */
function useSheet(el: React.RefObject<HTMLElement | null>, snap: 'low' | 'mid' | 'high', setSnap: (s: 'low' | 'mid' | 'high') => void) {
  const g = useRef<{ id: number; y: number; from: number; t: number; moved: boolean }>(null)
  const order = ['high', 'mid', 'low'] as const
  const offset = (s: typeof snap) => { const h = el.current!.offsetHeight; return s === 'high' ? 0 : s === 'mid' ? h - innerHeight * 0.5 : h - 176 }
  return {
    onPointerDown: (e: React.PointerEvent) => {
      if (!phone() || g.current || (e.target as Element).closest('button,input')) return
      g.current = { id: e.pointerId, y: e.clientY, from: offset(snap), t: e.timeStamp, moved: false }
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    onPointerMove: (e: React.PointerEvent) => {
      const s = g.current
      if (!s || s.id !== e.pointerId) return
      const y = s.from + e.clientY - s.y
      if (Math.abs(e.clientY - s.y) > 4) s.moved = true
      el.current!.style.transition = 'none'
      el.current!.style.transform = `translateY(${y < 0 ? y / 4 : y}px)`
    },
    onPointerUp: (e: React.PointerEvent) => {
      const s = g.current
      if (!s || s.id !== e.pointerId) return
      g.current = null
      const dy = e.clientY - s.y
      const speed = dy / Math.max(1, e.timeStamp - s.t)
      const y = s.from + dy
      const i = order.indexOf(snap)
      const next = !s.moved ? (snap === 'high' ? 'mid' : 'high')
        : Math.abs(speed) > 0.4 ? order[Math.min(2, Math.max(0, i + Math.sign(speed)))]
        : [...order].sort((a, b) => Math.abs(offset(a) - y) - Math.abs(offset(b) - y))[0]
      el.current!.style.transition = ''
      el.current!.style.transform = ''
      setSnap(next)
    },
    onPointerCancel: () => { g.current = null; if (el.current) { el.current.style.transition = ''; el.current.style.transform = '' } },
  }
}

function useDismiss(el: React.RefObject<HTMLElement | null>, close: () => void) {
  const g = useRef<{ id: number; y: number; t: number }>(null)
  const reset = () => { if (el.current) { el.current.style.transition = ''; el.current.style.transform = '' } }
  return {
    onPointerDown: (e: React.PointerEvent) => {
      if (!phone() || g.current || (e.target as Element).closest('button')) return
      g.current = { id: e.pointerId, y: e.clientY, t: e.timeStamp }
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (g.current?.id !== e.pointerId) return
      const dy = e.clientY - g.current.y
      el.current!.style.transition = 'none'
      el.current!.style.transform = `translateY(${dy < 0 ? dy / 5 : dy}px)`
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (g.current?.id !== e.pointerId) return
      const dy = e.clientY - g.current.y
      const speed = dy / Math.max(1, e.timeStamp - g.current.t)
      g.current = null
      if (dy > 110 || (dy > 20 && speed > 0.4)) close()
      else reset()
    },
    onPointerCancel: () => { g.current = null; reset() },
  }
}

