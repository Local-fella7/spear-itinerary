<script setup lang="ts">
import type { Itinerary } from '#shared/schemas/itinerary'
import PdfRouteMap from './PdfRouteMap.vue'

const props = defineProps<{ itinerary: Itinerary }>()
const {
  it,
  t,
  brand,
  title,
  groups,
  rangeLabel,
  fmtDate,
  fmtMoney,
  fmtNumber,
  variationLabel,
  pdfBookingRows,
  paymentSteps,
  cancellationSteps,
  today,
} = useItineraryView(() => props.itinerary)

useHead({
  style: [
    {
      key: 'pdf-page-css',
      innerHTML: `
@page {
  size: A4;
  margin: 13mm 13mm 16mm;
  @bottom-left {
    content: "${cssString(brand.value.name)}";
    font: 600 6.4pt 'Inter Variable', sans-serif;
    color: #645e78;
    vertical-align: top;
    padding-top: 3mm;
  }
  @bottom-right {
    content: counter(page, decimal-leading-zero);
    font: 700 7pt 'Inter Variable', sans-serif;
    color: #1e1038;
    vertical-align: top;
    padding-top: 3mm;
  }
}
`,
    },
  ],
})
</script>

<template>
  <article class="bf" data-pdf-root>
    <!-- Dark-Indigo Executive Masthead -->
    <header class="bf-head">
      <div class="bf-head__left">
        <img v-if="it.logo" :src="it.logo" :alt="brand.name" class="bf-logo" />
        <span v-else class="bf-mark">{{ brand.initials }}</span>
        <div>
          <span class="bf-brand">{{ brand.name }}</span>
          <h1>{{ title }}</h1>
        </div>
      </div>
      <div class="bf-head__right">
        <span class="bf-tag">{{ t('pdf.brief') }}</span>
      </div>
    </header>

    <!-- Page 1 Split: Facts + Live Expedition Map -->
    <section class="bf-top">
      <div class="bf-top__left">
        <p v-if="it.coverNote" class="bf-lead">{{ it.coverNote }}</p>
        <dl class="bf-meta">
          <div v-for="r in pdfBookingRows.slice(0, 6)" :key="r.label">
            <dt>{{ r.label }}</dt>
            <dd>{{ r.value }}</dd>
          </div>
        </dl>
        <p v-if="groups.length" class="bf-route">
          <span class="bf-route__label">{{ t('pdf.route') }}</span>
          <template v-for="(g, i) in groups" :key="`${g.key}-${i}`">
            <span v-if="i" class="bf-route__arrow">→</span>
            <span class="bf-route__stop"><strong>{{ g.name }}</strong> {{ rangeLabel(g.from, g.to) }}</span>
          </template>
        </p>
      </div>

      <div class="bf-top__right">
        <PdfRouteMap
          :stops="it.routeStops"
          height="62mm"
          compact
          :title="t('overview.title')"
          :range-label="rangeLabel"
        />
      </div>
    </section>

    <!-- Crisp Swiss-Grid Schedule Table -->
    <table class="bf-table">
      <thead>
        <tr>
          <th class="bf-col-day">{{ t('journey.day', { n: '' }).trim() }}</th>
          <th class="bf-col-loc">{{ t('dest.kicker') }}</th>
          <th>{{ t('journey.kicker') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="d in it.days" :key="d.number">
          <td class="bf-td-day">
            {{ String(d.number).padStart(2, '0') }}
            <span v-if="d.date" class="bf-td-date">{{ fmtDate(d.date) }}</span>
          </td>
          <td class="bf-td-loc">{{ d.destination || '—' }}</td>
          <td class="bf-td-main">
            <h3>{{ d.title }}</h3>
            <p v-for="(p, i) in d.paragraphs" :key="i">{{ p }}</p>
            <div v-if="d.stay || d.mealPlan || d.endOfSafari" class="bf-td-meta">
              <span v-if="d.stay" class="bf-stay">{{ t('journey.stay') }}: {{ d.stay }}</span>
              <span v-if="d.mealPlan" class="bf-stay">{{ d.mealPlan }}</span>
              <span v-if="d.endOfSafari" class="bf-end">{{ t('journey.endOfSafari') }}</span>
            </div>
          </td>
        </tr>
      </tbody>
    </table>

    <!-- Compact Pricing Summary -->
    <section v-if="it.pricing" class="bf-pay">
      <h2>{{ t('pricing.quoteTitle') }} ({{ it.pricing.currency }})</h2>
      <table class="bf-price-tbl">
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
            <td colspan="3">{{ t('pricing.discount') }}</td>
            <td>−{{ fmtMoney(it.pricing.discount, it.pricing.currency) }}</td>
          </tr>
          <tr class="bf-price-tbl__tot">
            <td colspan="3">{{ t('pricing.total') }}</td>
            <td>{{ fmtMoney(it.pricing.total, it.pricing.currency) }}</td>
          </tr>
        </tfoot>
      </table>
    </section>

    <!-- Price Variations -->
    <section v-if="it.variations.length" class="bf-pay">
      <h2>{{ t('pricing.variationsTitle') }}<template v-if="it.pricing"> ({{ it.pricing.currency }})</template></h2>
      <table class="bf-var-tbl">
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
    </section>

    <!-- Compact Includes / Excludes -->
    <section v-if="it.includes.length || it.excludes.length" class="bf-inc" :class="{ 'bf-inc--one': !(it.includes.length && it.excludes.length) }">
      <div v-if="it.includes.length">
        <h2>{{ t('pricing.includes') }}</h2>
        <ul><li v-for="(item, i) in it.includes" :key="i">{{ item }}</li></ul>
      </div>
      <div v-if="it.excludes.length">
        <h2>{{ t('pricing.excludes') }}</h2>
        <ul><li v-for="(item, i) in it.excludes" :key="i">{{ item }}</li></ul>
      </div>
    </section>

    <!-- Payment Strip -->
    <div v-if="paymentSteps.length" class="bf-pay">
      <h2>{{ t('payment.title') }}</h2>
      <div class="bf-pay__row">
        <div v-for="(s, i) in paymentSteps" :key="i">
          <strong>{{ s.percentage }}%</strong>
          <span>{{ s.label }}</span>
        </div>
      </div>
    </div>

    <!-- Cancellation Strip -->
    <div v-if="cancellationSteps.length" class="bf-pay">
      <h2>{{ t('cancellation.title') }}</h2>
      <div class="bf-cancel-row">
        <div v-for="(c, i) in cancellationSteps" :key="i">
          <strong>{{ c.percentage }}%</strong>
          <span>{{ c.label }}</span>
        </div>
      </div>
    </div>

    <!-- Terms -->
    <section v-if="it.policies.terms.length || it.policies.refund.length" class="bf-terms">
      <h2>{{ t('terms.title') }}</h2>
      <div class="bf-terms__cols">
        <template v-for="(b, i) in it.policies.terms" :key="`t-${i}`">
          <h4 v-if="b.type === 'heading'">{{ b.text }}</h4>
          <ul v-else-if="b.type === 'list'" class="bf-ul">
            <li v-for="(item, j) in b.items" :key="j">{{ item }}</li>
          </ul>
          <p v-else><strong v-if="b.lead">{{ b.lead }}: </strong>{{ b.text }}</p>
        </template>
        <template v-if="it.policies.refund.length">
          <h4>{{ t('terms.refundTitle') }}</h4>
          <template v-for="(b, i) in it.policies.refund" :key="`r-${i}`">
            <h4 v-if="b.type === 'heading'">{{ b.text }}</h4>
            <ul v-else-if="b.type === 'list'" class="bf-ul">
              <li v-for="(item, j) in b.items" :key="j">{{ item }}</li>
            </ul>
            <p v-else><strong v-if="b.lead">{{ b.lead }}: </strong>{{ b.text }}</p>
          </template>
        </template>
      </div>
    </section>

    <footer class="bf-foot">{{ t('pdf.preparedBy', { brand: brand.name }) }} · {{ t('pdf.generated', { date: today }) }}</footer>
  </article>
</template>

<style>
.bf {
  --dark: #1e1038;
  --violet: #6d28d9;
  --accent: #7c3aed;
  --soft: #c4b5fd;
  --tint: #f5f3ff;
  --line: #e8e3f4;
  --ink: #171326;
  --muted: #645e78;
  font-family: 'Inter Variable', system-ui, sans-serif;
  font-size: 8.2pt;
  line-height: 1.52;
  color: var(--ink);
  background: #fff;
  width: 210mm;
  margin: 0 auto;
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.45);
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
@media screen {
  .bf {
    padding: 13mm 13mm 16mm;
  }
}
.bf p {
  margin: 0 0 1.6mm;
}
.bf h1,
.bf h2,
.bf h3,
.bf h4 {
  margin: 0;
  color: var(--ink);
}

/* Dark-Indigo Executive Masthead */
.bf-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 5mm;
  padding: 4.5mm 5.5mm;
  border-radius: 2mm;
  background: var(--dark);
  color: #fff;
  border-bottom: 1mm solid var(--accent);
  margin-bottom: 4.5mm;
}
.bf-head__left {
  display: flex;
  align-items: center;
  gap: 3.5mm;
}
.bf-mark {
  flex: none;
  display: grid;
  place-items: center;
  width: 9mm;
  height: 9mm;
  border-radius: 2mm;
  background: var(--accent);
  color: #fff;
  font-family: 'Playfair Display Variable', Georgia, serif;
  font-size: 8pt;
  font-weight: 700;
}
.bf-brand {
  display: block;
  font-size: 6.2pt;
  font-weight: 700;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: var(--soft);
}
.bf-head h1 {
  font-family: 'Playfair Display Variable', Georgia, serif;
  font-size: 16pt;
  font-weight: 600;
  line-height: 1.15;
  color: #fff;
}
.bf-head__right {
  text-align: right;
  flex: none;
}
.bf-tag {
  display: block;
  font-size: 5.8pt;
  font-weight: 700;
  letter-spacing: 0.24em;
  text-transform: uppercase;
  color: var(--soft);
}
.bf-head__right strong {
  font-size: 9pt;
  letter-spacing: 0.08em;
  color: #fff;
}

/* Page 1 Split */
.bf-top {
  display: grid;
  grid-template-columns: 0.92fr 1.08fr;
  gap: 4.5mm;
  align-items: start;
  margin-bottom: 4.5mm;
}
.bf-lead {
  color: #3a344c;
  font-size: 8pt;
  line-height: 1.5;
  margin-bottom: 2.8mm !important;
}
.bf-meta {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1.6mm;
  margin: 0 0 2.8mm;
}
.bf-meta div {
  padding: 2mm 2.6mm;
  border-radius: 1.4mm;
  background: var(--tint);
  border: 0.25mm solid #ddd6fe;
}
.bf-meta dt {
  font-size: 5.4pt;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--muted);
}
.bf-meta dd {
  margin: 0.4mm 0 0;
  font-weight: 700;
  font-size: 7.6pt;
  color: var(--ink);
  overflow-wrap: anywhere;
}
.bf-route {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 1.2mm 2.2mm;
  padding: 2mm 2.8mm;
  margin: 0 !important;
  border-left: 1mm solid var(--accent);
  background: var(--tint);
}
.bf-route__label {
  font-size: 5.8pt;
  font-weight: 700;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--violet);
}
.bf-route__stop {
  font-size: 7.2pt;
  color: var(--muted);
}
.bf-route__stop strong {
  color: var(--ink);
  margin-right: 0.8mm;
}
.bf-route__arrow {
  color: var(--accent);
  font-weight: 700;
}

