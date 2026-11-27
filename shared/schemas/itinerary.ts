import { z } from 'zod'

/* -------------------------------------------------------------------------- */
/*  Shared constants                                                          */
/* -------------------------------------------------------------------------- */

export const LANGS = ['en', 'sw', 'fr', 'de', 'es', 'it'] as const
export const LangSchema = z.enum(LANGS)
export type Lang = z.infer<typeof LangSchema>

export const TEMPLATES = ['heritage', 'savanna', 'brief'] as const
export const TemplateSchema = z.enum(TEMPLATES)
export type TemplateId = z.infer<typeof TemplateSchema>

export const AgentSchema = z.string().regex(/^[A-Za-z0-9_-]{1,40}$/, 'Invalid agent code')
export const ItineraryIdSchema = z.string().regex(/^\d{1,12}$/, 'Invalid itinerary id')

/* -------------------------------------------------------------------------- */
/*  RAW — exactly what https://spear.co.tz/index.php/api/itinerary/... returns */
/*  The API is loose (nulls, empty strings, numbers-as-strings), so every      */
/*  field is coerced to a predictable shape here.                              */
/* -------------------------------------------------------------------------- */

const looseString = z
  .union([z.string(), z.number()])
  .nullish()
  .transform((v) => (v == null ? '' : String(v)))

const stringList = z
  .array(z.union([z.string(), z.number()]).transform(String))
  .nullish()
  .transform((v) => v ?? [])

const numberList = z
  .array(z.union([z.number(), z.string()]).transform((v) => Number(v)))
  .nullish()
  .transform((v) => (v ?? []).filter((n) => Number.isFinite(n)))

const RawPlaceSchema = z.object({
  description: looseString,
  images: stringList,
})

const RawScheduleSchema = z
  .object({ days: stringList, percentage: stringList })
  .nullish()
  .transform((v) => v ?? { days: [], percentage: [] })

export const RawItinerarySchema = z.object({
  ZID: looseString,
  logo: looseString,
  videoclip: looseString,
  topbanners: stringList,
  partners: z
    .record(z.string(), looseString)
    .nullish()
    .transform((v) => v ?? {}),
  glance: z
    .record(z.string(), z.object({ location: looseString, property: looseString }))
    .nullish()
    .transform((v) => v ?? {}),
  covernote: looseString,
  itinerarydetails: z
    .record(z.string(), looseString)
    .refine((v) => Object.keys(v).length > 0, 'itinerarydetails has no days'),
  property_information: z
    .record(z.string(), RawPlaceSchema)
    .nullish()
    .transform((v) => v ?? {}),
  experiences: z
    .record(z.string(), RawPlaceSchema)
    .nullish()
    .transform((v) => v ?? {}),
  destination_information: z
    .record(z.string(), RawPlaceSchema)
    .nullish()
    .transform((v) => v ?? {}),
  vehicle_descriptions: z
    .record(z.string(), RawPlaceSchema)
    .nullish()
    .transform((v) => v ?? {}),
  notes: z
    .record(z.string(), looseString)
    .nullish()
    .transform((v) => v ?? {}),
  policies: z
    .object({
      booking: looseString,
      payment: RawScheduleSchema,
      cancellation: RawScheduleSchema,
      refund: looseString,
    })
    .nullish()
    .transform(
      (v) =>
        v ?? {
          booking: '',
          payment: { days: [], percentage: [] },
          cancellation: { days: [], percentage: [] },
          refund: '',
        },
    ),
  prices: z
    .array(z.record(z.string(), looseString))
    .nullish()
    .transform((v) => v ?? []),
  price_discount: looseString,
  price_includes: stringList,
  prices_excludes: stringList,
  variations: z
    .record(z.string(), numberList)
    .nullish()
    .transform((v) => v ?? {}),
  bookingdetails: z
    .record(z.string(), looseString)
    .nullish()
    .transform((v) => v ?? {}),
  markers: z
    .array(
      z.object({
        date: looseString,
        title: looseString,
        lat: looseString,
        lng: looseString,
        description: looseString,
        label: looseString,
      }),
    )
    .nullish()
    .transform((v) => v ?? []),
})
export type RawItinerary = z.output<typeof RawItinerarySchema>

/* -------------------------------------------------------------------------- */
/*  NORMALIZED — what the web view and the PDF templates consume               */
/* -------------------------------------------------------------------------- */

export const DaySchema = z.object({
  number: z.number().int().positive(),
  date: z.string(),
  title: z.string(),
  paragraphs: z.array(z.string()),
  destinationKey: z.string().nullable(),
  destination: z.string().nullable(),
  image: z.string().nullable(),
  stay: z.string(),
  propertyKey: z.string().nullable(),
  mealPlan: z.string(),
  endOfSafari: z.boolean(),
})

export const DestinationSchema = z.object({
  key: z.string(),
  name: z.string(),
  fullName: z.string(),
  paragraphs: z.array(z.string()),
  images: z.array(z.string()),
})

export const PropertySchema = z.object({
  key: z.string(),
  name: z.string(),
  paragraphs: z.array(z.string()),
  images: z.array(z.string()),
})

