<script setup lang="ts">
import type { Itinerary } from '#shared/schemas/itinerary'

const props = defineProps<{ itinerary: Itinerary }>()
const { it, t, groups, rangeLabel } = useItineraryView(() => props.itinerary)
const { show } = useLightbox()

const openKey = ref<string | null>(null)
const activePhotoIndex = ref(0)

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

const daysFor = (key: string) => {
  const g = groups.value.filter((x) => x.key === key)
  if (!g.length) return ''
  return rangeLabel(Math.min(...g.map((x) => x.from)), Math.max(...g.map((x) => x.to)))
}

function openDrawer(key: string) {
  openKey.value = key
}

function closeDrawer() {
  openKey.value = null
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && openKey.value) closeDrawer()
}

watch(openKey, (val) => {
  activePhotoIndex.value = 0
  if (import.meta.client) {
    document.body.style.overflow = val ? 'hidden' : ''
  }
})

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  if (import.meta.client) document.body.style.overflow = ''
})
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
          @click="openDrawer(d.key)"
        >
          <SafeImg :src="d.images[0] ?? null" :alt="d.name" />
          <span v-if="daysFor(d.key)" class="dest-postcard__days">{{ daysFor(d.key) }}</span>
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
            <button type="button" class="dest-postcard__cta" @click="openDrawer(d.key)">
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
    <ClientOnly>
      <Teleport to="body">
        <Transition name="drawer">
          <div
            v-if="activeDest"
            class="dest-drawer-backdrop"
            role="dialog"
            aria-modal="true"
            :aria-label="activeDest.fullName"
            @click.self="closeDrawer"
          >
            <aside class="dest-drawer">
              <header class="dest-drawer__head">
                <div>
                  <span v-if="daysFor(activeDest.key)" class="dest__days">{{ daysFor(activeDest.key) }}</span>
                  <h3>{{ activeDest.fullName }}</h3>
                </div>
                <button type="button" class="dest-drawer__close" aria-label="Close" @click="closeDrawer">
                  <AppIcon name="close" />
                </button>
              </header>

              <div class="dest-drawer__scroll">
                <div v-if="activeDest.images.length" class="dest-drawer__gallery">
                  <button
                    type="button"
                    class="dest-drawer__hero"
                    :aria-label="`${activeDest.name} photo ${activePhotoIndex + 1}`"
                    @click="show(activeDest.images, activePhotoIndex, activeDest.name)"
                  >
                    <SafeImg :src="activeDest.images[activePhotoIndex] ?? activeDest.images[0]" :alt="activeDest.name" />
                    <span class="dest-drawer__hero-pill">
                      <AppIcon name="expand" /> {{ t('dest.viewAllPhotos', { n: activeDest.images.length }) }}
                    </span>
                  </button>

                  <div v-if="activeDest.images.length > 1" class="dest-drawer__thumbs">
                    <button
                      v-for="(img, i) in activeDest.images"
                      :key="img"
                      type="button"
                      :class="{ 'is-active': activePhotoIndex === i }"
                      :aria-label="`${activeDest.name} photo ${i + 1}`"
                      @mouseenter="activePhotoIndex = i"
                      @focus="activePhotoIndex = i"
                      @click="show(activeDest.images, i, activeDest.name)"
                    >
                      <SafeImg :src="img" :alt="activeDest.name" />
                    </button>
                  </div>
                </div>

                <div class="dest-drawer__copy">
                  <p v-for="(p, i) in activeDest.paragraphs" :key="i">{{ p }}</p>
                </div>
              </div>

              <footer v-if="it.destinations.length > 1" class="dest-drawer__foot">
                <span class="spotlight__counter">
                  {{ String(openIndex + 1).padStart(2, '0') }} / {{ String(it.destinations.length).padStart(2, '0') }}
                </span>
                <div class="spotlight__nav">
                  <button
                    type="button"
                    class="spotlight__nav-btn"
                    :disabled="!prevDest"
                    @click="prevDest && openDrawer(prevDest.key)"
                  >
                    <AppIcon name="chevronLeft" /> {{ t('nav.prev') }}
                  </button>
                  <button
                    type="button"
                    class="spotlight__nav-btn spotlight__nav-btn--next"
                    :disabled="!nextDest"
                    @click="nextDest && openDrawer(nextDest.key)"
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
