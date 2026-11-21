<script setup lang="ts">
import type { Itinerary } from '#shared/schemas/itinerary'
import PdfRouteMap from './PdfRouteMap.vue'

const props = defineProps<{ itinerary: Itinerary }>()
const { it, t, brand, title, heroImage, groups, rangeLabel, bookingRows, paymentSteps, stats, today } = useItineraryView(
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
@page { size: A4; margin: 14mm 14mm 18mm; @bottom-left { content: "${cssString(brand.value.name.toUpperCase())}"; font: 600 6.5pt 'Inter Variable', sans-serif; letter-spacing: 0.18em; color: #645e78; vertical-align: top; padding-top: 4mm; } @bottom-right { content: counter(page); font: 700 7pt 'Inter Variable', sans-serif; color: #6d28d9; vertical-align: top; padding-top: 4mm; } }
@page :first { margin: 0; @bottom-left { content: none; } @bottom-right { content: none; } }
`,
    },
  ],
})
</script>

<template>
  <article class="sv" data-pdf-root>
    <!-- Architectural Poster Cover -->
    <section class="sv-cover">
      <div class="sv-cover__img"><SafeImg :src="heroImage" :alt="title" eager /></div>
      <div class="sv-cover__shade" />

      <header class="sv-cover__top">
        <div class="sv-brand">
          <span class="sv-mark">{{ brand.initials }}</span>
          <span>{{ brand.name }}</span>
        </div>
        <span class="sv-ref-pill">{{ it.booking.reference }}</span>
      </header>

      <div class="sv-cover__card">
        <div class="sv-cover__accent" />
        <div class="sv-cover__content">
          <p class="sv-eyebrow">{{ t('hero.eyebrow') }}</p>
          <h1>{{ title }}</h1>
          <p v-if="it.coverNote" class="sv-lead">{{ it.coverNote }}</p>
          <dl class="sv-stats">
            <div v-for="s in stats" :key="s.label">
              <dd>{{ s.value }}</dd>
              <dt>{{ s.label }}</dt>
            </div>
          </dl>
          <p class="sv-ref">{{ t('pdf.preparedBy', { brand: brand.name }) }} · {{ today }}</p>
        </div>
      </div>
    </section>

    <div class="sv-body">
      <!-- Dedicated Route Map Showcase -->
      <section class="sv-section">
        <div class="sv-banner-head">
          <div>
            <p class="sv-label">{{ t('overview.kicker') }}</p>
            <h2>{{ t('overview.title') }}</h2>
          </div>
          <span v-if="groups.length" class="sv-count-badge">{{ groups.length }} Regions</span>
        </div>

        <PdfRouteMap
          :stops="it.routeStops"
          height="80mm"
          :title="t('overview.title')"
          :range-label="rangeLabel"
        />
      </section>

      <!-- Swiss-Grid Side-by-Side Day Modules -->
      <section class="sv-section">
        <p class="sv-label">{{ t('journey.kicker') }}</p>
        <h2>{{ t('journey.title') }}</h2>

        <article v-for="d in it.days" :key="d.number" class="sv-day">
          <header class="sv-day__bar">
            <span class="sv-day__badge">{{ t('journey.day', { n: String(d.number).padStart(2, '0') }) }}</span>
            <span v-if="d.destination" class="sv-day__dest">{{ d.destination }}</span>
            <span v-if="d.stay" class="sv-day__stay-pill">{{ d.stay }}</span>
          </header>

          <div class="sv-day__split" :class="{ 'sv-day__split--noimg': !d.image }">
            <div v-if="d.image" class="sv-day__photo">
              <SafeImg :src="d.image" :alt="d.title" eager />
            </div>
            <div class="sv-day__copy">
              <h3>{{ d.title }}</h3>
              <p v-for="(p, i) in d.paragraphs" :key="i">{{ p }}</p>
              <p v-if="d.endOfSafari" class="sv-end">{{ t('journey.endOfSafari') }}</p>
            </div>
          </div>
        </article>
      </section>

      <!-- Destinations -->
      <section class="sv-section">
        <p class="sv-label">{{ t('dest.kicker') }}</p>
        <h2>{{ t('dest.title') }}</h2>
        <article v-for="d in it.destinations" :key="d.key" class="sv-dest">
          <div v-if="d.images.length" class="sv-mosaic" :class="{ 'sv-mosaic--one': d.images.length === 1 }">
            <SafeImg v-for="img in d.images.slice(0, 3)" :key="img" :src="img" :alt="d.name" eager />
          </div>
          <div class="sv-dest__head">
            <h3>{{ d.fullName }}</h3>
            <span>{{ destDays(d.key) }}</span>
          </div>
          <div class="sv-dest__text">
            <p v-for="(p, i) in d.paragraphs" :key="i">{{ p }}</p>
          </div>
        </article>
      </section>

      <!-- Experiences -->
      <section v-if="it.experiences.length" class="sv-section">
        <p class="sv-label">{{ t('exp.kicker') }}</p>
        <h2>{{ t('exp.title') }}</h2>
        <article v-for="e in it.experiences" :key="e.name" class="sv-dest">
          <div class="sv-dest__head"><h3>{{ e.name }}</h3></div>
          <div class="sv-dest__text"><p v-for="(p, i) in e.paragraphs" :key="i">{{ p }}</p></div>
        </article>
      </section>

      <!-- Booking + Payment -->
      <section class="sv-section sv-keep">
        <p class="sv-label">{{ t('booking.kicker') }}</p>
        <h2>{{ t('booking.title') }}</h2>
        <dl class="sv-tiles">
          <div v-for="r in bookingRows" :key="r.label">
            <dt>{{ r.label }}</dt>
            <dd>{{ r.value }}</dd>
          </div>
        </dl>
        <div v-if="paymentSteps.length" class="sv-pay">
          <div v-for="(s, i) in paymentSteps" :key="i">
            <strong>{{ s.percentage }}<small>%</small></strong>
            <span>{{ s.label }}</span>
            <em>{{ t('payment.ofTotal') }}</em>
          </div>
        </div>
      </section>

      <!-- Terms -->
      <section v-if="it.policies.terms.length" class="sv-section sv-terms">
        <p class="sv-label">{{ t('terms.kicker') }}</p>
        <h2>{{ t('terms.title') }}</h2>
        <div class="sv-terms__cols">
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
.sv {
  --sv-sage: #6d28d9;
  --sv-sage-deep: #4c1d95;
  --sv-ivory: #f5f3ff;
  --sv-sand: #7c3aed;
  --sv-sand-soft: #ddd6fe;
  --sv-terra: #6d28d9;
  --sv-ink: #171326;
  --sv-muted: #645e78;
  font-family: 'Inter Variable', system-ui, sans-serif;
  font-size: 8.8pt;
  line-height: 1.6;
  color: var(--sv-ink);
  background: #fff;
  width: 210mm;
  margin: 0 auto;
  box-shadow: 0 14px 44px rgba(0, 0, 0, 0.42);
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.sv p {
  margin: 0 0 2.2mm;
}
.sv h1,
.sv h2,
.sv h3,
.sv h4 {
  font-family: 'Inter Variable', system-ui, sans-serif;
  margin: 0;
  color: var(--sv-sage-deep);
}

/* Architectural Poster Cover */
.sv-cover {
  position: relative;
  height: 296mm;
  overflow: hidden;
  break-after: page;
  color: var(--sv-ivory);
  background: var(--sv-sage-deep);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 14mm;
}
.sv-cover__img {
  position: absolute;
  inset: 0;
}
.sv-cover__img img,
.sv-cover__img .img-fallback {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 30%;
}
.sv-cover__shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(23, 19, 38, 0.52) 0%, rgba(23, 19, 38, 0.12) 38%, rgba(23, 19, 38, 0.78) 100%);
}
.sv-cover__top {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.sv-brand {
  display: flex;
  align-items: center;
  gap: 3mm;
  font-size: 8pt;
  font-weight: 700;
  letter-spacing: 0.2em;
  text-transform: uppercase;
}
.sv-mark {
  display: grid;
  place-items: center;
  width: 10mm;
  height: 10mm;
  border-radius: 50%;
  background: var(--sv-sand);
  color: #fff;
  font-size: 8pt;
}
.sv-ref-pill {
  padding: 1.5mm 4mm;
  border-radius: 999px;
  background: rgba(30, 16, 56, 0.8);
  border: 0.3mm solid #a78bfa;
  font-size: 7pt;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}
.sv-cover__card {
  position: relative;
  display: grid;
  grid-template-columns: 3mm 1fr;
  background: rgba(30, 16, 56, 0.9);
  border: 0.3mm solid rgba(221, 214, 254, 0.3);
  border-radius: 3mm;
  overflow: hidden;
}
.sv-cover__accent {
  background: var(--sv-sand);
}
.sv-cover__content {
  padding: 10mm 12mm;
}
.sv-eyebrow {
  margin: 0 0 3mm !important;
  font-size: 7.4pt;
  font-weight: 700;
  letter-spacing: 0.3em;
  text-transform: uppercase;
  color: var(--sv-sand-soft);
}
.sv-cover h1 {
  color: #fff;
  font-size: 32pt;
  font-weight: 800;
  line-height: 1.04;
  letter-spacing: -0.025em;
  text-transform: uppercase;
  margin-bottom: 4mm;
}
.sv-lead {
  font-size: 10pt;
  line-height: 1.55;
  color: rgba(248, 250, 229, 0.9);
  margin-bottom: 6mm !important;
}
.sv-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  margin: 0;
  border-top: 0.3mm solid rgba(248, 250, 229, 0.24);
  border-bottom: 0.3mm solid rgba(248, 250, 229, 0.24);
}
.sv-stats div {
  display: flex;
  flex-direction: column-reverse;
  padding: 3.5mm 3mm;
  border-right: 0.25mm solid rgba(248, 250, 229, 0.2);
}
.sv-stats div:last-child {
  border-right: 0;
}
.sv-stats dd {
  margin: 0;
  font-size: 20pt;
  font-weight: 800;
  line-height: 1;
  color: #fff;
}
.sv-stats dt {
  margin-top: 1.2mm;
  font-size: 6pt;
  font-weight: 600;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--sv-sand-soft);
}
.sv-ref {
  margin: 4mm 0 0 !important;
  font-size: 6.8pt;
  letter-spacing: 0.08em;
  color: rgba(248, 250, 229, 0.72);
}

/* Body */
@media screen {
  .sv-body {
    padding: 14mm 14mm 18mm;
  }
}
.sv-section {
  margin: 0 0 11mm;
}
.sv-section:last-child {
  margin-bottom: 0;
}
.sv-banner-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  margin-bottom: 5mm;
}
.sv-count-badge {
  padding: 1.2mm 3.5mm;
  border-radius: 999px;
  background: var(--sv-ivory);
  border: 0.3mm solid var(--sv-sand);
  font-size: 7pt;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--sv-terra);
}
.sv-label {
  break-after: avoid;
  margin: 0 0 1.5mm !important;
  font-size: 6.8pt;
  font-weight: 700;
  letter-spacing: 0.3em;
  text-transform: uppercase;
  color: var(--sv-terra);
}
.sv h2 {
  font-size: 21pt;
  font-weight: 800;
  line-height: 1.05;
  letter-spacing: -0.02em;
  margin-bottom: 5mm;
  break-after: avoid;
}
.sv-banner-head h2 {
  margin-bottom: 0;
}

/* Swiss-Grid Side-by-Side Day Modules */
.sv-day {
  margin: 0 0 5.5mm;
  border-radius: 2.6mm;
  border: 0.3mm solid var(--sv-sand);
  overflow: hidden;
  background: #fff;
  break-inside: avoid;
}
.sv-day__bar {
  display: flex;
  align-items: center;
  gap: 3mm;
  padding: 2.2mm 4mm;
  background: var(--sv-sage);
  color: var(--sv-ivory);
}
.sv-day__badge {
  font-size: 7.4pt;
  font-weight: 800;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}
.sv-day__dest {
  padding: 0.6mm 2.8mm;
  border-radius: 999px;
  background: var(--sv-sand);
  color: #fff;
  font-size: 6.4pt;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.sv-day__stay-pill {
  margin-left: auto;
  font-size: 6.8pt;
  font-weight: 600;
  color: var(--sv-ivory);
  opacity: 0.92;
}
.sv-day__split {
  display: grid;
  grid-template-columns: 72mm 1fr;
}
.sv-day__split--noimg {
  grid-template-columns: 1fr;
}
.sv-day__photo {
  background: var(--sv-sage-deep);
  min-height: 44mm;
}
.sv-day__photo img,
.sv-day__photo .img-fallback {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.sv-day__copy {
  padding: 4.5mm 5.5mm;
  background: var(--sv-ivory);
}
.sv-day__copy h3 {
  font-size: 12pt;
  font-weight: 800;
  line-height: 1.2;
  margin-bottom: 2.2mm;
}
.sv-end {
  margin: 2mm 0 0 !important;
  font-weight: 800;
  font-size: 7.6pt;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--sv-terra);
}

/* Destinations */
.sv-dest {
  margin: 0 0 8mm;
  break-inside: avoid;
}
.sv-mosaic {
  display: grid;
  grid-template-columns: 2fr 1fr;
  grid-template-rows: 28mm 28mm;
  gap: 1.8mm;
  margin-bottom: 4mm;
}
.sv-mosaic--one {
  grid-template-columns: 1fr;
  grid-template-rows: 56mm;
}
.sv-mosaic img,
.sv-mosaic .img-fallback {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 2.4mm;
  background: var(--sv-sage);
}
.sv-mosaic > :first-child {
  grid-row: span 2;
}
.sv-dest__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 4mm;
  margin-bottom: 2.5mm;
}
.sv-dest__head h3 {
  font-size: 15pt;
  font-weight: 800;
  letter-spacing: -0.01em;
}
.sv-dest__head span {
  font-size: 6.8pt;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--sv-terra);
}
.sv-dest__text {
  column-count: 2;
  column-gap: 8mm;
}

/* Booking */
.sv-keep {
  break-inside: avoid;
}
.sv-tiles {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 2.5mm;
  margin: 0 0 4mm;
}
.sv-tiles div {
  padding: 3mm 4mm;
  border-radius: 2.4mm;
  background: var(--sv-ivory);
  border: 0.25mm solid var(--sv-sand-soft);
}
.sv-tiles dt {
  font-size: 6pt;
  font-weight: 700;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--sv-muted);
}
.sv-tiles dd {
  margin: 0.8mm 0 0;
  font-weight: 700;
  font-size: 9pt;
  color: var(--sv-ink);
}
.sv-pay {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  gap: 2.5mm;
}
.sv-pay div {
  padding: 4mm 5mm;
  border-radius: 2.4mm;
  background: var(--sv-sage);
  color: var(--sv-ivory);
}
.sv-pay div:nth-child(2) {
  background: var(--sv-sand);
  color: #fff;
}
.sv-pay div:nth-child(3) {
  background: var(--sv-terra);
  color: var(--sv-ivory);
}
.sv-pay strong {
  display: block;
  font-size: 26pt;
  font-weight: 800;
  line-height: 1;
}
.sv-pay small {
  font-size: 12pt;
}
.sv-pay span {
  display: block;
  margin-top: 1.5mm;
  font-weight: 700;
  font-size: 8.2pt;
}
.sv-pay em {
  font-style: normal;
  font-size: 7pt;
  opacity: 0.82;
}

/* Terms */
.sv-terms__cols {
  column-count: 2;
  column-gap: 8mm;
  font-size: 7.2pt;
  line-height: 1.5;
  color: #3a4a46;
}
.sv-terms h4 {
  font-size: 8.4pt;
  font-weight: 800;
  margin: 3mm 0 1mm;
  break-after: avoid;
}
.sv-terms__cols p {
  margin: 0 0 1.8mm;
}

@media print {
  .sv {
    width: auto;
    margin: 0;
    box-shadow: none;
  }
}
</style>
