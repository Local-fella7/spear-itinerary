<script setup lang="ts">
import type { Itinerary } from '#shared/schemas/itinerary'
import PdfRouteMap from './PdfRouteMap.vue'

const props = defineProps<{ itinerary: Itinerary }>()
const {
  it,
  t,
  brand,
  title,
  heroImage,
  groups,
  rangeLabel,
  fmtDate,
  fmtMoney,
  fmtNumber,
  variationLabel,
  pdfBookingRows,
  paymentSteps,
  cancellationSteps,
  stats,
  today,
} = useItineraryView(() => props.itinerary)

const hasPricingSection = computed(
  () =>
    Boolean(it.value.pricing) ||
    it.value.variations.length > 0 ||
    it.value.includes.length > 0 ||
    it.value.excludes.length > 0,
)

const destDays = (key: string) => {
  const g = groups.value.filter((x) => x.key === key)
  return g.length ? rangeLabel(Math.min(...g.map((x) => x.from)), Math.max(...g.map((x) => x.to))) : ''
}

const stayPropertyForDay = (dayIndex: number) => {
  const day = it.value.days[dayIndex]
  if (!day?.propertyKey) return null
  const prop = it.value.properties.find((p) => p.key === day.propertyKey)
  if (!prop) return null
  // Pick a distinct photo when staying multiple nights at the same property
  const occurrence = it.value.days.slice(0, dayIndex).filter((d) => d.propertyKey === day.propertyKey).length
  const thumb = prop.images.length ? prop.images[occurrence % prop.images.length]! : null
  return { ...prop, thumb }
}

useHead({
  style: [
    {
      key: 'pdf-page-css',
      innerHTML: `
@page {
  size: A4;
  margin: 18mm 16mm 20mm;
  @top-left {
    content: "${cssString(title.value.toUpperCase())}";
    font: 600 6.2pt 'Inter Variable', sans-serif;
    letter-spacing: 0.16em;
    color: #8b859e;
    vertical-align: bottom;
    padding-bottom: 4mm;
  }
  @top-right {
    content: "${cssString(brand.value.short.toUpperCase())}";
    font: 700 6.2pt 'Inter Variable', sans-serif;
    letter-spacing: 0.18em;
    color: #6d28d9;
    vertical-align: bottom;
    padding-bottom: 4mm;
  }
  @bottom-left {
    content: "${cssString(brand.value.name)}";
    font: 500 6.8pt 'Inter Variable', sans-serif;
    color: #645e78;
    vertical-align: top;
    padding-top: 4mm;
  }
  @bottom-right {
    content: counter(page, decimal-leading-zero);
    font: 700 7.5pt 'Inter Variable', sans-serif;
    color: #1e1038;
    vertical-align: top;
    padding-top: 4mm;
  }
}
@page :first {
  margin: 0;
  @top-left { content: none; }
  @top-right { content: none; }
  @bottom-left { content: none; }
  @bottom-right { content: none; }
}
`,
    },
  ],
})
</script>

