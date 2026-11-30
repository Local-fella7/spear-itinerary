import { RawItinerarySchema, type RawItinerary } from '#shared/schemas/itinerary'

async function loadJson(agent: string, id: string): Promise<unknown> {
  const config = useRuntimeConfig()

  // Offline development: /fixtures/{AGENT}-{ID}.json
  if (config.useFixtures === true || String(config.useFixtures) === 'true') {
    const item = await useStorage('assets:fixtures').getItem(`${agent.toUpperCase()}-${id}.json`)
    if (!item) throw createError({ statusCode: 404, statusMessage: 'Itinerary not found' })
    return typeof item === 'string' ? JSON.parse(item) : item
  }

  const url = `${String(config.sourceBase).replace(/\/+$/, '')}/${encodeURIComponent(agent)}/${encodeURIComponent(id)}`
  let text: string
  try {
    // The API labels JSON as text/html in places, so fetch as text and parse ourselves
    text = await $fetch<string>(url, {
      responseType: 'text',
      timeout: 20_000,
      retry: 1,
      headers: { accept: 'application/json' },
    })
  } catch (err: any) {
    const status = Number(err?.statusCode ?? err?.response?.status ?? 0)
    if (status === 404) throw createError({ statusCode: 404, statusMessage: 'Itinerary not found' })
    throw createError({ statusCode: 502, statusMessage: 'Itinerary source unreachable' })
  }

  try {
    return JSON.parse(text)
  } catch {
    throw createError({ statusCode: 502, statusMessage: 'Itinerary source returned invalid JSON' })
  }
}

/**
 * Fetch and validate the raw Spear itinerary payload.
 * Cached for 60s under a case-normalized key so web views, PDF renders, and
 * translations share a single upstream API call regardless of URL casing.
 */
export const getRawItinerary = defineCachedFunction(
  async (agent: string, id: string): Promise<RawItinerary> => {
    const json = await loadJson(agent, id)
    const parsed = RawItinerarySchema.safeParse(json)
    if (!parsed.success) {
      throw createError({
        statusCode: 502,
        statusMessage: 'Unexpected itinerary format',
        data: {
          issues: parsed.error.issues.slice(0, 5).map((i) => ({ path: i.path.join('.'), message: i.message })),
        },
      })
    }
    return parsed.data
  },
  { name: 'raw-itinerary', maxAge: 60, getKey: (agent: string, id: string) => `${agent.toUpperCase()}:${id}` },
)
