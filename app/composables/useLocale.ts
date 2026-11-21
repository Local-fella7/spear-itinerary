import { makeT } from '#shared/i18n/messages'
import { LangSchema, type Lang } from '#shared/schemas/itinerary'

/** The active language comes from `?lang=xx` so every view (web, print, PDF) is shareable and server-renderable. */
export function useLocale() {
  const route = useRoute()
  const lang = computed<Lang>(() => {
    const parsed = LangSchema.safeParse(route.query.lang)
    return parsed.success ? parsed.data : 'en'
  })
  const t = computed(() => makeT(lang.value))
  return { lang, t }
}