<template>
  <article class="hv" data-pdf-root>
    <!-- PAGE 1: Dramatic Full-Bleed Magazine Book Cover -->
    <section class="hv-cover">
      <div class="hv-cover__bg"><SafeImg :src="heroImage" :alt="title" eager /></div>
      <div class="hv-cover__scrim" />

      <header class="hv-cover__top">
        <div class="hv-cover__brand">
          <img v-if="it.logo" :src="it.logo" :alt="brand.name" class="hv-cover__logo" />
          <span v-else class="hv-cover__mark">{{ brand.initials }}</span>
          <span>{{ brand.name }}</span>
        </div>
        <span class="hv-cover__date">{{ today }}</span>
      </header>

      <div class="hv-cover__main">
        <p class="hv-cover__eyebrow">{{ t('hero.eyebrow') }}</p>
        <h1>{{ title }}</h1>
        <div class="hv-cover__rule" />
        <p v-if="it.coverNote" class="hv-cover__lead">{{ it.coverNote }}</p>
      </div>

      <footer class="hv-cover__folio">
        <div v-if="it.booking.name">
          <small>{{ t('booking.name') }}</small>
          <strong>{{ it.booking.name }}</strong>
        </div>
        <div v-if="it.booking.travelers">
          <small>{{ t('booking.guests') }}</small>
          <strong>{{ it.booking.travelers }}</strong>
        </div>
        <div>
          <small>{{ t('stats.days') }}</small>
          <strong>{{ it.durationDays }} {{ t('stats.days') }} / {{ it.nights }} {{ t('stats.nights') }}</strong>
        </div>
      </footer>
    </section>

    <div class="hv-body">
      <!-- PAGE 2: Dedicated Expedition Overview & Atlas Spread -->
      <section class="hv-spread">
        <div class="hv-chapter">
          <span class="hv-chapter__num">01</span>
          <div>
            <p class="hv-chapter__kicker">{{ t('overview.kicker') }}</p>
            <h2>{{ t('overview.title') }}</h2>
          </div>
        </div>

        <dl class="hv-stats">
          <div v-for="s in stats" :key="s.label">
            <dd>{{ s.value }}</dd>
            <dt>{{ s.label }}</dt>
          </div>
        </dl>

        <PdfRouteMap
          :stops="it.routeStops"
          height="92mm"
          :title="t('overview.title')"
          :range-label="rangeLabel"
        />

        <table class="hv-index">
          <tbody>
            <tr v-for="d in it.days" :key="d.number">
              <th>{{ String(d.number).padStart(2, '0') }}</th>
              <td class="hv-index__title">{{ d.title }}</td>
              <td class="hv-index__loc">{{ d.destination }}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <!-- CHAPTER 02: Alternating Editorial Magazine Day Spreads -->
      <section class="hv-section">
        <div class="hv-chapter">
          <span class="hv-chapter__num">02</span>
          <div>
            <p class="hv-chapter__kicker">{{ t('journey.kicker') }}</p>
            <h2>{{ t('journey.title') }}</h2>
          </div>
        </div>

        <article
          v-for="(d, idx) in it.days"
          :key="d.number"
          class="hv-day"
          :class="{ 'hv-day--flip': idx % 2 === 1 }"
        >
          <div class="hv-day__spine">
            <span class="hv-day__num">{{ String(d.number).padStart(2, '0') }}</span>
            <span class="hv-day__word">{{ t('journey.day', { n: '' }).trim() }}</span>
            <span class="hv-day__rule" />
          </div>

          <div class="hv-day__body">
            <header class="hv-day__head">
              <span v-if="d.destination || d.date" class="hv-day__dest">
                <template v-if="d.date">{{ fmtDate(d.date) }}</template><template v-if="d.date && d.destination"> · </template>{{ d.destination }}
              </span>
              <span v-if="d.stay" class="hv-day__stay">{{ t('journey.stay') }} · {{ d.stay }}</span>
              <span v-if="d.mealPlan" class="hv-day__stay">{{ d.mealPlan }}</span>
            </header>

            <h3>{{ d.title }}</h3>

            <div class="hv-day__split" :class="{ 'hv-day__split--noimg': !d.image }">
              <div class="hv-day__prose">
                <p v-for="(p, i) in d.paragraphs" :key="i" :class="{ 'hv-day__drop': i === 0 }">{{ p }}</p>
                <p v-if="d.endOfSafari" class="hv-day__end">{{ t('journey.endOfSafari') }}</p>
              </div>

              <figure v-if="d.image" class="hv-day__figure">
                <SafeImg :src="d.image" :alt="d.title" eager />
                <figcaption v-if="d.destination">{{ d.destination }}</figcaption>
              </figure>
            </div>

            <div v-if="stayPropertyForDay(idx)" class="hv-day__prop">
              <div class="hv-day__prop-body">
                <strong>{{ t('journey.stay') }} · {{ stayPropertyForDay(idx)!.name }}</strong>
                <p v-if="stayPropertyForDay(idx)!.paragraphs[0]">{{ stayPropertyForDay(idx)!.paragraphs[0] }}</p>
              </div>
              <div v-if="stayPropertyForDay(idx)!.images.length" class="hv-day__prop-imgs">
                <div v-for="img in stayPropertyForDay(idx)!.images.slice(0, 3)" :key="img" class="hv-day__prop-img">
                  <SafeImg :src="img" :alt="stayPropertyForDay(idx)!.name" eager />
                </div>
              </div>
            </div>
          </div>
        </article>
      </section>

      <!-- CHAPTER 03: Crisp Mini-Gallery + Editorial Destination Profiles -->
      <section v-if="it.destinations.length" class="hv-section hv-break">
        <div class="hv-chapter">
          <span class="hv-chapter__num">03</span>
          <div>
            <p class="hv-chapter__kicker">{{ t('dest.kicker') }}</p>
            <h2>{{ t('dest.title') }}</h2>
          </div>
        </div>

        <article
          v-for="(d, idx) in it.destinations"
          :key="d.key"
          class="hv-dest"
          :class="{ 'hv-dest--noimg': !d.images.length }"
        >
          <div v-if="d.images.length" class="hv-dest__gallery">
            <div class="hv-dest__main-img">
              <SafeImg :src="d.images[0]" :alt="d.name" eager />
            </div>
            <div v-if="d.images.length > 1" class="hv-dest__sub-imgs">
              <div v-for="img in d.images.slice(1, 3)" :key="img" class="hv-dest__thumb">
                <SafeImg :src="img" :alt="d.name" eager />
              </div>
            </div>
          </div>

          <div class="hv-dest__content">
            <div class="hv-dest__meta">
              <span class="hv-dest__idx">{{ String(idx + 1).padStart(2, '0') }}</span>
              <span v-if="destDays(d.key)" class="hv-dest__days">{{ destDays(d.key) }}</span>
            </div>
            <h3>{{ d.fullName }}</h3>
            <div class="hv-dest__prose">
              <p v-for="(p, i) in d.paragraphs" :key="i" :class="{ 'hv-dest__lead': i === 0 }">{{ p }}</p>
            </div>
          </div>
        </article>
      </section>

      <!-- Experiences (if any) -->
      <section v-if="it.experiences.length" class="hv-section">
        <div class="hv-chapter">
          <span class="hv-chapter__num">★</span>
          <div>
            <p class="hv-chapter__kicker">{{ t('exp.kicker') }}</p>
            <h2>{{ t('exp.title') }}</h2>
          </div>
        </div>
        <article
          v-for="e in it.experiences"
          :key="e.name"
          class="hv-dest"
          :class="{ 'hv-dest--noimg': !e.images.length }"
        >
          <div v-if="e.images.length" class="hv-dest__gallery">
            <div class="hv-dest__main-img">
              <SafeImg :src="e.images[0]" :alt="e.name" eager />
            </div>
            <div v-if="e.images.length > 1" class="hv-dest__sub-imgs">
              <div v-for="img in e.images.slice(1, 3)" :key="img" class="hv-dest__thumb">
                <SafeImg :src="img" :alt="e.name" eager />
              </div>
            </div>
          </div>
          <div class="hv-dest__content">
            <div class="hv-dest__head"><h3>{{ e.name }}</h3></div>
            <div v-if="e.paragraphs.length" class="hv-dest__prose">
              <p v-for="(p, i) in e.paragraphs" :key="i">{{ p }}</p>
            </div>
          </div>
        </article>
      </section>

      <!-- Safari Vehicles (if any) -->
      <section v-if="it.vehicles.length" class="hv-section">
        <div class="hv-chapter">
          <span class="hv-chapter__num">★</span>
          <div>
            <p class="hv-chapter__kicker">{{ t('vehicles.kicker') }}</p>
            <h2>{{ t('vehicles.title') }}</h2>
          </div>
        </div>
        <article
          v-for="v in it.vehicles"
          :key="v.name"
          class="hv-dest"
          :class="{ 'hv-dest--noimg': !v.images.length || !v.paragraphs.length }"
        >
          <div v-if="v.images.length" class="hv-dest__gallery">
            <div class="hv-dest__main-img">
              <SafeImg :src="v.images[0]" :alt="v.name" eager />
            </div>
            <div v-if="v.images.length > 1" class="hv-dest__sub-imgs">
              <div v-for="img in v.images.slice(1, 3)" :key="img" class="hv-dest__thumb">
                <SafeImg :src="img" :alt="v.name" eager />
              </div>
            </div>
          </div>
          <div class="hv-dest__content">
            <h3>{{ v.name }}</h3>
            <div v-if="v.paragraphs.length" class="hv-dest__prose">
              <p v-for="(p, i) in v.paragraphs" :key="i">{{ p }}</p>
            </div>
          </div>
        </article>
      </section>

      <!-- Pricing & Inclusions (if any) -->
      <section v-if="hasPricingSection" class="hv-section hv-break">
        <div class="hv-chapter">
          <span class="hv-chapter__num">★</span>
          <div>
            <p class="hv-chapter__kicker">{{ t('pricing.kicker') }}</p>
            <h2>{{ t('pricing.title') }}</h2>
          </div>
        </div>

        <table v-if="it.pricing" class="hv-price-tbl">
          <thead>
            <tr>
              <th>{{ t('pricing.type') }}</th>
              <th>{{ t('pricing.pax') }}</th>
              <th>{{ t('pricing.perPerson') }}</th>
              <th>{{ t('pricing.amount') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(line, i) in it.pricing.lines" :key="i">
              <td>{{ line.type }}</td>
              <td>{{ line.pax || '—' }}</td>
              <td>{{ fmtMoney(line.perPerson, it.pricing.currency) }}</td>
              <td><strong>{{ fmtMoney(line.amount, it.pricing.currency) }}</strong></td>
            </tr>
          </tbody>
          <tfoot>
            <tr v-if="it.pricing.discount > 0">
              <td colspan="3">{{ t('pricing.subtotal') }}</td>
              <td>{{ fmtMoney(it.pricing.subtotal, it.pricing.currency) }}</td>
            </tr>
            <tr v-if="it.pricing.discount > 0">
              <td colspan="3">{{ t('pricing.discount') }}</td>
              <td>−{{ fmtMoney(it.pricing.discount, it.pricing.currency) }}</td>
            </tr>
            <tr class="hv-price-tbl__tot">
              <td colspan="3">{{ t('pricing.total') }}</td>
              <td>{{ fmtMoney(it.pricing.total, it.pricing.currency) }}</td>
            </tr>
          </tfoot>
        </table>

        <div v-if="it.variations.length" class="hv-var-box">
          <h3>{{ t('pricing.variationsTitle') }} <span v-if="it.pricing">({{ it.pricing.currency }})</span></h3>
          <table class="hv-var-tbl">
            <thead>
              <tr>
                <th v-for="v in it.variations" :key="v.key">{{ variationLabel(v) }}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td v-for="v in it.variations" :key="v.key">{{ fmtNumber(v.amount) }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="it.includes.length || it.excludes.length" class="hv-inc" :class="{ 'hv-inc--one': !(it.includes.length && it.excludes.length) }">
          <div v-if="it.includes.length" class="hv-inc__box">
            <h3>{{ t('pricing.includes') }}</h3>
            <ul><li v-for="(item, i) in it.includes" :key="i">{{ item }}</li></ul>
          </div>
          <div v-if="it.excludes.length" class="hv-inc__box">
            <h3>{{ t('pricing.excludes') }}</h3>
            <ul><li v-for="(item, i) in it.excludes" :key="i">{{ item }}</li></ul>
          </div>
        </div>
      </section>

      <!-- Travel Notes (if any) -->
      <section v-if="it.notes.length" class="hv-section">
        <div class="hv-chapter">
          <span class="hv-chapter__num">★</span>
          <div>
            <p class="hv-chapter__kicker">{{ t('notes.kicker') }}</p>
            <h2>{{ t('notes.title') }}</h2>
          </div>
        </div>
        <div v-for="note in it.notes" :key="note.title" class="hv-note">
          <h3>{{ note.title }}</h3>
          <div class="hv-terms__cols">
            <template v-for="(b, i) in note.blocks" :key="i">
              <h4 v-if="b.type === 'heading'">{{ b.text }}</h4>
              <ul v-else-if="b.type === 'list'" class="hv-ul">
                <li v-for="(item, j) in b.items" :key="j">{{ item }}</li>
              </ul>
              <p v-else><strong v-if="b.lead">{{ b.lead }}: </strong>{{ b.text }}</p>
            </template>
          </div>
        </div>
      </section>

      <!-- CHAPTER 04: Booking, Payment, Cancellation & Terms -->
      <section class="hv-section hv-break">
        <div class="hv-chapter">
          <span class="hv-chapter__num">04</span>
          <div>
            <p class="hv-chapter__kicker">{{ t('booking.kicker') }}</p>
            <h2>{{ t('booking.title') }}</h2>
          </div>
        </div>

        <div class="hv-booking">
          <dl class="hv-facts">
            <div v-for="r in pdfBookingRows" :key="r.label">
              <dt>{{ r.label }}</dt>
              <dd>{{ r.value }}</dd>
            </div>
          </dl>

          <div v-if="paymentSteps.length || cancellationSteps.length" class="hv-pay-col">
            <template v-if="paymentSteps.length">
              <h3>{{ t('payment.title') }}</h3>
              <div v-for="(s, i) in paymentSteps" :key="i" class="hv-pay">
                <span class="hv-pay__pct">{{ s.percentage }}<small>%</small></span>
                <div>
                  <strong>{{ s.label }}</strong>
                  <em>{{ t('payment.ofTotal') }}</em>
                </div>
              </div>
            </template>

            <template v-if="cancellationSteps.length">
              <h3 :class="{ 'hv-cancel-head': paymentSteps.length }">{{ t('cancellation.title') }}</h3>
              <div v-for="(c, i) in cancellationSteps" :key="i" class="hv-pay hv-pay--cancel">
                <span class="hv-pay__pct">{{ c.percentage }}<small>%</small></span>
                <div>
                  <strong>{{ c.label }}</strong>
                  <em>{{ t('cancellation.fee') }}</em>
                </div>
              </div>
            </template>
          </div>
        </div>

        <div v-if="it.policies.terms.length || it.policies.refund.length" class="hv-terms">
          <h3>{{ t('terms.title') }}</h3>
          <div class="hv-terms__cols">
            <template v-for="(b, i) in it.policies.terms" :key="`t-${i}`">
              <h4 v-if="b.type === 'heading'">{{ b.text }}</h4>
              <ul v-else-if="b.type === 'list'" class="hv-ul">
                <li v-for="(item, j) in b.items" :key="j">{{ item }}</li>
              </ul>
              <p v-else><strong v-if="b.lead">{{ b.lead }}: </strong>{{ b.text }}</p>
            </template>
            <template v-if="it.policies.refund.length">
              <h4>{{ t('terms.refundTitle') }}</h4>
              <template v-for="(b, i) in it.policies.refund" :key="`r-${i}`">
                <h4 v-if="b.type === 'heading'">{{ b.text }}</h4>
                <ul v-else-if="b.type === 'list'" class="hv-ul">
                  <li v-for="(item, j) in b.items" :key="j">{{ item }}</li>
                </ul>
                <p v-else><strong v-if="b.lead">{{ b.lead }}: </strong>{{ b.text }}</p>
              </template>
            </template>
          </div>
        </div>

        <div v-if="it.partners.length" class="hv-partners">
          <p>{{ t('partners.title') }}</p>
          <div>
            <img v-for="p in it.partners" :key="p.name" :src="p.logo" :alt="p.name" />
          </div>
        </div>
      </section>
    </div>
  </article>
</template>

<style>
.hv {
  --ink: #171326;
  --muted: #645e78;
  --dark: #1e1038;
  --violet: #6d28d9;
  --accent: #7c3aed;
  --soft: #c4b5fd;
  --tint: #f5f3ff;
  --line: #eae5f5;
  font-family: 'Inter Variable', system-ui, sans-serif;
  font-size: 9.4pt;
  line-height: 1.66;
  color: var(--ink);
  background: #ffffff;
  width: 210mm;
  margin: 0 auto;
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.45);
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.hv h1,
.hv h2,
.hv h3 {
  font-family: 'Playfair Display Variable', Georgia, serif;
  color: var(--ink);
  font-weight: 600;
  margin: 0;
}
.hv p {
  margin: 0 0 3mm;
  color: #322d42;
}

/* PAGE 1: Full-Bleed Dramatic Magazine Cover */
.hv-cover {
  position: relative;
  height: 296mm;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  overflow: hidden;
  break-after: page;
  background: var(--dark);
  color: #fff;
}
.hv-cover__bg {
  position: absolute;
  inset: 0;
}
.hv-cover__bg img,
.hv-cover__bg .img-fallback {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 35%;
}
.hv-cover__scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(30, 16, 56, 0.62) 0%, rgba(30, 16, 56, 0.14) 36%, rgba(30, 16, 56, 0.72) 72%, rgba(30, 16, 56, 0.96) 100%);
}
.hv-cover__top {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 15mm 16mm 0;
}
.hv-cover__brand {
  display: flex;
  align-items: center;
  gap: 3mm;
  font-size: 7.6pt;
  font-weight: 700;
  letter-spacing: 0.22em;
  text-transform: uppercase;
}
.hv-cover__mark {
  display: grid;
  place-items: center;
  width: 9.5mm;
  height: 9.5mm;
  border-radius: 2.2mm;
  background: var(--accent);
  color: #fff;
  font-family: 'Playfair Display Variable', Georgia, serif;
  font-size: 8.5pt;
}
.hv-cover__date {
  font-size: 7.4pt;
  letter-spacing: 0.12em;
  color: rgba(255, 255, 255, 0.78);
}
.hv-cover__main {
  position: relative;
  margin-top: auto;
  padding: 0 16mm 11mm;
}
.hv-cover__eyebrow {
  margin: 0 0 3.5mm !important;
  font-size: 7.2pt;
  font-weight: 700;
  letter-spacing: 0.3em;
  text-transform: uppercase;
  color: var(--soft) !important;
}
.hv-cover h1 {
  color: #fff;
  font-size: 36pt;
  line-height: 1.06;
  letter-spacing: -0.015em;
  max-width: 165mm;
}
.hv-cover__rule {
  width: 22mm;
  height: 0.8mm;
  margin: 5.5mm 0 5mm;
  background: var(--accent);
}
.hv-cover__lead {
  max-width: 138mm;
  font-family: 'Playfair Display Variable', Georgia, serif;
  font-style: italic;
  font-size: 11.4pt;
  line-height: 1.55;
  color: rgba(255, 255, 255, 0.9) !important;
  margin: 0 !important;
}
.hv-cover__folio {
  position: relative;
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  gap: 4mm;
  padding: 6mm 16mm 9mm;
  background: rgba(30, 16, 56, 0.88);
  border-top: 0.3mm solid rgba(196, 181, 253, 0.32);
}
.hv-cover__folio small {
  display: block;
  font-size: 5.8pt;
  font-weight: 700;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--soft);
  margin-bottom: 1mm;
}
.hv-cover__folio strong {
  display: block;
  font-size: 8.6pt;
  font-weight: 600;
  color: #fff;
}

