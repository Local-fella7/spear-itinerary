<script setup lang="ts">
import type { Itinerary } from '#shared/schemas/itinerary'
import PdfRouteMap from './PdfRouteMap.vue'

const props = defineProps<{ itinerary: Itinerary }>()
const { it, t, brand, title, heroImage, groups, rangeLabel, bookingRows, paymentSteps, today } = useItineraryView(
  () => props.itinerary,
)

const destDays = (key: string) => {
  const g = groups.value.filter((x) => x.key === key)
  return g.length ? rangeLabel(Math.min(...g.map((x) => x.from)), Math.max(...g.map((x) => x.to))) : ''
}

useHead({
  style: [
    {
      key: 'pdf-page-css',
      innerHTML: `
@page { size: A4; margin: 16mm 16mm 20mm; @bottom-left { content: "${cssString(brand.value.name)}"; font: 600 7pt 'Inter Variable', sans-serif; letter-spacing: 0.1em; color: #645e78; vertical-align: top; padding-top: 4mm; } @bottom-right { content: "Page " counter(page); font: 700 7.2pt 'Inter Variable', sans-serif; color: #6d28d9; vertical-align: top; padding-top: 4mm; } }
@page :first { margin: 0; @bottom-left { content: none; } @bottom-right { content: none; } }
`,
    },
  ],
})
</script>