/* Swiss-Grid Schedule Table */
.bf-table {
  width: 100%;
  border-collapse: collapse;
}
.bf-table thead {
  display: table-header-group;
}
.bf-table th {
  padding: 2.2mm 2.5mm;
  background: var(--dark);
  color: #fff;
  font-size: 6pt;
  font-weight: 700;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  text-align: left;
}
.bf-col-day {
  width: 12mm;
}
.bf-col-loc {
  width: 30mm;
}
.bf-table tr {
  break-inside: avoid;
}
.bf-table td {
  padding: 2.8mm 2.5mm;
  border-bottom: 0.25mm solid var(--line);
  vertical-align: top;
}
.bf-td-day {
  font-family: 'Playfair Display Variable', Georgia, serif;
  font-size: 13pt;
  font-weight: 700;
  line-height: 1;
  color: var(--violet);
}
.bf-td-loc {
  font-size: 7pt;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--muted);
}
.bf-td-main h3 {
  font-size: 9.2pt;
  font-weight: 700;
  margin-bottom: 1.2mm;
}
.bf-td-main p {
  color: #363047;
}
.bf-td-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 2mm 4mm;
  margin-top: 1.4mm;
}
.bf-stay {
  display: inline-block;
  padding: 0.7mm 2.6mm;
  border-radius: 999px;
  background: var(--tint);
  border: 0.2mm solid #ddd6fe;
  font-size: 7pt;
  font-weight: 600;
  color: var(--violet);
}
.bf-end {
  font-weight: 800;
  font-size: 6.8pt;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--violet);
}