/* Body & Dark-Indigo Chapter Bands */
@media screen {
  .hv-body {
    padding: 18mm 16mm 20mm;
  }
}
.hv-spread {
  break-after: page;
}
.hv-section {
  margin: 0 0 10mm;
}
.hv-section:last-child {
  margin-bottom: 0;
}
.hv-break {
  break-before: page;
}
.hv-chapter {
  display: flex;
  align-items: center;
  gap: 5mm;
  padding: 4.5mm 6mm;
  margin-bottom: 7mm;
  border-radius: 2mm;
  background: var(--dark);
  color: #fff;
  border-left: 1.6mm solid var(--accent);
  break-after: avoid;
}
.hv-chapter__num {
  font-family: 'Playfair Display Variable', Georgia, serif;
  font-size: 20pt;
  line-height: 1;
  color: var(--soft);
}
.hv-chapter__kicker {
  margin: 0 0 0.6mm !important;
  font-size: 6pt;
  font-weight: 700;
  letter-spacing: 0.26em;
  text-transform: uppercase;
  color: var(--soft) !important;
}
.hv-chapter h2 {
  font-size: 16.5pt;
  line-height: 1.1;
  color: #fff;
}

/* Page 2 Stats & Index */
.hv-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  margin: 0 0 6mm;
  border: 0.3mm solid var(--line);
  border-radius: 2mm;
  overflow: hidden;
}
.hv-stats div {
  padding: 3.5mm 4mm;
  border-right: 0.25mm solid var(--line);
  background: #fff;
}
.hv-stats div:last-child {
  border-right: 0;
}
.hv-stats dd {
  margin: 0;
  font-family: 'Playfair Display Variable', Georgia, serif;
  font-size: 18pt;
  font-weight: 700;
  line-height: 1;
  color: var(--dark);
}
.hv-stats dt {
  margin-top: 1.2mm;
  font-size: 6pt;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--muted);
}
.hv-index {
  width: 100%;
  border-collapse: collapse;
  margin-top: 2mm;
}
.hv-index tr {
  break-inside: avoid;
}
.hv-index th,
.hv-index td {
  padding: 2.4mm 2mm;
  border-bottom: 0.25mm solid var(--line);
  text-align: left;
  vertical-align: baseline;
}
.hv-index th {
  width: 11mm;
  font-family: 'Playfair Display Variable', Georgia, serif;
  font-size: 10pt;
  color: var(--violet);
}
.hv-index__title {
  font-weight: 600;
  font-size: 8.8pt;
  color: var(--ink);
}
.hv-index__loc {
  width: 42mm;
  text-align: right !important;
  font-size: 7.4pt;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--muted);
}

