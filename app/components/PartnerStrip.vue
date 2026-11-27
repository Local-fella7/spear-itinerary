<script setup lang="ts">
import type { Itinerary } from '#shared/schemas/itinerary'

const props = defineProps<{ itinerary: Itinerary }>()
const { it, t } = useItineraryView(() => props.itinerary)

const failed = ref<Record<string, boolean>>({})
const visiblePartners = computed(() => it.value.partners.filter((p) => !failed.value[p.name]))
</script>

<template>
  <section v-if="visiblePartners.length" class="partners-band" aria-label="Partners">
    <div class="container">
      <p class="partners-band__label">{{ t('partners.title') }}</p>
      <ul class="partners-band__list list-unstyled">
        <li v-for="p in visiblePartners" :key="p.name" class="partners-band__item">
          <img
            :src="p.logo"
            :alt="p.name"
            :title="p.name"
            loading="lazy"
            decoding="async"
            @error="failed[p.name] = true"
          />
        </li>
      </ul>
    </div>
  </section>
</template>
