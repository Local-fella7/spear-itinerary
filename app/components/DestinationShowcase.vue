<script setup lang="ts">
import type { Itinerary } from '#shared/schemas/itinerary'

const props = defineProps<{ itinerary: Itinerary }>()
const { it, t, destDays } = useItineraryView(() => props.itinerary)
const { show } = useLightbox()

const openKey = ref<string | null>(null)

const openIndex = computed(() =>
  openKey.value ? it.value.destinations.findIndex((d) => d.key === openKey.value) : -1,
)
const activeDest = computed(() => (openIndex.value >= 0 ? it.value.destinations[openIndex.value] : null))
const prevDest = computed(() => (openIndex.value > 0 ? it.value.destinations[openIndex.value - 1] : null))
const nextDest = computed(() =>
  openIndex.value >= 0 && openIndex.value < it.value.destinations.length - 1
    ? it.value.destinations[openIndex.value + 1]
    : null,
)
</script>

<template>
  <div class="container">
    <header class="section-head section-head--split" data-reveal>
      <div>
        <span class="kicker">{{ t('dest.kicker') }}</span>
        <h2 class="section-title">{{ t('dest.title') }}</h2>
      </div>
      <p v-if="it.destinations.length" class="section-sub">
        {{ it.destinations.length }} {{ t('stats.destinations').toLowerCase() }}
      </p>
    </header>

    <!-- 3-Column Luxury Postcard Grid -->
    <div v-if="it.destinations.length" class="dest-grid">
      <article
        v-for="(d, idx) in it.destinations"
        :key="d.key"
        class="dest-postcard"
        data-reveal
        :style="{ '--delay': `${idx * 80}ms` }"
      >
        <button
          type="button"
          class="dest-postcard__media"
          :aria-label="`Explore ${d.name}`"
          @click="openKey = d.key"
        >
          <SafeImg :src="d.images[0] ?? null" :alt="d.name" />
          <span v-if="destDays(d.key)" class="dest-postcard__days">{{ destDays(d.key) }}</span>
          <span v-if="d.images.length" class="dest-postcard__photos">
            <AppIcon name="expand" /> {{ d.images.length }}
          </span>
        </button>

        <div class="dest-postcard__body">
          <div class="dest-postcard__head">
            <span class="dest-postcard__idx">{{ String(idx + 1).padStart(2, '0') }}</span>
            <h3>{{ d.name }}</h3>
          </div>

          <p v-if="d.paragraphs[0]" class="dest-postcard__excerpt">{{ d.paragraphs[0] }}</p>

          <div class="dest-postcard__foot">
            <button type="button" class="dest-postcard__cta" @click="openKey = d.key">
              {{ t('dest.explore') }} <AppIcon name="arrowRight" />
            </button>
            <button
              v-if="d.images.length"
              type="button"
              class="dest-postcard__gal"
              :aria-label="`View ${d.name} photos`"
              @click="show(d.images, 0, d.name)"
            >
              <AppIcon name="eye" />
            </button>
          </div>
        </div>
      </article>
    </div>

    <!-- Slide-Over Editorial Detail Drawer -->
    <DetailDrawer
      :open="Boolean(activeDest)"
      :title="activeDest?.fullName ?? ''"
      :subtitle="activeDest ? destDays(activeDest.key) : ''"
      :images="activeDest?.images ?? []"
      :paragraphs="activeDest?.paragraphs ?? []"
      :index="openIndex"
      :total="it.destinations.length"
      :has-prev="Boolean(prevDest)"
      :has-next="Boolean(nextDest)"
      interactive-thumbs
      @close="openKey = null"
      @prev="prevDest && (openKey = prevDest.key)"
      @next="nextDest && (openKey = nextDest.key)"
    />
  </div>
</template>
