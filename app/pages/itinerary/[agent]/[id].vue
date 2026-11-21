<script setup lang="ts">
import { AgentSchema, ItineraryIdSchema, type Itinerary } from '#shared/schemas/itinerary'

const route = useRoute()
const agent = AgentSchema.safeParse(route.params.agent)
const id = ItineraryIdSchema.safeParse(route.params.id)
if (!agent.success || !id.success) {
  throw createError({ statusCode: 404, statusMessage: 'Itinerary not found', fatal: true })
}

const { lang, t } = useLocale()

// Re-fetches automatically whenever ?lang= changes
const { data, status, error, refresh } = await useFetch<Itinerary>(`/api/itinerary/${agent.data}/${id.data}`, {
  query: { lang },
})

if (error.value && error.value.statusCode === 404) {
  throw createError({ statusCode: 404, statusMessage: 'Itinerary not found', fatal: true })
}
</script>

<template>
  <ItineraryWeb v-if="data" :itinerary="data" :pending="status === 'pending'" />
  <div v-else class="landing">
    <div class="landing__card text-center">
      <h1>{{ t('error.title') }}</h1>
      <p>{{ t('error.body') }}</p>
      <button type="button" class="btn btn-gold btn-lg mt-3" @click="refresh()">{{ t('error.retry') }}</button>
    </div>
  </div>
</template>
