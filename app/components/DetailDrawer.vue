<script setup lang="ts">
/**
 * Accessible slide-over detail drawer shared by DestinationShowcase and DayTimeline (property details).
 * Handles Escape-to-close, backdrop click, body scroll locking, gallery preview, and Prev/Next paging.
 */
const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    subtitle?: string
    images?: string[]
    paragraphs?: string[]
    /** 0-based index of the current item in the parent collection. */
    index: number
    /** Total number of items in the parent collection (shows Prev/Next footer when > 1). */
    total: number
    hasPrev?: boolean
    hasNext?: boolean
    /** Allow hovering/focusing thumbnails to swap the lead image before opening the lightbox. */
    interactiveThumbs?: boolean
    /** Maximum number of thumbnails to display below the hero image (undefined = all). */
    maxThumbs?: number
  }>(),
  {
    subtitle: '',
    images: () => [],
    paragraphs: () => [],
    hasPrev: false,
    hasNext: false,
    interactiveThumbs: false,
    maxThumbs: undefined,
  },
)

const emit = defineEmits<{
  close: []
  prev: []
  next: []
}>()

const { t } = useLocale()
const { show } = useLightbox()
const activePhotoIndex = ref(0)

// Reset gallery focus whenever the drawer switches to another item or closes
watch(
  () => [props.open, props.title],
  () => {
    activePhotoIndex.value = 0
  },
)

// Lock background page scroll while the drawer is open
watch(
  () => props.open,
  (val) => {
    if (import.meta.client) document.body.style.overflow = val ? 'hidden' : ''
  },
)

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.open) emit('close')
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  if (import.meta.client) document.body.style.overflow = ''
})

const thumbEntries = computed(() => {
  if (props.images.length <= 1) return []
  // Interactive mode shows all thumbnails (starting at 0); compact mode shows images 1..N
  const start = props.interactiveThumbs ? 0 : 1
  const end = props.maxThumbs != null ? start + props.maxThumbs : undefined
  return props.images.slice(start, end).map((src, idx) => ({
    src,
    photoIndex: start + idx,
  }))
})
</script>

<template>
  <ClientOnly>
    <Teleport to="body">
      <Transition name="drawer">
        <div
          v-if="open"
          class="dest-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          :aria-label="title"
          @click.self="emit('close')"
        >
          <aside class="dest-drawer">
            <header class="dest-drawer__head">
              <div>
                <span v-if="subtitle" class="dest__days">{{ subtitle }}</span>
                <h3>{{ title }}</h3>
              </div>
              <button type="button" class="dest-drawer__close" aria-label="Close" @click="emit('close')">
                <AppIcon name="close" />
              </button>
            </header>

            <div class="dest-drawer__scroll">
              <div v-if="images.length" class="dest-drawer__gallery">
                <button
                  type="button"
                  class="dest-drawer__hero"
                  :aria-label="`${title} photo ${activePhotoIndex + 1}`"
                  @click="show(images, activePhotoIndex, title)"
                >
                  <SafeImg :src="images[activePhotoIndex] ?? images[0]" :alt="title" />
                  <span class="dest-drawer__hero-pill">
                    <AppIcon name="expand" /> {{ t('dest.viewAllPhotos', { n: images.length }) }}
                  </span>
                </button>

                <div v-if="thumbEntries.length" class="dest-drawer__thumbs">
                  <button
                    v-for="thumb in thumbEntries"
                    :key="thumb.src"
                    type="button"
                    :class="{ 'is-active': interactiveThumbs && activePhotoIndex === thumb.photoIndex }"
                    :aria-label="`${title} photo ${thumb.photoIndex + 1}`"
                    @mouseenter="interactiveThumbs && (activePhotoIndex = thumb.photoIndex)"
                    @focus="interactiveThumbs && (activePhotoIndex = thumb.photoIndex)"
                    @click="show(images, thumb.photoIndex, title)"
                  >
                    <SafeImg :src="thumb.src" :alt="title" />
                  </button>
                </div>
              </div>

              <div v-if="paragraphs.length" class="dest-drawer__copy">
                <p v-for="(p, i) in paragraphs" :key="i">{{ p }}</p>
              </div>
            </div>

            <footer v-if="total > 1" class="dest-drawer__foot">
              <span class="spotlight__counter">
                {{ String(index + 1).padStart(2, '0') }} / {{ String(total).padStart(2, '0') }}
              </span>
              <div class="spotlight__nav">
                <button
                  type="button"
                  class="spotlight__nav-btn"
                  :disabled="!hasPrev"
                  @click="hasPrev && emit('prev')"
                >
                  <AppIcon name="chevronLeft" /> {{ t('nav.prev') }}
                </button>
                <button
                  type="button"
                  class="spotlight__nav-btn spotlight__nav-btn--next"
                  :disabled="!hasNext"
                  @click="hasNext && emit('next')"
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
</template>
