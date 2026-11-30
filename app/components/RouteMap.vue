<script setup lang="ts">
import type { LatLngBounds, Map as LeafletMap, Marker as LeafletMarker, Polyline as LeafletPolyline, TileLayer } from 'leaflet'
import type { RouteStop } from '#shared/schemas/itinerary'
import { isZanzibarStop } from '#shared/utils/text'

type MappedRouteStop = RouteStop & { lat: number; lng: number }
type LatLngTuple = [number, number]

const props = defineProps<{
  stops: RouteStop[]
  activeIndex?: number | null
  rangeLabel?: (from: number, to: number) => string
}>()

const emit = defineEmits<{
  select: [index: number]
}>()

const { t } = useLocale()
const mapElement = ref<HTMLElement | null>(null)
const containerElement = ref<HTMLElement | null>(null)
const mapStyle = ref<'editorial' | 'satellite'>('editorial')
const isPlaying = ref(false)
const currentLegIndex = ref(0)
const arrivedStopIndex = ref<number | null>(null)

const mappedStops = computed(() =>
  props.stops.filter((stop): stop is MappedRouteStop => stop.lat != null && stop.lng != null),
)

/** True when a leg crosses from a mainland destination into Zanzibar (or vice versa). */
function isFlightLeg(legIdx: number): boolean {
  const stops = mappedStops.value
  const from = stops[legIdx]
  const to = stops[legIdx + 1]
  if (!from || !to) return false
  return (!isZanzibarStop(from.name) && isZanzibarStop(to.name)) || (isZanzibarStop(from.name) && !isZanzibarStop(to.name))
}

const liveStatus = computed(() => {
  const stops = mappedStops.value
  if (stops.length < 2) return ''
  if (arrivedStopIndex.value != null && stops[arrivedStopIndex.value]) {
    return t.value('map.arrived', { place: stops[arrivedStopIndex.value]!.name })
  }
  const legIdx = Math.min(currentLegIndex.value, stops.length - 2)
  const from = stops[legIdx]
  const to = stops[legIdx + 1]
  if (!from || !to) return ''
  return isFlightLeg(legIdx)
    ? `✈ ${t.value('map.flightLeg', { from: from.name, to: to.name })}`
    : `${from.name} → ${to.name}`
})

let map: LeafletMap | null = null
let markers: LeafletMarker[] = []
let flightBadges: LeafletMarker[] = []
let fullBounds: LatLngBounds | null = null
let LRef: typeof import('leaflet') | null = null
let editorialLayer: TileLayer | null = null
let satelliteLayer: TileLayer | null = null
let baseLines: LeafletPolyline[] = []
let drivenHaloLine: LeafletPolyline | null = null
let drivenTrailLine: LeafletPolyline | null = null
let vehicleMarker: LeafletMarker | null = null

// Animation state
let routePoints: LatLngTuple[] = []
let pointModes: ('drive' | 'flight')[] = []
let cumDist: number[] = []
let totalDist = 0
let stopDistances: number[] = []
let currentDist = 0
let pauseUntil = 0
let lastVisitedStop = 0
let rafId: number | null = null
let lastFrameTime = 0
let visibilityObserver: IntersectionObserver | null = null
let autoStarted = false

const SAFARI_CAR_SVG = `<svg viewBox="0 0 36 22" width="24" height="15" fill="none" aria-hidden="true">
  <rect x="4" y="6" width="24" height="10" rx="3" fill="#FFFFFF"/>
  <path d="M9 6L12 2.5H23L26 6" fill="#DDD6FE" stroke="#FFFFFF" stroke-width="1.2"/>
  <rect x="26" y="8" width="5" height="6" rx="1.5" fill="#F5F3FF"/>
  <circle cx="11" cy="17" r="3" fill="#1E1038" stroke="#FFFFFF" stroke-width="1.4"/>
  <circle cx="24" cy="17" r="3" fill="#1E1038" stroke="#FFFFFF" stroke-width="1.4"/>
  <rect x="13" y="7.5" width="4.5" height="3.2" rx="0.8" fill="#6D28D9"/>
  <rect x="19" y="7.5" width="4.5" height="3.2" rx="0.8" fill="#6D28D9"/>
</svg>`

const PLANE_SVG = `<svg viewBox="0 0 24 24" width="22" height="22" fill="#FFFFFF" aria-hidden="true">
  <path d="M21 12c0 .75-.6 1.35-1.4 1.45l-5.3.65-4.4 6.4h-2l2.1-6.4-4.7.2-1.8 2.4H2l1.1-4.7L2 7.3h1.5l1.8 2.4 4.7.2L7.9 3.5h2l4.4 6.4 5.3.65c.8.1 1.4.7 1.4 1.45Z"/>
</svg>`

