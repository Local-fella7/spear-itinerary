<script setup lang="ts">
import type { Map as LeafletMap } from 'leaflet'
import type { RouteStop } from '#shared/schemas/itinerary'

type MappedStop = RouteStop & { lat: number; lng: number }

const props = withDefaults(
  defineProps<{
    stops: RouteStop[]
    height?: string
    compact?: boolean
    title?: string
    rangeLabel?: (from: number, to: number) => string
  }>(),
  {
    height: '68mm',
    compact: false,
    title: 'Expedition Route Map',
    rangeLabel: undefined,
  },
)

const { t } = useLocale()
const registerPrintTask = inject<((p: Promise<void>) => void) | null>('pdfPrintReady', null)

const mapEl = ref<HTMLElement | null>(null)
const useFallback = ref(false)

const mappedStops = computed(() =>
  props.stops.filter((s): s is MappedStop => s.lat != null && s.lng != null),
)

const displayStops = computed(() => (mappedStops.value.length >= 2 ? mappedStops.value : props.stops))

/** Project lat/lng (or sequential stops) onto a 640x240 SVG viewport for the vector fallback. */
const svgPoints = computed(() => {
  const w = 640
  const h = 240
  const padX = 76
  const padY = 48

  if (mappedStops.value.length >= 2) {
    const lats = mappedStops.value.map((s) => s.lat)
    const lngs = mappedStops.value.map((s) => s.lng)
    const minLat = Math.min(...lats)
    const maxLat = Math.max(...lats)
    const minLng = Math.min(...lngs)
    const maxLng = Math.max(...lngs)
    const spanLat = Math.max(maxLat - minLat, 0.25)
    const spanLng = Math.max(maxLng - minLng, 0.25)

    return mappedStops.value.map((s, i) => ({
      index: i + 1,
      name: s.name,
      days: s.fromDay != null && s.toDay != null && props.rangeLabel ? props.rangeLabel(s.fromDay, s.toDay) : '',
      x: padX + ((s.lng - minLng) / spanLng) * (w - padX * 2),
      y: padY + ((maxLat - s.lat) / spanLat) * (h - padY * 2),
    }))
  }

  const count = Math.max(props.stops.length, 1)
  return props.stops.map((s, i) => {
    const ratio = count === 1 ? 0.5 : i / (count - 1)
    const wave = Math.sin(ratio * Math.PI * 1.4) * 34
    return {
      index: i + 1,
      name: s.name,
      days: s.fromDay != null && s.toDay != null && props.rangeLabel ? props.rangeLabel(s.fromDay, s.toDay) : '',
      x: padX + ratio * (w - padX * 2),
      y: h / 2 - wave,
    }
  })
})

const svgPath = computed(() => {
  const pts = svgPoints.value
  if (pts.length < 2) return ''
  let d = `M ${pts[0]!.x.toFixed(1)} ${pts[0]!.y.toFixed(1)}`
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1]!
    const curr = pts[i]!
    const cx = ((prev.x + curr.x) / 2).toFixed(1)
    const cy = ((prev.y + curr.y) / 2 - 10).toFixed(1)
    d += ` Q ${cx} ${cy} ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`
  }
  return d
})

let map: LeafletMap | null = null

