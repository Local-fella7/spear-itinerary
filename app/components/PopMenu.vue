<script setup lang="ts">
withDefaults(defineProps<{ align?: 'start' | 'end' }>(), { align: 'end' })

const open = ref(false)
const root = ref<HTMLElement>()
const toggle = () => (open.value = !open.value)
const close = () => (open.value = false)

function onDocClick(e: MouseEvent) {
  if (root.value && !root.value.contains(e.target as Node)) close()
}
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') close()
}
onMounted(() => {
  document.addEventListener('click', onDocClick)
  document.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick)
  document.removeEventListener('keydown', onKey)
})
defineExpose({ close })
</script>

<template>
  <div ref="root" class="pop">
    <slot name="trigger" :toggle="toggle" :open="open" />
    <Transition name="pop">
      <div v-if="open" class="pop__panel" :class="`pop__panel--${align}`" role="menu">
        <slot :close="close" />
      </div>
    </Transition>
  </div>
</template>