/* Payment & Terms */
.bf-pay {
  margin-top: 5mm;
  break-inside: avoid;
}
.bf h2 {
  font-size: 8.8pt;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--dark);
  margin-bottom: 2mm;
  break-after: avoid;
}
.bf-pay__row {
  display: flex;
  gap: 2.5mm;
}
.bf-pay__row div {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 3mm;
  padding: 2.8mm 3.6mm;
  border-radius: 1.8mm;
  background: var(--dark);
  color: #fff;
}
.bf-pay__row div:nth-child(2) {
  background: var(--violet);
}
.bf-pay__row div:nth-child(3) {
  background: var(--accent);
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
  margin-top: 5mm;
  padding-top: 3.5mm;
  border-top: 0.35mm solid var(--dark);
}
.bf-terms__cols {
  column-count: 2;
  column-gap: 6mm;
  font-size: 6.5pt;
  line-height: 1.44;
  color: #3f3a52;
}
.bf-terms h4 {
  font-size: 7pt;
  font-weight: 800;
  color: var(--dark);
  margin: 2mm 0 0.6mm;
  break-after: avoid;
}
.bf-terms__cols p {
  margin: 0 0 1.2mm;
}
.bf-foot {
  margin-top: 4mm;
  padding-top: 2mm;
  border-top: 0.25mm solid var(--line);
  font-size: 6.4pt;
  color: var(--muted);
}

