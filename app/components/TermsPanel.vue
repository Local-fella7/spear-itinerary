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
        <template v-for="(b, i) in it.policies.terms" :key="i">
          <h3 v-if="b.type === 'heading'">{{ b.text }}</h3>
          <p v-else>
            <strong v-if="b.lead">{{ b.lead }}: </strong>{{ b.text }}
          </p>
        </template>
      </div>
    </details>
  </div>
</template>
