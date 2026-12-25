import * as maplibregl from 'maplibre-gl'
import type { GeoJSONSource, Map as MapLibre, StyleSpecification } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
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

function circle(km: number): [number, number][] {
  const dLat = km / 111.195
  const dLon = dLat / Math.cos((OFFICE.lat * Math.PI) / 180)
  return Array.from({ length: 97 }, (_, i) => {
    const a = (i / 96) * 2 * Math.PI
    return [OFFICE.lon + dLon * Math.sin(a), OFFICE.lat + dLat * Math.cos(a)]
  })
}
const ringData = (km: number) => ({
  type: 'FeatureCollection' as const,
  features: [
    { type: 'Feature' as const, properties: { part: 'outside' }, geometry: { type: 'Polygon' as const, coordinates: [[[70, 5], [85, 5], [85, 20], [70, 20], [70, 5]], circle(km).reverse()] } },
    { type: 'Feature' as const, properties: { part: 'edge' }, geometry: { type: 'LineString' as const, coordinates: circle(km) } },
  ],
})
const placeData = (places: Place[]) => ({
  type: 'FeatureCollection' as const,
  features: places.map((p, i) => ({
    type: 'Feature' as const,
    geometry: { type: 'Point' as const, coordinates: [p.lon, p.lat] },
    properties: { id: p.id, color: KINDS[p.kind].color, rank: i, name: p.name, tag: `tag:${p.kind}:${p.two ? rupees(perHead(p)!) : p.rating ? `★ ${p.rating.toFixed(1)}` : 'Pick'}` },
  })),
})

/** Draws a price tag pin, so rupee signs and our own typeface work in every map style. */
function drawTag(id: string) {
  const [, kind, text] = id.split(':')
  const r = 2
  const c = document.createElement('canvas')
  const g = c.getContext('2d')!
  const font = "700 13px 'Anek Kannada Variable', sans-serif"
  g.font = font
  const w = Math.ceil(g.measureText(text).width) + 16
  const h = 23
  c.width = (w + 4) * r
  c.height = (h + 9) * r
  g.scale(r, r)
  g.translate(2, 1)
  g.beginPath()
  g.roundRect(0, 0, w, h, 7)
  g.moveTo(w / 2 - 5, h)
  g.lineTo(w / 2, h + 6)
  g.lineTo(w / 2 + 5, h)
  g.fillStyle = KINDS[kind as Place['kind']].color
  g.strokeStyle = '#fff'
  g.lineWidth = 3
  g.lineJoin = 'round'
  g.stroke()
  g.fill()
  g.font = font
  g.fillStyle = '#fff'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(text, w / 2, h / 2 + 1.5)
  return g.getImageData(0, 0, c.width, c.height)
}

export interface Handlers { onPick: (id: string) => void; onHover: (id?: string) => void; onEmpty: () => void; onError: (m?: string) => void }

export class FoodMap {
  readonly map: MapLibre
  private places: Place[] = []
  private km = 6
  private ready = false
  private office: maplibregl.Marker
  private focus?: maplibregl.Marker
  private focusId?: string
  private me?: maplibregl.Marker
  private turn = 0
  padding = { top: 0, right: 0, bottom: 0, left: 0 }

