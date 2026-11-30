import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, it } from 'node:test'
import { cssString } from '../app/utils/pdf.ts'
import { normalizeItinerary } from '../server/utils/normalize.ts'
import { getBrand } from '../shared/brands.ts'
import { makeT } from '../shared/i18n/messages.ts'
import { AgentSchema, ItineraryIdSchema, ItinerarySchema, RawItinerarySchema } from '../shared/schemas/itinerary.ts'
import { isZanzibarStop, titleCase, toIsoDate } from '../shared/utils/text.ts'

describe('Shared text and date helpers', () => {
  it('formats titleCase, toIsoDate, and Zanzibar flight detection', () => {
    assert.equal(titleCase('MAASAI MARA NATIONAL RESERVE'), 'Maasai Mara National Reserve')
    assert.equal(toIsoDate('25/12/2026'), '2026-12-25')
    assert.equal(toIsoDate('2026-12-25'), '2026-12-25')
    assert.equal(toIsoDate('TBA'), null)
    assert.equal(isZanzibarStop('Stone Town'), true)
    assert.equal(isZanzibarStop('Maasai Mara'), false)
  })

  it('escapes CSS strings against quotes, backslashes, and </style> breakouts', () => {
    const escaped = cssString('Safari "VIP" </style><script>alert(1)</script>')
    assert.ok(!escaped.includes('</style>'))
    assert.ok(escaped.includes('\\"VIP\\"'))
    assert.ok(escaped.includes('\\3c /style\\3e '))
  })
})

describe('Route param & brand safety', () => {
  it('accepts valid agent/id and rejects traversal or injection attempts', () => {
    assert.equal(AgentSchema.safeParse('WARRIORS').success, true)
    assert.equal(AgentSchema.safeParse('../etc/passwd').success, false)
    assert.equal(ItineraryIdSchema.safeParse('13107200').success, true)
    assert.equal(ItineraryIdSchema.safeParse('13107200;rm').success, false)
  })

  it('derives a clean fallback brand for unknown agent codes', () => {
    const brand = getBrand('serengeti-explorers')
    assert.equal(brand.name, 'Serengeti Explorers')
    assert.equal(brand.initials, 'SE')
  })
})

describe('Itinerary normalization & missing-data resilience', () => {
  it('normalizes the full WARRIORS-13107200 fixture cleanly', () => {
    const rawJson = JSON.parse(readFileSync(resolve(process.cwd(), 'fixtures/WARRIORS-13107200.json'), 'utf8'))
    const raw = RawItinerarySchema.parse(rawJson)
    const normalized = normalizeItinerary(raw, 'WARRIORS', '13107200')

    assert.ok(ItinerarySchema.parse(normalized))
    assert.ok(normalized.days.length > 0)
    assert.equal(normalized.agent, 'WARRIORS')
    assert.equal(normalized.id, '13107200')
    assert.equal(normalized.booking.reference, 'WARRIORS-13107200')
  })

  it('normalizes a minimal/sparse payload with missing optional fields without breaking', () => {
    const sparseRaw = RawItinerarySchema.parse({
      itinerarydetails: {
        'Day 1': 'Arrival Day\n\nWelcome to East Africa.\n\nEnd of Safari',
      },
      // All other fields omitted or null
      logo: null,
      topbanners: null,
      covernote: null,
      destination_information: null,
      property_information: null,
      experiences: null,
      vehicle_descriptions: null,
      notes: null,
      policies: null,
      prices: null,
      variations: null,
      bookingdetails: null,
      markers: null,
      partners: null,
    })

    const normalized = normalizeItinerary(sparseRaw, 'NEW_AGENT', '999')
    assert.equal(normalized.durationDays, 1)
    assert.equal(normalized.nights, 0)
    assert.equal(normalized.logo, null)
    assert.deepEqual(normalized.places, [])
    assert.deepEqual(normalized.destinations, [])
    assert.deepEqual(normalized.properties, [])
    assert.deepEqual(normalized.experiences, [])
    assert.deepEqual(normalized.vehicles, [])
    assert.equal(normalized.pricing, null)
    assert.deepEqual(normalized.routeStops, [])
    assert.equal(normalized.days[0]?.endOfSafari, true)

    // Fallback title should work cleanly across all 6 languages when places is empty
    for (const lang of ['en', 'sw', 'fr', 'de', 'es', 'it'] as const) {
      const t = makeT(lang)
      const fallback = t('hero.titleFallback', { days: normalized.durationDays })
      assert.ok(fallback.includes('1') && !fallback.includes('{days}'))
    }
  })

  it('rejects unsafe or broken media URLs and repairs doubled slashes', () => {
    const raw = RawItinerarySchema.parse({
      logo: 'javascript:alert(1)',
      topbanners: [
        'https://spear.co.tz//images/banner 1.jpg',
        'https://spear.co.tz/images/',
        'data:image/svg+xml,<svg onload=alert(1)>',
      ],
      itinerarydetails: {
        'Day 1': 'Test Day\n\nDetails here.',
      },
    })

    const normalized = normalizeItinerary(raw, 'WARRIORS', '1')
    assert.equal(normalized.logo, null)
    assert.deepEqual(normalized.banners, ['https://spear.co.tz/images/banner%201.jpg'])
  })
})
