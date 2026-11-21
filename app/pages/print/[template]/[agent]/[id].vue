<script setup lang="ts">
import { AgentSchema, ItineraryIdSchema, TEMPLATES, TemplateSchema, type Itinerary } from '#shared/schemas/itinerary'

definePageMeta({ layout: 'print' })

const route = useRoute()
const template = TemplateSchema.safeParse(route.params.template)
const agent = AgentSchema.safeParse(route.params.agent)
const id = ItineraryIdSchema.safeParse(route.params.id)
if (!template.success || !agent.success || !id.success) {
  throw createError({ statusCode: 404, statusMessage: 'Not found', fatal: true })
}

const { lang, t } = useLocale()
const { data, error } = await useFetch<Itinerary>(`/api/itinerary/${agent.data}/${id.data}`, { query: { lang } })
if (error.value || !data.value) {
  throw createError({ statusCode: error.value?.statusCode ?? 502, statusMessage: 'Could not load itinerary', fatal: true })
}

// Only the requested template is loaded, so each one can ship its own @page rules
const components = {
  heritage: defineAsyncComponent(() => import('~/components/pdf/PdfHeritage.vue')),
  savanna: defineAsyncComponent(() => import('~/components/pdf/PdfSavanna.vue')),
  brief: defineAsyncComponent(() => import('~/components/pdf/PdfBrief.vue')),
}

const query = computed(() => (lang.value === 'en' ? '' : `?lang=${lang.value}`))
const printNow = () => window.print()

useHead({
  title: () => `Itinerary ${agent.data.toUpperCase()}-${id.data} · ${template.data}`,
  htmlAttrs: { lang: () => data.value?.lang ?? 'en' },
  meta: [{ name: 'robots', content: 'noindex' }],
})

// Child components (e.g. PdfRouteMap) register async readiness work here
const pendingTasks: Promise<void>[] = []
provide('pdfPrintReady', (task: Promise<void>) => {
  pendingTasks.push(task)
})

let finalized = false
async function finalizePrintReadiness() {
  if (finalized) return
  finalized = true
  try {
    await nextTick()
    await document.fonts?.ready
    await Promise.all(
      Array.from(document.images).map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise<void>((resolve) => {
              img.addEventListener('load', () => resolve(), { once: true })
              img.addEventListener('error', () => resolve(), { once: true })
            }),
      ),
    )
    if (pendingTasks.length) {
      await Promise.race([
        Promise.allSettled(pendingTasks),
        new Promise<void>((resolve) => setTimeout(resolve, 6500)),
      ])
    }
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  } finally {
    document.documentElement.dataset.ready = 'true'
  }
}

// Safety fallback in case the async component mount hook takes longer than expected
onMounted(() => {
  setTimeout(() => {
    if (!finalized) finalizePrintReadiness()
  }, 1500)
})
</script>

<template>
  <div>
    <div class="print-toolbar">
      <strong>PDF preview</strong>
      <a
        v-for="tpl in TEMPLATES"
        :key="tpl"
        :href="`/print/${tpl}/${agent.data}/${id.data}${query}`"
        :class="{ on: tpl === template.data }"
      >
        {{ t(`tpl.${tpl}`) }}
      </a>
      <button type="button" class="btn btn-gold btn-sm" @click="printNow">
        <AppIcon name="printer" /> {{ t('actions.printNow') }}
      </button>
    </div>
    <component
      :is="components[template.data]"
      v-if="data"
      :itinerary="data"
      @vue:mounted="finalizePrintReadiness"
    />
  </div>
</template>
