import { existsSync } from 'node:fs'
import puppeteer, { type Browser } from 'puppeteer-core'
import { z } from 'zod'
import { getBrand } from '#shared/brands'
import { AgentSchema, ItineraryIdSchema, LangSchema, TemplateSchema } from '#shared/schemas/itinerary'

/**
 * GET /api/pdf/:agent/:id?template=heritage|savanna|brief&lang=en&download=1
 *
 * Renders the /print/... page in headless Chrome so the PDF is pixel-identical to the preview.
 * Needs Chrome, Chromium or Edge on the server (set NUXT_CHROME_PATH if it is not auto-detected).
 */

const CHROME_CANDIDATES = [
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/snap/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
]

function findChrome(): string | null {
  const config = useRuntimeConfig()
  const list = [String(config.chromePath || ''), process.env.CHROME_PATH || '', ...CHROME_CANDIDATES].filter(Boolean)
  return list.find((p) => existsSync(p)) ?? null
}

let browserPromise: Promise<Browser> | null = null

async function getBrowser(): Promise<Browser> {
  if (browserPromise) {
    const existing = await browserPromise.catch(() => null)
    if (existing?.connected) return existing
    browserPromise = null
  }
  const executablePath = findChrome()
  if (!executablePath) {
    throw createError({
      statusCode: 501,
      statusMessage: 'PDF engine unavailable',
      message: 'Chrome, Chromium or Edge was not found on the server. Set NUXT_CHROME_PATH to its executable.',
    })
  }
  const isRoot = typeof process.getuid === 'function' && process.getuid() === 0
  browserPromise = puppeteer.launch({
    executablePath,
    headless: true,
    args: ['--disable-dev-shm-usage', '--hide-scrollbars', ...(isRoot ? ['--no-sandbox'] : [])],
  })
  return browserPromise
}

// Never run more than two renders at once; extra requests wait their turn.
let active = 0
const waiters: (() => void)[] = []
async function acquire() {
  if (active >= 2) await new Promise<void>((resolve) => waiters.push(resolve))
  active++
}
function release() {
  active--
  waiters.shift()?.()
}

export default defineEventHandler(async (event) => {
  const { agent, id } = await getValidatedRouterParams(
    event,
    z.object({ agent: AgentSchema, id: ItineraryIdSchema }).parse,
  )
  const { template, lang, download } = await getValidatedQuery(
    event,
    z.object({
      template: TemplateSchema.default('heritage'),
      lang: LangSchema.default('en'),
      download: z.enum(['0', '1']).default('1'),
    }).parse,
  )

  // Fail with a proper 404/502 *before* spinning up a browser
  await getRawItinerary(agent, id)

  // Always render over loopback: never trust the Host header for where Chrome navigates
  const port = event.node.req.socket.localPort || Number(process.env.NITRO_PORT || process.env.PORT || 3000)
  const url = `http://127.0.0.1:${port}/print/${template}/${agent}/${id}?lang=${lang}`

  await acquire()
  let pdf: Uint8Array
  try {
    const browser = await getBrowser()
    const page = await browser.newPage()
    try {
      page.setDefaultTimeout(60_000)
      await page.emulateMediaType('print')
      const response = await page.goto(url, { waitUntil: 'networkidle0' })
      if (!response || response.status() >= 400) {
        throw createError({ statusCode: 502, statusMessage: 'Could not render the print view' })
      }
      // The print page sets data-ready once fonts and images have settled
      await page
        .waitForFunction("document.documentElement.dataset.ready === 'true'", { timeout: 25_000 })
        .catch(() => undefined)
      pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true })
    } finally {
      await page.close().catch(() => undefined)
    }
  } finally {
    release()
  }

  const brand = getBrand(agent)
  const base = brand.short.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'itinerary'
  const filename = `${base}-itinerary-${id}-${template}-${lang}.pdf`

  setHeader(event, 'content-type', 'application/pdf')
  setHeader(event, 'content-disposition', `${download === '1' ? 'attachment' : 'inline'}; filename="${filename}"`)
  setHeader(event, 'cache-control', 'no-store')
  return Buffer.from(pdf)
})