<template>
  <article class="hv" data-pdf-root>
    <!-- Asymmetric Architectural Coffee-Table Cover -->
    <section class="hv-cover">
      <div class="hv-cover__left">
        <div class="hv-cover__top">
          <span class="hv-cover__mark">{{ brand.initials }}</span>
          <span class="hv-cover__brand">{{ brand.name }}</span>
        </div>

        <div class="hv-cover__center">
          <p class="hv-kicker">{{ t('hero.eyebrow') }}</p>
          <h1>{{ title }}</h1>
          <div class="hv-orn"><span /></div>
          <p v-if="it.coverNote" class="hv-lead">{{ it.coverNote }}</p>
        </div>

        <div class="hv-cover__bottom">
          <dl class="hv-meta">
            <div v-if="it.booking.name">
              <dt>{{ t('booking.name') }}</dt>
              <dd>{{ it.booking.name }}</dd>
            </div>
            <div v-if="it.booking.travelers">
              <dt>{{ t('booking.guests') }}</dt>
              <dd>{{ it.booking.travelers }}</dd>
            </div>
            <div>
              <dt>{{ t('pdf.reference') }}</dt>
              <dd>{{ it.booking.reference }}</dd>
            </div>
          </dl>
          <p class="hv-prepared">{{ t('pdf.preparedBy', { brand: brand.name }) }} · {{ today }}</p>
        </div>
      </div>

      <div class="hv-cover__right">
        <SafeImg :src="heroImage" :alt="title" eager />
        <div class="hv-cover__caption">
          <span>{{ it.durationDays }} {{ t('stats.days') }}</span>
          <span>{{ it.nights }} {{ t('stats.nights') }}</span>
          <span>{{ it.places.length }} {{ t('stats.destinations') }}</span>
        </div>
      </div>
    </section>

    <div class="hv-body">
      <!-- Dedicated Expedition Atlas Spread -->
      <section class="hv-section">
        <header class="hv-sec-head">
          <p class="hv-kicker">{{ t('overview.kicker') }}</p>
          <h2>{{ t('overview.title') }}</h2>
        </header>

        <PdfRouteMap
          :stops="it.routeStops"
          height="84mm"
          :title="t('overview.title')"
          :range-label="rangeLabel"
        />

        <div v-if="groups.length" class="hv-stops">
          <div v-for="(g, i) in groups" :key="`${g.key}-${i}`" class="hv-stop-card">
            <span class="hv-stop-card__n">{{ String(i + 1).padStart(2, '0') }}</span>
            <div>
              <strong>{{ g.name }}</strong>
              <em>{{ rangeLabel(g.from, g.to) }}</em>
            </div>
          </div>
        </div>

        <table class="hv-table">
          <tbody>
            <tr v-for="d in it.days" :key="d.number">
              <th>{{ t('journey.day', { n: d.number }) }}</th>
              <td><strong>{{ d.title }}</strong></td>
              <td>{{ d.destination }}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <!-- Magazine Day-by-Day Spreads -->
      <section class="hv-section">
        <header class="hv-sec-head">
          <p class="hv-kicker">{{ t('journey.kicker') }}</p>
          <h2>{{ t('journey.title') }}</h2>
        </header>

        <article v-for="d in it.days" :key="d.number" class="hv-day">
          <div class="hv-day__head">
            <span class="hv-day__num">{{ String(d.number).padStart(2, '0') }}</span>
            <div class="hv-day__titles">
              <p class="hv-day__label">
                {{ t('journey.day', { n: d.number }) }}<template v-if="d.destination"> · {{ d.destination }}</template>
              </p>
              <h3>{{ d.title }}</h3>
            </div>
          </div>

          <div v-if="d.image" class="hv-day__img"><SafeImg :src="d.image" :alt="d.title" eager /></div>

          <div class="hv-day__cols">
            <p v-for="(p, i) in d.paragraphs" :key="i" :class="{ 'hv-dropcap': i === 0 }">{{ p }}</p>
          </div>

          <div v-if="d.stay || d.endOfSafari" class="hv-day__foot">
            <span v-if="d.stay" class="hv-day__stay">{{ t('journey.stay') }}: {{ d.stay }}</span>
            <span v-if="d.endOfSafari" class="hv-day__end">{{ t('journey.endOfSafari') }}</span>
          </div>
        </article>
      </section>

      <!-- Destinations -->
      <section class="hv-section">
        <header class="hv-sec-head">
          <p class="hv-kicker">{{ t('dest.kicker') }}</p>
          <h2>{{ t('dest.title') }}</h2>
        </header>
        <article v-for="(d, idx) in it.destinations" :key="d.key" class="hv-dest">
          <header>
            <div class="hv-dest__title-row">
              <span class="hv-dest__idx">{{ String(idx + 1).padStart(2, '0') }}</span>
              <h3>{{ d.fullName }}</h3>
            </div>
            <span>{{ destDays(d.key) }}</span>
          </header>
          <div v-if="d.images.length" class="hv-dest__imgs">
            <SafeImg v-for="img in d.images.slice(0, 3)" :key="img" :src="img" :alt="d.name" eager />
          </div>
          <div class="hv-dest__text">
            <p v-for="(p, i) in d.paragraphs" :key="i">{{ p }}</p>
          </div>
        </article>
      </section>

      <!-- Experiences -->
      <section v-if="it.experiences.length" class="hv-section">
        <header class="hv-sec-head">
          <p class="hv-kicker">{{ t('exp.kicker') }}</p>
          <h2>{{ t('exp.title') }}</h2>
        </header>
        <article v-for="e in it.experiences" :key="e.name" class="hv-dest">
          <header><h3>{{ e.name }}</h3></header>
          <div class="hv-dest__text"><p v-for="(p, i) in e.paragraphs" :key="i">{{ p }}</p></div>
        </article>
      </section>

      <!-- Booking + Payment Dossier -->
      <section class="hv-section hv-keep">
        <header class="hv-sec-head">
          <p class="hv-kicker">{{ t('booking.kicker') }}</p>
          <h2>{{ t('booking.title') }}</h2>
        </header>
        <div class="hv-two">
          <dl class="hv-facts">
            <div v-for="r in bookingRows" :key="r.label">
              <dt>{{ r.label }}</dt>
              <dd>{{ r.value }}</dd>
            </div>
          </dl>
          <div v-if="paymentSteps.length">
            <h3 class="hv-h3">{{ t('payment.title') }}</h3>
            <div v-for="(s, i) in paymentSteps" :key="i" class="hv-pay">
              <span class="hv-pay__pct">{{ s.percentage }}<small>%</small></span>
              <span>
                <strong>{{ s.label }}</strong>
                <em>{{ t('payment.ofTotal') }}</em>
              </span>
            </div>
          </div>
        </div>
      </section>

      <!-- Terms -->
      <section v-if="it.policies.terms.length" class="hv-section hv-terms">
        <header class="hv-sec-head">
          <p class="hv-kicker">{{ t('terms.kicker') }}</p>
          <h2>{{ t('terms.title') }}</h2>
        </header>
        <div class="hv-terms__cols">
          <template v-for="(b, i) in it.policies.terms" :key="i">
            <h4 v-if="b.type === 'heading'">{{ b.text }}</h4>
            <p v-else>
              <strong v-if="b.lead">{{ b.lead }}: </strong>{{ b.text }}
            </p>
          </template>
        </div>
      </section>
    </div>
  </article>
