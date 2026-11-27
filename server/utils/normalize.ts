import {
  ItinerarySchema,
  type CancellationStep,
  type Itinerary,
  type NoteSection,
  type PaymentStep,
  type PolicyBlock,
  type PriceVariation,
  type Pricing,
  type RawItinerary,
} from '#shared/schemas/itinerary'

const BLOCK_SPLIT = /\n{2,}/

const normText = (s: string) =>
  s
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/([a-zA-Z])\?(s|re|ve|ll|d|t|m)\b/g, "$1'$2")
    .trim()

const splitParagraphs = (s: string) =>
  normText(s)
    .split(BLOCK_SPLIT)
    .map((p) => p.replace(/\n/g, ' ').trim())
    .filter(Boolean)

/** The source sometimes returns `host//images/...` or unencoded spaces; normalize cleanly. */
const fixUrl = (u: string) =>
  u
    .trim()
    .replace(/([^:])\/{2,}/g, '$1/')
    .replace(/ /g, '%20')

/** Reject empty strings, directory-only URLs (`.../lake_natron/`), or missing basenames (`.../.jpg`). */
function cleanMediaUrl(u: string, extensions?: RegExp): string | null {
  const fixed = fixUrl(u)
  if (!fixed || !/^https?:\/\/.+/.test(fixed)) return null
  try {
    const { pathname } = new URL(fixed)
    if (!pathname || pathname.endsWith('/')) return null
    const file = pathname.split('/').pop() ?? ''
    if (!file || file.startsWith('.')) return null
    if (extensions && !extensions.test(file)) return null
    return fixed
  } catch {
    return null
  }
}

const IMAGE_EXT = /\.(jpe?g|png|webp|gif|avif|svg)$/i

const cleanImageUrls = (urls: string[]) =>
  urls.map((u) => cleanMediaUrl(u, IMAGE_EXT)).filter((u): u is string => Boolean(u))

const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s(-])([a-z])/g, (_, p, c) => p + c.toUpperCase())

const shortName = (s: string) =>
  s
    .replace(/\s+(national\s+(park|reserve)|game\s+reserve|conservation\s+area(\s+authority)?|nature\s+reserve)$/i, '')
    .trim()

