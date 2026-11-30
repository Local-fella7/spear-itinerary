import { createHash } from 'node:crypto'
import { z } from 'zod'
import type { Lang } from '#shared/schemas/itinerary'

/**
 * Pluggable text translation.
 *
 *   NUXT_ANTHROPIC_API_KEY (or ANTHROPIC_API_KEY)  -> Claude (best quality, keeps the premium tone)
 *   NUXT_OPENAI_API_KEY [+ NUXT_OPENAI_BASE_URL]   -> OpenRouter, Qwen, Kimi, DeepSeek, Groq, OpenAI, Ollama
 *   NUXT_LIBRETRANSLATE_URL [+ NUXT_LIBRETRANSLATE_KEY] -> self-hosted / hosted LibreTranslate
 *   neither                                        -> content stays English, UI chrome is still translated
 *
 * Every translated sentence is cached on disk (.data/translations) so it is only ever translated once.
 */

type Provider = 'anthropic' | 'openai' | 'libretranslate' | 'none'

const LANGUAGE_NAMES: Record<Lang, string> = {
  en: 'English',
  sw: 'Swahili',
  fr: 'French',
  de: 'German',
  es: 'Spanish',
  it: 'Italian',
}

const StringArray = z.array(z.string())
const LibreResponse = z.object({ translatedText: z.union([z.string(), z.array(z.string())]) })

function anthropicKey(): string {
  const c = useRuntimeConfig()
  return String(c.anthropicApiKey || process.env.ANTHROPIC_API_KEY || '')
}

function openaiKey(): string {
  const c = useRuntimeConfig()
  return String(c.openaiApiKey || process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY || '')
}

function resolveProvider(): Provider {
  const c = useRuntimeConfig()
  const forced = String(c.translateProvider || '').toLowerCase()
  if (forced === 'none') return 'none'
  if (forced === 'anthropic') return anthropicKey() ? 'anthropic' : 'none'
  if (forced === 'openai' || forced === 'openrouter') return openaiKey() ? 'openai' : 'none'
  if (forced === 'libretranslate') return c.libretranslateUrl ? 'libretranslate' : 'none'
  if (anthropicKey()) return 'anthropic'
  if (openaiKey()) return 'openai'
  if (c.libretranslateUrl) return 'libretranslate'
  return 'none'
}

function translationSystemPrompt(lang: Lang): string {
  return (
    `You are a professional travel copywriter translating safari itineraries for a premium tour operator. ` +
    `Translate every string in the JSON array the user sends from English into ${LANGUAGE_NAMES[lang]}. ` +
    `Keep a warm, polished, confident tone. Keep place names, park names and proper nouns natural for the target language ` +
    `(for example Maasai Mara, Mount Kilimanjaro, Mzima Springs, Zanzibar). Do not add, remove or invent facts, numbers or promises. ` +
    `Preserve numbering such as "3." at the start of a string. ` +
    `Return ONLY a JSON array of strings with exactly the same length and order. No commentary, no code fences.`
  )
}

function parseTranslatedArray(text: string, expectedLength: number): string[] {
  const start = text.indexOf('[')
  const end = text.lastIndexOf(']')
  if (start < 0 || end < start) throw new Error('Translation provider returned no JSON array')
  const parsed = StringArray.parse(JSON.parse(text.slice(start, end + 1)))
  if (parsed.length !== expectedLength) {
    throw new Error(`Expected ${expectedLength} strings, received ${parsed.length}`)
  }
  return parsed
}

function chunkTexts(texts: string[], maxItems = 45, maxChars = 12_000): string[][] {
  const chunks: string[][] = []
  let current: string[] = []
  let size = 0
  for (const t of texts) {
    if (current.length && (current.length >= maxItems || size + t.length > maxChars)) {
      chunks.push(current)
      current = []
      size = 0
    }
    current.push(t)
    size += t.length
  }
  if (current.length) chunks.push(current)
  return chunks
}

// Limit parallel upstream translation batches and deduplicate concurrent requests
// for the same sentence (in-process). For multi-node horizontal scaling, point
// Nitro's `translations` storage driver in nuxt.config.ts to Redis or KV.
const MAX_CONCURRENCY = 2
const inFlight = new Map<string, Promise<string | null>>()

async function runWithConcurrency<T>(items: T[], limit: number, worker: (item: T) => Promise<void>) {
  let next = 0
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const idx = next++
      await worker(items[idx]!)
    }
  })
  await Promise.all(runners)
}

