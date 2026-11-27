<script setup lang="ts">
import type { Itinerary } from '#shared/schemas/itinerary'

const props = defineProps<{ itinerary: Itinerary }>()
const openKey = defineModel<string | null>('openKey', { default: null })

const { it, t, rangeLabel } = useItineraryView(() => props.itinerary)
const { show } = useLightbox()

const openIndex = computed(() =>
  openKey.value ? it.value.properties.findIndex((p) => p.key === openKey.value) : -1,
)
const activeProp = computed(() => (openIndex.value >= 0 ? it.value.properties[openIndex.value] : null))
const prevProp = computed(() => (openIndex.value > 0 ? it.value.properties[openIndex.value - 1] : null))
const nextProp = computed(() =>
  openIndex.value >= 0 && openIndex.value < it.value.properties.length - 1
    ? it.value.properties[openIndex.value + 1]
    : null,
)

const daysFor = (key: string) => {
  const nums = it.value.days.filter((d) => d.propertyKey === key).map((d) => d.number)
  if (!nums.length) return ''
  // Group consecutive days
  const ranges: string[] = []
  let start = nums[0]!
  let prev = nums[0]!
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] === prev + 1) {
      prev = nums[i]!
    } else {
      ranges.push(rangeLabel(start, prev))
      start = prev = nums[i]!
    }
  }
  ranges.push(rangeLabel(start, prev))
  return ranges.join(', ')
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
        <span class="kicker">{{ t('stays.kicker') }}</span>
        <h2 class="section-title">{{ t('stays.title') }}</h2>
      </div>
      <p v-if="it.properties.length" class="section-sub">
        {{ t('stays.count', { n: it.properties.length }) }}
      </p>
    </header>

    <div v-if="it.properties.length" class="dest-grid">
      <article
        v-for="(p, idx) in it.properties"
        :key="p.key"
        class="dest-postcard"
        data-reveal
        :style="{ '--delay': `${idx * 80}ms` }"
      >
        <button
          v-if="p.images.length"
          type="button"
          class="dest-postcard__media"
          :aria-label="`View ${p.name}`"
          @click="openDrawer(p.key)"
        >
          <SafeImg :src="p.images[0] ?? null" :alt="p.name" />
          <span v-if="daysFor(p.key)" class="dest-postcard__days">{{ daysFor(p.key) }}</span>
          <span class="dest-postcard__photos">
            <AppIcon name="expand" /> {{ p.images.length }}
          </span>
        </button>

        <div class="dest-postcard__body">
          <div class="dest-postcard__head">
            <span class="dest-postcard__idx">{{ String(idx + 1).padStart(2, '0') }}</span>
            <h3>{{ p.name }}</h3>
          </div>

          <p v-if="!p.images.length && daysFor(p.key)" class="stay-card__days">
            <AppIcon name="calendar" /> {{ daysFor(p.key) }}
          </p>

          <p v-if="p.paragraphs[0]" class="dest-postcard__excerpt">{{ p.paragraphs[0] }}</p>

          <div class="dest-postcard__foot">
            <button type="button" class="dest-postcard__cta" @click="openDrawer(p.key)">
              {{ t('stays.explore') }} <AppIcon name="arrowRight" />
            </button>
            <button
              v-if="p.images.length"
              type="button"
              class="dest-postcard__gal"
              :aria-label="`View ${p.name} photos`"
              @click="show(p.images, 0, p.name)"
            >
              <AppIcon name="eye" />
            </button>
          </div>
        </div>
      </article>
    </div>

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
            @click.self="closeDrawer"
          >
            <aside class="dest-drawer">
              <header class="dest-drawer__head">
                <div>
                  <span v-if="daysFor(activeProp.key)" class="dest__days">{{ daysFor(activeProp.key) }}</span>
                  <h3>{{ activeProp.name }}</h3>
                </div>
                <button type="button" class="dest-drawer__close" aria-label="Close" @click="closeDrawer">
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
                  {{ String(openIndex + 1).padStart(2, '0') }} / {{ String(it.properties.length).padStart(2, '0') }}
                </span>
                <div class="spotlight__nav">
                  <button
                    type="button"
                    class="spotlight__nav-btn"
                    :disabled="!prevProp"
                    @click="prevProp && openDrawer(prevProp.key)"
                  >
                    <AppIcon name="chevronLeft" /> {{ t('nav.prev') }}
                  </button>
                  <button
                    type="button"
                    class="spotlight__nav-btn spotlight__nav-btn--next"
                    :disabled="!nextProp"
                    @click="nextProp && openDrawer(nextProp.key)"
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
