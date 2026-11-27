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
        <template v-for="(b, i) in it.policies.terms" :key="`t-${i}`">
          <h3 v-if="b.type === 'heading'">{{ b.text }}</h3>
          <ul v-else-if="b.type === 'list'" class="terms__list">
            <li v-for="(item, j) in b.items" :key="j">{{ item }}</li>
          </ul>
          <p v-else>
            <strong v-if="b.lead">{{ b.lead }}: </strong>{{ b.text }}
          </p>
        </template>

        <template v-if="it.policies.refund.length">
          <h3 class="terms__refund-head">{{ t('terms.refundTitle') }}</h3>
          <template v-for="(b, i) in it.policies.refund" :key="`r-${i}`">
            <h4 v-if="b.type === 'heading'">{{ b.text }}</h4>
            <ul v-else-if="b.type === 'list'" class="terms__list">
              <li v-for="(item, j) in b.items" :key="j">{{ item }}</li>
            </ul>
            <p v-else>
              <strong v-if="b.lead">{{ b.lead }}: </strong>{{ b.text }}
            </p>
          </template>
        </template>
      </div>
    </details>
  </div>
</template>
