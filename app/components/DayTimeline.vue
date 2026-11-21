<script setup lang="ts">
import type { Day, Itinerary } from '#shared/schemas/itinerary'

const props = defineProps<{ itinerary: Itinerary }>()
const { it, t } = useItineraryView(() => props.itinerary)
const { show } = useLightbox()

const viewMode = ref<'spotlight' | 'all'>('spotlight')
const activeDayNum = ref(props.itinerary.days[0]?.number ?? 1)

const activeIndex = computed(() => {
  const idx = it.value.days.findIndex((d) => d.number === activeDayNum.value)
  return idx >= 0 ? idx : 0
})

const currentDay = computed(() => it.value.days[activeIndex.value] ?? it.value.days[0])
const prevDay = computed(() => (activeIndex.value > 0 ? it.value.days[activeIndex.value - 1] : null))
const nextDay = computed(() =>
  activeIndex.value < it.value.days.length - 1 ? it.value.days[activeIndex.value + 1] : null,
)

function selectDay(num: number) {
  activeDayNum.value = num
}

function syncFromHash() {
  const match = window.location.hash.match(/^#day-(\d+)$/)
  if (!match) return
  const num = Number(match[1])
  if (it.value.days.some((d) => d.number === num)) {
    activeDayNum.value = num
    if (viewMode.value === 'spotlight') {
      document.getElementById('journey')?.scrollIntoView({ behavior: 'smooth' })
    }
  }
}

onMounted(() => {
  syncFromHash()
  window.addEventListener('hashchange', syncFromHash)
})
onBeforeUnmount(() => window.removeEventListener('hashchange', syncFromHash))

function imagesForDay(day: Day) {
  const dest = it.value.destinations.find((d) => d.key === day.destinationKey)
  return dest?.images.length ? dest.images : day.image ? [day.image] : []
}

function openImage(day: Day) {
  const images = imagesForDay(day)
  if (!images.length) return
  const index = day.image ? Math.max(0, images.indexOf(day.image)) : 0
  show(images, index, day.destination ?? day.title)
}
</script>

<template>
  <div class="container">
    <header class="section-head section-head--split" data-reveal>
      <div>
        <span class="kicker">{{ t('journey.kicker') }}</span>
        <h2 class="section-title">{{ t('journey.title') }}</h2>
      </div>
      <div class="view-switch" role="group" aria-label="Itinerary layout">
        <button type="button" :class="{ on: viewMode === 'spotlight' }" @click="viewMode = 'spotlight'">
          {{ t('journey.dayByDay') }}
        </button>
        <button type="button" :class="{ on: viewMode === 'all' }" @click="viewMode = 'all'">
          {{ t('journey.viewAll', { n: it.days.length }) }}
        </button>
      </div>
    </header>

    <Transition name="fade-slide" mode="out-in">
      <!-- Option 1: Interactive Day Tabs + 2-Column Magazine Spotlight -->
      <div v-if="viewMode === 'spotlight' && currentDay" key="spotlight" class="itinerary-spotlight" data-reveal>
        <div class="itinerary-tabs" role="tablist" aria-label="Select itinerary day">
          <button
            v-for="d in it.days"
            :key="d.number"
            type="button"
            role="tab"
            :aria-selected="d.number === currentDay.number"
            class="itinerary-tab"
            :class="{ active: d.number === currentDay.number }"
            @click="selectDay(d.number)"
          >
            <span class="itinerary-tab__num">{{ String(d.number).padStart(2, '0') }}</span>
            <span class="itinerary-tab__meta">
              <strong>{{ t('journey.day', { n: d.number }) }}</strong>
              <small v-if="d.destination">{{ d.destination }}</small>
            </span>
          </button>
        </div>

        <Transition name="day-swap" mode="out-in">
          <article :key="currentDay.number" class="spotlight" role="tabpanel">
            <div class="spotlight__media" :class="{ 'spotlight__media--empty': !currentDay.image }">
              <button
                v-if="currentDay.image"
                type="button"
                class="spotlight__img-btn"
                :aria-label="currentDay.title"
                @click="openImage(currentDay)"
              >
                <SafeImg :src="currentDay.image" :alt="currentDay.title" />
                <span v-if="imagesForDay(currentDay).length > 1" class="spotlight__photos">
                  <AppIcon name="expand" /> {{ t('journey.photosCount', { n: imagesForDay(currentDay).length }) }}
                </span>
              </button>
              <div v-else class="img-fallback" />

              <div v-if="currentDay.stay" class="spotlight__stay">
                <AppIcon name="bed" />
                <div>
                  <small>{{ t('journey.stay') }}</small>
                  <strong>{{ currentDay.stay }}</strong>
                </div>
              </div>
            </div>

            <div class="spotlight__body">
              <div class="spotlight__eyebrow">
                <span class="spotlight__day-badge">{{ t('journey.day', { n: currentDay.number }) }}</span>
                <span v-if="currentDay.destination" class="spotlight__loc">
                  <AppIcon name="pin" /> {{ currentDay.destination }}
                </span>
              </div>

              <h3 class="spotlight__title">{{ currentDay.title }}</h3>

              <div class="spotlight__copy">
                <p v-for="(p, i) in currentDay.paragraphs" :key="i">{{ p }}</p>
                <p v-if="currentDay.endOfSafari" class="day__end">{{ t('journey.endOfSafari') }}</p>
              </div>

              <footer class="spotlight__pager">
                <span class="spotlight__counter">
                  {{ String(activeIndex + 1).padStart(2, '0') }} / {{ String(it.days.length).padStart(2, '0') }}
                </span>
                <div class="spotlight__nav">
                  <button
                    type="button"
                    class="spotlight__nav-btn"
                    :disabled="!prevDay"
                    @click="prevDay && selectDay(prevDay.number)"
                  >
                    <AppIcon name="chevronLeft" /> {{ t('nav.prev') }}
                  </button>
                  <button
                    type="button"
                    class="spotlight__nav-btn spotlight__nav-btn--next"
                    :disabled="!nextDay"
                    @click="nextDay && selectDay(nextDay.number)"
                  >
                    {{ t('nav.next') }} <AppIcon name="chevronRight" />
                  </button>
                </div>
              </footer>
            </div>
          </article>
        </Transition>
      </div>

      <!-- Open Minimalist "View All" Editorial Timeline -->
      <div v-else key="all" class="all-days">
        <article v-for="d in it.days" :id="`day-${d.number}`" :key="d.number" class="all-day">
          <div class="all-day__spine" aria-hidden="true">
            <span>{{ String(d.number).padStart(2, '0') }}</span>
          </div>

          <div class="all-day__grid" :class="{ 'all-day__grid--noimg': !d.image }">
            <button
              v-if="d.image"
              type="button"
              class="all-day__photo"
              :aria-label="d.title"
              @click="openImage(d)"
            >
              <SafeImg :src="d.image" :alt="d.title" />
            </button>

            <div class="all-day__copy">
              <div class="spotlight__eyebrow">
                <span class="spotlight__day-badge">{{ t('journey.day', { n: d.number }) }}</span>
                <span v-if="d.destination" class="spotlight__loc">
                  <AppIcon name="pin" /> {{ d.destination }}
                </span>
              </div>
              <h3>{{ d.title }}</h3>
              <p v-for="(p, i) in d.paragraphs" :key="i">{{ p }}</p>
              <div v-if="d.stay || d.endOfSafari" class="all-day__meta">
                <span v-if="d.stay" class="day__stay"><AppIcon name="bed" /> {{ t('journey.stay') }}: {{ d.stay }}</span>
                <span v-if="d.endOfSafari" class="day__end">{{ t('journey.endOfSafari') }}</span>
              </div>
            </div>
          </div>
        </article>
      </div>
    </Transition>
  </div>
</template>