/* Alternating Editorial Magazine Day Spreads */
.hv-day {
  display: grid;
  grid-template-columns: 18mm 1fr;
  gap: 5.5mm;
  margin: 0 0 6mm;
  padding-bottom: 5.5mm;
  border-bottom: 0.3mm solid var(--line);
}
.hv-day:last-child {
  border-bottom: 0;
  margin-bottom: 0;
  padding-bottom: 0;
}
.hv-day__spine {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 0.5mm;
}
.hv-day__num {
  font-family: 'Playfair Display Variable', Georgia, serif;
  font-size: 25pt;
  font-weight: 700;
  line-height: 0.95;
  color: var(--dark);
}
.hv-day__word {
  margin-top: 1.2mm;
  font-size: 5.8pt;
  font-weight: 700;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: var(--violet);
}
.hv-day__rule {
  flex: 1;
  width: 0.35mm;
  min-height: 14mm;
  margin-top: 3mm;
  background: linear-gradient(180deg, var(--accent) 0%, var(--line) 100%);
}
.hv-day__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 2mm 4mm;
  margin-bottom: 1.8mm;
  break-after: avoid;
}
.hv-day__dest {
  font-size: 6.6pt;
  font-weight: 700;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: var(--violet);
}
.hv-day__stay {
  display: inline-block;
  padding: 0.9mm 3mm;
  border-radius: 999px;
  background: var(--tint);
  border: 0.25mm solid #ddd6fe;
  color: var(--violet);
  font-size: 7pt;
  font-weight: 600;
}
.hv-day h3 {
  font-size: 14.8pt;
  line-height: 1.2;
  margin-bottom: 3.5mm;
  color: var(--dark);
  break-after: avoid;
}
.hv-day__split {
  display: grid;
  grid-template-columns: 1fr 56mm;
  gap: 6mm;
  align-items: start;
}
.hv-day__split--noimg {
  grid-template-columns: 1fr;
}
.hv-day--flip .hv-day__split:not(.hv-day__split--noimg) {
  grid-template-columns: 56mm 1fr;
}
.hv-day--flip .hv-day__figure {
  order: -1;
}
.hv-day__prose p {
  font-size: 9pt;
  line-height: 1.62;
  margin: 0 0 2.6mm;
}
.hv-day__prose p:last-child {
  margin-bottom: 0;
}
.hv-day__drop::first-letter {
  float: left;
  font-family: 'Playfair Display Variable', Georgia, serif;
  font-size: 24pt;
  line-height: 0.85;
  padding: 0.8mm 2mm 0 0;
  font-weight: 700;
  color: var(--violet);
}
.hv-day__figure {
  margin: 0;
  break-inside: avoid;
}
.hv-day__figure img,
.hv-day__figure .img-fallback {
  display: block;
  width: 100%;
  height: 38mm;
  object-fit: cover;
  border-radius: 1.8mm;
  background: var(--dark);
  border-bottom: 0.9mm solid var(--accent);
}
.hv-day__figure figcaption {
  margin-top: 1.6mm;
  font-size: 6.4pt;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--muted);
}
.hv-day__end {
  margin: 2.8mm 0 0 !important;
  font-family: 'Playfair Display Variable', Georgia, serif;
  font-style: italic;
  font-size: 10.5pt;
  color: var(--violet) !important;
}

