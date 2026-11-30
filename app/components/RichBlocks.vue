<script setup lang="ts">
import type { PolicyBlock } from '#shared/schemas/itinerary'

/**
 * Reusable renderer for structured rich-text blocks (headings, bullet lists,
 * and lead-in paragraphs) shared across TermsPanel, TravelNotes, and all PDF templates.
 */
withDefaults(
  defineProps<{
    blocks: PolicyBlock[]
    headingTag?: 'h3' | 'h4'
    headingClass?: string
    listClass?: string
    paragraphClass?: string
    /** Show a check icon before each bullet item (used in TravelNotes). */
    checkIcon?: boolean
  }>(),
  {
    headingTag: 'h4',
    headingClass: '',
    listClass: '',
    paragraphClass: '',
    checkIcon: false,
  },
)
</script>

<template>
  <template v-for="(b, i) in blocks" :key="i">
    <component :is="headingTag" v-if="b.type === 'heading'" :class="headingClass || undefined">
      {{ b.text }}
    </component>
    <ul v-else-if="b.type === 'list'" :class="listClass || undefined">
      <li v-for="(item, j) in b.items" :key="j">
        <AppIcon v-if="checkIcon" name="check" />
        <span v-if="checkIcon">{{ item }}</span>
        <template v-else>{{ item }}</template>
      </li>
    </ul>
    <p v-else :class="paragraphClass || undefined">
      <strong v-if="b.lead">{{ b.lead }}: </strong>{{ b.text }}
    </p>
  </template>
</template>