function buildStopIcon(index: number, active: boolean, arrived: boolean) {
  const cls = ['route-map__marker', active ? 'is-active' : '', arrived ? 'is-arrived' : ''].filter(Boolean).join(' ')
  return LRef!.divIcon({
    className: cls,
    html: `<span>${index + 1}</span>`,
    iconSize: [38, 38],
    iconAnchor: [19, 19],
  })
}

function buildVehicleIcon(angleDeg = 0, mode: 'drive' | 'flight' = 'drive') {
  if (mode === 'flight') {
    return LRef!.divIcon({
      className: 'route-map__car route-map__car--flight',
      html: `<div class="route-map__car-badge route-map__car-badge--flight"><div class="route-map__car-inner" style="transform: rotate(${angleDeg.toFixed(1)}deg)">${PLANE_SVG}</div></div>`,
      iconSize: [44, 44],
      iconAnchor: [22, 22],
    })
  }
  const normalized = ((angleDeg % 360) + 360) % 360
  const flip = normalized > 90 && normalized < 270 ? ' scaleY(-1)' : ''
  return LRef!.divIcon({
    className: 'route-map__car',
    html: `<div class="route-map__car-badge"><div class="route-map__car-inner" style="transform: rotate(${angleDeg.toFixed(1)}deg)${flip}">${SAFARI_CAR_SVG}</div></div>`,
    iconSize: [42, 42],
    iconAnchor: [21, 21],
  })
}

function refreshStopIcons() {
  if (!LRef) return
  markers.forEach((m, i) => {
    m.setIcon(buildStopIcon(i, props.activeIndex === i, arrivedStopIndex.value === i))
  })
}

function buildLegCurve(a: MappedRouteStop, b: MappedRouteStop, curvature = 0.1, steps = 32): LatLngTuple[] {
  const out: LatLngTuple[] = []
  const dLat = b.lat - a.lat
  const dLng = b.lng - a.lng
  const midLat = (a.lat + b.lat) / 2 - dLng * curvature
  const midLng = (a.lng + b.lng) / 2 + dLat * curvature
  for (let s = 0; s <= steps; s++) {
    const t = s / steps
    const inv = 1 - t
    const lat = inv * inv * a.lat + 2 * inv * t * midLat + t * t * b.lat
    const lng = inv * inv * a.lng + 2 * inv * t * midLng + t * t * b.lng
    out.push([lat, lng])
  }
  return out
}

