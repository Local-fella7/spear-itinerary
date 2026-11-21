<script setup lang="ts">
const props = defineProps<{ src?: string | null; alt?: string; eager?: boolean }>()

const route = useRoute()
const failed = ref(false)
watch(
  () => props.src,
  () => (failed.value = false),
)

// Print pages are rendered by headless Chrome which never scrolls, so lazy images would never load there.
const eagerLoad = computed(() => props.eager ?? route.path.startsWith('/print'))
</script>

<template>
  <img
    v-if="src && !failed"
    :src="src"
    :alt="alt ?? ''"
    :loading="eagerLoad ? 'eager' : 'lazy'"
    decoding="async"
    @error="failed = true"
  />
  <div v-else class="img-fallback" role="img" :aria-label="alt ?? ''" />
</template>
