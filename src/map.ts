import * as maplibregl from 'maplibre-gl'
import type { GeoJSONSource, Map as MapLibre, StyleSpecification } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import './map.css'
import { KINDS, OFFICE, perHead, rupees, type Place } from './lib'

maplibregl.setWorkerUrl(workerUrl)

export type View = 'map' | 'satellite' | 'night'
const TILES = 'https://tiles.openfreemap.org/styles/'
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const EASE = (t: number) => 1 - (1 - t) ** 4

const styles = new Map<string, Promise<StyleSpecification>>()
const load = (name: string) => {
  let s = styles.get(name)
  if (!s) {
    s = fetch(TILES + name).then((r) => { if (!r.ok) throw new Error(`Map style ${r.status}`); return r.json() })
    s.catch(() => styles.delete(name))
    styles.set(name, s)
  }
  return s
}

async function styleFor(view: View): Promise<StyleSpecification> {
  const base = structuredClone(await load(view === 'night' ? 'dark' : 'liberty'))
  // The base map's own shop and café labels would compete with ours.
  base.layers = base.layers.filter((l) => !/^poi_r/.test(l.id))
  if (view === 'map') return ours(base)
  if (view === 'night') return dusk(base)
  if (view !== 'satellite') return base
  base.sources.aerial = {
    type: 'raster', tileSize: 256, maxzoom: 19,
    tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
    attribution: 'Imagery © Esri, Maxar, Earthstar Geographics',
  }
  const roads = /^(road|bridge)_(motorway|trunk_primary|secondary_tertiary)$/
  const over = base.layers.filter((l) => l.type === 'symbol' || roads.test(l.id)).map((l) => {
    if (l.type === 'symbol') l.paint = { ...l.paint, 'text-color': '#fff', 'text-halo-color': 'rgba(0,0,0,.75)', 'text-halo-width': 1.4 }
    if (l.type === 'line') l.paint = { ...l.paint, 'line-color': '#ffe9b0', 'line-opacity': 0.4 }
    return l
  })
  base.layers = [
    { id: 'aerial', type: 'raster', source: 'aerial', paint: { 'raster-fade-duration': 200, 'raster-saturation': -0.08 } },
    ...over,
  ]
  return base
}

/** Recolours the public base map, so our pins are the only strong thing on it. */
function ours(base: StyleSpecification) {
  const fills: [RegExp, string][] = [
    [/^background$/, '#f4f2ed'], [/^water$/, '#c5dbe6'], [/^(park|landcover_(wood|grass))$/, '#dbe7d3'], [/^landuse_(pitch|track|cemetery)$/, '#e2ebdc'],
    [/^landuse_residential$/, '#f4f2ed'], [/^landuse_(hospital|school)$/, '#efebe4'], [/^building$/, '#eae6de'], [/^building-3d$/, '#e3ddd3'],
  ]
  for (const l of base.layers) {
    const paint = (l.paint ??= {}) as Record<string, unknown>
    const fill = fills.find(([re]) => re.test(l.id))?.[1]
    if (fill) {
      paint[`${l.type}-color`] = fill
      if (l.type === 'fill') paint['fill-outline-color'] = l.id === 'building' ? '#e0dad0' : fill
    } else if (l.type === 'line' && /^waterway/.test(l.id)) paint['line-color'] = '#c5dbe6'
    else if (l.type === 'line' && /^(road|bridge|tunnel)_/.test(l.id) && !/rail/.test(l.id)) {
      paint['line-color'] = /casing/.test(l.id) ? '#dbd4c8' : /motorway|trunk|secondary/.test(l.id) ? '#fffdf8' : '#ffffff'
    } else if (l.type === 'symbol' && /^(highway-name|label|water|poi)/.test(l.id)) {
      paint['text-color'] = /^water/.test(l.id) ? '#5f8296' : '#7c7266'
      paint['text-halo-color'] = '#faf8f4'
    }
  }
  return base
}