async function viaAnthropic(chunk: string[], lang: Lang): Promise<string[]> {
  const c = useRuntimeConfig()
  const res = await $fetch<{ content?: { type: string; text?: string }[] }>('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    timeout: 30_000,
    retry: 1,
    retryDelay: 800,
    headers: {
      'x-api-key': anthropicKey(),
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: {
      model: String(c.translateModel || 'claude-3-5-haiku-latest'),
      max_tokens: 8192,
      system: translationSystemPrompt(lang),
      messages: [{ role: 'user', content: JSON.stringify(chunk) }],
    },
  })
  const text = (res.content ?? [])
    .filter((b) => b.type === 'text')
    .map((b) => b.text ?? '')
    .join('')
  return parseTranslatedArray(text, chunk.length)
}

async function viaOpenAI(chunk: string[], lang: Lang): Promise<string[]> {
  const c = useRuntimeConfig()
  const baseUrl = String(c.openaiBaseUrl || 'https://openrouter.ai/api/v1').replace(/\/+$/, '')
  const model = String(c.translateModel || 'openrouter/free')
  const res = await $fetch<{ choices?: { message?: { content?: string } }[] }>(`${baseUrl}/chat/completions`, {
    method: 'POST',
    timeout: 30_000,
    retry: 1,
    retryDelay: 800,
    headers: {
      authorization: `Bearer ${openaiKey()}`,
      'content-type': 'application/json',
      'http-referer': 'https://spear.co.tz',
      'x-title': 'Spear Itinerary Studio',
    },
    body: {
      model,
      temperature: 0.2,
      messages: [
        { role: 'system', content: translationSystemPrompt(lang) },
        { role: 'user', content: JSON.stringify(chunk) },
      ],
    },
  })
  const text = res.choices?.[0]?.message?.content ?? ''
  return parseTranslatedArray(text, chunk.length)
}

async function viaLibreTranslate(chunk: string[], lang: Lang): Promise<string[]> {
  const c = useRuntimeConfig()
  const res = await $fetch(`${String(c.libretranslateUrl).replace(/\/+$/, '')}/translate`, {
    method: 'POST',
    timeout: 30_000,
    retry: 1,
    retryDelay: 800,
    body: {
      q: chunk,
      source: 'en',
      target: lang,
      format: 'text',
      api_key: c.libretranslateKey || undefined,
    },
  })
  const parsed = LibreResponse.parse(res)
  const arr = Array.isArray(parsed.translatedText) ? parsed.translatedText : [parsed.translatedText]
  if (arr.length !== chunk.length) throw new Error(`Expected ${chunk.length} strings, received ${arr.length}`)
  return arr
}

export async function translateTexts(
  texts: string[],
  lang: Lang,
): Promise<{ texts: string[]; status: 'translated' | 'unavailable' }> {
  const provider = resolveProvider()
  if (lang === 'en' || provider === 'none') return { texts, status: 'unavailable' }

  const storage = useStorage('translations')
  const keyOf = (t: string) => `${lang}:${createHash('sha1').update(t).digest('hex')}`
  const unique = [...new Set(texts.filter((t) => t.trim()))]

  const done = new Map<string, string>()
  const misses: string[] = []
  const waiting: { src: string; promise: Promise<string | null> }[] = []

  await Promise.all(
    unique.map(async (t) => {
      const k = keyOf(t)
      const hit = await storage.getItem<string>(k)
      if (typeof hit === 'string' && hit) {
        done.set(t, hit)
        return
      }
      const existing = inFlight.get(k)
      if (existing) {
        waiting.push({ src: t, promise: existing })
        return
      }
      misses.push(t)
    }),
  )

  const resolvers = new Map<string, (val: string | null) => void>()
  for (const src of misses) {
    const k = keyOf(src)
    const p = new Promise<string | null>((resolve) => {
      resolvers.set(k, resolve)
    })
    inFlight.set(k, p)
  }

  let failed = false
  await runWithConcurrency(chunkTexts(misses), MAX_CONCURRENCY, async (chunk) => {
    try {
      const out =
        provider === 'anthropic'
          ? await viaAnthropic(chunk, lang)
          : provider === 'openai'
            ? await viaOpenAI(chunk, lang)
            : await viaLibreTranslate(chunk, lang)
      await Promise.all(
        chunk.map(async (src, i) => {
          const translated = out[i]!
          const k = keyOf(src)
          done.set(src, translated)
          await storage.setItem(k, translated)
          resolvers.get(k)?.(translated)
          inFlight.delete(k)
        }),
      )
    } catch (err) {
      failed = true
      console.error(`[translate] ${provider} failed for ${lang}:`, (err as Error).message)
      for (const src of chunk) {
        const k = keyOf(src)
        resolvers.get(k)?.(null)
        inFlight.delete(k)
      }
    }
  })

  if (waiting.length) {
    await Promise.all(
      waiting.map(async ({ src, promise }) => {
        const val = await promise
        if (val) done.set(src, val)
      }),
    )
  }

  return {
    texts: texts.map((t) => done.get(t) ?? t),
    status: failed || unique.some((t) => !done.has(t)) ? 'unavailable' : 'translated',
  }
}
