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

const RawPlaceSchema = z.object({
  description: looseString,
  images: stringList,
})

export const RawItinerarySchema = z.object({
  ZID: looseString,
  topbanners: stringList,
  glance: z
    .record(z.string(), z.object({ location: looseString, property: looseString }))
    .nullish()
    .transform((v) => v ?? {}),
  covernote: looseString,
  itinerarydetails: z
    .record(z.string(), looseString)
    .refine((v) => Object.keys(v).length > 0, 'itinerarydetails has no days'),
  experiences: z
    .record(z.string(), RawPlaceSchema)
    .nullish()
    .transform((v) => v ?? {}),
  destination_information: z
    .record(z.string(), RawPlaceSchema)
    .nullish()
    .transform((v) => v ?? {}),
  policies: z
    .object({
      booking: looseString,
      payment: z
        .object({ days: stringList, percentage: stringList })
        .nullish()
        .transform((v) => v ?? { days: [], percentage: [] }),
    })
    .nullish()
    .transform((v) => v ?? { booking: '', payment: { days: [], percentage: [] } }),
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
  title: z.string(),
  paragraphs: z.array(z.string()),
  destinationKey: z.string().nullable(),
  destination: z.string().nullable(),
  image: z.string().nullable(),
  stay: z.string(),
  endOfSafari: z.boolean(),
})

export const DestinationSchema = z.object({
  key: z.string(),
  name: z.string(),
  fullName: z.string(),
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
])

export const PaymentStepSchema = z.object({
  percentage: z.number().min(0).max(100),
  trigger: z.enum(['confirmation', 'days_before']),
  days: z.number().int().nonnegative().nullable(),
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
  banners: z.array(z.string()),
  coverNote: z.string(),
  durationDays: z.number().int().positive(),
  nights: z.number().int().nonnegative(),
  places: z.array(z.string()),
  days: z.array(DaySchema).min(1),
  destinations: z.array(DestinationSchema),
  experiences: z.array(ExperienceSchema),
  policies: z.object({
    terms: z.array(PolicyBlockSchema),
    payment: z.array(PaymentStepSchema),
  }),
  booking: BookingSchema,
  markers: z.array(MarkerSchema),
  routeStops: z.array(RouteStopSchema),
})

export type Day = z.infer<typeof DaySchema>
export type Destination = z.infer<typeof DestinationSchema>
export type Experience = z.infer<typeof ExperienceSchema>
export type PolicyBlock = z.infer<typeof PolicyBlockSchema>
export type PaymentStep = z.infer<typeof PaymentStepSchema>
export type Marker = z.infer<typeof MarkerSchema>
export type RouteStop = z.infer<typeof RouteStopSchema>
export type Booking = z.infer<typeof BookingSchema>
export type Itinerary = z.infer<typeof ItinerarySchema>
