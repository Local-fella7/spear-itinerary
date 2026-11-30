<script setup lang="ts">
import type { Property } from '#shared/schemas/itinerary'

/**
 * Compact overnight accommodation strip rendered inside both Spotlight and View-All
 * modes of DayTimeline. Clicking "View property" opens the shared DetailDrawer.
 */
defineProps<{
  property: Property
  mealPlan?: string
}>()

const emit = defineEmits<{
  explore: [key: string]
}>()

const { t } = useLocale()
const { show } = useLightbox()
</script>

<template>
  <section class="day-story__stay day-story__stay--compact">
    <div class="day-story__stay-header">
      <div>
        <span class="day-story__stay-kicker"><AppIcon name="bed" /> {{ t('journey.stay') }}</span>
        <h4>{{ property.name }}</h4>
      </div>
      <div class="day-story__stay-top">
        <span v-if="mealPlan" class="day__meal">
          <AppIcon name="utensils" /> {{ mealPlan }}
        </span>
        <button type="button" class="day-story__stay-btn" @click="emit('explore', property.key)">
          {{ t('stays.explore') }} <AppIcon name="arrowRight" />
        </button>
      </div>
    </div>

    <p v-if="property.paragraphs[0]" class="day-story__stay-desc">{{ property.paragraphs[0] }}</p>

    <div v-if="property.images.length" class="day-story__stay-strip">
      <button
        v-for="(img, i) in property.images.slice(0, 3)"
        :key="img"
        type="button"
        class="day-story__strip-photo"
        :aria-label="`${property.name} photo ${i + 1}`"
        @click="show(property.images, i, property.name)"
      >
        <SafeImg :src="img" :alt="property.name" />
      </button>
    </div>
  </section>
</template>