</template>

<style>
.hv {
  --hv-sage: #6d28d9;
  --hv-sage-deep: #4c1d95;
  --hv-ivory: #f5f3ff;
  --hv-sand: #7c3aed;
  --hv-sand-soft: #ddd6fe;
  --hv-terra: #6d28d9;
  --hv-ink: #171326;
  --hv-muted: #645e78;
  font-family: 'Inter Variable', system-ui, sans-serif;
  font-size: 9pt;
  line-height: 1.62;
  color: var(--hv-ink);
  background: #ffffff;
  width: 210mm;
  margin: 0 auto;
  box-shadow: 0 14px 44px rgba(0, 0, 0, 0.42);
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.hv h1,
.hv h2,
.hv h3,
.hv h4 {
  font-family: 'Playfair Display Variable', Georgia, serif;
  color: var(--hv-sage-deep);
  font-weight: 600;
  margin: 0;
}
.hv p {
  margin: 0 0 2.5mm;
}
.hv-kicker {
  margin: 0 0 1.8mm !important;
  break-after: avoid;
  font-size: 6.5pt;
  font-weight: 700;
  letter-spacing: 0.28em;
  text-transform: uppercase;
  color: var(--hv-terra);
}
.hv-sec-head {
  margin-bottom: 5.5mm;
  padding-bottom: 2.5mm;
  border-bottom: 0.4mm solid var(--hv-sand);
  break-after: avoid;
}
.hv h2 {
  font-size: 21pt;
  line-height: 1.08;
}

/* Asymmetric Split Coffee-Table Cover */
.hv-cover {
  display: grid;
  grid-template-columns: 84mm 1fr;
  height: 296mm;
  overflow: hidden;
  break-after: page;
  background: var(--hv-ivory);
}
.hv-cover__left {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 14mm 10mm 12mm 12mm;
  background: var(--hv-ivory);
  border-right: 0.5mm solid var(--hv-sand);
}
.hv-cover__top {
  display: flex;
  align-items: center;
  gap: 2.5mm;
}
.hv-cover__mark {
  display: grid;
  place-items: center;
  width: 9mm;
  height: 9mm;
  border-radius: 50%;
  background: var(--hv-sage);
  color: var(--hv-ivory);
  border: 0.35mm solid var(--hv-sand);
  font-family: 'Playfair Display Variable', Georgia, serif;
  font-size: 8pt;
  font-weight: 700;
}
.hv-cover__brand {
  font-size: 7.2pt;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--hv-sage-deep);
}
.hv-cover__center {
  margin: auto 0;
  padding: 8mm 0;
}
.hv-cover h1 {
  font-size: 27pt;
  line-height: 1.08;
  letter-spacing: -0.015em;
  color: var(--hv-sage-deep);
}
.hv-orn {
  display: flex;
  align-items: center;
  width: 38mm;
  margin: 5mm 0;
}
.hv-orn::before,
.hv-orn::after {
  content: '';
  flex: 1;
  height: 0.35mm;
  background: var(--hv-sand);
}
.hv-orn span {
  width: 2mm;
  height: 2mm;
  margin: 0 2.2mm;
  background: var(--hv-terra);
  transform: rotate(45deg);
}
.hv-lead {
  font-family: 'Playfair Display Variable', Georgia, serif;
  font-style: italic;
  font-size: 10.2pt;
  line-height: 1.55;
  color: #3a4a46;
}
.hv-meta {
  display: grid;
  gap: 2.5mm;
  margin: 0;
  padding: 3.5mm 0;
  border-top: 0.3mm solid var(--hv-sand);
  border-bottom: 0.3mm solid var(--hv-sand);
}
.hv-meta dt {
  font-size: 5.8pt;
  font-weight: 700;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--hv-muted);
}
.hv-meta dd {
  margin: 0.4mm 0 0;
  font-weight: 700;
  font-size: 8.8pt;
  color: var(--hv-sage-deep);
}
.hv-prepared {
  margin: 3.5mm 0 0 !important;
  font-size: 6.8pt;
  color: var(--hv-muted);
}
.hv-cover__right {
  position: relative;
  background: var(--hv-sage-deep);
}
.hv-cover__right img,
.hv-cover__right .img-fallback {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
}
.hv-cover__right::after {
  content: '';
  position: absolute;
  inset: 7mm;
  border: 0.3mm solid rgba(248, 250, 229, 0.55);
  pointer-events: none;
}
.hv-cover__caption {
  position: absolute;
  left: 11mm;
  right: 11mm;
  bottom: 11mm;
  z-index: 2;
  display: flex;
  justify-content: space-between;
  padding: 3mm 5mm;
  background: rgba(30, 16, 56, 0.86);
  border: 0.3mm solid #a78bfa;
  color: #ffffff;
  font-size: 7.4pt;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

/* Body */
@media screen {
  .hv-body {
    padding: 16mm 16mm 20mm;
  }
}
.hv-section {
  margin: 0 0 11mm;
}
.hv-section:last-child {
  margin-bottom: 0;
}

/* Expedition Atlas Stop Cards + Table */
.hv-stops {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 2.5mm;
  margin: 0 0 5mm;
}
.hv-stop-card {
  display: flex;
  align-items: center;
  gap: 2.8mm;
  padding: 2.6mm 3.2mm;
  border-radius: 1.8mm;
  background: var(--hv-ivory);
  border: 0.25mm solid var(--hv-sand);
}
.hv-stop-card__n {
  font-family: 'Playfair Display Variable', Georgia, serif;
  font-size: 14pt;
  font-weight: 700;
  color: var(--hv-sage);
  line-height: 1;
}
.hv-stop-card strong {
  display: block;
  font-size: 8.6pt;
  color: var(--hv-ink);
}
.hv-stop-card em {
  font-style: normal;
  font-size: 6.4pt;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--hv-terra);
}
.hv-table {
  width: 100%;
  border-collapse: collapse;
}
.hv-table tr {
  break-inside: avoid;
}
.hv-table th,
.hv-table td {
  padding: 2.2mm 2mm;
  border-bottom: 0.25mm solid var(--hv-sand-soft);
  text-align: left;
  vertical-align: top;
}
.hv-table th {
  width: 22mm;
  font-size: 6.6pt;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--hv-terra);
}
.hv-table td:last-child {
  width: 40mm;
  color: var(--hv-muted);
}

