import { Box, Building2, Check, ChevronDown, Clock, Copy, Dices, ExternalLink, Footprints, Globe, Heart, Info, Layers, LocateFixed, Map as MapIcon, MapPin, Minus, Moon, Navigation, Phone, Plus, Satellite, Search, Share2, SlidersHorizontal, Sparkles, Star, TriangleAlert, UtensilsCrossed, Wine, X } from 'lucide-react'
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { CHEAP, DEFAULTS, KINDS, MAX_BUDGET, OCCASIONS, applied, directionsUrl, distanceText, fromParams, openState, perHead, reviewsUrl, rupees, search, toParams, understand, walkMinutes, wayOut, type Filters, type Place } from './lib'
import { FilterPanel, type Facet } from './filters'
import { FoodMap, type View } from './map'
import { Count, DietMark, Heartbeat, KIND_ICON, OCCASION_ICON, Stepper, reduced } from './ui'
import { phone, useDismiss, useSheet, type Snap } from './sheet'

const start = fromParams(location.hash.slice(1))
const read = <T,>(key: string, fallback: T): T => {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback } catch { return fallback }
}
const write = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* private mode */ } }
const isTeam = (f: Filters) => f.occasion === 'lunch' || f.occasion === 'dinner'
const VIEWS: { id: View; label: string; Icon: typeof MapIcon }[] = [
  { id: 'map', label: 'Map', Icon: MapIcon }, { id: 'satellite', label: 'Satellite', Icon: Satellite }, { id: 'night', label: 'Night', Icon: Moon },
]

