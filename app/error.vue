<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
const { t } = useLocale()
const is404 = computed(() => props.error.statusCode === 404)
</script>

<template>
  <div class="landing">
    <div class="landing__card text-center">
      <span class="kicker justify-content-center">{{ props.error.statusCode }}</span>
      <h1>{{ is404 ? 'Itinerary not found' : t('error.title') }}</h1>
      <p>{{ is404 ? 'Check the agent code and the itinerary number.' : t('error.body') }}</p>
      <button type="button" class="btn btn-gold btn-lg mt-3" @click="clearError({ redirect: '/' })">
        {{ t('landing.title') }}
      </button>
    </div>
  </div>
</template>