/* Magazine Day Spreads with Drop-Cap */
.hv-day {
  margin: 0 0 7mm;
  padding: 5mm;
  border-radius: 2.4mm;
  background: #fff;
  border: 0.25mm solid var(--hv-sand-soft);
  break-inside: avoid;
}
.hv-day__head {
  display: flex;
  align-items: center;
  gap: 4mm;
  margin-bottom: 3.5mm;
  padding-bottom: 2.5mm;
  border-bottom: 0.3mm solid var(--hv-sand-soft);
}
.hv-day__num {
  font-family: 'Playfair Display Variable', Georgia, serif;
  font-size: 26pt;
  line-height: 1;
  color: var(--hv-sand);
}
.hv-day__label {
  margin: 0 0 0.8mm !important;
  font-size: 6.5pt;
  font-weight: 700;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--hv-terra);
}
.hv-day h3 {
  font-size: 13.8pt;
  line-height: 1.18;
}
.hv-day__img {
  height: 44mm;
  margin: 0 0 3.8mm;
  border-radius: 1.8mm;
  overflow: hidden;
  border: 0.25mm solid var(--hv-sand);
  background: var(--hv-sage);
}
.hv-day__img img,
.hv-day__img .img-fallback {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.hv-day__cols {
  column-count: 2;
  column-gap: 7mm;
}
.hv-day__cols p {
  text-align: justify;
  hyphens: auto;
}
.hv-dropcap::first-letter {
  float: left;
  font-family: 'Playfair Display Variable', Georgia, serif;
  font-size: 24pt;
  line-height: 0.85;
  padding: 1mm 2mm 0 0;
  font-weight: 700;
  color: var(--hv-sage);
}
.hv-day__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 2mm 4mm;
  margin-top: 3mm;
  padding-top: 2.5mm;
  border-top: 0.25mm solid var(--hv-sand-soft);
}
.hv-day__stay {
  display: inline-block;
  padding: 1mm 3.4mm;
  border-radius: 5mm;
  background: var(--hv-ivory);
  border: 0.25mm solid var(--hv-sand);
  color: var(--hv-sage-deep);
  font-size: 7.4pt;
  font-weight: 600;
}
.hv-day__end {
  font-family: 'Playfair Display Variable', Georgia, serif;
  font-style: italic;
  font-size: 10.5pt;
  color: var(--hv-terra);
}

