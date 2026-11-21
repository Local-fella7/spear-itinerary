import {
  ItinerarySchema,
  type Itinerary,
  type PaymentStep,
  type PolicyBlock,
  type RawItinerary,
} from '#shared/schemas/itinerary'

const BLOCK_SPLIT = /\n{2,}/

const normText = (s: string) =>
  s
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .trim()

const splitParagraphs = (s: string) =>
  normText(s)
    .split(BLOCK_SPLIT)
    .map((p) => p.replace(/\n/g, ' ').trim())
    .filter(Boolean)

/** The source sometimes returns `host//images/...`; collapse the doubled slash (not the one after the scheme). */
const fixUrl = (u: string) => u.trim().replace(/([^:])\/{2,}/g, '$1/')

const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s(-])([a-z])/g, (_, p, c) => p + c.toUpperCase())

const shortName = (s: string) =>
  s.replace(/\s+(national\s+(park|reserve)|game\s+reserve|conservation\s+area|nature\s+reserve)$/i, '').trim()

function parseDay(raw: string) {
  const blocks = normText(raw)
    .split(BLOCK_SPLIT)
    .map((b) => b.trim())
    .filter(Boolean)

  // The first block is the day title ("Nairobi to Maasai Mara National Reserve")
  let title = ''
  if (blocks.length && !blocks[0]!.includes('\n') && blocks[0]!.length <= 140) title = blocks.shift()!

  let endOfSafari = false
  const paragraphs = blocks
    .filter((b) => {
      if (/^end of safari\.?$/i.test(b)) {
        endOfSafari = true
        return false
      }
      return true
    })
    .map((b) => b.replace(/\n/g, ' '))

  return { title: title.replace(/\.$/, ''), paragraphs, endOfSafari }
}

/**
 * Turns the free-text terms into headings and paragraphs.
 *   "1.Acceptance."                      -> heading
 *   "1.Estimated price increases: Where…" -> paragraph with a bold lead-in
 */
function parsePolicy(text: string): PolicyBlock[] {
  const out: PolicyBlock[] = []
  for (const block of normText(text).split(BLOCK_SPLIT)) {
    const line = block.replace(/\n/g, ' ').trim()
    if (!line) continue

    const heading = line.match(/^(\d+)\.\s*([^.:]{2,60})[.:]?$/)
    if (heading) {
      out.push({ type: 'heading', text: `${heading[1]}. ${heading[2]!.trim()}` })
      continue
    }
    const lead = line.match(/^(\d+)\.\s*([^.:]{2,40}):\s+(.+)$/)
    if (lead) {
      out.push({ type: 'paragraph', lead: `${lead[1]}. ${lead[2]!.trim()}`, text: lead[3]!.trim() })
      continue
    }
    out.push({ type: 'paragraph', lead: '', text: line })
  }
  return out
}

function parsePayment(days: string[], percentage: string[]): PaymentStep[] {
  return percentage
    .map((p, i): PaymentStep => {
      const d = (days[i] ?? '').trim()
      const numeric = /^\d+$/.test(d)
      const pct = Number.parseFloat(p)
      return {
        percentage: Number.isFinite(pct) ? pct : 0,
        trigger: numeric ? 'days_before' : 'confirmation',
        days: numeric ? Number.parseInt(d, 10) : null,
      }
    })
    .filter((s) => s.percentage > 0)
}

