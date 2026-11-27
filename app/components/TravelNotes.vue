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
          <template v-for="(b, i) in note.blocks" :key="i">
            <h3 v-if="b.type === 'heading'" class="note-card__h">{{ b.text }}</h3>
            <ul v-else-if="b.type === 'list'" class="note-card__list">
              <li v-for="(item, j) in b.items" :key="j">
                <AppIcon name="check" />
                <span>{{ item }}</span>
              </li>
            </ul>
            <p v-else class="note-card__p">
              <strong v-if="b.lead">{{ b.lead }}: </strong>{{ b.text }}
            </p>
          </template>
        </div>
      </details>
    </div>
  </div>
</template>
