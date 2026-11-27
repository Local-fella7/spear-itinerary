<script setup lang="ts">
import type { Itinerary } from '#shared/schemas/itinerary'

const props = defineProps<{ itinerary: Itinerary }>()
const { it, t } = useItineraryView(() => props.itinerary)
const { show } = useLightbox()

const broken = ref<Record<string, boolean>>({})

const visibleVehicles = computed(() =>
  it.value.vehicles
    .map((v) => ({
      ...v,
      validImages: v.images.filter((img) => !broken.value[img]),
    }))
    .filter((v) => v.paragraphs.length > 0 || v.validImages.length > 0),
)
</script>

<template>
  <div v-if="visibleVehicles.length" class="container">
    <header class="section-head" data-reveal>
      <span class="kicker">{{ t('vehicles.kicker') }}</span>
      <h2 class="section-title">{{ t('vehicles.title') }}</h2>
    </header>

    <div class="vehicle-list">
      <article
        v-for="(v, idx) in visibleVehicles"
        :key="v.name"
        class="vehicle-card"
        :class="{ 'vehicle-card--gallery-only': !v.paragraphs.length }"
        data-reveal
        :style="{ '--delay': `${idx * 80}ms` }"
      >
        <header class="vehicle-card__head">
          <span class="vehicle-card__icon"><AppIcon name="car" /></span>
          <h3>{{ v.name }}</h3>
        </header>

        <div v-if="v.paragraphs.length" class="vehicle-card__copy">
          <p v-for="(p, i) in v.paragraphs" :key="i">{{ p }}</p>
        </div>

        <div
          v-if="v.validImages.length"
          class="vehicle-card__gallery"
          :class="{ 'vehicle-card__gallery--single': v.validImages.length === 1 }"
        >
          <button
            v-for="(img, i) in v.validImages"
            :key="img"
            type="button"
            class="vehicle-card__photo"
            :aria-label="`${v.name} photo ${i + 1}`"
            @click="show(v.validImages, i, v.name)"
          >
            <img :src="img" :alt="v.name" loading="lazy" decoding="async" @error="broken[img] = true" />
          </button>
        </div>
      </article>
    </div>
  </div>
</template>