/** The same idea at night: the dark base map, warmed from black to brinjal. */
function dusk(base: StyleSpecification) {
  for (const l of base.layers) {
    const paint = (l.paint ??= {}) as Record<string, unknown>
    if (l.type === 'background') paint['background-color'] = '#1b0916'
    else if (l.type === 'fill') {
      paint['fill-color'] = l.id === 'water' ? '#2b2440' : l.id === 'building' ? '#29121f' : /park|wood/.test(l.id) ? '#1f1a1c' : '#1b0916'
      if (l.id === 'building') paint['fill-outline-color'] = '#371a2c'
    } else if (l.type === 'line' && /^highway/.test(l.id)) paint['line-color'] = /casing/.test(l.id) ? '#1b0916' : /major|motorway/.test(l.id) ? '#54304a' : '#3a1f33'
    else if (l.type === 'symbol') { paint['text-color'] = '#a98a9f'; paint['text-halo-color'] = '#1b0916' }
  }
  return base
}

const placeData = (places: Place[], night: boolean) => ({
  type: 'FeatureCollection' as const,
  features: places.map((p, i) => ({
    type: 'Feature' as const,
    geometry: { type: 'Point' as const, coordinates: [p.lon, p.lat] },
    properties: { id: p.id, rank: i, name: p.name, color: night ? KINDS[p.kind].glow : KINDS[p.kind].color, tag: `tag:${night ? 'night' : 'day'}:${p.kind}:${p.two ? rupees(perHead(p)!) : p.rating ? `★ ${p.rating.toFixed(1)}` : 'Pick'}` },
  })),
})

/** Draws a price tag pin, so rupee signs and our own typeface work in every map style. */
function drawTag(id: string) {
  const [, time, kind, text] = id.split(':')
  const { color, glow } = KINDS[kind as Place['kind']]
  const [paper, ink] = time === 'night' ? ['#1b0916', glow] : ['#ffffff', color]
  const r = 2
  const c = document.createElement('canvas')
  const g = c.getContext('2d')!
  const font = "700 14px 'Anek Kannada Variable', sans-serif"
  g.font = font
  const w = Math.ceil(g.measureText(text).width) + 16
  const h = 23
  c.width = (w + 4) * r
  c.height = (h + 9) * r
  g.scale(r, r)
  g.translate(2, 1)
  g.beginPath()
  g.roundRect(0, 0, w, h, 5)
  g.moveTo(w / 2 - 5, h)
  g.lineTo(w / 2, h + 6)
  g.lineTo(w / 2 + 5, h)
  g.fillStyle = ink
  g.strokeStyle = paper
  g.lineWidth = 3
  g.lineJoin = 'round'
  g.stroke()
  g.fill()
  g.font = font
  g.fillStyle = paper
  g.textAlign = 'center'
  // Centre on the height of the digits, not on the font's own box.
  g.fillText(text, w / 2, (h + g.measureText('0').actualBoundingBoxAscent) / 2)
  return g.getImageData(0, 0, c.width, c.height)
}

export interface Handlers { onPick: (id: string) => void; onHover: (id?: string) => void; onEmpty: () => void; onError: (m?: string) => void }

export class FoodMap {
  readonly map: MapLibre
  private places: Place[] = []
  private ready = false
  private office: maplibregl.Marker
  private focus?: maplibregl.Marker
  private focusId?: string
  private hover?: maplibregl.Marker
  private hoverId?: string
  private me?: maplibregl.Marker
  private turn = 0
  padding = { top: 0, right: 0, bottom: 0, left: 0 }

