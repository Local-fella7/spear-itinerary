import { ItinerarySchema, type Itinerary, type Lang, type PolicyBlock } from '#shared/schemas/itinerary'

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
  const blocks = (arr: PolicyBlock[]) => {
    for (const b of arr) {
      if (b.type === 'list') list(b.items)
      else {
        if (b.type === 'paragraph' && b.lead) field(b, 'lead')
        field(b, 'text')
      }
    }
  }

  field(it, 'coverNote')
  for (const d of it.days) {
    field(d, 'title')
    if (d.mealPlan) field(d, 'mealPlan')
    list(d.paragraphs)
  }
  for (const d of it.destinations) list(d.paragraphs)
  for (const p of it.properties) list(p.paragraphs)
  for (const e of it.experiences) {
    field(e, 'name')
    list(e.paragraphs)
  }
  for (const v of it.vehicles) {
    field(v, 'name')
    list(v.paragraphs)
  }
  for (const n of it.notes) {
    field(n, 'title')
    blocks(n.blocks)
  }
  if (it.pricing) {
    for (const line of it.pricing.lines) field(line, 'type')
  }
  list(it.includes)
  list(it.excludes)
  blocks(it.policies.terms)
  blocks(it.policies.refund)

  const { texts, status } = await translateTexts(
    refs.map((r) => r.get()),
    lang,
  )
  refs.forEach((r, i) => r.set(texts[i]!))

  it.lang = lang
  it.translation = status === 'translated' ? 'translated' : 'unavailable'
  return ItinerarySchema.parse(it)
}
