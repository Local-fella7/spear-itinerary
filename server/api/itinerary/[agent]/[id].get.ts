import { z } from 'zod'
import { AgentSchema, ItineraryIdSchema, LangSchema } from '#shared/schemas/itinerary'

/**
 * GET /api/itinerary/:agent/:id?lang=sw
 * Fetches the Spear itinerary, validates it with Zod, normalizes it and (optionally) translates it.
 */
export default defineEventHandler(async (event) => {
  const { agent, id } = await getValidatedRouterParams(
    event,
    z.object({ agent: AgentSchema, id: ItineraryIdSchema }).parse,
  )
  const { lang } = await getValidatedQuery(event, z.object({ lang: LangSchema.default('en') }).parse)

  const raw = await getRawItinerary(agent, id)
  const normalized = await resolveRouteStops(normalizeItinerary(raw, agent, id))
  const itinerary = await translateItinerary(normalized, lang)

  setHeader(event, 'cache-control', 'public, max-age=60, stale-while-revalidate=300')
  return itinerary
})