/* Crisp Left Mini-Gallery + Right Editorial Destination Profiles */
.hv-dest {
  display: grid;
  grid-template-columns: 64mm 1fr;
  gap: 6.5mm;
  align-items: start;
  margin: 0 0 7mm;
  padding-bottom: 6.5mm;
  border-bottom: 0.3mm solid var(--line);
}
.hv-dest--noimg {
  grid-template-columns: 1fr;
}
.hv-dest:last-child {
  border-bottom: 0;
  margin-bottom: 0;
  padding-bottom: 0;
}
.hv-dest__gallery {
  display: grid;
  gap: 2mm;
  break-inside: avoid;
}
.hv-dest__main-img {
  height: 44mm;
  border-radius: 1.8mm;
  overflow: hidden;
  background: var(--dark);
  border-bottom: 0.9mm solid var(--accent);
}
.hv-dest__main-img img,
.hv-dest__main-img .img-fallback {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.hv-dest__sub-imgs {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 2mm;
}
.hv-dest__thumb {
  height: 22mm;
  border-radius: 1.4mm;
  overflow: hidden;
  background: var(--dark);
}
.hv-dest__thumb img,
.hv-dest__thumb .img-fallback {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.hv-dest__meta {
  display: flex;
  align-items: center;
  gap: 3mm;
  margin-bottom: 1.8mm;
}
.hv-dest__idx {
  font-family: 'Playfair Display Variable', Georgia, serif;
  font-size: 14pt;
  font-weight: 700;
  line-height: 1;
  color: var(--soft);
}
.hv-dest__days {
  display: inline-block;
  padding: 0.8mm 2.8mm;
  border-radius: 999px;
  background: var(--tint);
  border: 0.25mm solid #ddd6fe;
  font-size: 6.4pt;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--violet);
}
.hv-dest__content h3 {
  font-size: 15.5pt;
  line-height: 1.18;
  margin-bottom: 3mm;
  color: var(--dark);
  break-after: avoid;
}
.hv-dest__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 4mm;
  margin-bottom: 3mm;
  break-after: avoid;
}
.hv-dest__head h3 {
  font-size: 15.5pt;
}
.hv-dest__prose p {
  font-size: 9pt;
  line-height: 1.62;
  margin: 0 0 2.6mm;
}
.hv-dest__prose p:last-child {
  margin-bottom: 0;
}
.hv-dest__lead {
  padding-left: 3.2mm;
  border-left: 0.7mm solid var(--accent);
  color: var(--ink) !important;
}