const normKey = (s: string) => normText(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

/** Convert DD/MM/YYYY or YYYY-MM-DD to ISO YYYY-MM-DD for reliable cross-matching. */
function toIsoDate(s: string): string | null {
  const v = s.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v
  const dmy = v.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`
  return null
}

function parseDay(raw: string) {
  const blocks = normText(raw)
    .split(BLOCK_SPLIT)
    .map((b) => b.trim())
    .filter(Boolean)

  // The first block is the day title ("Nairobi to Maasai Mara National Reserve")
  let title = ''
  if (blocks.length && !blocks[0]!.includes('\n') && blocks[0]!.length <= 140) {
    const rawTitle = blocks.shift()!
    // Convert ALL-CAPS titles into readable title case
    title = rawTitle === rawTitle.toUpperCase() && /[A-Z]/.test(rawTitle) ? titleCase(rawTitle) : rawTitle
  }

  let endOfSafari = false
  let inlineStay = ''
  let mealPlan = ''
  const paragraphs: string[] = []

  for (const block of blocks) {
    if (/^end of safari\.?$/i.test(block)) {
      endOfSafari = true
      continue
    }

    // Extract inline Accommodation: / Meal plan: metadata lines
    const keptLines: string[] = []
    for (const line of block.split('\n')) {
      const acc = line.match(/^accommodation\s*:\s*(.+)$/i)
      if (acc) {
        inlineStay = acc[1]!.trim()
        continue
      }
      const meal = line.match(/^meal\s*plan\s*:\s*(.+)$/i)
      if (meal) {
        mealPlan = meal[1]!.trim()
        continue
      }
      keptLines.push(line)
    }

    const joined = keptLines.join(' ').trim()
    if (joined) paragraphs.push(joined)
  }

  return { title: title.replace(/\.$/, ''), paragraphs, endOfSafari, inlineStay, mealPlan }
}

/**
 * Turns free-text policies or notes into structured headings, bullet lists, and paragraphs.
 * Supports:
 *   "1.Acceptance."                      -> heading
 *   "1.Estimated price increases: Where…" -> paragraph with bold lead-in
 *   "SAFARI PACKING LIST"                -> heading (ALL-CAPS short line)
 *   "- Bullet item"                      -> grouped list block
 */
function parseRichBlocks(text: string): PolicyBlock[] {
  const out: PolicyBlock[] = []
  const cleaned = normText(text)
  if (!cleaned) return out

  for (const block of cleaned.split(BLOCK_SPLIT)) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
    if (!lines.length) continue

    let idx = 0
    // Optional ALL-CAPS subheading at the top of a block (e.g. "SAFARI PACKING LIST")
    if (
      lines.length > 1 &&
      lines[0]!.length <= 65 &&
      !lines[0]!.startsWith('-') &&
      lines[0]! === lines[0]!.toUpperCase() &&
      /[A-Z]{3,}/.test(lines[0]!)
    ) {
      out.push({ type: 'heading', text: titleCase(lines[0]!.replace(/\.$/, '')) })
      idx = 1
    }

    const rest = lines.slice(idx)
    const bulletLines = rest.filter((l) => /^[-•*]\s+/.test(l))

    if (bulletLines.length > 0 && bulletLines.length === rest.length) {
      out.push({
        type: 'list',
        items: rest.map((l) => l.replace(/^[-•*]\s+/, '').trim()).filter(Boolean),
      })
      continue
    }

    const line = rest.join(' ').trim()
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

function parseCancellation(days: string[], percentage: string[]): CancellationStep[] {
  return percentage
    .map((p, i) => {
      const d = Number.parseInt((days[i] ?? '').trim(), 10)
      const pct = Number.parseFloat(p)
      return {
        days: Number.isFinite(d) && d >= 0 ? d : -1,
        percentage: Number.isFinite(pct) ? pct : 0,
      }
    })
    .filter((s) => s.days >= 0 && s.percentage > 0)
    .sort((a, b) => a.days - b.days)
}

function parsePricing(rawPrices: Record<string, string>[], rawDiscount: string): Pricing | null {
  if (!rawPrices.length) return null

  let currency = 'USD'
  const lines = rawPrices
    .map((row) => {
      const amountEntry = Object.entries(row).find(([k]) => /amount/i.test(k))
      if (amountEntry) {
        const curMatch = amountEntry[0].match(/in\s+([A-Z]{3})\b/i)
        if (curMatch?.[1]) currency = curMatch[1].toUpperCase()
      }
      const type = normText(row.Type ?? row.type ?? '')
      const pax = Number.parseInt(row.Pax ?? row.pax ?? '0', 10) || 0
      const perPerson = Number.parseFloat(row['Per Person'] ?? row.per_person ?? '0') || 0
      const amount = Number.parseFloat(amountEntry?.[1] ?? '0') || pax * perPerson
      return { type, pax, perPerson, amount }
    })
    .filter((l) => l.type || l.amount > 0)

  if (!lines.length) return null

  const subtotal = Number(lines.reduce((sum, l) => sum + l.amount, 0).toFixed(2))
  const discountVal = Number.parseFloat(rawDiscount)
  const discount = Number.isFinite(discountVal) && discountVal > 0 ? Number(discountVal.toFixed(2)) : 0
  const total = Number(Math.max(0, subtotal - discount).toFixed(2))

  return { currency, lines, subtotal, discount, total }
}

function parseVariations(rawVariations: Record<string, number[]>): PriceVariation[] {
  return Object.entries(rawVariations)
    .filter(([, values]) => values.length > 0)
    .sort(([a], [b]) => {
      const na = Number(a)
      const nb = Number(b)
      if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb
      return a.localeCompare(b)
    })
    .map(([key, values]): PriceVariation => {
      const sum = values.reduce((acc, n) => acc + n, 0)
      const amount = Number(sum.toFixed(2))
      const num = Number.parseInt(key, 10)
      if (num >= 1 && num <= 7) return { key, kind: 'pax', pax: num, amount }
      if (num === 8) return { key, kind: 'srs', pax: null, amount }
      if (num === 9) return { key, kind: 'trr', pax: null, amount }
      return { key, kind: 'other', pax: null, amount }
    })
}

export function normalizeItinerary(raw: RawItinerary, agent: string, id: string): Itinerary {
  const logo = cleanMediaUrl(raw.logo, IMAGE_EXT)
  const banners = cleanImageUrls(raw.topbanners)

  const partners = Object.entries(raw.partners)
    .map(([name, url]) => ({ name: normText(name), logo: cleanMediaUrl(url, IMAGE_EXT) }))
    .filter((p): p is { name: string; logo: string } => Boolean(p.name && p.logo))

  const allDestinations = Object.entries(raw.destination_information).map(([rawName, v]) => {
    const fullName = titleCase(normText(rawName))
    const name = shortName(fullName)
    return {
      key: name.toLowerCase(),
      name,
      fullName,
      paragraphs: splitParagraphs(v.description),
      images: cleanImageUrls(v.images),
    }
  })
  // Showcase only destinations that have real content (description or valid photos)
  const destinations = allDestinations.filter((d) => d.paragraphs.length > 0 || d.images.length > 0)

  const properties = Object.entries(raw.property_information)
    .map(([rawName, v]) => {
      const name = titleCase(normText(rawName))
      return {
        key: normKey(name),
        name,
        paragraphs: splitParagraphs(v.description),
        images: cleanImageUrls(v.images),
      }
    })
    .filter((p) => p.paragraphs.length > 0 || p.images.length > 0)

  // Placeholder experiences (no text, no images) are dropped instead of rendering empty cards
  const experiences = Object.entries(raw.experiences)
    .map(([name, v]) => ({
      name: normText(name),
      paragraphs: splitParagraphs(v.description),
      images: cleanImageUrls(v.images),
    }))
    .filter((e) => e.paragraphs.length > 0 || e.images.length > 0)

  const vehicles = Object.entries(raw.vehicle_descriptions)
    .map(([name, v]) => ({
      name: normText(name),
      paragraphs: splitParagraphs(v.description),
      images: cleanImageUrls(v.images),
    }))
    .filter((v) => v.paragraphs.length > 0 || v.images.length > 0)

  const notes: NoteSection[] = Object.entries(raw.notes)
    .map(([title, body]) => ({
      title: titleCase(normText(title)),
      blocks: parseRichBlocks(body),
    }))
    .filter((n) => n.blocks.length > 0)

  // Index glance entries by exact key, embedded date, and day number
  type GlanceEntry = { location: string; property: string; date: string }
  const glanceByKey = new Map<string, GlanceEntry>()
  const glanceByDate = new Map<string, GlanceEntry>()
  const glanceByDayNum = new Map<number, GlanceEntry>()

  for (const [gKey, gVal] of Object.entries(raw.glance)) {
    const dateMatch = gKey.match(/(\d{2}\/\d{2}\/\d{4}|\d{4}-\d{2}-\d{2})/)
    const date = dateMatch?.[1] ?? ''
    const entry: GlanceEntry = {
      location: normText(gVal.location),
      property: normText(gVal.property),
      date,
    }
    glanceByKey.set(gKey.trim(), entry)
    if (date) {
      glanceByDate.set(date, entry)
      const iso = toIsoDate(date)
      if (iso) glanceByDate.set(iso, entry)
    }
    const dayMatch = gKey.match(/day\s*(\d+)/i)
    if (dayMatch) glanceByDayNum.set(Number(dayMatch[1]), entry)
  }

  const findProperty = (stayName: string) => {
    const k = normKey(stayName)
    if (!k) return null
    return (
      properties.find((p) => p.key === k) ??
      properties.find((p) => p.key.includes(k) || k.includes(p.key)) ??
      null
    )
  }

  const findDestination = (text: string) => {
    const lower = text.toLowerCase()
    let match: (typeof allDestinations)[number] | null = null
    let at = -1
    for (const d of allDestinations) {
      const pos = lower.lastIndexOf(d.key)
      if (pos > at) {
        at = pos
        match = d
      }
    }
    return match
  }

  const usedImages: Record<string, number> = {}
  const dayEntries = Object.entries(raw.itinerarydetails)
  const hasExplicitDayKeys = dayEntries.every(([label]) => /^day\s*\d+/i.test(label.trim()))

  const days = dayEntries
    .map(([label, text], index) => {
      const trimmedLabel = label.trim()
      const dayNumMatch = trimmedLabel.match(/^day\s*(\d+)/i)
      const isDateKey = /^\d{2}\/\d{2}\/\d{4}$/.test(trimmedLabel) || /^\d{4}-\d{2}-\d{2}$/.test(trimmedLabel)

      const number = dayNumMatch ? Number(dayNumMatch[1]) : index + 1
      const glanceEntry =
        glanceByKey.get(trimmedLabel) ??
        (isDateKey ? glanceByDate.get(trimmedLabel) ?? glanceByDate.get(toIsoDate(trimmedLabel) ?? '') : undefined) ??
        glanceByDayNum.get(number)

      const date = isDateKey ? trimmedLabel : glanceEntry?.date ?? ''
      const parsed = parseDay(text)

      // Match destination from title first, then fall back to glance location
      let match = findDestination(parsed.title)
      if (!match && glanceEntry?.location && !/^departure$/i.test(glanceEntry.location)) {
        match = findDestination(glanceEntry.location)
      }

      const stay = normText(glanceEntry?.property || parsed.inlineStay)
      const matchedProp = findProperty(stay)

      let image: string | null = null
      if (match && match.images.length) {
        const n = usedImages[match.key] ?? 0
        image = match.images[n % match.images.length]!
        usedImages[match.key] = n + 1
      } else if (matchedProp && matchedProp.images.length) {
        const propKey = `prop:${matchedProp.key}`
        const n = usedImages[propKey] ?? 0
        image = matchedProp.images[n % matchedProp.images.length]!
        usedImages[propKey] = n + 1
      } else if (banners.length) {
        image = banners[index % banners.length]!
      }

      const fallbackDest =
        !match && glanceEntry?.location && !/^departure$/i.test(glanceEntry.location)
          ? titleCase(glanceEntry.location)
          : null

      return {
        number,
        date,
        title: parsed.title,
        paragraphs: parsed.paragraphs,
        destinationKey: match?.key ?? null,
        destination: match?.name ?? fallbackDest,
        image,
        stay,
        propertyKey: matchedProp?.key ?? null,
        mealPlan: parsed.mealPlan,
        endOfSafari: parsed.endOfSafari,
      }
    })
    .sort((a, b) => (hasExplicitDayKeys ? a.number - b.number : 0))

  const b = raw.bookingdetails
  const bookingName = normText(b.Booking_Name ?? '')
  const travelers =
    Number(
      bookingName.match(/(\d+)\s*(?:pax|guests?|travell?ers?|people|persons?)/i)?.[1] ??
        bookingName.match(/\bx\s*(\d+)\b/i)?.[1],
    ) || null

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

  if (markers.length >= 2) {
    // Use exact GPS markers directly when the source provides a full route
    const dayByIso = new Map<string, number>()
    for (const d of days) {
      const iso = toIsoDate(d.date)
      if (iso) dayByIso.set(iso, d.number)
    }

    for (const m of markers) {
      const clean = titleCase(normText(m.title))
      if (!clean) continue
      const iso = toIsoDate(m.date)
      const matchedDay = iso ? dayByIso.get(iso) ?? null : null
      const prev = routeStops.at(-1)
      if (prev && prev.name.toLowerCase() === clean.toLowerCase()) {
        if (matchedDay != null) prev.toDay = matchedDay
        continue
      }
      routeStops.push({ name: clean, lat: m.lat, lng: m.lng, fromDay: matchedDay, toDay: matchedDay })
    }
  } else {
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
  }

  const includes = raw.price_includes.map(normText).filter(Boolean)
  const excludes = raw.prices_excludes.map(normText).filter(Boolean)

  return ItinerarySchema.parse({
    id,
    agent,
    lang: 'en',
    translation: 'original',
    logo,
    videoClip: null,
    banners,
    partners,
    coverNote: normText(raw.covernote),
    durationDays: days.length,
    nights: Math.max(0, days.length - 1),
    places,
    days,
    destinations,
    properties,
    experiences,
    vehicles,
    notes,
    pricing: parsePricing(raw.prices, raw.price_discount),
    variations: parseVariations(raw.variations),
    includes,
    excludes,
    policies: {
      terms: parseRichBlocks(raw.policies.booking),
      payment: parsePayment(raw.policies.payment.days, raw.policies.payment.percentage),
      cancellation: parseCancellation(raw.policies.cancellation.days, raw.policies.cancellation.percentage),
      refund: parseRichBlocks(raw.policies.refund),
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