export function App() {
  const [data, setData] = useState<{ checked: string; places: Place[] }>()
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
  const [facet, setFacet] = useState<Facet>()
  const [layers, setLayers] = useState(false)
  const [snap, setSnap] = useState<Snap>('mid')

  const box = useRef<HTMLDivElement>(null)
  const map = useRef<FoodMap>(null)
  const panel = useRef<HTMLElement>(null)
  const query = useRef<HTMLInputElement>(null)
  const spinning = useRef(0)
  const facetOpen = useRef(false)
  facetOpen.current = !!facet

  const set = useCallback((patch: Partial<Filters>) => {
    if (!('sort' in patch)) { setPicked(undefined); setWon(undefined) }
    setF((x) => ({ ...x, ...patch }))
  }, [])
  const say = useCallback((text: string) => setToast((t) => ({ text, n: (t?.n ?? 0) + 1 })), [])
  const byId = useMemo(() => new Map(data?.places.map((p) => [p.id, p])), [data])
  const later = useDeferredValue(f)
  const showing = shared.length > 0
  const result = useMemo(() => {
    if (!data) return []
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
  const choose = useCallback((id?: string) => { stopSpin(); if (id) setFacet(undefined); setWon(undefined); setPicked(id) }, [stopSpin])

  // The map lives outside React. It is created once and told about changes.
  useEffect(() => {
    const m = new FoodMap(box.current!, view, {
      onPick: (id) => choose(id), onHover: setHover, onEmpty: () => choose(undefined), onError: setMapError,
    })
    map.current = m
    m.padding = phone() ? { top: 20, right: 0, bottom: innerHeight * 0.54, left: 0 } : { top: 0, right: 0, bottom: 0, left: 420 }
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
  useEffect(() => { map.current?.setPlaces(result) }, [result])
  useEffect(() => { map.current?.setRing(f.km) }, [f.km])
  // A new kind of search moves the map to its results, once typing has paused.
  const what = [f.q, f.occasion, f.diet, f.drinks, f.cuisines, f.areas, f.vibes, f.rating, f.saved, shared].join('~')
  const framed = useRef(start.list.length ? '' : what)
  useEffect(() => {
    if (!data || framed.current === what) return
    const t = setTimeout(() => {
      framed.current = what
      if (f.q || f.occasion !== 'all' || applied(f).length || f.saved || showing) map.current?.frame(result)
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
      ? { top: 20, right: 0, bottom: place ? innerHeight * 0.55 : snap === 'low' ? 132 : innerHeight * 0.54, left: 0 }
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
      if (e.key === 'Escape') { if (typing) (e.target as HTMLElement).blur(); else if (facetOpen.current) setFacet(undefined); else choose(undefined) }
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
      [p.rating && `Rated ${p.rating}`, pp && `about ${rupees(pp)} a head`, `${distanceText(p.km)} from the office`].filter(Boolean).join(', '),
      p.why, `Directions: ${directionsUrl(p)}`, `On the food map: ${linkTo(toParams(DEFAULTS, p.id))}`,
    ].filter(Boolean).join('\n'), 'Copied. Paste it in Slack')
  }

  // "Decide for us": names flick past, slowing down, until one sign is left hanging.
  const decide = () => {
    stopSpin()
    setPicked(undefined)
    setWon(undefined)
    const open = result.filter((p) => !p.check)
    const pool = open.length ? open : result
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

  const pickOccasion = (occasion: Filters['occasion']) => {
    setShared([])
    // Cheap & good sets the slider, and moving on puts it back unless they have changed it.
    const budget = occasion === 'cheap' ? Math.min(f.budget, CHEAP) : f.occasion === 'cheap' && f.budget === CHEAP ? MAX_BUDGET : f.budget
    set({ occasion, budget, saved: false })
  }
  // Places can leave the list later, so count only saved ones that are still on it.
  const kept = data ? data.places.filter((p) => saved.has(p.id)).length : saved.size
  const openFacet = (x: Facet) => { setPicked(undefined); setShared([]); setFacet(facet === x ? undefined : x) }
  const now = OCCASIONS.find((o) => o.id === f.occasion)!
  const on = applied(f)
  const onFor = (key: string) => on.find((x) => x.key === key)
  const heard = useMemo(() => understand(later.q).labels, [later.q])
  const drag = useSheet(panel, snap, setSnap)
  const PILLS: { id: Facet; label: string; Icon?: typeof MapIcon }[] = [
    { id: 'diet', label: 'Veg / non-veg' }, { id: 'cuisines', label: 'Cuisine', Icon: UtensilsCrossed }, { id: 'drinks', label: 'Drinks', Icon: Wine },
    { id: 'budget', label: 'Budget' }, { id: 'rating', label: 'Rating', Icon: Star }, { id: 'km', label: 'Distance', Icon: Footprints },
  ]
  const others = on.filter((x) => !PILLS.some((p) => p.id === x.key)).length

  return (
    <div className="app" data-detail={!!place} data-snap={snap}>
      <div ref={box} className="map" role="region" aria-label="Map of places to eat and drink near the office" />

      <aside ref={panel} className="panel" aria-label="Find a place">
        <header className="board" {...drag}>
          <span className="grab" aria-hidden />
          <div className="board-top">
            <div>
              <h1><span lang="kn">ಊಟ ಆಯ್ತಾ?</span></h1>
              <p>Oota aytha? Good food near the office.</p>
            </div>
            <button type="button" className="board-saved" aria-pressed={f.saved} onClick={() => { setShared([]); setFacet(undefined); set({ ...DEFAULTS, saved: !f.saved }) }} aria-label={`Shortlist, ${kept} saved`}>
              <Heart size={18} aria-hidden /><span key={kept} className="bump">{kept}</span>
            </button>
          </div>
          <div className="search">
            <Search size={18} aria-hidden />
            <input ref={query} type="search" enterKeyHint="search" autoComplete="off" placeholder="Try “pure veg under 300”" aria-label="Search by dish, cuisine, price or name" value={f.q}
              onFocus={() => phone() && setSnap('high')} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} onChange={(e) => { setShared([]); set({ q: e.target.value }) }} />
            {f.q ? <button type="button" aria-label="Clear search" onClick={() => { set({ q: '' }); query.current?.focus() }}><X size={17} aria-hidden /></button> : <kbd>/</kbd>}
          </div>
        </header>

        <div className="scroll">
          {heard.length > 0 && <p className="heard"><Sparkles size={16} aria-hidden /><span>Looking for {heard.map((x) => <b key={x}>{x}</b>)}</span></p>}
          <div className="moods" role="group" aria-label="What is the plan?">
            {OCCASIONS.map((o) => {
              const Icon = OCCASION_ICON[o.id]
              return (
                <button key={o.id} type="button" className="mood" aria-pressed={f.occasion === o.id} onClick={(e) => { pickOccasion(o.id); e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }) }}>
                  <span className="mood-plate"><Icon size={22} aria-hidden /></span>{o.label}
                </button>
              )
            })}
          </div>
          <p className="hint">{now.hint}</p>
          {isTeam(f) && (
            <div className="team"><span>People coming</span><Stepper value={people} min={1} max={60} onChange={setPeople} label="People coming" /></div>
          )}

          <div className="stick">
            <div className="pills" role="group" aria-label="Filters">
              <button type="button" className="pill all" aria-expanded={facet === 'all'} data-on={others > 0} onClick={() => openFacet('all')}>
                <SlidersHorizontal size={16} aria-hidden /> Filters{on.length > 0 && <span className="badge">{on.length}</span>}
              </button>
              {PILLS.map(({ id, label, Icon }) => {
                const x = onFor(id)
                return (
                  <span key={id} className="pill-wrap" data-on={!!x}>
                    <button type="button" className="pill" aria-expanded={facet === id} onClick={() => openFacet(id)}>
                      {id === 'diet' ? <DietMark diet={f.diet === 'both' ? 'both' : 'veg'} label={false} /> : Icon && <Icon size={15} aria-hidden />}
                      {x?.label ?? label}
                    </button>
                    {x && <button type="button" className="pill-x" aria-label={`Remove ${x.label}`} onClick={() => set(x.clear)}><X size={15} aria-hidden /></button>}
                  </span>
                )
              })}
            </div>
            <div className="results-bar">
              <p role="status"><strong><Count value={result.length} /></strong> {showing ? 'shared with you' : f.saved ? 'on your shortlist' : result.length === 1 ? 'place' : 'places'}</p>
              {on.length > 0 && !showing && <button type="button" className="clear" onClick={() => setF({ ...DEFAULTS, occasion: f.occasion === 'cheap' ? 'all' : f.occasion, q: f.q, sort: f.sort })}>Clear filters</button>}
              {!showing && <label className="sort"><span className="sr">Sort by</span>
                <select value={f.sort} onChange={(e) => set({ sort: e.target.value as Filters['sort'] })}>
                  <option value="best">Top rated</option><option value="near">Nearest</option><option value="cheap">Cheapest</option>
                </select><ChevronDown size={15} aria-hidden /></label>}
            </div>
          </div>

          {showing && <div className="note-row">
            <button type="button" className="btn" onClick={() => { setSaved(new Set([...saved, ...shared.filter((id) => byId.has(id))])); setShared([]); set({ ...DEFAULTS, saved: true }); say('Added to your shortlist') }}><Heart size={16} aria-hidden /> Save all</button>
            <button type="button" className="btn" onClick={() => setShared([])}>See every place</button>
          </div>}
          {f.saved && !showing && kept > 0 && <div className="note-row">
            <button type="button" className="btn" onClick={() => copy(linkTo(toParams(DEFAULTS, undefined, [...saved].slice(0, 60))), 'Shortlist link copied')}><Share2 size={16} aria-hidden /> Copy shortlist link</button>
          </div>}
          {failed ? <Empty title="The places did not load" action="Try again" onAction={loadPlaces}>Check your connection.</Empty>
            : !data ? <ul className="list" aria-label="Loading places">{Array.from({ length: 6 }, (_, i) => <li key={i} className="bone" />)}</ul>
            : result.length === 0
              ? f.saved && !kept
                ? <Empty title="Your shortlist is empty" action="See every place" onAction={() => set({ saved: false })}>Tap the heart on any place to keep it here, then share the list with your team.</Empty>
                : <NoMatch options={wayOut(data.places, f, saved)} onPick={(clear) => setF({ ...f, ...clear })} onReset={() => setF({ ...DEFAULTS, sort: f.sort })} />
              : <List places={result} picked={picked} hover={hover} saved={saved} people={isTeam(f) ? people : 0} onHover={setHover} onPick={choose} onSave={toggleSave} />}

          {data && <footer>
            <p>{data.places.length} places picked on ratings and local write-ups, checked in {new Date(data.checked).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}. Prices are half of the listed cost for two, so treat them as a guide. Map data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>.</p>
          </footer>}
        </div>
      </aside>

      {data && <FilterPanel facet={facet} f={f} all={data.places} saved={saved} count={result.length} set={set} onClose={() => setFacet(undefined)} onClear={() => set({ ...DEFAULTS, occasion: f.occasion, q: f.q, sort: f.sort, saved: f.saved })} />}
      {!place && !facet && <button type="button" className="decide" onClick={decide} disabled={!result.length || !!spin}><Dices size={20} aria-hidden /> Decide for us</button>}

      {place && <Detail key={place.id} place={place} won={won === place.id} saved={saved.has(place.id)} people={people} setPeople={setPeople} onSave={() => toggleSave(place)} onCopy={() => copyPlace(place)} onClose={() => choose(undefined)} onAgain={decide} />}

      <div className="views" role="group" aria-label="Map view" data-open={layers}>
        <span className="views-thumb" aria-hidden style={{ transform: `translateX(${VIEWS.findIndex((v) => v.id === view) * 100}%)` }} />
        {VIEWS.map(({ id, label, Icon }) => <button key={id} type="button" aria-pressed={view === id} onClick={() => { setView(id); setLayers(false) }}><Icon size={17} aria-hidden />{label}</button>)}
      </div>

      <div className="controls">
        <button type="button" className="ctl layers" aria-label="Map view" aria-expanded={layers} onClick={() => setLayers(!layers)}><Layers size={20} aria-hidden /></button>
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

function NoMatch({ options, onPick, onReset }: { options: ReturnType<typeof wayOut>; onPick: (c: Partial<Filters>) => void; onReset: () => void }) {
  return (
    <div className="empty"><span className="empty-plate" aria-hidden /><h2>Nothing fits all of that</h2>
      {options.length ? <><p>Drop one of these and you have somewhere to go.</p>
        <div className="ways">{options.map((o) => <button key={o.key} type="button" className="btn" onClick={() => onPick(o.clear)}><X size={15} aria-hidden /> {o.label}<small>{o.n} {o.n === 1 ? 'place' : 'places'}</small></button>)}</div></>
        : <><p>Start again with a clean plate.</p><button type="button" className="btn solid" onClick={onReset}>Clear everything</button></>}
    </div>
  )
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
                <span className="row-name">{p.name}</span>
                <span className="row-meta">
                  {p.rating && <span className="rate"><Star size={13} aria-hidden /><span className="sr">Rated </span>{p.rating.toFixed(1)}</span>}
                  {p.diet && <DietMark diet={p.diet} />}
                  {p.alcohol && <Wine size={15} aria-label="Serves alcohol" />}
                  <span>{p.area}, {distanceText(p.km)}</span>
                </span>
                <span className="row-known">{p.cuisines.slice(0, 3).join(', ')}</span>
                {p.why && <span className="row-why">{p.why}</span>}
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
        <span className="sign-kind">{p.cuisines.slice(0, 3).join(', ') || KINDS[p.kind].label} in {p.area}</span>
      </div>
      <div className="detail-body">
        {won && <div className="won"><strong>That settles it.</strong><button type="button" className="btn" onClick={onAgain}><Dices size={16} aria-hidden /> Spin again</button></div>}
        {(p.rating || p.diet || p.alcohol !== undefined) && <div className="marks">
          {p.rating && <span><Star size={17} className="gold" aria-hidden /><b>{p.rating.toFixed(1)}</b>{p.votes ? ` from ${p.votes.toLocaleString('en-IN')}` : ''}</span>}
          {p.diet && <span><DietMark diet={p.diet} label={false} />{p.diet === 'veg' ? 'Pure veg' : 'Veg and non-veg'}</span>}
          {p.alcohol !== undefined && <span><Wine size={17} aria-hidden />{p.alcohol ? 'Serves alcohol' : 'No alcohol'}</span>}
        </div>}
        {p.why && <p className="why">{p.why}</p>}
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
          {p.order.length > 0 && <li><UtensilsCrossed size={18} aria-hidden /><span>Order the {p.order.join(', ')}</span></li>}
          {p.vibes.length > 0 && <li><Info size={18} aria-hidden /><span>{p.vibes.join(', ')}</span></li>}
          {(p.street || p.approx) && <li><MapPin size={18} aria-hidden /><span>{p.street}{p.approx && ' (the pin is approximate, so follow Directions)'}</span></li>}
        </ul>
        <div className="actions">
          <a className="btn solid" href={directionsUrl(p)} target="_blank" rel="noreferrer"><Navigation size={17} aria-hidden /> Directions</a>
          <a className="btn" href={reviewsUrl(p)} target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden /> Reviews</a>
          <button type="button" className="btn save" aria-pressed={saved} onClick={onSave}><Heart size={16} aria-hidden /> {saved ? 'Saved' : 'Save'}</button>
          <button type="button" className="btn" onClick={async () => { if (await onCopy()) { setCopied(true); setTimeout(() => setCopied(false), 1800) } }}>{copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />} {copied ? 'Copied' : 'Copy for Slack'}</button>
          {p.phone && <a className="btn" href={`tel:${p.phone.split(/[;,]/)[0].replace(/[^+\d]/g, '')}`}><Phone size={16} aria-hidden /> Call</a>}
          {p.web && <a className="btn" href={p.web} target="_blank" rel="noreferrer"><Globe size={16} aria-hidden /> Website</a>}
        </div>
        {(source || p.ratingSrc) && <p className="fine">
          {source && <>Listed at {rupees(p.two!)} for two on <a href={p.src} target="_blank" rel="noreferrer">{source}</a>. </>}
          {p.ratingSrc && <>Rating from <a href={p.ratingSrc} target="_blank" rel="noreferrer">{new URL(p.ratingSrc).hostname.replace(/^www\./, '')}</a>. </>}
          {source && p.ratingSrc ? 'Both may' : 'It may'} have changed since.</p>}
      </div>
    </article>
  )
}