async function fetchDrivingLeg(a: MappedRouteStop, b: MappedRouteStop): Promise<LatLngTuple[] | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 3500)
  try {
    const res = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson`,
      { signal: controller.signal },
    )
    if (!res.ok) return null
    const json = (await res.json()) as {
      routes?: { geometry?: { coordinates?: [number, number][] } }[]
    }
    const raw = json.routes?.[0]?.geometry?.coordinates
    if (!raw || raw.length < 2) return null
    return raw.map(([lng, lat]) => [lat, lng] as LatLngTuple)
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

interface LegVisual {
  mode: 'drive' | 'flight'
  points: LatLngTuple[]
  label: string
}

function buildAllLegs(stops: MappedRouteStop[], roadOverrides: Map<number, LatLngTuple[]>) {
  const pts: LatLngTuple[] = []
  const modes: ('drive' | 'flight')[] = []
  const visuals: LegVisual[] = []

  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i]!
    const b = stops[i + 1]!
    const flight = isFlightLeg(i)
    const legPts = flight
      ? buildLegCurve(a, b, 0.24, 42)
      : roadOverrides.get(i) ?? buildLegCurve(a, b, 0.1, 28)

    visuals.push({
      mode: flight ? 'flight' : 'drive',
      points: legPts,
      label: `✈ ${t.value('map.flightTo', { dest: b.name })}`,
    })

    const startIdx = pts.length > 0 ? 1 : 0
    for (let k = startIdx; k < legPts.length; k++) {
      pts.push(legPts[k]!)
      modes.push(flight ? 'flight' : 'drive')
    }
  }

  return { pts, modes, visuals }
}

function buildDistanceIndex(pts: LatLngTuple[], modes: ('drive' | 'flight')[], stops: MappedRouteStop[]) {
  routePoints = pts
  pointModes = modes
  cumDist = [0]
  for (let i = 1; i < pts.length; i++) {
    const dLat = pts[i]![0] - pts[i - 1]![0]
    const dLng = pts[i]![1] - pts[i - 1]![1]
    cumDist.push(cumDist[i - 1]! + Math.hypot(dLat, dLng))
  }
  totalDist = cumDist.at(-1) || 0

  stopDistances = []
  let searchStart = 0
  for (const s of stops) {
    let bestIdx = searchStart
    let bestD = Infinity
    for (let i = searchStart; i < pts.length; i++) {
      const d = Math.hypot(pts[i]![0] - s.lat, pts[i]![1] - s.lng)
      if (d < bestD) {
        bestD = d
        bestIdx = i
      }
    }
    searchStart = bestIdx
    stopDistances.push(cumDist[bestIdx] ?? 0)
  }
}

function sampleAtDistance(dist: number): {
  pos: LatLngTuple
  angle: number
  mode: 'drive' | 'flight'
  trail: LatLngTuple[]
} {
  if (routePoints.length < 2) {
    return { pos: routePoints[0] ?? [0, 0], angle: 0, mode: pointModes[0] ?? 'drive', trail: [...routePoints] }
  }
  const clamped = Math.max(0, Math.min(dist, totalDist))
  let idx = 1
  while (idx < cumDist.length - 1 && cumDist[idx]! < clamped) idx++

  const prevD = cumDist[idx - 1]!
  const segD = Math.max(cumDist[idx]! - prevD, 1e-9)
  const ratio = (clamped - prevD) / segD
  const p0 = routePoints[idx - 1]!
  const p1 = routePoints[idx]!
  const lat = p0[0] + (p1[0] - p0[0]) * ratio
  const lng = p0[1] + (p1[1] - p0[1]) * ratio

  const lookIdx = Math.min(idx + 2, routePoints.length - 1)
  const pAhead = routePoints[lookIdx]!
  const dx = pAhead[1] - p0[1]
  const dy = -(pAhead[0] - p0[0])
  const angle = Math.atan2(dy, dx) * (180 / Math.PI)
  const mode = pointModes[idx] ?? 'drive'

  const trail = routePoints.slice(0, idx)
  trail.push([lat, lng])
  return { pos: [lat, lng], angle, mode, trail }
}

function renderVehicleAt(dist: number) {
  if (!vehicleMarker || !drivenTrailLine || !drivenHaloLine || !LRef) return
  const { pos, angle, mode, trail } = sampleAtDistance(dist)
  vehicleMarker.setLatLng(pos)
  vehicleMarker.setIcon(buildVehicleIcon(angle, mode))
  drivenHaloLine.setLatLngs(trail)
  drivenTrailLine.setLatLngs(trail)
}

function drawBaseLayers(visuals: LegVisual[]) {
  if (!map || !LRef) return
  baseLines.forEach((l) => map!.removeLayer(l))
  baseLines = []
  flightBadges.forEach((b) => map!.removeLayer(b))
  flightBadges = []

  for (const leg of visuals) {
    if (leg.points.length < 2) continue
    if (leg.mode === 'flight') {
      // Soft halo + crisp dotted flight arc
      baseLines.push(
        LRef.polyline(leg.points, { color: '#9333EA', weight: 7, opacity: 0.16 }).addTo(map),
      )
      baseLines.push(
        LRef.polyline(leg.points, { color: '#9333EA', weight: 3, opacity: 0.85, dashArray: '5 8' }).addTo(map),
      )

      // Always-visible flight pill at the midpoint of the ocean arc.
      // Build a DOM node with textContent (never raw HTML interpolation) to prevent XSS from API place names.
      const midIdx = Math.floor(leg.points.length / 2)
      const midPt = leg.points[midIdx]!
      const labelEl = document.createElement('span')
      labelEl.textContent = leg.label
      const badge = LRef.divIcon({
        className: 'route-map__flight-pill',
        html: labelEl,
        iconSize: [140, 26],
        iconAnchor: [70, 13],
      })
      flightBadges.push(LRef.marker(midPt, { icon: badge, interactive: false, zIndexOffset: 250 }).addTo(map))
    } else {
      baseLines.push(
        LRef.polyline(leg.points, {
          color: '#6D28D9',
          weight: 3,
          opacity: 0.32,
          dashArray: '7 7',
        }).addTo(map),
      )
    }
  }
}

function stepAnimation(now: number) {
  if (!isPlaying.value) return
  if (!lastFrameTime) lastFrameTime = now
  const dt = Math.min((now - lastFrameTime) / 1000, 0.08)
  lastFrameTime = now

  if (now < pauseUntil) {
    rafId = requestAnimationFrame(stepAnimation)
    return
  }

  if (arrivedStopIndex.value != null) {
    arrivedStopIndex.value = null
    refreshStopIcons()
  }

  const speed = totalDist / 16
  currentDist += speed * dt

  const nextStopIdx = lastVisitedStop + 1
  if (nextStopIdx < stopDistances.length && currentDist >= stopDistances[nextStopIdx]!) {
    currentDist = stopDistances[nextStopIdx]!
    lastVisitedStop = nextStopIdx
    currentLegIndex.value = Math.min(nextStopIdx, mappedStops.value.length - 2)
    arrivedStopIndex.value = nextStopIdx
    refreshStopIcons()
    renderVehicleAt(currentDist)
    pauseUntil = now + (nextStopIdx === stopDistances.length - 1 ? 1400 : 650)

    if (nextStopIdx === stopDistances.length - 1) {
      currentDist = 0
      lastVisitedStop = 0
      currentLegIndex.value = 0
    }
    rafId = requestAnimationFrame(stepAnimation)
    return
  }

  if (currentDist >= totalDist) {
    currentDist = 0
    lastVisitedStop = 0
    currentLegIndex.value = 0
  }

  renderVehicleAt(currentDist)
  rafId = requestAnimationFrame(stepAnimation)
}

function startPlayback() {
  if (isPlaying.value || totalDist <= 0) return
  isPlaying.value = true
  lastFrameTime = 0
  rafId = requestAnimationFrame(stepAnimation)
}

function pausePlayback() {
  isPlaying.value = false
  if (rafId != null) {
    cancelAnimationFrame(rafId)
    rafId = null
  }
}

function togglePlayback() {
  if (isPlaying.value) pausePlayback()
  else startPlayback()
}

function setLayer(mode: 'editorial' | 'satellite') {
  mapStyle.value = mode
  if (!map || !editorialLayer || !satelliteLayer) return
  if (mode === 'satellite') {
    if (map.hasLayer(editorialLayer)) map.removeLayer(editorialLayer)
    if (!map.hasLayer(satelliteLayer)) satelliteLayer.addTo(map)
  } else {
    if (map.hasLayer(satelliteLayer)) map.removeLayer(satelliteLayer)
    if (!map.hasLayer(editorialLayer)) editorialLayer.addTo(map)
  }
}

function focusStop(index: number, openPopup = true) {
  if (!map || !LRef) return
  const stop = mappedStops.value[index]
  if (!stop) return
  refreshStopIcons()
  map.flyTo([stop.lat, stop.lng], Math.max(map.getZoom(), 8), { duration: 0.65 })
  if (openPopup) markers[index]?.openPopup()
}

function resetView() {
  if (!map || !fullBounds || !LRef) return
  arrivedStopIndex.value = null
  refreshStopIcons()
  map.closePopup()
  map.flyToBounds(fullBounds.pad(0.22), { duration: 0.6 })
}

watch(
  () => props.activeIndex,
  (idx) => {
    if (idx != null && idx >= 0) focusStop(idx, true)
  },
)

onMounted(async () => {
  if (!mapElement.value || mappedStops.value.length < 2) return

  const L = await import('leaflet')
  LRef = L
  const stopPoints = mappedStops.value.map((stop) => [stop.lat, stop.lng] as LatLngTuple)
  map = L.map(mapElement.value, { scrollWheelZoom: false })

  editorialLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  })

  satelliteLayer = L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    {
      maxZoom: 18,
      attribution: 'Tiles &copy; Esri',
    },
  )

  editorialLayer.addTo(map)

  const roadOverrides = new Map<number, LatLngTuple[]>()
  const initial = buildAllLegs(mappedStops.value, roadOverrides)
  buildDistanceIndex(initial.pts, initial.modes, mappedStops.value)
  drawBaseLayers(initial.visuals)

  drivenHaloLine = L.polyline([routePoints[0]!], { color: '#7C3AED', weight: 8, opacity: 0.22 }).addTo(map)
  drivenTrailLine = L.polyline([routePoints[0]!], { color: '#7C3AED', weight: 3.5, opacity: 0.96 }).addTo(map)

  markers = mappedStops.value.map((stop, index) => {
    const marker = L.marker([stop.lat, stop.lng], {
      icon: buildStopIcon(index, props.activeIndex === index, false),
    }).addTo(map!)

    const wrapper = document.createElement('div')
    const badge = document.createElement('span')
    badge.className = 'popup-kicker'
    const stopTag = t.value('map.stopLabel', { n: String(index + 1).padStart(2, '0') })
    badge.textContent = isZanzibarStop(stop.name) ? `${stopTag} · ✈ ${t.value('map.flightArrival')}` : stopTag
    wrapper.appendChild(badge)

    const title = document.createElement('strong')
    title.textContent = stop.name
    wrapper.appendChild(title)

    if (stop.fromDay != null && stop.toDay != null && props.rangeLabel) {
      const days = document.createElement('small')
      days.textContent = props.rangeLabel(stop.fromDay, stop.toDay)
      wrapper.appendChild(days)

      const link = document.createElement('a')
      link.href = `#day-${stop.fromDay}`
      link.className = 'popup-jump'
      link.textContent = t.value('map.jumpToDay', { n: stop.fromDay })
      wrapper.appendChild(link)
    }

    marker.bindPopup(wrapper)
    marker.on('click', () => emit('select', index))
    return marker
  })

  vehicleMarker = L.marker(routePoints[0]!, {
    icon: buildVehicleIcon(0, pointModes[0] ?? 'drive'),
    interactive: false,
    zIndexOffset: 500,
  }).addTo(map)

  fullBounds = L.latLngBounds(stopPoints)
  map.fitBounds(fullBounds.pad(0.22))

  // Fetch real OSRM roads for non-flight legs in parallel
  const legFetches = mappedStops.value.slice(0, -1).map(async (stop, i) => {
    if (isFlightLeg(i)) return
    const pts = await fetchDrivingLeg(stop, mappedStops.value[i + 1]!)
    if (pts) roadOverrides.set(i, pts)
  })
  Promise.all(legFetches).then(() => {
    if (!map || roadOverrides.size === 0) return
    const progressRatio = totalDist > 0 ? currentDist / totalDist : 0
    const upgraded = buildAllLegs(mappedStops.value, roadOverrides)
    buildDistanceIndex(upgraded.pts, upgraded.modes, mappedStops.value)
    drawBaseLayers(upgraded.visuals)
    currentDist = progressRatio * totalDist
    renderVehicleAt(currentDist)
  })

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!reduceMotion && containerElement.value) {
    visibilityObserver = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting && !autoStarted) {
            autoStarted = true
            startPlayback()
          }
        }
      },
      { threshold: 0.25 },
    )
    visibilityObserver.observe(containerElement.value)
  }
})

