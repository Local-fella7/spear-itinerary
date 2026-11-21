<script setup lang="ts">
const { state, close, step } = useLightbox()
const current = computed(() => state.value.images[state.value.index] ?? null)

function onKey(e: KeyboardEvent) {
  if (!state.value.open) return
  if (e.key === 'Escape') close()
  else if (e.key === 'ArrowRight') step(1)
  else if (e.key === 'ArrowLeft') step(-1)
}

onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  document.documentElement.style.overflow = ''
})
watch(
  () => state.value.open,
  (open) => {
    document.documentElement.style.overflow = open ? 'hidden' : ''
  },
)
</script>

<template>
  <ClientOnly>
    <Teleport to="body">
      <Transition name="lb">
        <div v-if="state.open" class="lightbox" role="dialog" aria-modal="true" @click.self="close">
          <button type="button" class="lightbox__close" aria-label="Close" @click="close">
            <AppIcon name="close" />
          </button>
          <button
            v-if="state.images.length > 1"
            type="button"
            class="lightbox__nav lightbox__nav--prev"
            aria-label="Previous"
            @click="step(-1)"
          >
            <AppIcon name="chevronLeft" />
          </button>
          <figure class="lightbox__figure" @click.self="close">
            <Transition name="lb-img" mode="out-in">
              <SafeImg :key="current ?? ''" :src="current" :alt="state.caption" eager />
            </Transition>
            <figcaption>{{ state.caption }}<template v-if="state.images.length > 1"> · {{ state.index + 1 }} / {{ state.images.length }}</template></figcaption>
          </figure>
          <button
            v-if="state.images.length > 1"
            type="button"
            class="lightbox__nav lightbox__nav--next"
            aria-label="Next"
            @click="step(1)"
          >
            <AppIcon name="chevronRight" />
          </button>
        </div>
      </Transition>
    </Teleport>
  </ClientOnly>
</template>
