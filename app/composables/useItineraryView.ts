import { getBrand } from '#shared/brands'
import { LOCALES } from '#shared/i18n/messages'
import type { Itinerary, PriceVariation } from '#shared/schemas/itinerary'
import { toIsoDate } from '#shared/utils/text'

/** Everything the web view and the PDF templates derive from a normalized itinerary, in one place. */
export function useItineraryView(source: MaybeRefOrGetter<Itinerary>) {
  const { lang, t } = useLocale()
  const it = computed(() => toValue(source))
  const brand = computed(() => getBrand(it.value.agent))
  const locale = computed(() => LOCALES[lang.value])

  // Fall back to a clean generic safari title if the API didn't yield any named places
  const title = computed(() => {
    if (!it.value.places.length) {
      return t.value('hero.titleFallback', { days: it.value.durationDays })
    }
    return t.value('hero.title', {
      days: it.value.durationDays,
      places: new Intl.ListFormat(locale.value, { style: 'long', type: 'conjunction' }).format(it.value.places),
    })
  })

  const heroImage = computed(() => it.value.banners[0] ?? null)

  /** Consecutive days spent in the same destination, e.g. Maasai Mara · Days 1–2 */
  const groups = computed(() => {
    const out: { key: string; name: string; from: number; to: number }[] = []
    for (const d of it.value.days) {
      if (!d.destinationKey || !d.destination) continue
      const last = out.at(-1)
      if (last && last.key === d.destinationKey) last.to = d.number
      else out.push({ key: d.destinationKey, name: d.destination, from: d.number, to: d.number })
    }
    return out
  })

  const rangeLabel = (from: number, to: number) =>
    from === to ? t.value('overview.daySingle', { from }) : t.value('overview.dayRange', { from, to })

  /** Combined day-range label for a destination across all visits (e.g. "Days 1–3"). */
  const destDays = (key: string) => {
    const g = groups.value.filter((x) => x.key === key)
    return g.length ? rangeLabel(Math.min(...g.map((x) => x.from)), Math.max(...g.map((x) => x.to))) : ''
  }

  /** Resolve a day's matched property along with a rotating thumbnail for multi-night stays. */
  const stayPropertyForDay = (dayIndex: number) => {
    const day = it.value.days[dayIndex]
    if (!day?.propertyKey) return null
    const prop = it.value.properties.find((p) => p.key === day.propertyKey)
    if (!prop) return null
    const occurrence = it.value.days.slice(0, dayIndex).filter((d) => d.propertyKey === day.propertyKey).length
    const thumb = prop.images.length ? prop.images[occurrence % prop.images.length]! : null
    return { ...prop, thumb }
  }

  const fmtDate = (value: string) => {
    const v = value.trim()
    if (!v) return ''
    if (/^tba$/i.test(v)) return t.value('booking.tba')
    const iso = toIsoDate(v)
    if (iso) {
      const d = new Date(`${iso}T12:00:00Z`)
      if (!Number.isNaN(d.getTime())) {
        return new Intl.DateTimeFormat(locale.value, {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
          timeZone: 'UTC',
        }).format(d)
      }
    }
    return v
  }

  const fmtMoney = (amount: number, currency = 'USD') => {
    try {
      return new Intl.NumberFormat(locale.value, {
        style: 'currency',
        currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(amount)
    } catch {
      return `${currency} ${amount.toFixed(2)}`
    }
  }

  const fmtNumber = (amount: number) =>
    new Intl.NumberFormat(locale.value, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount)

  const variationLabel = (v: PriceVariation) => {
    if (v.kind === 'pax' && v.pax != null) return t.value('pricing.paxCount', { n: v.pax })
    if (v.kind === 'srs') return t.value('pricing.srs')
    if (v.kind === 'trr') return t.value('pricing.trr')
    return v.key
  }

  const bookingRows = computed(() => {
    const b = it.value.booking
    const rows = [
      { key: 'name', label: t.value('booking.name'), value: b.name },
      { key: 'guests', label: t.value('booking.guests'), value: b.travelers ? String(b.travelers) : '' },
      { key: 'arrival', label: t.value('booking.arrival'), value: fmtDate(b.arrivalDate) },
      { key: 'departure', label: t.value('booking.departure'), value: fmtDate(b.departureDate) },
      { key: 'arrivalPoint', label: t.value('booking.arrivalPoint'), value: b.arrivalPoint },
      { key: 'departurePoint', label: t.value('booking.departurePoint'), value: b.departurePoint },
      {
        key: 'channel',
        label: t.value('booking.channel'),
        value: /^direct$/i.test(b.channel) ? t.value('booking.direct') : b.channel,
      },
      { key: 'reference', label: t.value('booking.reference'), value: b.reference },
    ]
    return rows.filter((r) => r.value)
  })

  const pdfBookingRows = computed(() => bookingRows.value.filter((r) => r.key !== 'reference'))

  const paymentSteps = computed(() =>
    it.value.policies.payment.map((p) => ({
      percentage: p.percentage,
      label:
        p.trigger === 'confirmation'
          ? t.value('payment.onConfirmation')
          : t.value('payment.daysBefore', { n: p.days ?? 0 }),
    })),
  )

  const cancellationSteps = computed(() =>
    it.value.policies.cancellation.map((c) => ({
      percentage: c.percentage,
      days: c.days,
      label: t.value('cancellation.daysBefore', { n: c.days }),
    })),
  )

  const stats = computed(() => {
    const rows = [
      { icon: 'calendar', value: it.value.durationDays, label: t.value('stats.days') },
      { icon: 'moon', value: it.value.nights, label: t.value('stats.nights') },
      { icon: 'pin', value: it.value.places.length, label: t.value('stats.destinations') },
    ]
    if (it.value.booking.travelers) {
      rows.push({ icon: 'users', value: it.value.booking.travelers, label: t.value('stats.guests') })
    }
    return rows
  })

  const mapUrl = computed(() => {
    const m = it.value.markers[0]
    if (!m) return null
    const d = 0.04
    return `https://www.openstreetmap.org/export/embed.html?bbox=${m.lng - d},${m.lat - d * 0.6},${m.lng + d},${m.lat + d * 0.6}&layer=mapnik&marker=${m.lat},${m.lng}`
  })

  const today = computed(() =>
    new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()),
  )

  // Shared section-visibility guards so web and PDF templates never render empty sections
  const mappedRouteStops = computed(() => it.value.routeStops.filter((s) => s.lat != null && s.lng != null))
  const hasRouteOverview = computed(() => mappedRouteStops.value.length >= 2 || groups.value.length > 0)
  const hasPricingSection = computed(
    () =>
      Boolean(it.value.pricing) ||
      it.value.variations.length > 0 ||
      it.value.includes.length > 0 ||
      it.value.excludes.length > 0,
  )
  const hasBookingSection = computed(
    () =>
      pdfBookingRows.value.length > 0 ||
      paymentSteps.value.length > 0 ||
      cancellationSteps.value.length > 0,
  )
  const hasTermsSection = computed(
    () => it.value.policies.terms.length > 0 || it.value.policies.refund.length > 0,
  )

  return {
    lang,
    t,
    it,
    brand,
    title,
    heroImage,
    groups,
    rangeLabel,
    destDays,
    stayPropertyForDay,
    fmtDate,
    fmtMoney,
    fmtNumber,
    variationLabel,
    bookingRows,
    pdfBookingRows,
    paymentSteps,
    cancellationSteps,
    stats,
    mapUrl,
    today,
    hasRouteOverview,
    hasPricingSection,
    hasBookingSection,
    hasTermsSection,
  }
}
