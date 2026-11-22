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
@page {
  size: A4;
  margin: 16mm 14mm 18mm;
  @bottom-left {
    content: "${cssString(brand.value.name.toUpperCase())}";
    font: 700 6.2pt 'Inter Variable', sans-serif;
    letter-spacing: 0.2em;
    color: #645e78;
    vertical-align: top;
    padding-top: 4mm;
  }
  @bottom-right {
    content: counter(page, decimal-leading-zero);
    font: 800 7.5pt 'Inter Variable', sans-serif;
    color: #1e1038;
    vertical-align: top;
    padding-top: 4mm;
  }
}
@page :first {
  margin: 0;
  @bottom-left { content: none; }
  @bottom-right { content: none; }
}
`,
    },
  ],
})
</script>

<template>
  <article class="sv" data-pdf-root>
    <!-- PAGE 1: Bold Split Poster Lookbook Cover -->
    <section class="sv-cover">
      <div class="sv-cover__photo">
        <SafeImg :src="heroImage" :alt="title" eager />
        <header class="sv-cover__brand">
          <span class="sv-mark">{{ brand.initials }}</span>
          <span>{{ brand.name }}</span>
        </header>
      </div>

      <div class="sv-cover__panel">
        <p class="sv-eyebrow">{{ t('hero.eyebrow') }} · {{ it.booking.reference }}</p>
        <h1>{{ title }}</h1>
        <div class="sv-bar" />
        <p v-if="it.coverNote" class="sv-lead">{{ it.coverNote }}</p>

        <dl class="sv-stats">
          <div v-for="s in stats" :key="s.label">
            <dd>{{ s.value }}</dd>
            <dt>{{ s.label }}</dt>
          </div>
        </dl>
        <p class="sv-ref">{{ t('pdf.preparedBy', { brand: brand.name }) }} · {{ today }}</p>
      </div>
    </section>

    <div class="sv-body">
      <!-- PAGE 2: Expedition Map Showcase -->
      <section class="sv-spread">
        <div class="sv-band">
          <p class="sv-band__kicker">{{ t('overview.kicker') }}</p>
          <h2>{{ t('overview.title') }}</h2>
        </div>

        <PdfRouteMap
          :stops="it.routeStops"
          height="96mm"
          :title="t('overview.title')"
          :range-label="rangeLabel"
        />

        <div v-if="groups.length" class="sv-stops">
          <div v-for="(g, i) in groups" :key="`${g.key}-${i}`" class="sv-stop">
            <span class="sv-stop__n">{{ String(i + 1).padStart(2, '0') }}</span>
            <strong>{{ g.name }}</strong>
            <em>{{ rangeLabel(g.from, g.to) }}</em>
          </div>
        </div>
      </section>

      <!-- Asymmetric 2-Column Lookbook Day Spreads -->
      <section class="sv-section">
        <div class="sv-band">
          <p class="sv-band__kicker">{{ t('journey.kicker') }}</p>
          <h2>{{ t('journey.title') }}</h2>
        </div>

        <article v-for="d in it.days" :key="d.number" class="sv-day" :class="{ 'sv-day--noimg': !d.image }">
          <div v-if="d.image" class="sv-day__photo">
            <SafeImg :src="d.image" :alt="d.title" eager />
            <span class="sv-day__num">{{ String(d.number).padStart(2, '0') }}</span>
          </div>

          <div class="sv-day__copy">
            <p class="sv-day__loc">
              {{ t('journey.day', { n: d.number }) }}<template v-if="d.destination"> · {{ d.destination }}</template>
            </p>
            <h3>{{ d.title }}</h3>
            <p v-for="(p, i) in d.paragraphs" :key="i">{{ p }}</p>
            <div v-if="d.stay || d.endOfSafari" class="sv-day__foot">
              <span v-if="d.stay" class="sv-stay">{{ t('journey.stay') }}: {{ d.stay }}</span>
              <span v-if="d.endOfSafari" class="sv-end">{{ t('journey.endOfSafari') }}</span>
            </div>
          </div>
        </article>
      </section>

      <!-- Destinations -->
      <section class="sv-section sv-break">
        <div class="sv-band">
          <p class="sv-band__kicker">{{ t('dest.kicker') }}</p>
          <h2>{{ t('dest.title') }}</h2>
        </div>

        <article v-for="d in it.destinations" :key="d.key" class="sv-dest">
          <div v-if="d.images.length" class="sv-mosaic" :class="{ 'sv-mosaic--one': d.images.length === 1 }">
            <SafeImg v-for="img in d.images.slice(0, 3)" :key="img" :src="img" :alt="d.name" eager />
          </div>
          <div class="sv-dest__head">
            <h3>{{ d.fullName }}</h3>
            <span v-if="destDays(d.key)">{{ destDays(d.key) }}</span>
          </div>
          <p v-for="(p, i) in d.paragraphs" :key="i">{{ p }}</p>
        </article>
      </section>

      <!-- Experiences -->
      <section v-if="it.experiences.length" class="sv-section">
        <div class="sv-band">
          <p class="sv-band__kicker">{{ t('exp.kicker') }}</p>
          <h2>{{ t('exp.title') }}</h2>
        </div>
        <article v-for="e in it.experiences" :key="e.name" class="sv-dest">
          <div class="sv-dest__head"><h3>{{ e.name }}</h3></div>
          <p v-for="(p, i) in e.paragraphs" :key="i">{{ p }}</p>
        </article>
      </section>

      <!-- Booking + Dark-Indigo Payment Showcase -->
      <section class="sv-section sv-break">
        <div class="sv-band">
          <p class="sv-band__kicker">{{ t('booking.kicker') }}</p>
          <h2>{{ t('booking.title') }}</h2>
        </div>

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

        <div v-if="it.policies.terms.length" class="sv-terms">
          <h3>{{ t('terms.title') }}</h3>
          <div class="sv-terms__cols">
            <template v-for="(b, i) in it.policies.terms" :key="i">
              <h4 v-if="b.type === 'heading'">{{ b.text }}</h4>
              <p v-else><strong v-if="b.lead">{{ b.lead }}: </strong>{{ b.text }}</p>
            </template>
          </div>
        </div>
      </section>
    </div>
  </article>
</template>

<style>
.sv {
  --dark: #1e1038;
  --violet: #6d28d9;
  --accent: #7c3aed;
  --soft: #c4b5fd;
  --tint: #f5f3ff;
  --line: #eae5f5;
  --ink: #171326;
  --muted: #645e78;
  font-family: 'Inter Variable', system-ui, sans-serif;
  font-size: 9pt;
  line-height: 1.62;
  color: var(--ink);
  background: #fff;
  width: 210mm;
  margin: 0 auto;
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.45);
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.sv p {
  margin: 0 0 2.6mm;
  color: #322d42;
}
.sv h1,
.sv h2,
.sv h3 {
  font-family: 'Inter Variable', system-ui, sans-serif;
  margin: 0;
  color: var(--ink);
}

/* PAGE 1: Split Poster Lookbook Cover */
.sv-cover {
  height: 296mm;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  break-after: page;
  background: var(--dark);
}
.sv-cover__photo {
  position: relative;
  flex: 0 0 58%;
  background: var(--dark);
}
.sv-cover__photo img,
.sv-cover__photo .img-fallback {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 30%;
}
.sv-cover__brand {
  position: absolute;
  top: 12mm;
  left: 14mm;
  display: inline-flex;
  align-items: center;
  gap: 2.8mm;
  padding: 2mm 4.5mm 2mm 2.2mm;
  border-radius: 999px;
  background: rgba(30, 16, 56, 0.84);
  color: #fff;
  font-size: 7.4pt;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
}
.sv-mark {
  display: grid;
  place-items: center;
  width: 7.5mm;
  height: 7.5mm;
  border-radius: 50%;
  background: var(--accent);
  color: #fff;
  font-size: 7pt;
}
.sv-cover__panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 10mm 16mm 12mm;
  background: var(--dark);
  color: #fff;
}
.sv-eyebrow {
  margin: 0 0 3mm !important;
  font-size: 7pt;
  font-weight: 700;
  letter-spacing: 0.28em;
  text-transform: uppercase;
  color: var(--soft) !important;
}
.sv-cover h1 {
  color: #fff;
  font-size: 32pt;
  font-weight: 800;
  line-height: 1.04;
  letter-spacing: -0.025em;
  text-transform: uppercase;
}
.sv-bar {
  width: 24mm;
  height: 1.2mm;
  margin: 5mm 0 4.5mm;
  background: var(--accent);
}
.sv-lead {
  max-width: 155mm;
  font-size: 10pt;
  line-height: 1.55;
  color: rgba(255, 255, 255, 0.86) !important;
  margin-bottom: 6mm !important;
}
.sv-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  margin: 0;
  border-top: 0.3mm solid rgba(196, 181, 253, 0.28);
  border-bottom: 0.3mm solid rgba(196, 181, 253, 0.28);
}
.sv-stats div {
  display: flex;
  flex-direction: column-reverse;
  padding: 3.5mm 3mm;
  border-right: 0.25mm solid rgba(196, 181, 253, 0.2);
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
  color: var(--soft);
}
.sv-ref {
  margin: 4.5mm 0 0 !important;
  font-size: 6.8pt;
  letter-spacing: 0.08em;
  color: rgba(255, 255, 255, 0.65) !important;
}

/* Body & Chapter Bands */
@media screen {
  .sv-body {
    padding: 16mm 14mm 18mm;
  }
}
.sv-spread {
  break-after: page;
}
.sv-section {
  margin: 0 0 10mm;
}
.sv-section:last-child {
  margin-bottom: 0;
}
.sv-break {
  break-before: page;
}
.sv-band {
  padding: 4.5mm 5.5mm;
  margin-bottom: 6.5mm;
  background: var(--dark);
  border-radius: 2mm;
  border-bottom: 1mm solid var(--accent);
  break-after: avoid;
}
.sv-band__kicker {
  margin: 0 0 0.8mm !important;
  font-size: 6.2pt;
  font-weight: 700;
  letter-spacing: 0.28em;
  text-transform: uppercase;
  color: var(--soft) !important;
}
.sv-band h2 {
  font-size: 18pt;
  font-weight: 800;
  line-height: 1.08;
  letter-spacing: -0.02em;
  color: #fff;
}

/* Route Stop Strip */
.sv-stops {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 2.8mm;
}
.sv-stop {
  padding: 3.2mm 4mm;
  border-radius: 2mm;
  background: var(--tint);
  border-left: 1mm solid var(--violet);
}
.sv-stop__n {
  display: block;
  font-size: 7pt;
  font-weight: 800;
  letter-spacing: 0.14em;
  color: var(--violet);
}
.sv-stop strong {
  display: block;
  font-size: 9.8pt;
  font-weight: 800;
  margin-top: 0.6mm;
  color: var(--ink);
}
.sv-stop em {
  font-style: normal;
  font-size: 6.6pt;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--muted);
}

/* Asymmetric Borderless 2-Column Lookbook Day Spreads */
.sv-day {
  display: grid;
  grid-template-columns: 66mm 1fr;
  gap: 6.5mm;
  padding-bottom: 7mm;
  margin-bottom: 7mm;
  border-bottom: 0.3mm solid var(--line);
  break-inside: avoid;
}
.sv-day:last-child {
  border-bottom: 0;
  margin-bottom: 0;
  padding-bottom: 0;
}
.sv-day--noimg {
  grid-template-columns: 1fr;
}
.sv-day__photo {
  position: relative;
  min-height: 52mm;
  border-radius: 2mm;
  overflow: hidden;
  background: var(--dark);
}
.sv-day__photo img,
.sv-day__photo .img-fallback {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.sv-day__num {
  position: absolute;
  top: 3mm;
  left: 3mm;
  display: grid;
  place-items: center;
  width: 10mm;
  height: 10mm;
  border-radius: 2mm;
  background: var(--dark);
  color: #fff;
  font-size: 11pt;
  font-weight: 800;
}
.sv-day__loc {
  margin: 0 0 1.2mm !important;
  font-size: 6.6pt;
  font-weight: 700;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--violet) !important;
}
.sv-day__copy h3 {
  font-size: 13.2pt;
  font-weight: 800;
  line-height: 1.2;
  margin-bottom: 2.5mm;
}
.sv-day__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2.5mm 4mm;
  margin-top: 2.5mm;
}
.sv-stay {
  display: inline-block;
  padding: 1mm 3.2mm;
  border-radius: 999px;
  background: var(--tint);
  border: 0.25mm solid #ddd6fe;
  color: var(--violet);
  font-size: 7.4pt;
  font-weight: 600;
}
.sv-end {
  font-weight: 800;
  font-size: 7.4pt;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--violet);
}

/* Destinations */
.sv-dest {
  margin: 0 0 8mm;
  padding-bottom: 6mm;
  border-bottom: 0.3mm solid var(--line);
  break-inside: avoid;
}
.sv-dest:last-child {
  border-bottom: 0;
  margin-bottom: 0;
}
.sv-mosaic {
  display: grid;
  grid-template-columns: 1.8fr 1fr;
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
  border-radius: 2mm;
  background: var(--dark);
}
.sv-mosaic > :first-child {
  grid-row: span 2;
}
.sv-dest__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 4mm;
  margin-bottom: 2.2mm;
}
.sv-dest__head h3 {
  font-size: 14.5pt;
  font-weight: 800;
}
.sv-dest__head span {
  font-size: 6.6pt;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--violet);
}

/* Booking & Payment */
.sv-tiles {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 2.5mm;
  margin: 0 0 5mm;
}
.sv-tiles div {
  padding: 3.2mm 4mm;
  border-radius: 2mm;
  background: var(--tint);
  border: 0.25mm solid #ddd6fe;
}
.sv-tiles dt {
  font-size: 6pt;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--muted);
}
.sv-tiles dd {
  margin: 0.8mm 0 0;
  font-weight: 700;
  font-size: 9pt;
  color: var(--ink);
}
.sv-pay {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  gap: 3mm;
  margin-bottom: 7mm;
  break-inside: avoid;
}
.sv-pay div {
  padding: 4.5mm 5.5mm;
  border-radius: 2mm;
  background: var(--dark);
  color: #fff;
}
.sv-pay div:nth-child(2) {
  background: var(--violet);
}
.sv-pay div:nth-child(3) {
  background: var(--accent);
}
.sv-pay strong {
  display: block;
  font-size: 24pt;
  font-weight: 800;
  line-height: 1;
}
.sv-pay small {
  font-size: 11pt;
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
  opacity: 0.8;
}

/* Terms */
.sv-terms {
  padding-top: 5mm;
  border-top: 0.4mm solid var(--dark);
}
.sv-terms > h3 {
  font-size: 12pt;
  font-weight: 800;
  margin-bottom: 3mm;
  break-after: avoid;
}
.sv-terms__cols {
  column-count: 2;
  column-gap: 8mm;
  font-size: 7.2pt;
  line-height: 1.5;
  color: #3f3a52;
}
.sv-terms h4 {
  font-size: 8pt;
  font-weight: 800;
  color: var(--dark);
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
