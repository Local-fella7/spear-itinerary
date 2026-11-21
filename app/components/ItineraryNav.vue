<script setup lang="ts">
import type { Itinerary } from '#shared/schemas/itinerary'

const props = defineProps<{
  itinerary: Itinerary
  sections: { id: string; label: string }[]
  active: string
}>()

const { it, brand, title, t } = useItineraryView(() => props.itinerary)

const copied = ref(false)
const scrollProgress = ref(0)

function updateProgress() {
  const doc = document.documentElement
  const total = doc.scrollHeight - window.innerHeight
  scrollProgress.value = total > 0 ? Math.min(100, Math.max(0, (window.scrollY / total) * 100)) : 0
}

onMounted(() => {
  updateProgress()
  window.addEventListener('scroll', updateProgress, { passive: true })
  window.addEventListener('resize', updateProgress, { passive: true })
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', updateProgress)
  window.removeEventListener('resize', updateProgress)
})

async function share() {
  const url = window.location.href
  try {
    if (navigator.share) {
      await navigator.share({ title: title.value, url })
      return
    }
    await navigator.clipboard.writeText(url)
    copied.value = true
    setTimeout(() => (copied.value = false), 2200)
  } catch {
    /* user dismissed the share sheet */
  }
}
</script>

<template>
  <nav class="topbar" aria-label="Itinerary">
    <div class="container topbar__inner">
      <a href="#top" class="brand">
        <span class="brand__mark">{{ brand.initials }}</span>
        <span class="brand__name d-none d-sm-block">{{ brand.name }}</span>
      </a>

      <div class="links">
        <a
          v-for="s in sections"
          :key="s.id"
          :href="`#${s.id}`"
          :class="{ active: active === s.id }"
          :aria-current="active === s.id ? 'true' : undefined"
        >
          {{ s.label }}
        </a>
      </div>

      <div class="actions">
        <button type="button" class="chip-btn" :aria-label="t('actions.share')" @click="share">
          <AppIcon name="link" />
          <span class="d-none d-xl-inline">{{ t('actions.share') }}</span>
        </button>
        <LanguageSwitcher />
        <ExportMenu :agent="it.agent" :id="it.id" />
      </div>
    </div>

    <div class="topbar__progress" aria-hidden="true">
      <span :style="{ width: `${scrollProgress}%` }" />
    </div>

    <ClientOnly>
      <Teleport to="body">
        <div v-if="copied" class="toast-copied" role="status">{{ t('actions.copied') }}</div>
      </Teleport>
    </ClientOnly>
  </nav>
</template>
