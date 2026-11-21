<script setup lang="ts">
import type { Itinerary } from '#shared/schemas/itinerary'

const props = defineProps<{ itinerary: Itinerary }>()
const { it, t, title, heroImage, stats, fmtDate } = useItineraryView(() => props.itinerary)

const arrival = computed(() => fmtDate(it.value.booking.arrivalDate))
const departure = computed(() => fmtDate(it.value.booking.departureDate))
const dateSummary = computed(() => {
  if (arrival.value && departure.value) return `${arrival.value} – ${departure.value}`
  return arrival.value || departure.value || ''
})
</script>

<template>
  <div id="top" class="hero-wrap">
    <header class="hero">
      <div class="hero__bg">
        <SafeImg :src="heroImage" :alt="title" eager />
      </div>

      <div class="container hero__inner">
        <h1 class="hero__title">{{ title }}</h1>
        <p v-if="it.coverNote" class="hero__lead">{{ it.coverNote }}</p>

        <div v-if="it.booking.name || dateSummary" class="hero__meta">
          <span v-if="it.booking.name"><AppIcon name="users" /> {{ it.booking.name }}</span>
          <span v-if="it.booking.name && dateSummary" class="hero__dot" aria-hidden="true" />
          <span v-if="dateSummary"><AppIcon name="calendar" /> {{ dateSummary }}</span>
        </div>

        <div class="hero__actions">
          <a href="#journey" class="btn btn-violet btn-lg">
            {{ t('hero.cta') }} <AppIcon name="arrowRight" />
          </a>
          <ExportMenu :agent="it.agent" :id="it.id" variant="light" align="start" />
        </div>
      </div>

      <div class="container hero-stats-wrap">
        <dl class="hero-stats-bar" aria-label="Trip highlights">
          <div v-for="s in stats" :key="s.label" class="hero-stats-bar__item">
            <div class="hero-stats-bar__icon" aria-hidden="true">
              <AppIcon :name="s.icon as 'calendar'" />
            </div>
            <div class="hero-stats-bar__text">
              <dd>{{ s.value }}</dd>
              <dt>{{ s.label }}</dt>
            </div>
          </div>
        </dl>
      </div>
    </header>
  </div>
</template>
