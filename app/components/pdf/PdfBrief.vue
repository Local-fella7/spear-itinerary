<script setup lang="ts">
import type { Itinerary } from '#shared/schemas/itinerary'
import PdfRouteMap from './PdfRouteMap.vue'

const props = defineProps<{ itinerary: Itinerary }>()
const { it, t, brand, title, heroImage, groups, rangeLabel, bookingRows, paymentSteps, today } = useItineraryView(
  () => props.itinerary,
)

useHead({
  style: [
    {
      key: 'pdf-page-css',
      innerHTML: `
@page { size: A4; margin: 12mm 12mm 16mm; @bottom-left { content: "${cssString(`${brand.value.name} · ${it.value.booking.reference}`)}"; font: 6.5pt 'Inter Variable', sans-serif; color: #645e78; vertical-align: top; padding-top: 3mm; } @bottom-right { content: counter(page); font: 700 7pt 'Inter Variable', sans-serif; color: #6d28d9; vertical-align: top; padding-top: 3mm; } }
`,
    },
  ],
})
</script>

<template>
  <article class="bf" data-pdf-root>
    <!-- Executive Boarding-Pass Masthead -->
    <header class="bf-masthead">
      <div class="bf-masthead__left">
        <span class="bf-mark">{{ brand.initials }}</span>
        <div>
          <span class="bf-brand-name">{{ brand.name }}</span>
          <h1>{{ title }}</h1>
        </div>
      </div>
      <div class="bf-masthead__right">
        <span class="bf-tag">{{ t('pdf.brief') }}</span>
        <strong>{{ it.booking.reference }}</strong>
      </div>
    </header>

    <!-- Page 1 Split: Facts + Live Route Map Side-by-Side -->
    <section class="bf-hero-split">
      <div class="bf-hero-split__left">
        <div class="bf-banner"><SafeImg :src="heroImage" :alt="title" eager /></div>
        <p v-if="it.coverNote" class="bf-lead">{{ it.coverNote }}</p>
        <dl class="bf-meta">
          <div v-for="r in bookingRows.slice(0, 6)" :key="r.label">
            <dt>{{ r.label }}</dt>
            <dd>{{ r.value }}</dd>
          </div>
        </dl>
      </div>

      <div class="bf-hero-split__right">
        <PdfRouteMap
          :stops="it.routeStops"
          height="58mm"
          compact
          :title="t('overview.title')"
          :range-label="rangeLabel"
        />
      </div>
    </section>

    <p v-if="groups.length" class="bf-route">
      <span class="bf-route__label">{{ t('pdf.route') }}</span>
      <template v-for="(g, i) in groups" :key="`${g.key}-${i}`">
        <span v-if="i" class="bf-route__arrow">→</span>
        <span class="bf-route__stop"><strong>{{ g.name }}</strong> {{ rangeLabel(g.from, g.to) }}</span>
      </template>
    </p>

    <!-- Timeline-Spined Executive Schedule -->
    <section class="bf-timeline">
      <div v-for="d in it.days" :key="d.number" class="bf-row">
        <div class="bf-row__spine">
          <span class="bf-row__dot">{{ String(d.number).padStart(2, '0') }}</span>
        </div>
        <div class="bf-row__body">
          <div class="bf-row__head">
            <h3>{{ d.title }}</h3>
            <span v-if="d.destination" class="bf-row__dest">{{ d.destination }}</span>
          </div>
          <p v-for="(p, i) in d.paragraphs" :key="i">{{ p }}</p>
          <div v-if="d.stay || d.endOfSafari" class="bf-row__meta">
            <span v-if="d.stay" class="bf-stay">{{ t('journey.stay') }}: {{ d.stay }}</span>
            <span v-if="d.endOfSafari" class="bf-end">{{ t('journey.endOfSafari') }}</span>
          </div>
        </div>
      </div>
    </section>

    <div v-if="paymentSteps.length" class="bf-pay">
      <h2>{{ t('payment.title') }}</h2>
      <div class="bf-pay__row">
        <div v-for="(s, i) in paymentSteps" :key="i">
          <strong>{{ s.percentage }}%</strong>
          <span>{{ s.label }}</span>
        </div>
      </div>
    </div>

    <section v-if="it.policies.terms.length" class="bf-terms">
      <h2>{{ t('terms.title') }}</h2>
      <div class="bf-terms__cols">
        <template v-for="(b, i) in it.policies.terms" :key="i">
          <h4 v-if="b.type === 'heading'">{{ b.text }}</h4>
          <p v-else>
            <strong v-if="b.lead">{{ b.lead }}: </strong>{{ b.text }}
          </p>
        </template>
      </div>
    </section>

    <footer class="bf-foot">{{ t('pdf.preparedBy', { brand: brand.name }) }} · {{ t('pdf.generated', { date: today }) }}</footer>
  </article>
