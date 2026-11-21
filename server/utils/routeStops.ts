import { ItinerarySchema, type Itinerary, type RouteStop } from '#shared/schemas/itinerary'

type NominatimResult = { lat: string; lon: string }

// Frequently used stops resolve instantly and keep the Kenya safari map available offline.
const knownStops: Record<string, { lat: number; lng: number }> = {
  'maasai mara': { lat: -1.484, lng: 35.1439 },
  'maasai mara national reserve': { lat: -1.484, lng: 35.1439 },
  amboseli: { lat: -2.6527, lng: 37.2606 },
  'amboseli national park': { lat: -2.6527, lng: 37.2606 },
  'tsavo west': { lat: -3.4039, lng: 37.7995 },
  'tsavo west national park': { lat: -3.4039, lng: 37.7995 },
  'voi sgr station': { lat: -3.3943, lng: 38.556 },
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
