import { ItinerarySchema, type Itinerary, type Lang } from '#shared/schemas/itinerary'

type Ref = { get: () => string; set: (v: string) => void }

/** Translate every customer-facing sentence of an itinerary; structure, names and numbers stay untouched. */
export async function translateItinerary(source: Itinerary, lang: Lang): Promise<Itinerary> {
  if (lang === 'en') return source

  const it = structuredClone(source)
  const refs: Ref[] = []

  const field = (obj: any, key: string) =>
    refs.push({ get: () => obj[key] as string, set: (v) => void (obj[key] = v) })
  const list = (arr: string[]) =>
    arr.forEach((_, i) => refs.push({ get: () => arr[i]!, set: (v) => void (arr[i] = v) }))

  field(it, 'coverNote')
  for (const d of it.days) {
    field(d, 'title')
    list(d.paragraphs)
  }
  for (const d of it.destinations) list(d.paragraphs)
  for (const e of it.experiences) {
    field(e, 'name')
    list(e.paragraphs)
  }
  for (const b of it.policies.terms) {
    if (b.type === 'paragraph' && b.lead) field(b, 'lead')
    field(b, 'text')
  }

  const { texts, status } = await translateTexts(
    refs.map((r) => r.get()),
    lang,
  )
  refs.forEach((r, i) => r.set(texts[i]!))

  it.lang = lang
  it.translation = status === 'translated' ? 'translated' : 'unavailable'
  return ItinerarySchema.parse(it)
}