  constructor(el: HTMLElement, view: View, private on: Handlers) {
    this.map = new maplibregl.Map({
      container: el, style: { version: 8, sources: {}, layers: [] },
      center: [OFFICE.lon, OFFICE.lat], zoom: calm() ? 13.4 : 11.6, minZoom: 10, maxZoom: 19.5, maxPitch: 68,
      attributionControl: false,
    })
    this.map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left')
    // The credit shows in full first, then folds to its (i) button so it does not cover the map.
    setTimeout(() => el.querySelector('.maplibregl-compact-show')?.classList.remove('maplibregl-compact-show'), 7000)
    this.map.touchZoomRotate.enableRotation()
    this.map.setMissingStyleImageResolver(async (id) => {
      if (id.startsWith('tag:')) {
        await document.fonts.load("700 13px 'Anek Kannada Variable'", '₹0')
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
    o.innerHTML = '<span class="office-pulse"></span><span class="office-face">Office</span>'
    this.office = new maplibregl.Marker({ element: o, anchor: 'center' }).setLngLat([OFFICE.lon, OFFICE.lat]).addTo(this.map)

    const hit = (pt: maplibregl.Point) => {
      const layers = ['place-tags', 'place-dots'].filter((l) => this.map.getLayer(l))
      if (!layers.length) return undefined
      const box: [maplibregl.PointLike, maplibregl.PointLike] = [[pt.x - 6, pt.y - 6], [pt.x + 6, pt.y + 6]]
      const found = this.map.queryRenderedFeatures(box, { layers })
      return (found.find((f) => f.layer.id === 'place-tags') ?? found[0])?.properties.id as string | undefined
    }
    this.map.on('click', (e) => { const id = hit(e.point); if (id) this.on.onPick(id); else this.on.onEmpty() })
    if (matchMedia('(hover: hover)').matches) {
      this.map.on('mousemove', (e) => {
        const id = hit(e.point)
        this.map.getCanvas().style.cursor = id ? 'pointer' : ''
        this.on.onHover(id)
      })
      this.map.on('mouseout', () => this.on.onHover(undefined))
    }
    void this.setView(view)
  }

  intro() {
    if (!calm()) this.map.easeTo({ zoom: 13.5, pitch: 38, bearing: -12, duration: 1800, easing: EASE, padding: this.padding })
    else this.map.jumpTo({ zoom: 13.4, padding: this.padding })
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
      if (turn === this.turn) this.on.onError('The map background could not load. Check your connection, then pick a map view again.')
    }
  }

  private addLayers() {
    const m = this.map
    if (m.getSource('places')) return
    const view = m.getContainer().dataset.view as View
    m.addSource('ring', { type: 'geojson', data: ringData(this.km) })
    m.addSource('places', { type: 'geojson', data: placeData(this.places) })
    m.addLayer({ id: 'ring-outside', type: 'fill', source: 'ring', filter: ['==', ['get', 'part'], 'outside'], paint: { 'fill-color': view === 'map' ? '#0a3a2c' : '#000', 'fill-opacity': view === 'map' ? 0.13 : 0.38 } })
    m.addLayer({ id: 'ring-edge', type: 'line', source: 'ring', filter: ['==', ['get', 'part'], 'edge'], paint: { 'line-color': view === 'map' ? '#0b6b4f' : '#ffb81c', 'line-width': 2, 'line-dasharray': [2, 2] } })
    m.addLayer({
      id: 'place-dots', type: 'circle', source: 'places',
      paint: {
        'circle-color': ['get', 'color'], 'circle-stroke-color': '#fff',
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 2.6, 13.5, 4.4, 16, 7, 19, 11],
        'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 11, 1, 14, 1.4, 17, 2],
      },
    })
    m.addLayer({
      id: 'place-tags', type: 'symbol', source: 'places',
      layout: {
        'text-field': ['step', ['zoom'], '', 14.2, ['get', 'name']], 'text-font': ['Noto Sans Bold'], 'text-size': 12, 'text-anchor': 'top', 'text-offset': [0, 0.5], 'text-optional': true, 'text-max-width': 9,
        'icon-image': ['get', 'tag'], 'icon-anchor': 'bottom', 'icon-padding': 1, 'symbol-sort-key': ['get', 'rank'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 11, 0.8, 14, 1] },
      paint: view === 'map' ? { 'text-color': '#0e2a21', 'text-halo-color': '#fff', 'text-halo-width': 1.6 } : { 'text-color': '#fff', 'text-halo-color': 'rgba(0,0,0,.85)', 'text-halo-width': 1.4 },
    })
    this.ready = true
  }

  setPlaces(places: Place[]) {
    this.places = places
    if (this.ready) this.map.getSource<GeoJSONSource>('places')?.setData(placeData(places))
  }

  setRing(km: number) {
    this.km = km
    if (this.ready) this.map.getSource<GeoJSONSource>('ring')?.setData(ringData(km))
  }

  /** Raises one place above the rest. Selected places bounce in, hovered ones just appear. */
  setFocus(p?: Place, selected = false) {
    const key = p && `${p.id}${selected}`
    if (key === this.focusId) return
    this.focusId = key
    this.focus?.remove()
    this.focus = undefined
    if (this.map.getLayer('place-tags')) this.map.setFilter('place-tags', p ? ['!=', ['get', 'id'], p.id] : null)
    if (!p) return
    const el = document.createElement('div')
    el.className = `focus-pin${selected ? ' is-selected' : ''}`
    const face = document.createElement('div')
    face.className = 'focus-face'
    face.style.setProperty('--paint', KINDS[p.kind].color)
    face.textContent = p.name
    const pp = perHead(p)
    if (pp) face.append(Object.assign(document.createElement('b'), { textContent: rupees(pp) }))
    el.append(face)
    this.focus = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([p.lon, p.lat]).addTo(this.map)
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

  fitRing() {
    const c = circle(this.km)
    this.fit(c.reduce((x, p) => x.extend(p), new maplibregl.LngLatBounds(c[0], c[0])), 24, 15.5)
  }

  /** Brings a set of results into view, keeping the office in frame. */
  frame(places: Place[]) {
    if (!places.length) return
    const b = new maplibregl.LngLatBounds([OFFICE.lon, OFFICE.lat], [OFFICE.lon, OFFICE.lat])
    // The nearest few dozen are enough. A stray far result should not zoom everything out.
    for (const p of [...places].sort((a, c) => a.km - c.km).slice(0, 40)) b.extend([p.lon, p.lat])
    this.fit(b, 48, 15.2)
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
