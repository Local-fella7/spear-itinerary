<script setup lang="ts">
import { AgentSchema, ItineraryIdSchema } from '#shared/schemas/itinerary'

const { t } = useLocale()
const agent = ref('WARRIORS')
const id = ref('13107200')
const problem = ref('')

useSeoMeta({ title: 'Itinerary Studio' })

function open() {
  const a = AgentSchema.safeParse(agent.value.trim())
  const i = ItineraryIdSchema.safeParse(id.value.trim())
  if (!a.success) {
    problem.value = a.error.issues[0]?.message ?? 'Invalid agent code'
    return
  }
  if (!i.success) {
    problem.value = i.error.issues[0]?.message ?? 'Invalid itinerary id'
    return
  }
  problem.value = ''
  navigateTo(`/itinerary/${a.data.toUpperCase()}/${i.data}`)
}
</script>

<template>
  <main class="landing">
    <form class="landing__card" novalidate @submit.prevent="open">
      <span class="kicker" style="color: var(--violet-soft)">Itinerary Studio</span>
      <h1>{{ t('landing.title') }}</h1>
      <p>{{ t('landing.subtitle') }}</p>

      <div class="row g-3 mt-1">
        <div class="col-sm-6">
          <label class="form-label" for="agent">{{ t('landing.agent') }}</label>
          <input id="agent" v-model="agent" class="form-control" autocomplete="off" spellcheck="false" />
        </div>
        <div class="col-sm-6">
          <label class="form-label" for="itin-id">{{ t('landing.id') }}</label>
          <input id="itin-id" v-model="id" class="form-control" inputmode="numeric" autocomplete="off" />
        </div>
      </div>

      <p v-if="problem" class="mt-3 mb-0" style="color: #ffb89c" role="alert">{{ problem }}</p>

      <div class="d-flex flex-wrap gap-2 mt-4">
        <button type="submit" class="btn btn-gold btn-lg">{{ t('landing.open') }} <AppIcon name="arrowRight" /></button>
        <NuxtLink to="/itinerary/WARRIORS/13107200" class="btn btn-ghost-light btn-lg">
          {{ t('landing.sample') }}
        </NuxtLink>
      </div>
    </form>
  </main>
</template>