/* Booking, Payment & Terms */
.hv-booking {
  display: grid;
  grid-template-columns: 1.15fr 0.85fr;
  gap: 10mm;
  margin-bottom: 8mm;
  break-inside: avoid;
}
.hv-facts {
  margin: 0;
}
.hv-facts div {
  display: grid;
  grid-template-columns: 36mm 1fr;
  gap: 3mm;
  padding: 2.4mm 0;
  border-bottom: 0.25mm solid var(--line);
}
.hv-facts dt {
  font-size: 6.4pt;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--muted);
  padding-top: 0.4mm;
}
.hv-facts dd {
  margin: 0;
  font-weight: 600;
  color: var(--ink);
}
.hv-pay-col h3 {
  font-size: 12.5pt;
  margin-bottom: 3.5mm;
}
.hv-pay {
  display: flex;
  align-items: center;
  gap: 4mm;
  padding: 3.5mm 4.5mm;
  margin-bottom: 2.5mm;
  border-radius: 2mm;
  background: var(--tint);
  border: 0.25mm solid #ddd6fe;
}
.hv-pay:first-of-type {
  background: var(--dark);
  border-color: var(--dark);
  color: #fff;
}
.hv-pay__pct {
  font-family: 'Playfair Display Variable', Georgia, serif;
  font-size: 22pt;
  line-height: 1;
  color: var(--violet);
}
.hv-pay:first-of-type .hv-pay__pct {
  color: var(--soft);
}
.hv-pay__pct small {
  font-size: 10pt;
}
.hv-pay strong {
  display: block;
  font-size: 8.6pt;
}
.hv-pay em {
  font-style: normal;
  font-size: 7pt;
  opacity: 0.78;
}

