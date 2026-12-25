import { Box, Building2, Check, Layers, LocateFixed, Map as MapIcon, Minus, Moon, Navigation, Plus, Satellite, Search, TriangleAlert, X } from 'lucide-react'
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { CHEAP, DEFAULTS, EDITOR, KINDS, MAX_BUDGET, OCCASIONS, applied, directionsUrl, distanceText, fromParams, openState, perHead, reviewsUrl, rupees, search, toParams, understand, walkMinutes, wayOut, type Filters, type Place } from './lib'
import { Finder } from './finder'
import { FilterPanel, type Facet } from './filters'
import type { FoodMap, View } from './map'
import { Logo } from './logo'
import { Count, DietMark, Photo, SortMenu, Stepper, reduced } from './ui'
import { phone, useDismiss, useSheet, type Snap } from './sheet'

/** Set while the list is being written into the page at build time, where there is no browser. */
const SSR = import.meta.env.SSR
export interface Data { checked: string; places: Place[] }
export const fetchPlaces = (): Promise<Data> => fetch(`./places.json?v=${__PLACES__}`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() })

const start = fromParams(SSR ? '' : location.hash.slice(1))
const read = <T,>(key: string, fallback: T): T => {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback } catch { return fallback }
}
const write = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* private mode */ } }
const isTeam = (f: Filters) => f.occasion === 'lunch' || f.occasion === 'dinner'
const VIEWS: { id: View; label: string; Icon: typeof MapIcon }[] = [
  { id: 'map', label: 'Map', Icon: MapIcon }, { id: 'satellite', label: 'Satellite', Icon: Satellite }, { id: 'night', label: 'Night', Icon: Moon },
]

/** Whether this visit opens on exactly the page the build wrote, so React can take it over as it is. */
export const opensAsBuilt = () => !toParams(start.filters, start.place) && read<View>('hunt.map', 'map') === 'map'