</template>

<style>
.bf {
  --bf-sage: #6d28d9;
  --bf-sage-deep: #4c1d95;
  --bf-ivory: #f5f3ff;
  --bf-sand: #7c3aed;
  --bf-sand-soft: #ddd6fe;
  --bf-terra: #6d28d9;
  --bf-ink: #171326;
  --bf-muted: #645e78;
  font-family: 'Inter Variable', system-ui, sans-serif;
  font-size: 8.1pt;
  line-height: 1.48;
  color: var(--bf-ink);
  background: #fff;
  width: 210mm;
  margin: 0 auto;
  box-shadow: 0 14px 44px rgba(0, 0, 0, 0.42);
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
@media screen {
  .bf {
    padding: 12mm 12mm 16mm;
  }
}
.bf p {
  margin: 0 0 1.6mm;
}
.bf h1,
.bf h2,
.bf h3,
.bf h4 {
  font-family: 'Inter Variable', system-ui, sans-serif;
  color: var(--bf-sage-deep);
  margin: 0;
}

/* Executive Masthead */
.bf-masthead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 5mm;
  padding: 4mm 5mm;
  border-radius: 2.2mm;
  background: var(--bf-sage);
  color: var(--bf-ivory);
  border-bottom: 1mm solid var(--bf-sand);
  margin-bottom: 4mm;
}
.bf-masthead__left {
  display: flex;
  align-items: center;
  gap: 3.5mm;
}
.bf-mark {
  flex: none;
  display: grid;
  place-items: center;
  width: 9.5mm;
  height: 9.5mm;
  border-radius: 50%;
  background: var(--bf-ivory);
  color: var(--bf-sage-deep);
  border: 0.4mm solid var(--bf-sand);
  font-family: 'Playfair Display Variable', Georgia, serif;
  font-size: 7.5pt;
  font-weight: 700;
}
.bf-brand-name {
  display: block;
  font-size: 6.4pt;
  font-weight: 700;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--bf-sand-soft);
}
.bf-masthead h1 {
  font-family: 'Playfair Display Variable', Georgia, serif;
  font-size: 15.5pt;
  font-weight: 700;
  line-height: 1.15;
  color: #fff;
}
.bf-masthead__right {
  text-align: right;
  flex: none;
}
.bf-tag {
  display: block;
  font-size: 6pt;
  font-weight: 700;
  letter-spacing: 0.24em;
  text-transform: uppercase;
  color: var(--bf-sand-soft);
}
.bf-masthead__right strong {
  font-size: 9pt;
  letter-spacing: 0.08em;
  color: #fff;
}

/* Side-by-Side Facts + Route Map */
.bf-hero-split {
  display: grid;
  grid-template-columns: 0.92fr 1.08fr;
  gap: 4mm;
  align-items: start;
  margin-bottom: 3.5mm;
}
.bf-banner {
  height: 28mm;
  margin-bottom: 2.5mm;
  border-radius: 2mm;
  overflow: hidden;
  border: 0.25mm solid var(--bf-sand-soft);
  background: var(--bf-sage);
}
.bf-banner img,
.bf-banner .img-fallback {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 35%;
}
.bf-lead {
  color: #3a4a46;
  font-size: 7.8pt;
  margin-bottom: 2.5mm !important;
}
.bf-meta {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1.5mm;
  margin: 0;
}
.bf-meta div {
  padding: 1.8mm 2.4mm;
  border-radius: 1.5mm;
  background: var(--bf-ivory);
  border: 0.25mm solid var(--bf-sand-soft);
}
.bf-meta dt {
  font-size: 5.4pt;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--bf-muted);
}
.bf-meta dd {
  margin: 0.4mm 0 0;
  font-weight: 700;
  font-size: 7.5pt;
  color: var(--bf-ink);
  overflow-wrap: anywhere;
}