  constructor(el: HTMLElement, view: View, private on: Handlers) {
    this.map = new maplibregl.Map({
      container: el, style: { version: 8, sources: {}, layers: [] },
      center: [OFFICE.lon, OFFICE.lat], zoom: 12.4, minZoom: 10, maxZoom: 19.5, maxPitch: 68,
      attributionControl: false,
    })
    this.map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left')
    // The credit shows in full first, then folds to its (i) button so it does not cover the map.
    setTimeout(() => el.querySelector('.maplibregl-compact-show')?.classList.remove('maplibregl-compact-show'), 7000)
    this.map.touchZoomRotate.enableRotation()
    this.map.setMissingStyleImageResolver(async (id) => {
      if (id.startsWith('tag:')) {
        await document.fonts.load("700 14px 'Anek Kannada Variable'", '₹0')
        if (!this.map.hasImage(id)) this.map.addImage(id, drawTag(id), { pixelRatio: 2 })
      } else if (!this.map.hasImage(id)) {
        // The base styles name a few patterns their sprite does not have. Leave those clear.
        this.map.addImage(id, { width: 1, height: 1, data: new Uint8Array(4) })
      }
    })
    this.map.on('style.load', () => this.addLayers())
    this.map.on('error', (e) => console.warn('Map:', e.error?.message))

    const o = document.createElement('div')
    o.className = 'office-pin'
    o.innerHTML = '<span class="office-pulse"></span><span class="office-face">Newton</span>'
    this.office = new maplibregl.Marker({ element: o, anchor: 'center' }).setLngLat([OFFICE.lon, OFFICE.lat]).addTo(this.map)

    const hit = (pt: maplibregl.Point, holding?: string) => {
      const layers = ['place-tags', 'place-dots'].filter((l) => this.map.getLayer(l))
      if (!layers.length) return undefined
      const box: [maplibregl.PointLike, maplibregl.PointLike] = [[pt.x - 6, pt.y - 6], [pt.x + 6, pt.y + 6]]
      const found = this.map.queryRenderedFeatures(box, { layers })
      // Labels sit close together, so stay on the current place for as long as the pointer touches it.
      if (holding && found.some((f) => f.properties.id === holding)) return holding
      return (found.find((f) => f.layer.id === 'place-tags') ?? found[0])?.properties.id as string | undefined
    }
    this.map.on('click', (e) => { const id = hit(e.point); if (id) this.on.onPick(id); else this.on.onEmpty() })
    if (matchMedia('(hover: hover)').matches) {
      let over: string | undefined
      let leaving = 0
      const settle = (id?: string) => {
        clearTimeout(leaving)
        if (id === over) return
        this.map.getCanvas().style.cursor = id ? 'pointer' : ''
        // A tag and its name have a gap between them. Crossing it is not leaving.
        const go = () => { over = id; this.on.onHover(id) }
        if (id) go()
        else leaving = window.setTimeout(go, 90)
      }
      this.map.on('mousemove', (e) => { if (!this.map.isMoving()) settle(hit(e.point, over)) })
      this.map.on('movestart', () => settle(undefined))
      this.map.on('mouseout', () => settle(undefined))
    }
    void this.setView(view)
  }

  async setView(view: View) {
    const turn = ++this.turn
    try {
      const style = await styleFor(view)
      if (turn !== this.turn) return
      this.ready = false
      this.map.setStyle(style, { diff: false })
      this.map.getContainer().dataset.view = view
      this.on.onError(undefined)
    } catch {
      if (turn !== this.turn) return
      // No background is no reason to hide the places.
      if (!this.ready) { this.map.getContainer().dataset.view = view; if (this.map.isStyleLoaded()) this.addLayers(); else this.map.once('idle', () => this.addLayers()) }
      this.on.onError('The map background could not load. Check your connection, then pick a map view again.')
    }
  }