onBeforeUnmount(() => {
  pausePlayback()
  visibilityObserver?.disconnect()
  markers = []
  baseLines = []
  flightBadges = []
  map?.remove()
  map = null
})
</script>

<template>
  <div
    v-if="mappedStops.length >= 2"
    ref="containerElement"
    class="route-map"
    :class="`route-map--${mapStyle}`"
    aria-label="Safari route map"
    role="region"
  >
    <div class="route-map__bar">
      <span class="route-map__bar-title"><AppIcon name="map" /> {{ t('map.title') }}</span>
      <div class="route-map__controls">
        <button
          type="button"
          class="route-map__play"
          :class="{ playing: isPlaying }"
          :aria-label="isPlaying ? t('map.pause') : t('map.play')"
          @click="togglePlayback"
        >
          <AppIcon :name="isPlaying ? 'pause' : 'play'" />
          <span>{{ isPlaying ? t('map.pause') : t('map.play') }}</span>
        </button>

        <div class="route-map__toggle" role="group" aria-label="Map style">
          <button type="button" :class="{ on: mapStyle === 'editorial' }" @click="setLayer('editorial')">
            {{ t('map.styleMap') }}
          </button>
          <button type="button" :class="{ on: mapStyle === 'satellite' }" @click="setLayer('satellite')">
            {{ t('map.styleSatellite') }}
          </button>
        </div>

        <button type="button" class="route-map__reset" @click="resetView">
          <AppIcon name="reset" /> {{ t('map.reset') }}
        </button>
      </div>
    </div>

    <div class="route-map__stage">
      <div ref="mapElement" class="route-map__canvas" />
      <div v-if="liveStatus" class="route-map__hud" aria-live="polite">
        <span class="route-map__hud-dot" :class="{ active: isPlaying }" aria-hidden="true" />
        <span>{{ liveStatus }}</span>
      </div>
    </div>

    <ol class="route-map__legend list-unstyled">
      <li
        v-for="(stop, index) in mappedStops"
        :key="`${stop.name}-${index}`"
        :class="{ active: activeIndex === index || arrivedStopIndex === index }"
        @click="emit('select', index)"
      >
        <span>{{ index + 1 }}</span>{{ stop.name }}
      </li>
    </ol>
  </div>
</template>
