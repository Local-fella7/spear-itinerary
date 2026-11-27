<script setup lang="ts">
import type { Itinerary } from '#shared/schemas/itinerary'

const props = defineProps<{ itinerary: Itinerary }>()
const { it, t, fmtMoney, fmtNumber, variationLabel } = useItineraryView(() => props.itinerary)

const hasIncludes = computed(() => it.value.includes.length > 0)
const hasExcludes = computed(() => it.value.excludes.length > 0)
const hasBothLists = computed(() => hasIncludes.value && hasExcludes.value)
</script>

<template>
  <div class="container">
    <header class="section-head" data-reveal>
      <span class="kicker">{{ t('pricing.kicker') }}</span>
      <h2 class="section-title">{{ t('pricing.title') }}</h2>
    </header>

    <!-- Price Breakdown Table -->
    <div v-if="it.pricing" class="price-card" data-reveal style="--delay: 60ms">
      <div class="price-card__head">
        <strong><AppIcon name="tag" /> {{ t('pricing.quoteTitle') }}</strong>
        <span class="price-card__cur">{{ it.pricing.currency }}</span>
      </div>

      <div class="table-responsive">
        <table class="price-table">
          <thead>
            <tr>
              <th>{{ t('pricing.type') }}</th>
              <th class="text-center">{{ t('pricing.pax') }}</th>
              <th class="text-end">{{ t('pricing.perPerson') }}</th>
              <th class="text-end">{{ t('pricing.amount') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(line, i) in it.pricing.lines" :key="i">
              <td class="price-table__type">{{ line.type }}</td>
              <td class="text-center">{{ line.pax || '—' }}</td>
              <td class="text-end">{{ fmtMoney(line.perPerson, it.pricing.currency) }}</td>
              <td class="text-end price-table__amt">{{ fmtMoney(line.amount, it.pricing.currency) }}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr v-if="it.pricing.discount > 0" class="price-table__sub">
              <td colspan="3">{{ t('pricing.subtotal') }}</td>
              <td class="text-end">{{ fmtMoney(it.pricing.subtotal, it.pricing.currency) }}</td>
            </tr>
            <tr v-if="it.pricing.discount > 0" class="price-table__disc">
              <td colspan="3">{{ t('pricing.discount') }}</td>
              <td class="text-end">−{{ fmtMoney(it.pricing.discount, it.pricing.currency) }}</td>
            </tr>
            <tr class="price-table__total">
              <td colspan="3">{{ t('pricing.total') }}</td>
              <td class="text-end">{{ fmtMoney(it.pricing.total, it.pricing.currency) }}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>

    <!-- Price Variations Table -->
    <div v-if="it.variations.length" class="price-card" data-reveal style="--delay: 90ms">
      <div class="price-card__head">
        <strong><AppIcon name="tag" /> {{ t('pricing.variationsTitle') }}</strong>
        <span class="price-card__cur">{{ it.pricing?.currency ?? 'USD' }}</span>
      </div>

      <div class="table-responsive">
        <table class="price-table price-table--variations">
          <thead>
            <tr>
              <th v-for="v in it.variations" :key="v.key" class="text-center">{{ variationLabel(v) }}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td v-for="v in it.variations" :key="v.key" class="text-center price-table__amt">
                {{ fmtNumber(v.amount) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Included / Excluded Lists -->
    <div
      v-if="hasIncludes || hasExcludes"
      class="inc-grid"
      :class="{ 'inc-grid--single': !hasBothLists }"
      data-reveal
      style="--delay: 120ms"
    >
      <div v-if="hasIncludes" class="inc-card inc-card--in">
        <header class="inc-card__head">
          <AppIcon name="checkCircle" />
          <h3>{{ t('pricing.includes') }}</h3>
        </header>
        <ul class="inc-list">
          <li v-for="(item, i) in it.includes" :key="i">
            <AppIcon name="check" />
            <span>{{ item }}</span>
          </li>
        </ul>
      </div>

      <div v-if="hasExcludes" class="inc-card inc-card--ex">
        <header class="inc-card__head">
          <AppIcon name="xCircle" />
          <h3>{{ t('pricing.excludes') }}</h3>
        </header>
        <ul class="inc-list">
          <li v-for="(item, i) in it.excludes" :key="i">
            <AppIcon name="close" />
            <span>{{ item }}</span>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>
