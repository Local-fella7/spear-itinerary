<script setup lang="ts">
import type { Itinerary } from '#shared/schemas/itinerary'

const props = defineProps<{ itinerary: Itinerary }>()
const { it, t, brand, bookingRows, paymentSteps, cancellationSteps } = useItineraryView(() => props.itinerary)

const logoFailed = ref(false)
watch(() => it.value.logo, () => (logoFailed.value = false))

// Exclude Name & Reference from the grid since they sit prominently in the top dossier masthead
const detailRows = computed(() => {
  const refLabel = t.value('booking.reference')
  const nameLabel = t.value('booking.name')
  return bookingRows.value.filter((r) => r.label !== refLabel && r.label !== nameLabel)
})

const hasRightCol = computed(() => paymentSteps.value.length > 0 || cancellationSteps.value.length > 0)
</script>

<template>
  <div class="container">
    <header class="section-head" data-reveal>
      <span class="kicker">{{ t('booking.kicker') }}</span>
      <h2 class="section-title">{{ t('booking.title') }}</h2>
    </header>

    <div class="dossier-card" data-reveal style="--delay: 80ms">
      <!-- Top Masthead Strip -->
      <header class="dossier-card__head">
        <div class="dossier-card__identity">
          <img
            v-if="it.logo && !logoFailed"
            :src="it.logo"
            :alt="brand.name"
            class="dossier-card__logo"
            @error="logoFailed = true"
          />
          <span v-else class="dossier-card__mark">{{ brand.initials }}</span>
          <div>
            <small>{{ brand.name }}</small>
            <strong>{{ it.booking.name || t('booking.title') }}</strong>
          </div>
        </div>
      </header>

      <!-- Balanced 2-Column Body (collapses cleanly to single column if one side is empty) -->
      <div
        v-if="detailRows.length || hasRightCol"
        class="dossier-card__body"
        :class="{ 'dossier-card__body--single': !(detailRows.length && hasRightCol) }"
      >
        <!-- Left: Structured Booking Details Grid -->
        <div v-if="detailRows.length" class="dossier-card__col">
          <p class="dossier-card__subhead">{{ t('booking.kicker') }}</p>
          <dl class="dossier-facts">
            <div v-for="r in detailRows" :key="r.label" class="dossier-facts__tile">
              <dt>{{ r.label }}</dt>
              <dd>{{ r.value }}</dd>
            </div>
          </dl>
        </div>

        <!-- Right: Payment & Cancellation Schedules -->
        <div v-if="hasRightCol" class="dossier-card__col dossier-card__col--pay">
          <template v-if="paymentSteps.length">
            <p class="dossier-card__subhead">{{ t('payment.title') }}</p>

            <div class="pay-bar" aria-hidden="true">
              <span v-for="(s, i) in paymentSteps" :key="i" :style="{ width: `${s.percentage}%` }" />
            </div>

            <div class="dossier-pay">
              <div v-for="(s, i) in paymentSteps" :key="i" class="dossier-pay__step">
                <div class="dossier-pay__pct">{{ s.percentage }}<small>%</small></div>
                <div class="dossier-pay__meta">
                  <span class="dossier-pay__idx">{{ t('payment.step', { n: String(i + 1).padStart(2, '0') }) }}</span>
                  <strong>{{ s.label }}</strong>
                  <small>{{ t('payment.ofTotal') }}</small>
                </div>
              </div>
            </div>
          </template>

          <div v-if="cancellationSteps.length" class="dossier-cancel" :class="{ 'dossier-cancel--spaced': paymentSteps.length }">
            <p class="dossier-card__subhead">{{ t('cancellation.title') }}</p>
            <div class="dossier-pay">
              <div v-for="(c, i) in cancellationSteps" :key="i" class="dossier-pay__step dossier-pay__step--cancel">
                <div class="dossier-pay__pct">{{ c.percentage }}<small>%</small></div>
                <div class="dossier-pay__meta">
                  <strong>{{ c.label }}</strong>
                  <small>{{ t('cancellation.fee') }}</small>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