onMounted(() => {
  if (mappedStops.value.length < 2) {
    useFallback.value = true
    return
  }

  const task = new Promise<void>((resolve) => {
    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      resolve()
    }

    const timer = setTimeout(() => {
      if (!settled) {
        useFallback.value = true
        map?.remove()
        map = null
        finish()
      }
    }, 5000)

    ;(async () => {
      if (!mapEl.value) {
        useFallback.value = true
        clearTimeout(timer)
        finish()
        return
      }
      try {
        const L = await import('leaflet')
        const points = mappedStops.value.map((s) => [s.lat, s.lng] as [number, number])
        map = L.map(mapEl.value, {
          zoomControl: false,
          attributionControl: true,
          dragging: false,
          scrollWheelZoom: false,
          doubleClickZoom: false,
          boxZoom: false,
          keyboard: false,
          fadeAnimation: false,
          zoomAnimation: false,
          markerZoomAnimation: false,
        })

        let loadedTiles = 0
        let erroredTiles = 0

        // 100% free OpenStreetMap tiles (no API key required)
        const layer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 18,
          crossOrigin: true,
          attribution: '&copy; OpenStreetMap contributors',
        })

        layer.on('tileload', () => {
          loadedTiles++
        })
        layer.on('tileerror', () => {
          erroredTiles++
        })
        layer.once('load', () => {
          clearTimeout(timer)
          if (loadedTiles === 0 && erroredTiles > 0) {
            useFallback.value = true
            map?.remove()
            map = null
            finish()
            return
          }
          setTimeout(finish, 200)
        })

        layer.addTo(map)

        const isZanzibarName = (n: string) =>
          /\bzanzibar\b|\bstone town\b|\bnungwi\b|\bkendwa\b|\bpaje\b|\bjambiani\b|\bkiwengwa\b|\babeid amani karume\b|\bznz\b/i.test(
            n,
          )

        for (let i = 0; i < mappedStops.value.length - 1; i++) {
          const a = mappedStops.value[i]!
          const b = mappedStops.value[i + 1]!
          const from = points[i]!
          const to = points[i + 1]!
          const isFlight =
            (!isZanzibarName(a.name) && isZanzibarName(b.name)) ||
            (isZanzibarName(a.name) && !isZanzibarName(b.name))

          if (isFlight) {
            const dLat = to[0] - from[0]
            const dLng = to[1] - from[1]
            const midLat = (from[0] + to[0]) / 2 - dLng * 0.24
            const midLng = (from[1] + to[1]) / 2 + dLat * 0.24
            const arc: [number, number][] = []
            for (let s = 0; s <= 24; s++) {
              const t = s / 24
              const inv = 1 - t
              arc.push([
                inv * inv * from[0] + 2 * inv * t * midLat + t * t * to[0],
                inv * inv * from[1] + 2 * inv * t * midLng + t * t * to[1],
              ])
            }
            L.polyline(arc, { color: '#9333EA', weight: 2.8, opacity: 0.9, dashArray: '4 7' }).addTo(map)
            const midPt = arc[12]!
            const nextPt = arc[14]!
            const angle = Math.atan2(-(nextPt[0] - midPt[0]), nextPt[1] - midPt[1]) * (180 / Math.PI)
            const planeIcon = L.divIcon({
              className: 'pdf-map__plane',
              html: `<span style="transform: rotate(${angle.toFixed(1)}deg)"><svg viewBox="0 0 24 24" width="16" height="16" fill="#FFFFFF"><path d="M21 12c0 .75-.6 1.35-1.4 1.45l-5.3.65-4.4 6.4h-2l2.1-6.4-4.7.2-1.8 2.4H2l1.1-4.7L2 7.3h1.5l1.8 2.4 4.7.2L7.9 3.5h2l4.4 6.4 5.3.65c.8.1 1.4.7 1.4 1.45Z"/></svg></span>`,
              iconSize: [26, 26],
              iconAnchor: [13, 13],
            })
            L.marker(midPt, { icon: planeIcon, interactive: false }).addTo(map)
          } else {
            L.polyline([from, to], { color: '#6D28D9', weight: 6, opacity: 0.2 }).addTo(map)
            L.polyline([from, to], { color: '#7C3AED', weight: 2.8, opacity: 0.96, dashArray: '7 6' }).addTo(map)
          }
        }

        mappedStops.value.forEach((stop, index) => {
          const icon = L.divIcon({
            className: 'pdf-map__pin',
            html: `<span>${index + 1}</span>`,
            iconSize: [24, 24],
            iconAnchor: [12, 12],
          })
          L.marker([stop.lat, stop.lng], { icon, interactive: false }).addTo(map!)
        })

        map.fitBounds(L.latLngBounds(points).pad(0.24), { animate: false })
      } catch {
        clearTimeout(timer)
        useFallback.value = true
        finish()
      }
    })()
  })

  registerPrintTask?.(task)
})

onBeforeUnmount(() => {
  map?.remove()
  map = null
})
</script>

