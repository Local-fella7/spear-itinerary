<script setup lang="ts">
import type { Day, Itinerary, Property } from '#shared/schemas/itinerary'

const props = defineProps<{ itinerary: Itinerary }>()
const { it, t, fmtDate, rangeLabel } = useItineraryView(() => props.itinerary)
const { show } = useLightbox()

const viewMode = ref<'spotlight' | 'all'>('spotlight')
const activeDayNum = ref(props.itinerary.days[0]?.number ?? 1)
const openPropKey = ref<string | null>(null)

const activeIndex = computed(() => {
  const idx = it.value.days.findIndex((d) => d.number === activeDayNum.value)
  return idx >= 0 ? idx : 0
})

const currentDay = computed(() => it.value.days[activeIndex.value] ?? it.value.days[0])
const prevDay = computed(() => (activeIndex.value > 0 ? it.value.days[activeIndex.value - 1] : null))
const nextDay = computed(() =>
  activeIndex.value < it.value.days.length - 1 ? it.value.days[activeIndex.value + 1] : null,
)

const openPropIndex = computed(() =>
  openPropKey.value ? it.value.properties.findIndex((p) => p.key === openPropKey.value) : -1,
)
const activeProp = computed(() => (openPropIndex.value >= 0 ? it.value.properties[openPropIndex.value] : null))
const prevProp = computed(() => (openPropIndex.value > 0 ? it.value.properties[openPropIndex.value - 1] : null))
const nextProp = computed(() =>
  openPropIndex.value >= 0 && openPropIndex.value < it.value.properties.length - 1
    ? it.value.properties[openPropIndex.value + 1]
    : null,
)

function propertyForDay(day: Day): Property | null {
  if (!day.propertyKey) return null
  return it.value.properties.find((p) => p.key === day.propertyKey) ?? null
}

const currentProp = computed(() => (currentDay.value ? propertyForDay(currentDay.value) : null))

function destImagesForDay(day: Day) {
  const dest = it.value.destinations.find((d) => d.key === day.destinationKey)
  if (dest?.images.length) return dest.images
  return day.image ? [day.image] : []
}

function openDestImage(day: Day) {
  const images = destImagesForDay(day)
  if (!images.length) return
  const index = day.image ? Math.max(0, images.indexOf(day.image)) : 0
  show(images, index, day.destination ?? day.title)
}

function daysForProperty(key: string) {
  const nums = it.value.days.filter((d) => d.propertyKey === key).map((d) => d.number)
  if (!nums.length) return ''
  const ranges: string[] = []
  let start = nums[0]!
  let prev = nums[0]!
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] === prev + 1) prev = nums[i]!
    else {
      ranges.push(rangeLabel(start, prev))
      start = prev = nums[i]!
    }
  }
  ranges.push(rangeLabel(start, prev))
  return ranges.join(', ')
}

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

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && openPropKey.value) openPropKey.value = null
}

watch(openPropKey, (val) => {
  if (import.meta.client) document.body.style.overflow = val ? 'hidden' : ''
})

