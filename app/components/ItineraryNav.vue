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
const logoFailed = ref(false)
const canNativeShare = ref(false)
watch(() => it.value.logo, () => (logoFailed.value = false))

// Keep the topbar uncluttered: show the first 5 sections in exact page order and tuck the rest into "More".
const MAX_VISIBLE = 5

const primarySections = computed(() => props.sections.slice(0, MAX_VISIBLE))
const overflowSections = computed(() => props.sections.slice(MAX_VISIBLE))

const activeOverflow = computed(() => overflowSections.value.find((s) => s.id === props.active) ?? null)

function updateProgress() {
  const doc = document.documentElement
  const total = doc.scrollHeight - window.innerHeight
  scrollProgress.value = total > 0 ? Math.min(100, Math.max(0, (window.scrollY / total) * 100)) : 0
}

onMounted(() => {
  canNativeShare.value = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
  updateProgress()
  window.addEventListener('scroll', updateProgress, { passive: true })
  window.addEventListener('resize', updateProgress, { passive: true })
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', updateProgress)
  window.removeEventListener('resize', updateProgress)
})

function cleanShareUrl() {
  const u = new URL(window.location.href)
  u.hash = ''
  return u.toString()
}

function shareMessage() {
  const url = cleanShareUrl()
  return `${title.value} — ${brand.value.name}\n${url}`
}

async function copyLink(close?: () => void) {
  const url = cleanShareUrl()
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url)
    } else {
      const ta = document.createElement('textarea')
      ta.value = url
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.append(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    copied.value = true
    setTimeout(() => (copied.value = false), 2200)
    close?.()
  } catch {
    /* clipboard blocked */
  }
}

function shareWhatsapp(close: () => void) {
  const href = `https://wa.me/?text=${encodeURIComponent(shareMessage())}`
  window.open(href, '_blank', 'noopener,noreferrer')
  close()
}

function shareEmail(close: () => void) {
  const subject = `${title.value} · ${brand.value.name}`
  const body = `${title.value}\n\n${it.value.coverNote ? `${it.value.coverNote}\n\n` : ''}${cleanShareUrl()}`
  window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
  close()
}

async function shareNative(close: () => void) {
  try {
    await navigator.share({
      title: `${title.value} · ${brand.value.name}`,
      text: it.value.coverNote || title.value,
      url: cleanShareUrl(),
    })
  } catch {
    /* user dismissed the share sheet */
  } finally {
    close()
  }
}
</script>

<template>
  <nav class="topbar" aria-label="Itinerary">
    <div class="container topbar__inner">
      <a href="#top" class="brand">
        <img
          v-if="it.logo && !logoFailed"
          :src="it.logo"
          :alt="brand.name"
          class="brand__logo"
          @error="logoFailed = true"
        />
        <span v-else class="brand__mark">{{ brand.initials }}</span>
        <span class="brand__name d-none d-sm-block">{{ brand.name }}</span>
      </a>

      <div class="links">
        <a
          v-for="s in primarySections"
          :key="s.id"
          :href="`#${s.id}`"
          :class="{ active: active === s.id }"
          :aria-current="active === s.id ? 'true' : undefined"
        >
          {{ s.label }}
        </a>

        <PopMenu v-if="overflowSections.length" align="end">
          <template #trigger="{ toggle, open }">
            <button
              type="button"
              class="links__more"
              :class="{ active: Boolean(activeOverflow), open }"
              :aria-expanded="open"
              aria-haspopup="menu"
              @click="toggle"
            >
              <span>{{ activeOverflow ? activeOverflow.label : t('nav.more') }}</span>
              <AppIcon name="chevronDown" />
            </button>
          </template>
          <template #default="{ close }">
            <div class="links__menu">
              <a
                v-for="s in overflowSections"
                :key="s.id"
                :href="`#${s.id}`"
                class="links__menu-item"
                :class="{ active: active === s.id }"
                role="menuitem"
                @click="close"
              >
                {{ s.label }}
              </a>
            </div>
          </template>
        </PopMenu>
      </div>

      <div class="actions">
        <PopMenu align="end">
          <template #trigger="{ toggle, open }">
            <button
              type="button"
              class="chip-btn"
              aria-haspopup="menu"
              :aria-expanded="open"
              :aria-label="t('actions.share')"
              @click="toggle"
            >
              <AppIcon name="share" />
              <span class="d-none d-xl-inline">{{ t('actions.share') }}</span>
            </button>
          </template>
          <template #default="{ close }">
            <button type="button" class="pop__item pop__item--share" role="menuitem" @click="copyLink(close)">
              <span class="pop__item-lead"><AppIcon name="link" /> {{ copied ? t('actions.copied') : t('actions.copyLink') }}</span>
              <AppIcon v-if="copied" name="check" />
            </button>
            <button type="button" class="pop__item pop__item--share" role="menuitem" @click="shareWhatsapp(close)">
              <span class="pop__item-lead"><AppIcon name="messageCircle" /> {{ t('actions.shareWhatsapp') }}</span>
            </button>
            <button type="button" class="pop__item pop__item--share" role="menuitem" @click="shareEmail(close)">
              <span class="pop__item-lead"><AppIcon name="mail" /> {{ t('actions.shareEmail') }}</span>
            </button>
            <button
              v-if="canNativeShare"
              type="button"
              class="pop__item pop__item--share"
              role="menuitem"
              @click="shareNative(close)"
            >
              <span class="pop__item-lead"><AppIcon name="share" /> {{ t('actions.shareNative') }}</span>
            </button>
          </template>
        </PopMenu>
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
