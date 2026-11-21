<script setup lang="ts">
import { TEMPLATES, type TemplateId } from '#shared/schemas/itinerary'

const props = withDefaults(
  defineProps<{
    agent: string
    id: string
    variant?: 'light' | 'dark'
    compact?: boolean
    align?: 'start' | 'end'
  }>(),
  { variant: 'dark', compact: false, align: 'end' },
)

const { lang, t } = useLocale()
const busy = ref<TemplateId | null>(null)
const error = ref('')

const previewHref = (tpl: TemplateId) =>
  `/print/${tpl}/${props.agent}/${props.id}${lang.value === 'en' ? '' : `?lang=${lang.value}`}`

async function download(tpl: TemplateId) {
  busy.value = tpl
  error.value = ''
  try {
    const blob = await $fetch<Blob>(`/api/pdf/${props.agent}/${props.id}`, {
      query: { template: tpl, lang: lang.value },
      responseType: 'blob',
    })
    const href = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = href
    a.download = `itinerary-${props.id}-${tpl}-${lang.value}.pdf`
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(href), 10_000)
  } catch {
    error.value = t.value('actions.pdfFailed')
  } finally {
    busy.value = null
  }
}
</script>

<template>
  <PopMenu :align="align">
    <template #trigger="{ toggle, open }">
      <button
        v-if="variant === 'light'"
        type="button"
        class="btn btn-ghost-light btn-lg"
        aria-haspopup="menu"
        :aria-expanded="open"
        @click="toggle"
      >
        <AppIcon name="download" /> {{ t('actions.export') }}
      </button>
      <button
        v-else
        type="button"
        class="chip-btn"
        aria-haspopup="menu"
        :aria-expanded="open"
        :aria-label="t('actions.export')"
        @click="toggle"
      >
        <AppIcon name="download" />
        <span v-if="!compact" class="d-none d-md-inline">{{ t('actions.export') }}</span>
      </button>
    </template>

    <div class="export-row" v-for="tpl in TEMPLATES" :key="tpl">
      <div class="export-row__text">
        <strong>{{ t(`tpl.${tpl}`) }}</strong>
        <small>{{ t(`tpl.${tpl}.desc`) }}</small>
      </div>
      <div class="export-row__btns">
        <a
          class="icon-btn"
          :href="previewHref(tpl)"
          target="_blank"
          rel="noopener"
          :title="t('actions.preview')"
          :aria-label="`${t('actions.preview')}: ${t(`tpl.${tpl}`)}`"
        >
          <AppIcon name="eye" />
        </a>
        <button
          type="button"
          class="icon-btn"
          :disabled="busy !== null"
          :title="busy === tpl ? t('actions.preparing') : t('actions.downloadPdf')"
          :aria-label="`${t('actions.downloadPdf')}: ${t(`tpl.${tpl}`)}`"
          @click="download(tpl)"
        >
          <span v-if="busy === tpl" class="spinner" />
          <AppIcon v-else name="download" />
        </button>
      </div>
    </div>
    <p v-if="error" class="export-error" role="alert">{{ error }}</p>
  </PopMenu>
</template>
