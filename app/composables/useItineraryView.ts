import { getBrand } from '#shared/brands'
import { LOCALES } from '#shared/i18n/messages'
import type { Itinerary } from '#shared/schemas/itinerary'

/** Everything the web view and the PDF templates derive from a normalized itinerary, in one place. */
export function useItineraryView(source: MaybeRefOrGetter<Itinerary>) {
  const { lang, t } = useLocale()
  const it = computed(() => toValue(source))
  const brand = computed(() => getBrand(it.value.agent))
  const locale = computed(() => LOCALES[lang.value])

  const title = computed(() =>
    t.value('hero.title', {
      days: it.value.durationDays,
      places: new Intl.ListFormat(locale.value, { style: 'long', type: 'conjunction' }).format(it.value.places),
    }),
  )

  const heroImage = computed(() => it.value.banners[0] ?? it.value.days.find((d) => d.image)?.image ?? null)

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

  const fmtDate = (value: string) => {
    const v = value.trim()
    if (!v) return ''
    if (/^tba$/i.test(v)) return t.value('booking.tba')
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
      const d = new Date(`${v}T12:00:00Z`)
      if (!Number.isNaN(d.getTime())) {
        return new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d)
      }
    }
    return v
  }

  const bookingRows = computed(() => {
    const b = it.value.booking
    const rows = [
      { label: t.value('booking.name'), value: b.name },
      { label: t.value('booking.guests'), value: b.travelers ? String(b.travelers) : '' },
      { label: t.value('booking.arrival'), value: fmtDate(b.arrivalDate) },
      { label: t.value('booking.departure'), value: fmtDate(b.departureDate) },
      { label: t.value('booking.arrivalPoint'), value: b.arrivalPoint },
      { label: t.value('booking.departurePoint'), value: b.departurePoint },
      {
        label: t.value('booking.channel'),
        value: /^direct$/i.test(b.channel) ? t.value('booking.direct') : b.channel,
      },
      { label: t.value('booking.reference'), value: b.reference },
    ]
    return rows.filter((r) => r.value)
  })

  const paymentSteps = computed(() =>
    it.value.policies.payment.map((p) => ({
      percentage: p.percentage,
      label:
        p.trigger === 'confirmation'
          ? t.value('payment.onConfirmation')
          : t.value('payment.daysBefore', { n: p.days ?? 0 }),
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

  return { lang, t, it, brand, title, heroImage, groups, rangeLabel, fmtDate, bookingRows, paymentSteps, stats, mapUrl, today }
}