export const VehicleSchema = z.object({
  name: z.string(),
  paragraphs: z.array(z.string()),
  images: z.array(z.string()),
})

export const ExperienceSchema = z.object({
  name: z.string(),
  paragraphs: z.array(z.string()),
  images: z.array(z.string()),
})

export const PolicyBlockSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('heading'), text: z.string() }),
  z.object({ type: z.literal('paragraph'), lead: z.string(), text: z.string() }),
  z.object({ type: z.literal('list'), items: z.array(z.string()) }),
])

export const NoteSectionSchema = z.object({
  title: z.string(),
  blocks: z.array(PolicyBlockSchema),
})

export const PaymentStepSchema = z.object({
  percentage: z.number().min(0).max(100),
  trigger: z.enum(['confirmation', 'days_before']),
  days: z.number().int().nonnegative().nullable(),
})

export const CancellationStepSchema = z.object({
  percentage: z.number().min(0).max(100),
  days: z.number().int().nonnegative(),
})

export const PriceLineSchema = z.object({
  type: z.string(),
  pax: z.number().int().nonnegative(),
  perPerson: z.number().nonnegative(),
  amount: z.number().nonnegative(),
})

export const PricingSchema = z.object({
  currency: z.string(),
  lines: z.array(PriceLineSchema),
  subtotal: z.number().nonnegative(),
  discount: z.number().nonnegative(),
  total: z.number().nonnegative(),
})

export const PriceVariationSchema = z.object({
  key: z.string(),
  kind: z.enum(['pax', 'srs', 'trr', 'other']),
  pax: z.number().int().positive().nullable(),
  amount: z.number(),
})

export const PartnerSchema = z.object({
  name: z.string(),
  logo: z.string(),
})

export const MarkerSchema = z.object({
  label: z.string(),
  title: z.string(),
  date: z.string(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  description: z.string(),
})

/** A named stop shown in the route overview map. Coordinates may be unavailable when a place cannot be geocoded. */
export const RouteStopSchema = z.object({
  name: z.string(),
  lat: z.number().min(-90).max(90).nullable(),
  lng: z.number().min(-180).max(180).nullable(),
  fromDay: z.number().int().positive().nullable(),
  toDay: z.number().int().positive().nullable(),
})

export const BookingSchema = z.object({
  name: z.string(),
  channel: z.string(),
  arrivalDate: z.string(),
  departureDate: z.string(),
  arrivalPoint: z.string(),
  departurePoint: z.string(),
  travelers: z.number().int().positive().nullable(),
  reference: z.string(),
})

export const ItinerarySchema = z.object({
  id: z.string(),
  agent: z.string(),
  lang: LangSchema,
  /** original = English source, translated = provider translated it, unavailable = no provider / provider failed */
  translation: z.enum(['original', 'translated', 'unavailable']),
  logo: z.string().nullable(),
  videoClip: z.string().nullable(),
  banners: z.array(z.string()),
  partners: z.array(PartnerSchema),
  coverNote: z.string(),
  durationDays: z.number().int().positive(),
  nights: z.number().int().nonnegative(),
  places: z.array(z.string()),
  days: z.array(DaySchema).min(1),
  destinations: z.array(DestinationSchema),
  properties: z.array(PropertySchema),
  experiences: z.array(ExperienceSchema),
  vehicles: z.array(VehicleSchema),
  notes: z.array(NoteSectionSchema),
  pricing: PricingSchema.nullable(),
  variations: z.array(PriceVariationSchema),
  includes: z.array(z.string()),
  excludes: z.array(z.string()),
  policies: z.object({
    terms: z.array(PolicyBlockSchema),
    payment: z.array(PaymentStepSchema),
    cancellation: z.array(CancellationStepSchema),
    refund: z.array(PolicyBlockSchema),
  }),
  booking: BookingSchema,
  markers: z.array(MarkerSchema),
  routeStops: z.array(RouteStopSchema),
})

export type Day = z.infer<typeof DaySchema>
export type Destination = z.infer<typeof DestinationSchema>
export type Property = z.infer<typeof PropertySchema>
export type Vehicle = z.infer<typeof VehicleSchema>
export type Experience = z.infer<typeof ExperienceSchema>
export type PolicyBlock = z.infer<typeof PolicyBlockSchema>
export type NoteSection = z.infer<typeof NoteSectionSchema>
export type PaymentStep = z.infer<typeof PaymentStepSchema>
export type CancellationStep = z.infer<typeof CancellationStepSchema>
export type PriceLine = z.infer<typeof PriceLineSchema>
export type Pricing = z.infer<typeof PricingSchema>
export type PriceVariation = z.infer<typeof PriceVariationSchema>
export type Partner = z.infer<typeof PartnerSchema>
export type Marker = z.infer<typeof MarkerSchema>
export type RouteStop = z.infer<typeof RouteStopSchema>
export type Booking = z.infer<typeof BookingSchema>
export type Itinerary = z.infer<typeof ItinerarySchema>