.bf-route {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 1.5mm 2.5mm;
  padding: 2.2mm 3.2mm;
  margin: 0 0 4mm !important;
  border-left: 1.2mm solid var(--bf-sand);
  background: var(--bf-ivory);
}
.bf-route__label {
  font-size: 6pt;
  font-weight: 700;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: var(--bf-terra);
}
.bf-route__stop strong {
  margin-right: 1mm;
  color: var(--bf-ink);
}
.bf-route__stop {
  font-size: 7.5pt;
  color: var(--bf-muted);
}
.bf-route__arrow {
  color: var(--bf-sand);
  font-weight: 700;
}

/* Timeline-Spined Schedule */
.bf-timeline {
  display: grid;
  gap: 0;
}
.bf-row {
  display: grid;
  grid-template-columns: 11mm 1fr;
  gap: 3mm;
  break-inside: avoid;
}
.bf-row__spine {
  position: relative;
  display: flex;
  justify-content: center;
  padding-top: 2mm;
}
.bf-row__spine::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  width: 0.35mm;
  background: var(--bf-sand-soft);
}
.bf-row__dot {
  position: relative;
  z-index: 1;
  display: grid;
  place-items: center;
  width: 7.5mm;
  height: 7.5mm;
  border-radius: 50%;
  background: var(--bf-sage);
  color: var(--bf-ivory);
  border: 0.35mm solid var(--bf-sand);
  font-size: 7.5pt;
  font-weight: 800;
}
.bf-row__body {
  padding: 2mm 0 3.2mm;
  border-bottom: 0.25mm solid var(--bf-sand-soft);
}
.bf-row__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 3mm;
  margin-bottom: 1.2mm;
}
.bf-row__head h3 {
  font-size: 9.2pt;
  font-weight: 800;
}
.bf-row__dest {
  font-size: 6.4pt;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--bf-terra);
  white-space: nowrap;
}
.bf-row__body p {
  color: #324440;
}
.bf-row__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 2mm 4mm;
  margin-top: 1.4mm;
}
.bf-stay {
  display: inline-block;
  padding: 0.6mm 2.4mm;
  border-radius: 4mm;
  background: var(--bf-ivory);
  border: 0.2mm solid var(--bf-sand);
  font-size: 7pt;
  font-weight: 600;
  color: var(--bf-sage-deep);
}
.bf-end {
  font-weight: 800;
  font-size: 6.8pt;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--bf-terra);
}

.bf-pay {
  margin-top: 4.5mm;
  break-inside: avoid;
}
.bf h2 {
  font-size: 9pt;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  margin-bottom: 1.6mm;
  break-after: avoid;
}
.bf-pay__row {
  display: flex;
  gap: 2mm;
}
.bf-pay__row div {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 3mm;
  padding: 2.4mm 3.2mm;
  border-radius: 1.6mm;
  background: var(--bf-sage);
  color: var(--bf-ivory);
}
.bf-pay__row div:nth-child(2) {
  background: var(--bf-sand);
  color: #fff;
}
.bf-pay__row div:nth-child(3) {
  background: var(--bf-terra);
  color: var(--bf-ivory);
}
.bf-pay__row strong {
  font-size: 15pt;
  font-weight: 800;
}
.bf-pay__row span {
  font-weight: 600;
  font-size: 7.4pt;
}
.bf-terms {
  margin-top: 4mm;
}
.bf-terms__cols {
  column-count: 2;
  column-gap: 6mm;
  font-size: 6.4pt;
  line-height: 1.42;
  color: #3a4a46;
}
.bf-terms h4 {
  font-size: 7pt;
  font-weight: 800;
  margin: 2mm 0 0.6mm;
  break-after: avoid;
}
.bf-terms__cols p {
  margin: 0 0 1.2mm;
}
.bf-foot {
  margin-top: 4mm;
  padding-top: 2mm;
  border-top: 0.25mm solid var(--bf-sand-soft);
  font-size: 6.4pt;
  color: var(--bf-muted);
}

@media print {
  .bf {
    width: auto;
    margin: 0;
    box-shadow: none;
  }
}
</style>