export function App({ initial, built = false }: { initial?: Data; built?: boolean }) {
  // The panels are not in the built page. They join right after React has taken it over.
  const [panels, setPanels] = useState(!built)
  useEffect(() => setPanels(true), [])
  const [data, setData] = useState(initial)
  const [failed, setFailed] = useState(!initial)
  const [f, setF] = useState<Filters>(start.filters)
  const [people, setPeople] = useState(() => Math.min(60, Math.max(1, read('hunt.people', 6))))
  const [view, setView] = useState<View>(() => read<View>('hunt.map', 'map'))
  const [tilted, setTilted] = useState(false)
  const [picked, setPicked] = useState(start.place)
  const [hover, setHover] = useState<string>()
  const [finding, setFinding] = useState(false)
  const [toast, setToast] = useState<{ text: string; n: number }>()
  const [mapError, setMapError] = useState<string>()
  const [facet, setFacet] = useState<Facet>()
  const [layers, setLayers] = useState(false)
  const [snap, setSnap] = useState<Snap>('mid')

  const box = useRef<HTMLDivElement>(null)
  const map = useRef<FoodMap>(null)
  const [mapUp, setMapUp] = useState(false)
  const viewNow = useRef(view)
  viewNow.current = view
  const panel = useRef<HTMLElement>(null)
  const query = useRef<HTMLInputElement>(null)
  const facetOpen = useRef(false)
  facetOpen.current = !!facet
  const findingOpen = useRef(false)
  findingOpen.current = finding

  const set = useCallback((patch: Partial<Filters>) => {
    if (!('sort' in patch)) setPicked(undefined)
    setF((x) => ({ ...x, ...patch }))
  }, [])
  const say = useCallback((text: string) => setToast((t) => ({ text, n: (t?.n ?? 0) + 1 })), [])
  const byId = useMemo(() => new Map(data?.places.map((p) => [p.id, p])), [data])
  const later = useDeferredValue(f)
  const result = useMemo(() => (data ? search(data.places, later) : []), [data, later])
  const place = picked ? byId.get(picked) : undefined

  const loadPlaces = () => { setFailed(false); fetchPlaces().then(setData).catch(() => setFailed(true)) }

  const choose = useCallback((id?: string) => { if (id) { setFacet(undefined); setFinding(false) } setPicked(id) }, [])

  // The map lives outside React. It is created once and told about changes.
  // Its code is most of the site's weight, so it loads after the list is on screen.
  useEffect(() => {
    let gone = false
    let m: FoodMap | undefined
    import('./map').then(({ FoodMap }) => {
    if (gone) return
    m = new FoodMap(box.current!, viewNow.current, {
      onPick: (id) => choose(id), onHover: setHover, onEmpty: () => choose(undefined), onError: setMapError,
    })
    map.current = m
    m.padding = phone() ? { top: 20, right: 0, bottom: innerHeight * 0.54, left: 0 } : { top: 0, right: 0, bottom: 90, left: 420 }
    setMapUp(true)
    }).catch(() => { if (!gone) setMapError('The map could not load. Check your connection and refresh the page.') })
    return () => { gone = true; m?.destroy(); map.current = null; setMapUp(false) }
    // eslint-disable-next-line
  }, [])
  const firstView = useRef(true)
  useEffect(() => {
    document.documentElement.dataset.theme = view === 'night' ? 'dark' : 'light'
    if (firstView.current) { firstView.current = false; return }
    write('hunt.map', view)
    void map.current?.setView(view)
  }, [view])
  useEffect(() => { map.current?.setPlaces(result) }, [result, mapUp])
  // A new kind of search moves the map to its results, once typing has paused.
  const what = [f.q, f.occasion, f.kinds, f.diet, f.drinks, f.cuisines, f.areas, f.vibes, f.rating].join('~')
  const framed = useRef<string>(undefined)
  useEffect(() => {
    if (!data || !mapUp || framed.current === what) return
    const first = framed.current === undefined
    const t = setTimeout(() => {
      framed.current = what
      if (!first) map.current?.frame(result)
      else if (!start.place) map.current?.frame(result)
    }, first ? 0 : 320)
    return () => clearTimeout(t)
    // eslint-disable-next-line
  }, [what, data, result, mapUp])
  useEffect(() => {
    const h = hover ? byId.get(hover) : undefined
    map.current?.setFocus(place)
    map.current?.setHover(h && h.id !== picked ? h : undefined)
  }, [hover, place, picked, byId, mapUp])
  useEffect(() => {
    const m = map.current
    if (!m) return
    const wide = innerWidth >= 1100
    m.padding = phone()
      ? { top: 20, right: 0, bottom: place ? innerHeight * 0.68 : snap === 'low' ? 132 : innerHeight * 0.54, left: 0 }
      : { top: 0, right: 0, bottom: 90, left: place && wide ? 800 : 420 }
    if (place) m.flyTo(place)
    // eslint-disable-next-line
  }, [place, mapUp])

  useEffect(() => {
    const q = toParams(f, picked)
    history.replaceState(null, '', q ? `#${q}` : location.pathname + location.search)
  }, [f, picked])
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
      if (e.key === 'Escape') { if (typing) (e.target as HTMLElement).blur(); else if (findingOpen.current) setFinding(false); else if (facetOpen.current) setFacet(undefined); else choose(undefined) }
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [choose])

  const copy = async (text: string, done: string) => {
    try { await navigator.clipboard.writeText(text); say(done); return true } catch { say('Could not copy. Your browser blocked the clipboard'); return false }
  }
  const linkTo = (hash: string) => `${location.origin}${location.pathname}#${hash}`
  const copyPlace = (p: Place) => {
    const pp = perHead(p)
    return copy([
      `${p.name}, ${p.area}`,
      [p.rating && `Rated ${p.rating}`, pp && `about ${rupees(pp)} a head`, `${distanceText(p.km)} from the office`].filter(Boolean).join(', '),
      p.why, `Directions: ${directionsUrl(p)}`, `On Newton Food Hunt: ${linkTo(toParams(DEFAULTS, p.id))}`,
    ].filter(Boolean).join('\n'), 'Copied. Paste it in Slack')
  }

  const locate = () => {
    if (!navigator.geolocation) { say('This browser cannot share your location'); return }
    navigator.geolocation.getCurrentPosition(
      (at) => map.current?.showMe(at.coords.latitude, at.coords.longitude),
      () => say('Location is off. Allow it in your browser to see yourself on the map'),
    )
  }

  const pickOccasion = (occasion: Filters['occasion']) => {
    // Cheap & good sets the slider, and moving on puts it back unless they have changed it.
    const budget = occasion === 'cheap' ? Math.min(f.budget, CHEAP) : f.occasion === 'cheap' && f.budget === CHEAP ? MAX_BUDGET : f.budget
    // Every tab opens on its top rated places, whatever the last one was sorted by.
    setPicked(undefined)
    set({ occasion, budget, sort: 'best' })
  }
  const openFacet = (x: Facet) => { setPicked(undefined); setFinding(false); setFacet(facet === x ? undefined : x) }
  const now = OCCASIONS.find((o) => o.id === f.occasion)!
  const on = applied(f)
  const onFor = (key: string) => on.find((x) => x.key === key)
  const heard = useMemo(() => understand(later.q).labels, [later.q])
  const drag = useSheet(panel, snap, setSnap)
  const PILLS: { id: Facet; label: string }[] = [
    { id: 'diet', label: 'Veg' }, { id: 'cuisines', label: 'Cuisine' }, { id: 'budget', label: 'Budget' }, { id: 'areas', label: 'Area' },
  ]
  const others = on.filter((x) => x.key !== 'kinds' && !PILLS.some((p) => p.id === x.key)).length

  return (
    <div className="app" data-detail={!!place} data-snap={snap}>
      <div ref={box} className="map" role="region" aria-label="Map of places to eat and drink near the office" />

      <aside ref={panel} className="panel" aria-label="Find a place">
        <header className="board" {...drag}>
          <span className="grab" aria-hidden />
          <div className="brand"><h1><Logo /></h1><p>The food map for everyone at Newton School’s new head office</p></div>
          <div className="search">
            <Search size={18} aria-hidden />
            <input ref={query} type="search" enterKeyHint="search" autoComplete="off" placeholder="Try “pure veg under 300”" aria-label="Search by dish, cuisine, price or name" value={f.q}
              onFocus={() => phone() && setSnap('high')} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} onChange={(e) => set({ q: e.target.value })} />
            {f.q ? <button type="button" aria-label="Clear search" onClick={() => { set({ q: '' }); query.current?.focus() }}><X size={17} aria-hidden /></button> : <kbd>/</kbd>}
          </div>
        </header>

        <div className="scroll" onScroll={(e) => shrinkHeader(e.currentTarget)}>
          {heard.length > 0 && <p className="heard"><span>Looking for {heard.map((x) => <b key={x}>{x}</b>)}</span></p>}
          <div className="moods" role="group" aria-label="What is the plan?">
            {OCCASIONS.map((o) => {
              return (
                <button key={o.id} type="button" className="mood" aria-pressed={f.occasion === o.id} onClick={(e) => { pickOccasion(o.id); e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }) }}>
                  {o.label}
                </button>
              )
            })}
          </div>
          {f.occasion === 'editor' ? <EditorNote count={data?.places.filter((p) => p.editor).length} /> : f.occasion !== 'all' && <p className="hint">{now.hint}</p>}
          {isTeam(f) && (
            <div className="team"><span>People coming</span><Stepper value={people} min={1} max={60} onChange={setPeople} label="People coming" /></div>
          )}

          <div className="stick">
            <div className="kinds" role="group" aria-label="Type of place">
              {(Object.keys(KINDS) as (keyof typeof KINDS)[]).map((k) => (
                <button key={k} type="button" aria-pressed={f.kinds.includes(k)} style={{ '--paint': view === 'night' ? KINDS[k].glow : KINDS[k].color } as React.CSSProperties}
                  onClick={() => set({ kinds: f.kinds.includes(k) ? f.kinds.filter((x) => x !== k) : [...f.kinds, k] })}>{KINDS[k].many}</button>
              ))}
            </div>
            <div className="pills" role="group" aria-label="Filters">
              <button type="button" className="pill all" aria-expanded={facet === 'all'} data-on={others > 0} onClick={() => openFacet('all')}>
                Filters{on.length > 0 && <span className="badge">{on.length}</span>}
              </button>
              {PILLS.map(({ id, label }) => {
                const x = onFor(id)
                return (
                  <span key={id} className="pill-wrap" data-on={!!x}>
                    <button type="button" className="pill" aria-expanded={facet === id} onClick={() => openFacet(id)}>
                      {x?.label ?? label}
                    </button>
                    {x && <button type="button" className="pill-x" aria-label={`Remove ${x.label}`} onClick={() => set(x.clear)}><X size={15} aria-hidden /></button>}
                  </span>
                )
              })}
            </div>
            <div className="results-bar">
              <p role="status"><strong><Count value={result.length} /></strong> {result.length === 1 ? 'place' : 'places'}</p>
              {on.length > 0 && <button type="button" className="clear" onClick={() => setF({ ...DEFAULTS, occasion: f.occasion === 'cheap' ? 'all' : f.occasion, q: f.q })}>Clear filters</button>}
              <SortMenu value={f.sort} onChange={(sort) => set({ sort })} />
            </div>
          </div>

          {failed ? <Empty title="The places did not load" action="Try again" onAction={loadPlaces}>Check your connection.</Empty>
            : !data ? <ul className="list" aria-label="Loading places">{Array.from({ length: 6 }, (_, i) => <li key={i} className="bone" />)}</ul>
            : result.length === 0
              ? <NoMatch options={wayOut(data.places, f)} onPick={(clear) => setF({ ...f, ...clear })} onReset={() => setF(DEFAULTS)} />
              : f.occasion === 'editor' && f.sort === 'best'
                ? (Object.keys(EDITOR) as (keyof typeof EDITOR)[]).map((k) => ({ k, places: result.filter((p) => p.editor === k).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99)) })).filter((g) => g.places.length).map((g) => (
                  <section key={g.k} className="group"><h2>{EDITOR[g.k]}</h2><List places={g.places} picked={picked} hover={hover} people={0} own onHover={setHover} onPick={choose} /></section>))
              : <List places={result} built={built} own={f.occasion === 'editor'} picked={picked} hover={hover} people={isTeam(f) ? people : 0} onHover={setHover} onPick={choose} />}

          {data && <footer>
            <p>{data.places.length} places in Jayanagar and JP Nagar, picked on ratings and local write-ups, checked in {new Date(data.checked).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}. Prices are half of the listed cost for two, so treat them as a guide. Map data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>.</p>
          </footer>}
        </div>
      </aside>

      {data && panels && <FilterPanel facet={facet} f={f} all={data.places} count={result.length} set={set} onClose={() => setFacet(undefined)} onClear={() => set({ ...DEFAULTS, occasion: f.occasion, q: f.q })} />}
      {!place && !facet && <button type="button" className="decide" data-open={finding} aria-expanded={finding} onClick={() => setFinding(true)} disabled={!data}>Find your best pick</button>}
      {data && panels && <Finder open={finding} all={data.places} onClose={() => setFinding(false)} onPick={choose} />}

      {place && <Detail key={place.id} place={place} team={isTeam(f)} people={people} setPeople={setPeople} onCopy={() => copyPlace(place)} onClose={() => choose(undefined)} />}

      <div className="views" role="group" aria-label="Map view" data-open={layers}>
        <span className="views-thumb" aria-hidden style={{ transform: `translateX(${VIEWS.findIndex((v) => v.id === view) * 100}%)` }} />
        {VIEWS.map(({ id, label, Icon }) => <button key={id} type="button" aria-pressed={view === id} onClick={() => { setView(id); setLayers(false) }}><Icon size={17} aria-hidden />{label}</button>)}
      </div>

      <ul className="key" aria-label="What the pin colours mean">{(Object.keys(KINDS) as (keyof typeof KINDS)[]).map((k) => <li key={k} style={{ '--paint': view === 'night' ? KINDS[k].glow : KINDS[k].color } as React.CSSProperties}>{KINDS[k].many}</li>)}</ul>

      <div className="controls">
        <button type="button" className="ctl layers" aria-label="Map view" aria-expanded={layers} onClick={() => setLayers(!layers)}><Layers size={20} aria-hidden /></button>
        <button type="button" className="ctl zoomer" aria-label="Zoom in" onClick={() => map.current?.zoom(1)}><Plus size={20} aria-hidden /></button>
        <button type="button" className="ctl zoomer" aria-label="Zoom out" onClick={() => map.current?.zoom(-1)}><Minus size={20} aria-hidden /></button>
        <button type="button" className="ctl" aria-label="Tilt the map" title="Tilt the map" aria-pressed={tilted} onClick={() => { map.current?.tilt(!tilted); setTilted(!tilted) }}><Box size={20} aria-hidden /></button>
        <button type="button" className="ctl" aria-label="Go to the office" title="Go to the office" onClick={() => map.current?.toOffice()}><Building2 size={20} aria-hidden /></button>
        <button type="button" className="ctl" aria-label="Show where I am" title="Show where I am" onClick={locate}><LocateFixed size={20} aria-hidden /></button>
      </div>

      {mapError && <p className="map-error" role="alert"><TriangleAlert size={17} aria-hidden /> {mapError}</p>}
      <div className="toasts" aria-live="polite">{toast && <p key={toast.n} className="toast"><Check size={16} strokeWidth={3} aria-hidden /> {toast.text}</p>}</div>
    </div>
  )
}

