<script setup lang="ts">
import type { Itinerary } from '#shared/schemas/itinerary'

const props = defineProps<{ itinerary: Itinerary }>()
const { it, t } = useItineraryView(() => props.itinerary)
</script>

<template>
  <div class="container">
    <header class="section-head" data-reveal>
      <span class="kicker">{{ t('notes.kicker') }}</span>
      <h2 class="section-title">{{ t('notes.title') }}</h2>
    </header>

    <div class="notes-stack">
      <details
        v-for="(note, idx) in it.notes"
        :key="note.title"
        class="note-card"
        :open="idx === 0"
        data-reveal
        :style="{ '--delay': `${idx * 70}ms` }"
      >
        <summary class="note-card__summary">
          <span class="note-card__title">
            <AppIcon name="clipboard" />
            <span>{{ note.title }}</span>
          </span>
          <AppIcon name="chevronDown" />
        </summary>

        <div class="note-card__body">
          <RichBlocks
            :blocks="note.blocks"
            heading-tag="h3"
            heading-class="note-card__h"
            list-class="note-card__list"
            paragraph-class="note-card__p"
            check-icon
          />
        </div>
      </details>
    </div>
  </div>
</template>