.hv-terms {
  padding-top: 6mm;
  border-top: 0.4mm solid var(--dark);
}
.hv-terms > h3 {
  font-size: 13pt;
  margin-bottom: 3.5mm;
  break-after: avoid;
}
.hv-terms__cols {
  column-count: 2;
  column-gap: 8mm;
  font-size: 7.4pt;
  line-height: 1.52;
  color: #3f3a52;
}
.hv-terms h4 {
  font-family: 'Inter Variable', sans-serif;
  font-size: 8pt;
  font-weight: 700;
  color: var(--dark);
  margin: 3mm 0 1mm;
  break-after: avoid;
}
.hv-terms__cols p {
  margin: 0 0 1.8mm;
}

.hv-cover__logo {
  height: 9.5mm;
  width: auto;
  max-width: 28mm;
  object-fit: contain;
  border-radius: 1.5mm;
  background: #fff;
  padding: 0.8mm 1.5mm;
}
.hv-price-tbl {
  width: 100%;
  border-collapse: collapse;
  margin-bottom: 6mm;
  font-size: 8.6pt;
}
.hv-price-tbl th,
.hv-price-tbl td {
  padding: 2.5mm 3mm;
  border-bottom: 0.25mm solid var(--line);
  text-align: left;
}
.hv-price-tbl th:nth-child(n + 2),
.hv-price-tbl td:nth-child(n + 2) {
  text-align: right;
}
.hv-price-tbl thead th {
  background: var(--tint);
  color: var(--muted);
  font-size: 6.4pt;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}