/**
 * On a phone the header shrinks once the list is on the move, and comes back at the top.
 * The gap between the two limits, and leaving short lists alone, keeps it from flickering as the list gains the room.
 */
function shrinkHeader(list: HTMLElement) {
  const panel = list.parentElement!
  const small = 'compact' in panel.dataset
  if (!small && list.scrollTop > 56 && list.scrollHeight - list.clientHeight > 160) panel.dataset.compact = ''
  else if (small && list.scrollTop < 8) delete panel.dataset.compact
}

function EditorNote({ count }: { count?: number }) {
  return (
    <div className="note">
      <h2>Eat like you live here.</h2>
      <p>I’m Gaurav. I’ve lived around JP Nagar and Jayanagar for the last 2 to 3 years, and this is the list I’d hand a friend. Find your craving, go hungry, thank me later.</p>
      <p>{count} places and counting.</p>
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
function List({ places, built, picked, hover, people, own, onHover, onPick }: { places: Place[]; built?: boolean; picked?: string; hover?: string; people: number; own?: boolean; onHover: (id?: string) => void; onPick: (id: string) => void }) {
  const [shown, setShown] = useState(built ? Infinity : PAGE)
  const end = useRef<HTMLLIElement>(null)
  const first = useRef(places)
  useEffect(() => { if (first.current !== places) setShown(PAGE) }, [places])
  useEffect(() => {
    if (!end.current) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setShown((n) => n + PAGE), { rootMargin: '600px' })
    io.observe(end.current)
    return () => io.disconnect()
  }, [shown, places])
  return (
    <ul className="list">
      {places.slice(0, shown).map((p, i) => {
        const pp = perHead(p)
        const note = people && p.team ? p.team.note : p.why
        return (
          <li key={p.id} className="row" data-on={p.id === picked} data-hover={p.id === hover} onMouseEnter={() => onHover(p.id)} onMouseLeave={() => onHover(undefined)}>
            <button type="button" className="row-main" onClick={() => onPick(p.id)} aria-current={p.id === picked || undefined}>
              <Photo place={p} soon={i < 4} tag={!own} />
              <span className="row-text">
                <span className="row-name">{p.name}</span>
                <span className="row-meta">
                  {p.rating && <b><span className="sr">Rated </span>{p.rating.toFixed(1)}</b>}
                  {p.diet && <DietMark diet={p.diet} />}
                  <span>{p.cuisines.slice(0, 2).join(', ')}</span>
                </span>
                {own && p.says ? <span className="row-why says">{p.says}</span> : note && <span className="row-why">{note}</span>}
                <span className="row-foot">{pp && <span><b>{rupees(people ? pp * people : pp)}</b> {people > 1 ? `for ${people}` : 'a head'}</span>}<span>{distanceText(p.km)}</span></span>
              </span>
            </button>
          </li>
        )
      })}
      {shown < places.length && <li ref={end} className="bone" aria-hidden />}
    </ul>
  )
}

function Detail({ place: p, team, people, setPeople, onCopy, onClose }: { place: Place; team: boolean; people: number; setPeople: (n: number) => void; onCopy: () => Promise<boolean>; onClose: () => void }) {
  const [copied, setCopied] = useState(false)
  const card = useRef<HTMLElement>(null)
  const pp = perHead(p)
  const hours = openState(p)
  const swipe = useDismiss(card, onClose)

  return (
    <article ref={card} className="detail" aria-label={p.name}>
      <div className="hero" data-bare={!p.img} {...swipe}>
        <span className="grab" aria-hidden />
        <Photo place={p} big />
        <button type="button" className="sign-close" aria-label="Close" onClick={onClose}><X size={22} aria-hidden /></button>
      </div>
      <div className="detail-body">
        <header>
          <h2>{p.name}</h2>
          {p.kn && p.kn !== p.name && <p className="kn" lang="kn">{p.kn}</p>}
          <p className="kind">{p.diet && <DietMark diet={p.diet} />}{p.cuisines.slice(0, 3).join(', ') || KINDS[p.kind].label}</p>
        </header>
        <ul className="figures">
          {p.rating && <li><b>{p.rating.toFixed(1)}</b>{p.votes ? `${p.votes.toLocaleString('en-IN')} ratings` : 'rating'}</li>}
          {pp && <li><b>{rupees(pp)}</b>a head</li>}
          <li><b>{distanceText(p.km)}</b>{p.km <= 2 ? `${walkMinutes(p.km)} min walk` : 'from the office'}</li>
        </ul>
        {p.why && <p className="why">{p.why}.</p>}
        {team && p.team && <p className="why"><b>For a team:</b> {p.team.note}{p.team.src && <> (<a href={p.team.src} target="_blank" rel="noreferrer">source</a>)</>}</p>}
        {team && pp && (
          <div className="bill">
            <Stepper value={people} min={1} max={60} onChange={setPeople} label="People" />
            <div className="bill-total">{people === 1 ? 'Just you' : `For ${people}`}<b><Count value={pp * people} format={rupees} /></b></div>
          </div>
        )}
        {p.check && <p className="warn"><TriangleAlert size={17} aria-hidden /> We could not confirm that this place is still open. Call or check Google Maps before you go.</p>}
        <a className="btn solid go" href={directionsUrl(p)} target="_blank" rel="noreferrer"><Navigation size={18} aria-hidden /> Directions</a>
        <dl className="facts">
          {p.order.length > 0 && <div><dt>Order</dt><dd>{p.order.join(', ')}</dd></div>}
          {hours && <div data-open={hours.open}><dt>Hours</dt><dd>{hours.text}</dd></div>}
          {p.alcohol !== undefined && <div><dt>Drinks</dt><dd>{p.alcohol ? 'Serves alcohol' : 'No alcohol'}</dd></div>}
          {p.vibes.length > 0 && <div><dt>Known for</dt><dd>{p.vibes.join(', ')}</dd></div>}
          {p.editor && <div><dt>Gaurav’s pick</dt><dd>{p.says ?? EDITOR[p.editor]}</dd></div>}
          {p.gem && <div><dt>Tip from</dt><dd><a href={p.gem} target="_blank" rel="noreferrer">{site(p.gem)}</a></dd></div>}
          {p.street && <div><dt>Address</dt><dd>{p.street}</dd></div>}
        </dl>
        <div className="actions">
          <a href={reviewsUrl(p)} target="_blank" rel="noreferrer">Google Maps</a>
          {p.ig && <a href={`https://www.instagram.com/${p.ig}/`} target="_blank" rel="noreferrer">Instagram</a>}
          {p.web && !p.web.includes('instagram.com') && <a href={p.web} target="_blank" rel="noreferrer">Website</a>}
          {p.phone && <a href={`tel:${p.phone.split(/[;,]/)[0].replace(/[^+\d]/g, '')}`}>Call</a>}
          <button type="button" onClick={async () => { if (await onCopy()) { setCopied(true); setTimeout(() => setCopied(false), 1800) } }}>{copied ? 'Copied' : 'Copy for Slack'}</button>
        </div>
        {(p.src || p.ratingSrc || p.imgSrc) && <p className="fine">
          {[p.src && <>Price from <Site url={p.src} /></>, p.ratingSrc && <>rating from <Site url={p.ratingSrc} /></>, p.imgSrc && <>photo from <Site url={p.imgSrc} /></>].filter(Boolean).map((x, i) => <span key={i}>{i > 0 && ', '}{x}</span>)}. Prices and ratings may have changed.</p>}
      </div>
    </article>
  )
}

const site = (url: string) => new URL(url).hostname.replace(/^www\./, '')
function Site({ url }: { url: string }) { return <a href={url} target="_blank" rel="noreferrer">{site(url)}</a> }