export function normalizeItinerary(raw: RawItinerary, agent: string, id: string): Itinerary {
  const banners = raw.topbanners.map(fixUrl).filter(Boolean)

  const destinations = Object.entries(raw.destination_information).map(([rawName, v]) => {
    const fullName = titleCase(normText(rawName))
    const name = shortName(fullName)
    return {
      key: name.toLowerCase(),
      name,
      fullName,
      paragraphs: splitParagraphs(v.description),
      images: v.images.map(fixUrl).filter(Boolean),
    }
  })

  // Placeholder experiences (no text, no images) are dropped instead of rendering empty cards
  const experiences = Object.entries(raw.experiences)
    .map(([name, v]) => ({
      name: normText(name),
      paragraphs: splitParagraphs(v.description),
      images: v.images.map(fixUrl).filter(Boolean),
    }))
    .filter((e) => e.paragraphs.length > 0 || e.images.length > 0)

  const usedImages: Record<string, number> = {}
  const days = Object.entries(raw.itinerarydetails)
    .map(([label, text], index) => {
      const number = Number(label.match(/\d+/)?.[0]) || index + 1
      const parsed = parseDay(text)

      // Match the day to the destination mentioned last in its title ("Maasai Mara to Amboseli" -> Amboseli)
      const lower = parsed.title.toLowerCase()
      let match: (typeof destinations)[number] | null = null
      let at = -1
      for (const d of destinations) {
        const pos = lower.lastIndexOf(d.key)
        if (pos > at) {
          at = pos
          match = d
        }
      }

      let image: string | null = null
      if (match && match.images.length) {
        const n = usedImages[match.key] ?? 0
        image = match.images[n % match.images.length]!
        usedImages[match.key] = n + 1
      } else if (banners.length) {
        image = banners[index % banners.length]!
      }

      return {
        number,
        title: parsed.title,
        paragraphs: parsed.paragraphs,
        destinationKey: match?.key ?? null,
        destination: match?.name ?? null,
        image,
        stay: normText(raw.glance[label]?.property ?? ''),
        endOfSafari: parsed.endOfSafari,
      }
    })
    .sort((a, b) => a.number - b.number)

  const b = raw.bookingdetails
  const bookingName = normText(b.Booking_Name ?? '')
  const travelers =
    Number(bookingName.match(/(\d+)\s*(?:pax|guests?|travell?ers?|people|persons?)/i)?.[1]) || null

  // Destinations in the order they're visited, for titles such as "Maasai Mara, Amboseli and Tsavo West"
  const places: string[] = []
  for (const d of days) if (d.destination && !places.includes(d.destination)) places.push(d.destination)
  if (!places.length) places.push(...destinations.map((d) => d.name))

  const markers = raw.markers
    .filter((m) => m.lat.trim() !== '' && m.lng.trim() !== '')
    .map((m) => ({
      label: normText(m.label),
      title: titleCase(normText(m.title)),
      date: m.date.trim(),
      lat: Number(m.lat),
      lng: Number(m.lng),
      description: m.description === 'desc' ? '' : normText(m.description),
    }))
    .filter((m) => Number.isFinite(m.lat) && Number.isFinite(m.lng))

  const routeStops: { name: string; lat: number | null; lng: number | null; fromDay: number | null; toDay: number | null }[] = []
  const addRouteStop = (name: string, lat: number | null = null, lng: number | null = null, day: number | null = null) => {
    const clean = titleCase(normText(name))
    if (!clean) return
    const existing = routeStops.find((stop) => stop.name.toLowerCase() === clean.toLowerCase())
    if (existing) {
      if (existing.lat == null && lat != null && lng != null) {
        existing.lat = lat
        existing.lng = lng
      }
      if (day != null) existing.toDay = day
      return
    }
    routeStops.push({ name: clean, lat, lng, fromDay: day, toDay: day })
  }

  const firstMarker = markers[0]
  if (firstMarker?.title) addRouteStop(firstMarker.title, firstMarker.lat, firstMarker.lng)
  else addRouteStop(b.Arrival_Point ?? '')

  for (const day of days) {
    if (day.destination) addRouteStop(day.destination, null, null, day.number)
  }

  const lastDay = days.at(-1)
  const terminalMatch = lastDay?.title.match(/(?:drop[- ]?off|transfer|depart(?:ure)?|return)\s+(?:at|to)\s+(.+)$/i)
  if (terminalMatch?.[1]) addRouteStop(terminalMatch[1], null, null, lastDay?.number ?? null)
  else if (b.Departure_Point) addRouteStop(b.Departure_Point)

  const lastMarker = markers.at(-1)
  if (lastMarker && lastMarker !== firstMarker && lastMarker.title) {
    addRouteStop(lastMarker.title, lastMarker.lat, lastMarker.lng)
  }

  return ItinerarySchema.parse({
    id,
    agent,
    lang: 'en',
    translation: 'original',
    banners,
    coverNote: normText(raw.covernote),
    durationDays: days.length,
    nights: Math.max(0, days.length - 1),
    places,
    days,
    destinations,
    experiences,
    policies: {
      terms: parsePolicy(raw.policies.booking),
      payment: parsePayment(raw.policies.payment.days, raw.policies.payment.percentage),
    },
    booking: {
      name: titleCase(bookingName),
      channel: titleCase(normText(b.Agent ?? '')),
      arrivalDate: normText(b.Arrival_Date ?? ''),
      departureDate: normText(b.Departure_Date ?? ''),
      arrivalPoint: titleCase(normText(b.Arrival_Point ?? '')),
      departurePoint: titleCase(normText(b.Departure_Point ?? '')),
      travelers,
      reference: `${agent.toUpperCase()}-${id}`,
    },
    markers,
    routeStops,
  })
}