.hv-price-tbl__tot td {
  background: var(--dark);
  color: #fff;
  font-weight: 700;
  border-bottom: 0;
}
.hv-var-box {
  margin-bottom: 6mm;
  break-inside: avoid;
}
.hv-var-box h3 {
  font-size: 10.5pt;
  margin-bottom: 2mm;
}
.hv-var-box h3 span {
  font-family: 'Inter Variable', system-ui, sans-serif;
  font-size: 7.2pt;
  font-weight: 700;
  color: var(--muted);
}
.hv-var-tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 7.4pt;
  font-variant-numeric: tabular-nums;
}
.hv-var-tbl th,
.hv-var-tbl td {
  padding: 2mm 1.2mm;
  text-align: center;
  border: 0.25mm solid var(--line);
  white-space: nowrap;
}
.hv-var-tbl thead th {
  background: var(--tint);
  color: var(--muted);
  font-size: 6pt;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.hv-var-tbl tbody td {
  font-weight: 700;
  color: var(--ink);
}
.hv-inc {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 5mm;
}
.hv-inc--one {
  grid-template-columns: 1fr;
}
.hv-inc__box {
  padding: 4mm;
  border-radius: 2mm;
  background: var(--tint);
  border: 0.25mm solid #ddd6fe;
}
.hv-inc__box h3 {
  font-size: 11pt;
  margin-bottom: 2.5mm;
}
.hv-inc__box ul,
.hv-ul {
  margin: 0 0 2mm;
  padding-left: 4mm;
  font-size: 7.6pt;
  line-height: 1.48;
}
.hv-inc__box li,
.hv-ul li {
  margin-bottom: 1mm;
}
.hv-note {
  margin-bottom: 5mm;
}
.hv-note > h3 {
  font-size: 12pt;
  margin-bottom: 2.5mm;
}
.hv-cancel-head {
  margin-top: 4mm !important;
}
.hv-pay--cancel .hv-pay__pct {
  color: #b45309;
}
.hv-partners {
  margin-top: 6mm;
  padding-top: 4mm;
  border-top: 0.25mm solid var(--line);
  text-align: center;
  break-inside: avoid;
}
.hv-partners p {
  font-size: 6.2pt;
  font-weight: 700;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: var(--muted);
  margin-bottom: 2.5mm;
}
.hv-partners div {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 4mm;
}
.hv-partners img {
  height: 9mm;
  width: auto;
  max-width: 24mm;
  object-fit: contain;
}

.hv-day__prop {
  display: grid;
  gap: 2.5mm;
  margin-top: 3.5mm;
  padding: 0;
  background: transparent;
  border: 0;
  break-inside: avoid;
}
.hv-day__prop-imgs {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 2mm;
}
.hv-day__prop-img {
  height: 20mm;
  border-radius: 1.2mm;
  overflow: hidden;
  background: var(--dark);
}
.hv-day__prop-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.hv-day__prop-body strong {
  display: block;
  font-size: 8.2pt;
  color: var(--dark);
  margin-bottom: 1mm;
}
.hv-day__prop-body p {
  font-size: 7.4pt;
  line-height: 1.48;
  margin: 0;
  color: #4b4560;
}

@media print {
  .hv {
    width: auto;
    margin: 0;
    box-shadow: none;
  }
}
</style>
