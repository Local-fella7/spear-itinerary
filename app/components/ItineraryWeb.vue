<script setup lang="ts">
import type { Itinerary } from '#shared/schemas/itinerary'

const props = defineProps<{ itinerary: Itinerary; pending?: boolean }>()
const { it, t, brand, title } = useItineraryView(() => props.itinerary)

const sections = computed(() => {
  const list = [
    { id: 'overview', label: t.value('nav.overview') },
    { id: 'journey', label: t.value('nav.journey') },
    { id: 'destinations', label: t.value('nav.destinations') },
  ]
  if (it.value.experiences.length) list.push({ id: 'experiences', label: t.value('nav.experiences') })
  list.push({ id: 'booking', label: t.value('nav.booking') })
  if (it.value.policies.terms.length) list.push({ id: 'terms', label: t.value('nav.terms') })
  return list
})

// Scroll-spy for the top bar + subtle one-shot scroll reveals
const active = ref('overview')
const motionReady = ref(false)
let observer: IntersectionObserver | null = null
let revealObserver: IntersectionObserver | null = null

onMounted(() => {
  observer = new IntersectionObserver(
    (entries) => {
      for (const e of entries) if (e.isIntersecting) active.value = e.target.id
    },
    { rootMargin: '-45% 0px -50% 0px' },
  )
  sections.value.forEach((s) => {
    const el = document.getElementById(s.id)
    if (el) observer!.observe(el)
  })

  motionReady.value = true
  nextTick(() => {
    const targets = document.querySelectorAll<HTMLElement>('[data-reveal]')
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
  })
})
onBeforeUnmount(() => {
  observer?.disconnect()
  revealObserver?.disconnect()
})

useSeoMeta({
  title: () => `${title.value} · ${brand.value.name}`,
  description: () => it.value.coverNote,
  ogTitle: () => title.value,
  ogDescription: () => it.value.coverNote,
  ogImage: () => it.value.banners[0] ?? undefined,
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

    <section id="overview" class="section"><RouteOverview :itinerary="itinerary" /></section>
    <section id="journey" class="section section--sand"><DayTimeline :itinerary="itinerary" /></section>
    <section id="destinations" class="section"><DestinationShowcase :itinerary="itinerary" /></section>
    <section v-if="itinerary.experiences.length" id="experiences" class="section section--sand">
      <ExperienceGrid :itinerary="itinerary" />
    </section>
    <section id="booking" class="section" :class="{ 'section--sand': itinerary.experiences.length === 0 }">
      <BookingPanel :itinerary="itinerary" />
    </section>
    <section v-if="itinerary.policies.terms.length" id="terms" class="section">
      <TermsPanel :itinerary="itinerary" />
    </section>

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
