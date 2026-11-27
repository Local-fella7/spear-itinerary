<script setup lang="ts">
import type { Itinerary } from '#shared/schemas/itinerary'

const props = defineProps<{ itinerary: Itinerary; pending?: boolean }>()
const { it, t, brand, title, heroImage } = useItineraryView(() => props.itinerary)

const hasPricingSection = computed(
  () =>
    Boolean(it.value.pricing) ||
    it.value.variations.length > 0 ||
    it.value.includes.length > 0 ||
    it.value.excludes.length > 0,
)
const hasTermsSection = computed(
  () => it.value.policies.terms.length > 0 || it.value.policies.refund.length > 0,
)

const sections = computed(() => {
  const list: { id: string; label: string }[] = [
    { id: 'overview', label: t.value('nav.overview') },
    { id: 'journey', label: t.value('nav.journey') },
  ]
  if (it.value.destinations.length) list.push({ id: 'destinations', label: t.value('nav.destinations') })
  if (it.value.experiences.length) list.push({ id: 'experiences', label: t.value('nav.experiences') })
  if (it.value.vehicles.length) list.push({ id: 'vehicles', label: t.value('nav.vehicles') })
  if (hasPricingSection.value) list.push({ id: 'pricing', label: t.value('nav.pricing') })
  if (it.value.notes.length) list.push({ id: 'notes', label: t.value('nav.notes') })
  list.push({ id: 'booking', label: t.value('nav.booking') })
  if (hasTermsSection.value) list.push({ id: 'terms', label: t.value('nav.terms') })
  return list
})

/** Alternate section--sand strictly across visible sections so two identical bands never touch. */
const isSand = (id: string) => sections.value.findIndex((s) => s.id === id) % 2 === 1

// Scroll-spy for the top bar + subtle one-shot scroll reveals
const active = ref('')
const motionReady = ref(false)
let observer: IntersectionObserver | null = null
let revealObserver: IntersectionObserver | null = null

function bindObservers() {
  observer?.disconnect()
  observer = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) active.value = e.target.id === 'top' ? '' : e.target.id
      }
    },
    { rootMargin: '-45% 0px -50% 0px' },
  )
  const topEl = document.getElementById('top')
  if (topEl) observer.observe(topEl)
  sections.value.forEach((s) => {
    const el = document.getElementById(s.id)
    if (el) observer!.observe(el)
  })
}

function observeReveals() {
  revealObserver?.disconnect()
  const targets = document.querySelectorAll<HTMLElement>('[data-reveal]:not(.is-visible)')
  if (!targets.length) return
  revealObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible')
          revealObserver?.unobserve(entry.target)
        }
      }
    },
    { threshold: 0.08, rootMargin: '0px 0px -40px 0px' },
  )
  targets.forEach((el) => revealObserver!.observe(el))
}

onMounted(() => {
  bindObservers()
  motionReady.value = true
  nextTick(observeReveals)
})
watch(sections, () => nextTick(bindObservers))
watch(
  () => props.itinerary,
  () => nextTick(observeReveals),
)
onBeforeUnmount(() => {
  observer?.disconnect()
  revealObserver?.disconnect()
})

useSeoMeta({
  title: () => `${title.value} · ${brand.value.name}`,
  description: () => it.value.coverNote,
  ogType: 'website',
  ogTitle: () => `${title.value} · ${brand.value.name}`,
  ogDescription: () => it.value.coverNote,
  ogImage: () => heroImage.value ?? undefined,
  twitterCard: 'summary_large_image',
  twitterTitle: () => `${title.value} · ${brand.value.name}`,
  twitterDescription: () => it.value.coverNote,
  twitterImage: () => heroImage.value ?? undefined,
})
useHead({ htmlAttrs: { lang: () => it.value.lang } })
</script>

<template>
  <div class="itin" :class="{ 'motion-ready': motionReady }">
    <ItineraryNav :itinerary="itinerary" :sections="sections" :active="active" />

    <div v-if="itinerary.translation === 'unavailable'" class="notice" role="status">
      {{ t('notice.translationUnavailable') }}
    </div>

    <ItineraryHero :itinerary="itinerary" />

    <section id="overview" class="section" :class="{ 'section--sand': isSand('overview') }">
      <RouteOverview :itinerary="itinerary" />
    </section>

    <section id="journey" class="section" :class="{ 'section--sand': isSand('journey') }">
      <DayTimeline :itinerary="itinerary" />
    </section>

    <section v-if="itinerary.destinations.length" id="destinations" class="section" :class="{ 'section--sand': isSand('destinations') }">
      <DestinationShowcase :itinerary="itinerary" />
    </section>

    <section v-if="itinerary.experiences.length" id="experiences" class="section" :class="{ 'section--sand': isSand('experiences') }">
      <ExperienceGrid :itinerary="itinerary" />
    </section>

    <section v-if="itinerary.vehicles.length" id="vehicles" class="section" :class="{ 'section--sand': isSand('vehicles') }">
      <VehicleShowcase :itinerary="itinerary" />
    </section>

    <section v-if="hasPricingSection" id="pricing" class="section" :class="{ 'section--sand': isSand('pricing') }">
      <PricingPanel :itinerary="itinerary" />
    </section>

    <section v-if="itinerary.notes.length" id="notes" class="section" :class="{ 'section--sand': isSand('notes') }">
      <TravelNotes :itinerary="itinerary" />
    </section>

    <section id="booking" class="section" :class="{ 'section--sand': isSand('booking') }">
      <BookingPanel :itinerary="itinerary" />
    </section>

    <section v-if="hasTermsSection" id="terms" class="section" :class="{ 'section--sand': isSand('terms') }">
      <TermsPanel :itinerary="itinerary" />
    </section>

    <PartnerStrip v-if="itinerary.partners.length" :itinerary="itinerary" />

    <footer class="site-footer">
      <div class="container d-flex flex-wrap justify-content-between gap-3">
        <strong>{{ brand.name }}</strong>
        <span>{{ t('footer.rights', { year: new Date().getFullYear(), brand: brand.name }) }}</span>
      </div>
    </footer>

    <div v-if="pending" class="loading-veil" aria-live="polite"><span class="spinner" /></div>
    <ImageLightbox />
  </div>
</template>