/* Destinations */
.hv-dest {
  margin: 0 0 8mm;
  break-inside: avoid;
}
.hv-dest header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 4mm;
  margin-bottom: 3mm;
  padding-bottom: 2mm;
  border-bottom: 0.35mm solid var(--hv-sand);
}
.hv-dest__title-row {
  display: flex;
  align-items: baseline;
  gap: 3mm;
}
.hv-dest__idx {
  font-family: 'Playfair Display Variable', Georgia, serif;
  font-size: 15pt;
  color: var(--hv-sand);
}
.hv-dest h3 {
  font-size: 15.5pt;
}
.hv-dest header > span {
  font-size: 6.8pt;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--hv-terra);
}
.hv-dest__imgs {
  display: grid;
  grid-template-columns: 1.6fr 1fr 1fr;
  grid-template-rows: 38mm;
  gap: 2mm;
  height: 38mm;
  margin-bottom: 4mm;
  overflow: hidden;
}
.hv-dest__imgs img,
.hv-dest__imgs .img-fallback {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 1.6mm;
  background: var(--hv-sage);
}
.hv-dest__text {
  column-count: 2;
  column-gap: 8mm;
}
.hv-dest__text p {
  text-align: justify;
  hyphens: auto;
}

/* Booking */
.hv-keep {
  break-inside: avoid;
}
.hv-two {
  display: grid;
  grid-template-columns: 1.2fr 1fr;
  gap: 10mm;
}
.hv-facts {
  margin: 0;
}
.hv-facts div {
  display: grid;
  grid-template-columns: 34mm 1fr;
  gap: 3mm;
  padding: 2mm 0;
  border-bottom: 0.25mm solid var(--hv-sand-soft);
}
.hv-facts dt {
  font-size: 6.6pt;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--hv-muted);
  padding-top: 0.5mm;
}
.hv-facts dd {
  margin: 0;
  font-weight: 600;
}
.hv-h3 {
  font-size: 12pt !important;
  margin-bottom: 3mm !important;
}
.hv-pay {
  display: flex;
  align-items: center;
  gap: 4mm;
  padding: 3mm 4mm;
  margin-bottom: 2.5mm;
  border-radius: 2mm;
  background: var(--hv-ivory);
  border: 0.25mm solid var(--hv-sand-soft);
}
.hv-pay:first-of-type {
  background: var(--hv-sage);
  border-color: var(--hv-sage);
  color: var(--hv-ivory);
}
.hv-pay__pct {
  font-family: 'Playfair Display Variable', Georgia, serif;
  font-size: 24pt;
  line-height: 1;
  color: var(--hv-sage-deep);
}
.hv-pay:first-of-type .hv-pay__pct {
  color: var(--hv-ivory);
}
.hv-pay__pct small {
  font-size: 11pt;
}
.hv-pay strong {
  display: block;
  font-size: 8.4pt;
}
.hv-pay em {
  font-style: normal;
  font-size: 7pt;
  opacity: 0.78;
}

/* Terms */
.hv-terms__cols {
  column-count: 2;
  column-gap: 8mm;
  font-size: 7.4pt;
  line-height: 1.5;
  color: #3a4a46;
}
.hv-terms h4 {
  font-size: 9pt;
  margin: 3mm 0 1mm;
  break-after: avoid;
}
.hv-terms__cols p {
  margin: 0 0 1.8mm;
  text-align: justify;
  hyphens: auto;
}

@media print {
  .hv {
    width: auto;
    margin: 0;
    box-shadow: none;
  }
}
</style>
