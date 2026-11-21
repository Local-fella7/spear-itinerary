<script setup lang="ts">
import type { Itinerary } from '#shared/schemas/itinerary'

const props = defineProps<{ itinerary: Itinerary }>()
const { it, t } = useItineraryView(() => props.itinerary)
const { show } = useLightbox()
</script>

<template>
  <div class="container">
    <header class="section-head" data-reveal>
      <span class="kicker">{{ t('exp.kicker') }}</span>
      <h2 class="section-title">{{ t('exp.title') }}</h2>
    </header>

    <div class="exp-grid">
      <article
        v-for="(e, idx) in it.experiences"
        :key="e.name"
        class="exp-card"
        data-reveal
        :style="{ '--delay': `${idx * 80}ms` }"
      >
        <div v-if="e.images[0]" class="exp-card__img">
          <button type="button" :aria-label="e.name" @click="show(e.images, 0, e.name)">
            <SafeImg :src="e.images[0]" :alt="e.name" />
          </button>
        </div>
        <div class="exp-card__body">
          <h3>{{ e.name }}</h3>
          <p v-for="(p, i) in e.paragraphs" :key="i">{{ p }}</p>
        </div>
      </article>
    </div>
  </div>
</template>