<template>
  <figure v-if="displayStops.length" class="pdf-map" :class="{ 'pdf-map--compact': compact }">
    <div class="pdf-map__head">
      <span class="pdf-map__title">{{ title }}</span>
      <span class="pdf-map__count">{{ t('overview.stopsCount', { n: displayStops.length }) }}</span>
    </div>

    <div v-if="!useFallback" ref="mapEl" class="pdf-map__canvas" :style="{ height }" />

    <div v-else class="pdf-map__svg-wrap" :style="{ height }">
      <svg viewBox="0 0 640 240" preserveAspectRatio="xMidYMid meet" role="img" :aria-label="title">
        <defs>
          <pattern id="pdfMapGrid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#DDD6FE" stroke-opacity="0.7" stroke-width="0.7" />
          </pattern>
        </defs>
        <rect width="640" height="240" fill="#F5F3FF" />
        <rect width="640" height="240" fill="url(#pdfMapGrid)" />

        <g transform="translate(596, 34)" opacity="0.65">
          <circle cx="0" cy="0" r="14" fill="none" stroke="#6D28D9" stroke-width="0.9" />
          <path d="M0 -11 L3 0 L0 11 L-3 0 Z" fill="#7C3AED" />
          <path d="M-11 0 L0 -3 L11 0 L0 3 Z" fill="#6D28D9" />
          <text x="0" y="-17" text-anchor="middle" font-size="7" font-weight="700" fill="#6D28D9">N</text>
        </g>

        <path
          v-if="svgPath"
          :d="svgPath"
          fill="none"
          stroke="#6D28D9"
          stroke-opacity="0.16"
          stroke-width="7"
          stroke-linecap="round"
        />
        <path
          v-if="svgPath"
          :d="svgPath"
          fill="none"
          stroke="#7C3AED"
          stroke-width="2.4"
          stroke-dasharray="7 5"
          stroke-linecap="round"
        />

        <g v-for="pt in svgPoints" :key="pt.index" :transform="`translate(${pt.x}, ${pt.y})`">
          <circle r="13" fill="#6D28D9" stroke="#FFFFFF" stroke-width="2.5" />
          <text text-anchor="middle" dy="3.5" font-size="10.5" font-weight="700" fill="#FFFFFF">
            {{ pt.index }}
          </text>
          <text y="24" text-anchor="middle" font-size="9.5" font-weight="700" fill="#171326">
            {{ pt.name }}
          </text>
          <text v-if="pt.days" y="34" text-anchor="middle" font-size="7.5" font-weight="600" fill="#6D28D9">
            {{ pt.days }}
          </text>
        </g>
      </svg>
    </div>

    <figcaption class="pdf-map__legend">
      <div v-for="(s, i) in displayStops" :key="`${s.name}-${i}`" class="pdf-map__item">
        <span class="pdf-map__num">{{ i + 1 }}</span>
        <strong>{{ s.name }}</strong>
        <em v-if="s.fromDay != null && s.toDay != null && rangeLabel">
          {{ rangeLabel(s.fromDay, s.toDay) }}
        </em>
      </div>
    </figcaption>
  </figure>
</template>

<style>
.pdf-map {
  margin: 0 0 6mm;
  border: 0.3mm solid #e4dff0;
  border-radius: 2mm;
  overflow: hidden;
  background: #fff;
  break-inside: avoid;
  page-break-inside: avoid;
}
.pdf-map__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 2.2mm 4mm;
  background: #1e1038;
  color: #fff;
}
.pdf-map__title {
  font-size: 6.4pt;
  font-weight: 700;
  letter-spacing: 0.24em;
  text-transform: uppercase;
}
.pdf-map__count {
  font-size: 6.4pt;
  font-weight: 600;
  letter-spacing: 0.1em;
  color: #c4b5fd;
}
.pdf-map__canvas {
  width: 100%;
  background: #f5f3ff;
}
.pdf-map__canvas .leaflet-tile-pane {
  filter: saturate(88%) contrast(102%);
}
.pdf-map__svg-wrap {
  width: 100%;
  background: #f5f3ff;
  overflow: hidden;
}
.pdf-map__svg-wrap svg {
  display: block;
  width: 100%;
  height: 100%;
}
.pdf-map__legend {
  display: flex;
  flex-wrap: wrap;
  gap: 2mm 4.5mm;
  padding: 2.8mm 4mm;
  background: #fff;
  border-top: 0.25mm solid #ebe7f5;
}
.pdf-map__item {
  display: inline-flex;
  align-items: center;
  gap: 1.6mm;
  font-size: 7.4pt;
  color: #171326;
}
.pdf-map__num {
  display: inline-grid;
  place-items: center;
  width: 4.6mm;
  height: 4.6mm;
  border-radius: 50%;
  background: #1e1038;
  color: #fff;
  font-size: 6.2pt;
  font-weight: 700;
}
.pdf-map__item strong {
  font-weight: 700;
}
.pdf-map__item em {
  font-style: normal;
  font-size: 6.5pt;
  font-weight: 600;
  color: #6d28d9;
}
.pdf-map--compact {
  margin-bottom: 0;
}
.pdf-map--compact .pdf-map__head {
  padding: 1.6mm 3mm;
}
.pdf-map--compact .pdf-map__legend {
  padding: 1.8mm 3mm;
  gap: 1.4mm 3.2mm;
}
.pdf-map .pdf-map__pin {
  display: grid;
  place-items: center;
  background: transparent;
  border: 0;
}
.pdf-map .pdf-map__pin span {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: #1e1038;
  color: #fff;
  border: 2.5px solid #fff;
  font-family: 'Inter Variable', sans-serif;
  font-size: 10px;
  font-weight: 700;
  box-shadow: 0 2px 7px rgba(30, 16, 56, 0.45);
}
.pdf-map .pdf-map__plane {
  display: grid;
  place-items: center;
  background: transparent;
  border: 0;
}
.pdf-map .pdf-map__plane span {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: #7c3aed;
  border: 2px solid #fff;
  box-shadow: 0 2px 6px rgba(76, 29, 149, 0.4);
}
.pdf-map .leaflet-control-attribution {
  font-size: 5.5pt !important;
  background: rgba(255, 255, 255, 0.88) !important;
  color: #645e78 !important;
  padding: 0 3px !important;
}
</style>