.bf-logo {
  height: 9mm;
  width: auto;
  max-width: 24mm;
  object-fit: contain;
  border-radius: 1.5mm;
  background: #fff;
  padding: 0.8mm 1.2mm;
}
.bf-td-date {
  display: block;
  margin-top: 1mm;
  font-family: 'Inter Variable', system-ui, sans-serif;
  font-size: 5.8pt;
  font-weight: 600;
  color: var(--muted);
}
.bf-price-tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 7.4pt;
}
.bf-price-tbl th,
.bf-price-tbl td {
  padding: 1.8mm 2.2mm;
  border-bottom: 0.2mm solid var(--line);
  text-align: left;
}
.bf-price-tbl th:nth-child(n + 2),
.bf-price-tbl td:nth-child(n + 2) {
  text-align: right;
}
.bf-price-tbl thead th {
  background: var(--tint);
  font-size: 5.8pt;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  color: var(--muted);
}
.bf-price-tbl__tot td {
  background: var(--dark);
  color: #fff;
  font-weight: 700;
  border-bottom: 0;
}
.bf-var-tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 6.9pt;
  font-variant-numeric: tabular-nums;
}
.bf-var-tbl th,
.bf-var-tbl td {
  padding: 1.6mm 1mm;
  text-align: center;
  border: 0.2mm solid var(--line);
  white-space: nowrap;
}
.bf-var-tbl thead th {
  background: var(--tint);
  color: var(--muted);
  font-size: 5.6pt;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.bf-var-tbl tbody td {
  font-weight: 700;
  color: var(--ink);
}
.bf-inc {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 4mm;
  margin-top: 4.5mm;
}
.bf-inc--one {
  grid-template-columns: 1fr;
}
.bf-inc ul,
.bf-ul {
  margin: 0 0 1.5mm;
  padding-left: 3.5mm;
  font-size: 6.8pt;
  line-height: 1.42;
  color: #363047;
}
.bf-inc li,
.bf-ul li {
  margin-bottom: 0.8mm;
}
.bf-cancel-row {
  display: flex;
  gap: 2.5mm;
}
.bf-cancel-row div {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 2.5mm;
  padding: 2.2mm 3mm;
  border-radius: 1.6mm;
  background: var(--tint);
  border-left: 0.9mm solid #b45309;
}
.bf-cancel-row strong {
  font-size: 12pt;
  font-weight: 800;
  color: #b45309;
}
.bf-cancel-row span {
  font-size: 7pt;
  font-weight: 600;
  color: var(--ink);
}

@media print {
  .bf {
    width: auto;
    margin: 0;
    box-shadow: none;
  }
}
</style>
