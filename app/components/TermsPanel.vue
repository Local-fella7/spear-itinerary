<script setup lang="ts">
import type { Itinerary } from '#shared/schemas/itinerary'

const props = defineProps<{ itinerary: Itinerary }>()
const { it, t } = useItineraryView(() => props.itinerary)
</script>

<template>
  <div class="container">
    <header class="section-head" data-reveal>
      <span class="kicker">{{ t('terms.kicker') }}</span>
      <h2 class="section-title">{{ t('terms.title') }}</h2>
    </header>

    <details class="terms" data-reveal style="--delay: 70ms">
      <summary>
        <span class="terms__summary-label">
          <AppIcon name="shield" />
          {{ t('terms.expand') }}
        </span>
        <AppIcon name="chevronDown" />
      </summary>
      <div class="terms__body">
        <RichBlocks :blocks="it.policies.terms" heading-tag="h3" list-class="terms__list" />

        <template v-if="it.policies.refund.length">
          <h3 class="terms__refund-head">{{ t('terms.refundTitle') }}</h3>
          <RichBlocks :blocks="it.policies.refund" heading-tag="h4" list-class="terms__list" />
        </template>
      </div>
    </details>
  </div>
</template>
