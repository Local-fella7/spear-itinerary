<script setup lang="ts">
import type { Itinerary } from '#shared/schemas/itinerary'

const props = defineProps<{ itinerary: Itinerary }>()
const { it, t, groups, rangeLabel } = useItineraryView(() => props.itinerary)

const mappedStops = computed(() =>
  props.itinerary.routeStops.filter((s) => s.lat != null && s.lng != null),
)
const hasMap = computed(() => mappedStops.value.length >= 2)
const activeStopIndex = ref<number | null>(null)

function stayForGroup(from: number, to: number) {
  const stays = new Set<string>()
  for (const d of it.value.days) {
    if (d.number >= from && d.number <= to && d.stay) stays.add(d.stay)
  }
  return Array.from(stays).slice(0, 2).join(' · ')
}

function selectGroup(groupName: string, index: number) {
  const match = mappedStops.value.findIndex((s) => s.name.toLowerCase() === groupName.toLowerCase())
  activeStopIndex.value = match >= 0 ? match : Math.min(index, mappedStops.value.length - 1)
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
          <span>{{ t('overview.stopsCount', { n: groups.length || mappedStops.length }) }}</span>
        </div>

        <ol v-if="groups.length" class="route-list">
          <li v-for="(g, i) in groups" :key="`${g.key}-${i}`" class="route-list__item">
            <button
              type="button"
              class="route-list__btn"
              :class="{ active: activeStopIndex === i }"
              @click="selectGroup(g.name, i)"
            >
              <span class="route-list__dot">{{ String(i + 1).padStart(2, '0') }}</span>
              <span class="route-list__info">
                <h3>{{ g.name }}</h3>
                <div class="route-list__days">{{ rangeLabel(g.from, g.to) }}</div>
                <div v-if="stayForGroup(g.from, g.to)" class="route-list__stay">
                  <AppIcon name="bed" /> {{ stayForGroup(g.from, g.to) }}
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