onMounted(() => {
  syncFromHash()
  window.addEventListener('hashchange', syncFromHash)
  window.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
  window.removeEventListener('hashchange', syncFromHash)
  window.removeEventListener('keydown', onKeydown)
  if (import.meta.client) document.body.style.overflow = ''
})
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
      <!-- Option 1: Day by Day (Crisp Framed 4:3 Destination Photo + Narrative + 3-Photo Accommodation Row) -->
      <div v-if="viewMode === 'spotlight' && currentDay" key="spotlight" class="itinerary-spotlight">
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
          <article :key="currentDay.number" class="day-story" role="tabpanel">
            <!-- Top Row: Crisp Framed 4:3 Destination Photo + Day Narrative -->
            <div class="day-story__top" :class="{ 'day-story__top--noimg': !currentDay.image }">
              <button
                v-if="currentDay.image"
                type="button"
                class="day-story__dest-frame"
                :aria-label="currentDay.destination ?? currentDay.title"
                @click="openDestImage(currentDay)"
              >
                <SafeImg :src="currentDay.image" :alt="currentDay.destination ?? currentDay.title" />
                <span v-if="currentDay.destination" class="day-story__all-pin">
                  <AppIcon name="pin" /> {{ currentDay.destination }}
                </span>
              </button>

              <div class="day-story__top-copy">
                <div class="spotlight__eyebrow">
                  <span class="spotlight__day-badge">{{ t('journey.day', { n: currentDay.number }) }}</span>
                  <span v-if="currentDay.date" class="spotlight__date">
                    <AppIcon name="calendar" /> {{ fmtDate(currentDay.date) }}
                  </span>
                  <span v-if="currentDay.destination" class="spotlight__loc">
                    <AppIcon name="pin" /> {{ currentDay.destination }}
                  </span>
                </div>

                <h3 class="day-story__heading">{{ currentDay.title }}</h3>

                <div class="day-story__prose">
                  <p v-for="(p, i) in currentDay.paragraphs" :key="i">{{ p }}</p>
                  <p v-if="currentDay.endOfSafari" class="day__end">{{ t('journey.endOfSafari') }}</p>
                </div>

                <div v-if="!currentProp && (currentDay.stay || currentDay.mealPlan)" class="day-story__badges">
                  <span v-if="currentDay.stay" class="day__stay">
                    <AppIcon name="bed" /> {{ t('journey.stay') }}: {{ currentDay.stay }}
                  </span>
                  <span v-if="currentDay.mealPlan" class="day__meal">
                    <AppIcon name="utensils" /> {{ t('journey.mealPlan') }}: {{ currentDay.mealPlan }}
                  </span>
                </div>
              </div>
            </div>

            <!-- Bottom Row: Crisp 3-Photo Overnight Accommodation Showcase -->
            <section v-if="currentProp" class="day-story__stay day-story__stay--compact">
              <div class="day-story__stay-header">
                <div>
                  <span class="day-story__stay-kicker"><AppIcon name="bed" /> {{ t('journey.stay') }}</span>
                  <h4>{{ currentProp.name }}</h4>
                </div>
                <div class="day-story__stay-top">
                  <span v-if="currentDay.mealPlan" class="day__meal">
                    <AppIcon name="utensils" /> {{ currentDay.mealPlan }}
                  </span>
                  <button type="button" class="day-story__stay-btn" @click="openPropKey = currentProp.key">
                    {{ t('stays.explore') }} <AppIcon name="arrowRight" />
                  </button>
                </div>
              </div>

              <p v-if="currentProp.paragraphs[0]" class="day-story__stay-desc">{{ currentProp.paragraphs[0] }}</p>

              <div v-if="currentProp.images.length" class="day-story__stay-strip">
                <button
                  v-for="(img, i) in currentProp.images.slice(0, 3)"
                  :key="img"
                  type="button"
                  class="day-story__strip-photo"
                  :aria-label="`${currentProp.name} photo ${i + 1}`"
                  @click="show(currentProp.images, i, currentProp.name)"
                >
                  <SafeImg :src="img" :alt="currentProp.name" />
                </button>
              </div>
            </section>

            <!-- Day Pager -->
            <footer class="day-story__pager">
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
          </article>
        </Transition>
      </div>

      <!-- Option 2: "View All" Editorial Timeline -->
      <div v-else key="all" class="all-days">
        <article v-for="d in it.days" :id="`day-${d.number}`" :key="d.number" class="all-day">
          <div class="all-day__spine" aria-hidden="true">
            <span>{{ String(d.number).padStart(2, '0') }}</span>
          </div>

          <div class="day-story day-story--all">
            <div class="day-story__all-top" :class="{ 'day-story__all-top--noimg': !d.image }">
              <button
                v-if="d.image"
                type="button"
                class="day-story__all-dest"
                :aria-label="d.destination ?? d.title"
                @click="openDestImage(d)"
              >
                <SafeImg :src="d.image" :alt="d.destination ?? d.title" />
                <span v-if="d.destination" class="day-story__all-pin">
                  <AppIcon name="pin" /> {{ d.destination }}
                </span>
              </button>

              <div class="day-story__all-copy">
                <div class="spotlight__eyebrow">
                  <span class="spotlight__day-badge">{{ t('journey.day', { n: d.number }) }}</span>
                  <span v-if="d.date" class="spotlight__date">
                    <AppIcon name="calendar" /> {{ fmtDate(d.date) }}
                  </span>
                  <span v-if="d.destination" class="spotlight__loc">
                    <AppIcon name="pin" /> {{ d.destination }}
                  </span>
                </div>
                <h3>{{ d.title }}</h3>
                <p v-for="(p, i) in d.paragraphs" :key="i">{{ p }}</p>
                <p v-if="d.endOfSafari" class="day__end">{{ t('journey.endOfSafari') }}</p>

                <div v-if="!propertyForDay(d) && (d.stay || d.mealPlan)" class="all-day__meta">
                  <span v-if="d.stay" class="day__stay"><AppIcon name="bed" /> {{ t('journey.stay') }}: {{ d.stay }}</span>
                  <span v-if="d.mealPlan" class="day__meal"><AppIcon name="utensils" /> {{ d.mealPlan }}</span>
                </div>
              </div>
            </div>

            <section v-if="propertyForDay(d)" class="day-story__stay day-story__stay--compact">
              <div class="day-story__stay-header">
                <div>
                  <span class="day-story__stay-kicker"><AppIcon name="bed" /> {{ t('journey.stay') }}</span>
                  <h4>{{ propertyForDay(d)!.name }}</h4>
                </div>
                <div class="day-story__stay-top">
                  <span v-if="d.mealPlan" class="day__meal">
                    <AppIcon name="utensils" /> {{ d.mealPlan }}
                  </span>
                  <button type="button" class="day-story__stay-btn" @click="openPropKey = propertyForDay(d)!.key">
                    {{ t('stays.explore') }} <AppIcon name="arrowRight" />
                  </button>
                </div>
              </div>

              <p v-if="propertyForDay(d)!.paragraphs[0]" class="day-story__stay-desc">
                {{ propertyForDay(d)!.paragraphs[0] }}
              </p>

              <div v-if="propertyForDay(d)!.images.length" class="day-story__stay-strip">
                <button
                  v-for="(img, i) in propertyForDay(d)!.images.slice(0, 3)"
                  :key="img"
                  type="button"
                  class="day-story__strip-photo"
                  :aria-label="`${propertyForDay(d)!.name} photo ${i + 1}`"
                  @click="show(propertyForDay(d)!.images, i, propertyForDay(d)!.name)"
                >
                  <SafeImg :src="img" :alt="propertyForDay(d)!.name" />
                </button>
              </div>
            </section>
          </div>
        </article>
      </div>
    </Transition>

    <!-- Slide-Over Property Detail Drawer -->
    <ClientOnly>
      <Teleport to="body">
        <Transition name="drawer">
          <div
            v-if="activeProp"
            class="dest-drawer-backdrop"
            role="dialog"
            aria-modal="true"
            :aria-label="activeProp.name"
            @click.self="openPropKey = null"
          >
            <aside class="dest-drawer">
              <header class="dest-drawer__head">
                <div>
                  <span v-if="daysForProperty(activeProp.key)" class="dest__days">
                    {{ daysForProperty(activeProp.key) }}
                  </span>
                  <h3>{{ activeProp.name }}</h3>
                </div>
                <button type="button" class="dest-drawer__close" aria-label="Close" @click="openPropKey = null">
                  <AppIcon name="close" />
                </button>
              </header>

              <div class="dest-drawer__scroll">
                <div v-if="activeProp.images.length" class="dest-drawer__gallery">
                  <button
                    type="button"
                    class="dest-drawer__hero"
                    :aria-label="`${activeProp.name} lead photo`"
                    @click="show(activeProp.images, 0, activeProp.name)"
                  >
                    <SafeImg :src="activeProp.images[0]" :alt="activeProp.name" />
                    <span class="dest-drawer__hero-pill">
                      <AppIcon name="expand" /> {{ t('dest.viewAllPhotos', { n: activeProp.images.length }) }}
                    </span>
                  </button>

                  <div v-if="activeProp.images.length > 1" class="dest-drawer__thumbs">
                    <button
                      v-for="(img, i) in activeProp.images.slice(1, 5)"
                      :key="img"
                      type="button"
                      :aria-label="`${activeProp.name} photo ${i + 2}`"
                      @click="show(activeProp.images, i + 1, activeProp.name)"
                    >
                      <SafeImg :src="img" :alt="activeProp.name" />
                    </button>
                  </div>
                </div>

                <div v-if="activeProp.paragraphs.length" class="dest-drawer__copy">
                  <p v-for="(p, i) in activeProp.paragraphs" :key="i">{{ p }}</p>
                </div>
              </div>

              <footer v-if="it.properties.length > 1" class="dest-drawer__foot">
                <span class="spotlight__counter">
                  {{ String(openPropIndex + 1).padStart(2, '0') }} / {{ String(it.properties.length).padStart(2, '0') }}
                </span>
                <div class="spotlight__nav">
                  <button
                    type="button"
                    class="spotlight__nav-btn"
                    :disabled="!prevProp"
                    @click="prevProp && (openPropKey = prevProp.key)"
                  >
                    <AppIcon name="chevronLeft" /> {{ t('nav.prev') }}
                  </button>
                  <button
                    type="button"
                    class="spotlight__nav-btn spotlight__nav-btn--next"
                    :disabled="!nextProp"
                    @click="nextProp && (openPropKey = nextProp.key)"
                  >
                    {{ t('nav.next') }} <AppIcon name="chevronRight" />
                  </button>
                </div>
              </footer>
            </aside>
          </div>
        </Transition>
      </Teleport>
    </ClientOnly>
  </div>
</template>
