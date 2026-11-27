<script setup lang="ts">
import type { Itinerary, RouteStop } from '#shared/schemas/itinerary'

const props = defineProps<{ itinerary: Itinerary }>()
const { it, t, groups, rangeLabel } = useItineraryView(() => props.itinerary)

const mappedStops = computed(() =>
  props.itinerary.routeStops.filter((s) => s.lat != null && s.lng != null),
)
const hasMap = computed(() => mappedStops.value.length >= 2)
const activeStopIndex = ref<number | null>(null)

function destinationForStop(stop: RouteStop) {
  if (stop.fromDay == null) return ''
  const to = stop.toDay ?? stop.fromDay
  const dests = new Set<string>()
  for (const d of it.value.days) {
    if (d.number >= stop.fromDay && d.number <= to && d.destination) {
      if (d.destination.toLowerCase() !== stop.name.toLowerCase()) dests.add(d.destination)
    }
  }
  return Array.from(dests).slice(0, 2).join(' · ')
}
</script>

<template>
  <div class="container">
    <header class="section-head section-head--split" data-reveal>
      <div>
        <span class="kicker">{{ t('overview.kicker') }}</span>
        <h2 class="section-title">{{ t('overview.title') }}</h2>
      </div>
      <p v-if="groups.length" class="section-sub">
        {{ t('overview.regionsSummary', { regions: groups.length, days: it.durationDays }) }}
      </p>
    </header>

    <div v-if="hasMap" class="route-layout" data-reveal style="--delay: 80ms">
      <aside class="route-card">
        <div class="route-card__head">
          <strong><AppIcon name="compass" /> {{ t('pdf.route') }}</strong>
          <span>{{ t('overview.stopsCount', { n: mappedStops.length }) }}</span>
        </div>

        <ol class="route-list">
          <li v-for="(stop, i) in mappedStops" :key="`${stop.name}-${i}`" class="route-list__item">
            <button
              type="button"
              class="route-list__btn"
              :class="{ active: activeStopIndex === i }"
              @click="activeStopIndex = i"
            >
              <span class="route-list__dot">{{ String(i + 1).padStart(2, '0') }}</span>
              <span class="route-list__info">
                <h3>{{ stop.name }}</h3>
                <div v-if="stop.fromDay != null && stop.toDay != null" class="route-list__days">
                  {{ rangeLabel(stop.fromDay, stop.toDay) }}
                </div>
                <div v-if="destinationForStop(stop)" class="route-list__stay">
                  <AppIcon name="pin" /> {{ destinationForStop(stop) }}
                </div>
              </span>
            </button>
          </li>
        </ol>
      </aside>

      <RouteMap
        :stops="props.itinerary.routeStops"
        :active-index="activeStopIndex"
        :range-label="rangeLabel"
        @select="(idx) => (activeStopIndex = idx)"
      />
    </div>

    <ol v-else-if="groups.length" class="route list-unstyled" :style="{ '--n': groups.length }">
      <li v-for="(g, i) in groups" :key="`${g.key}-${i}`" class="route__stop">
        <div class="route__dot">{{ i + 1 }}</div>
        <h3 class="route__name">{{ g.name }}</h3>
        <div class="route__days">{{ rangeLabel(g.from, g.to) }}</div>
      </li>
    </ol>
  </div>
</template>
