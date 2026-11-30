import { ItinerarySchema, type Itinerary, type RouteStop } from '#shared/schemas/itinerary'

type NominatimResult = { lat: string; lon: string }

// Frequently used East African safari hubs and parks resolve instantly without
// hitting the external Nominatim rate limit and keep maps available offline.
const knownStops: Record<string, { lat: number; lng: number }> = {
  nairobi: { lat: -1.2921, lng: 36.8219 },
  'jomo kenyatta international airport': { lat: -1.3192, lng: 36.9278 },
  jkia: { lat: -1.3192, lng: 36.9278 },
  'wilson airport': { lat: -1.3217, lng: 36.8148 },
  'maasai mara': { lat: -1.484, lng: 35.1439 },
  'maasai mara national reserve': { lat: -1.484, lng: 35.1439 },
  amboseli: { lat: -2.6527, lng: 37.2606 },
  'amboseli national park': { lat: -2.6527, lng: 37.2606 },
  'tsavo west': { lat: -3.4039, lng: 37.7995 },
  'tsavo west national park': { lat: -3.4039, lng: 37.7995 },
  'tsavo east': { lat: -2.7833, lng: 38.7667 },
  'tsavo east national park': { lat: -2.7833, lng: 38.7667 },
  'lake nakuru': { lat: -0.3667, lng: 36.0833 },
  'lake nakuru national park': { lat: -0.3667, lng: 36.0833 },
  'lake naivasha': { lat: -0.7667, lng: 36.35 },
  samburu: { lat: 0.5692, lng: 37.5343 },
  'samburu national reserve': { lat: 0.5692, lng: 37.5343 },
  'voi sgr station': { lat: -3.3943, lng: 38.556 },
  mombasa: { lat: -4.0435, lng: 39.6682 },
  diani: { lat: -4.3167, lng: 39.5667 },
  'diani beach': { lat: -4.3167, lng: 39.5667 },
  arusha: { lat: -3.3869, lng: 36.683 },
  'kilimanjaro international airport': { lat: -3.4294, lng: 37.0745 },
  serengeti: { lat: -2.3333, lng: 34.8333 },
  'serengeti national park': { lat: -2.3333, lng: 34.8333 },
  ngorongoro: { lat: -3.1618, lng: 35.5877 },
  'ngorongoro conservation area': { lat: -3.1618, lng: 35.5877 },
  tarangire: { lat: -3.8333, lng: 36.0 },
  'tarangire national park': { lat: -3.8333, lng: 36.0 },
  'lake manyara': { lat: -3.5333, lng: 35.8167 },
  'lake manyara national park': { lat: -3.5333, lng: 35.8167 },
  zanzibar: { lat: -6.1659, lng: 39.2026 },
  'zanzibar island': { lat: -6.1659, lng: 39.2026 },
  'stone town': { lat: -6.1659, lng: 39.2026 },
  'zanzibar airport': { lat: -6.222, lng: 39.2249 },
}

const geocode = defineCachedFunction(
  async (name: string): Promise<{ lat: number; lng: number } | null> => {
    const known = knownStops[name.trim().toLowerCase()]
    if (known) return known
    const config = useRuntimeConfig()
    try {
      const results = await $fetch<NominatimResult[]>('/search', {
        baseURL: String(config.geocoderBase).replace(/\/+$/, ''),
        query: { q: name, format: 'jsonv2', limit: 1 },
        headers: { accept: 'application/json', 'user-agent': 'Spear Itinerary Studio route map' },
        timeout: 8_000,
        retry: 0,
      })
      const result = results[0]
      if (!result) return null
      const lat = Number(result.lat)
      const lng = Number(result.lon)
      return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null
    } catch {
      return null
    }
  },
  { name: 'route-stop-geocode', maxAge: 60 * 60 * 24 * 30, getKey: (name: string) => name.toLowerCase() },
)

/** Fill in missing map coordinates without letting an unavailable geocoder block an itinerary response. */
export async function resolveRouteStops(itinerary: Itinerary): Promise<Itinerary> {
  const resolved: RouteStop[] = []
  for (const stop of itinerary.routeStops) {
    if (stop.lat != null && stop.lng != null) {
      resolved.push(stop)
      continue
    }
    const point = await geocode(stop.name)
    resolved.push({ ...stop, lat: point?.lat ?? null, lng: point?.lng ?? null })
  }
  return ItinerarySchema.parse({ ...itinerary, routeStops: resolved })
}