  private addLayers() {
    const m = this.map
    if (m.getSource('places')) return
    const view = m.getContainer().dataset.view as View | undefined
    // The blank map it starts on is about to be replaced, so the pins wait for the real one.
    if (!view) return
    m.addSource('places', { type: 'geojson', data: placeData(this.places, view === 'night') })
    m.addLayer({
      id: 'place-dots', type: 'circle', source: 'places',
      paint: {
        'circle-color': ['get', 'color'], 'circle-stroke-color': view === 'night' ? '#1b0916' : '#fff',
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 2.6, 13.5, 4.4, 16, 7, 19, 11],
        'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 11, 1, 14, 1.4, 17, 2],
      },
    })
    const ink = view === 'map' ? { 'text-color': '#34102d', 'text-halo-color': '#fff', 'text-halo-width': 1.6 } : { 'text-color': '#fff', 'text-halo-color': 'rgba(0,0,0,.85)', 'text-halo-width': 1.4 }
    // A price never shows without its name. Where both do not fit, the name stays and the price goes.
    m.addLayer({
      id: 'place-tags', type: 'symbol', source: 'places',
      ...(this.focusId ? { filter: ['!=', ['get', 'id'], this.focusId] as maplibregl.FilterSpecification } : {}),
      layout: {
        'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'], 'text-max-width': 9, 'text-padding': 1,
        'text-size': ['interpolate', ['linear'], ['zoom'], 12, 11, 14.2, 12],
        'text-variable-anchor': ['top', 'left', 'right'], 'text-radial-offset': 0.6, 'text-justify': 'auto',
        'icon-image': ['get', 'tag'], 'icon-anchor': 'bottom', 'icon-padding': 1, 'icon-optional': true,
        'icon-size': ['interpolate', ['linear'], ['zoom'], 11, 0.8, 14, 1], 'symbol-sort-key': ['get', 'rank'],
      },
      paint: ink,
    })
    this.ready = true
  }

  setPlaces(places: Place[]) {
    this.places = places
    if (this.ready) this.map.getSource<GeoJSONSource>('places')?.setData(placeData(places, this.map.getContainer().dataset.view === 'night'))
  }

  /** Holds the selected place above the rest, and hides the tag it stands in for. */
  setFocus(p?: Place) {
    if (p?.id === this.focusId) return
    this.focusId = p?.id
    this.focus?.remove()
    this.focus = p && this.pin(p, 'is-selected')
    if (this.map.getLayer('place-tags')) this.map.setFilter('place-tags', p ? ['!=', ['get', 'id'], p.id] : null)
  }

  /**
   * Names the place under the pointer. It only lays a pin on top: changing the map's own labels
   * here makes them re-arrange, which moves them off the pointer and starts a flicker.
   */
  setHover(p?: Place) {
    if (p?.id === this.hoverId) return
    this.hoverId = p?.id
    this.hover?.remove()
    this.hover = p && this.pin(p, 'is-hover')
  }

  private pin(p: Place, state: string) {
    const el = document.createElement('div')
    el.className = `focus-pin ${state}`
    const face = document.createElement('div')
    face.className = 'focus-face'
    face.style.setProperty('--paint', KINDS[p.kind].color)
    face.textContent = p.name
    const pp = perHead(p)
    if (pp) face.append(Object.assign(document.createElement('b'), { textContent: rupees(pp) }))
    el.append(face)
    return new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([p.lon, p.lat]).addTo(this.map)
  }

  flyTo(p: { lat: number; lon: number }, zoom = 15.8, duration = 1100) {
    this.map.flyTo({ center: [p.lon, p.lat], zoom: Math.max(zoom, Math.min(this.map.getZoom(), 17)), padding: this.padding, duration: calm() ? 0 : duration, essential: true, curve: 1.3 })
  }

  /** Fits bounds in the part of the map the panels leave clear. */
  private fit(b: maplibregl.LngLatBounds, margin: number, maxZoom: number) {
    const m = this.map
    // MapLibre adds a fit's padding to the padding left by the last move, so measure from a known one.
    m.stop()
    const before = m.getPadding()
    m.setPadding(this.padding)
    const camera = m.cameraForBounds(b, { padding: margin, maxZoom, bearing: m.getBearing() })
    m.setPadding(before)
    if (camera) m.easeTo({ ...camera, pitch: m.getPitch(), padding: this.padding, duration: calm() ? 0 : 800, easing: EASE })
  }

  /** Brings a set of results into view, keeping the office in frame. */
  frame(places: Place[]) {
    if (!places.length) return
    const b = new maplibregl.LngLatBounds([OFFICE.lon, OFFICE.lat], [OFFICE.lon, OFFICE.lat])
    for (const p of places) b.extend([p.lon, p.lat])
    this.fit(b, innerWidth < 720 ? 30 : 56, 15.2)
  }

  toOffice() { this.flyTo(OFFICE, 14.2, 900) }
  tilt(on: boolean) { this.map.easeTo({ pitch: on ? 58 : 0, bearing: on ? -18 : 0, duration: calm() ? 0 : 700, easing: EASE }) }
  zoom(by: number) { this.map.easeTo({ zoom: this.map.getZoom() + by, duration: calm() ? 0 : 260, easing: EASE }) }

  showMe(lat: number, lon: number) {
    this.me?.remove()
    const el = document.createElement('div')
    el.className = 'me-pin'
    this.me = new maplibregl.Marker({ element: el }).setLngLat([lon, lat]).addTo(this.map)
    this.flyTo({ lat, lon }, 14.5)
  }

  destroy() { this.office.remove(); this.map.remove() }
}
