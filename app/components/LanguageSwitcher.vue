<script setup lang="ts">
import { LANG_NAMES } from '#shared/i18n/messages'
import { LANGS, type Lang } from '#shared/schemas/itinerary'

const { lang, t } = useLocale()
const route = useRoute()
const router = useRouter()

function choose(next: Lang, close: () => void) {
  // English is the default, so keep the URL clean for it
  router.replace({ query: { ...route.query, lang: next === 'en' ? undefined : next } })
  close()
}
</script>

<template>
  <PopMenu align="end">
    <template #trigger="{ toggle, open }">
      <button
        type="button"
        class="chip-btn"
        aria-haspopup="menu"
        :aria-expanded="open"
        :aria-label="t('actions.language')"
        @click="toggle"
      >
        <AppIcon name="globe" />
        <span class="d-none d-sm-inline">{{ LANG_NAMES[lang] }}</span>
        <AppIcon name="chevronDown" />
      </button>
    </template>
    <template #default="{ close }">
      <button
        v-for="l in LANGS"
        :key="l"
        type="button"
        role="menuitemradio"
        :aria-checked="l === lang"
        class="pop__item"
        :class="{ active: l === lang }"
        @click="choose(l, close)"
      >
        {{ LANG_NAMES[l] }}
        <AppIcon v-if="l === lang" name="check" />
      </button>
    </template>
  </PopMenu>
</template>
