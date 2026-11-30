// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },

  css: [
    '@fontsource-variable/inter',
    '@fontsource-variable/playfair-display',
    'leaflet/dist/leaflet.css',
    '~/assets/scss/main.scss',
  ],

  // All values can be overridden with NUXT_* environment variables (see .env.example)
  runtimeConfig: {
    // Base URL of the Spear itinerary API: {sourceBase}/{AGENT}/{ID}
    sourceBase: 'https://spear.co.tz/index.php/api/itinerary',
    // Read itineraries from /fixtures instead of the live API (offline development)
    useFixtures: false,
    // OpenStreetMap-compatible geocoder used to locate route stops without source coordinates.
    geocoderBase: 'https://nominatim.openstreetmap.org',
    // 'anthropic' | 'openai' | 'libretranslate' | 'none'. Empty = auto-detect from the keys below
    translateProvider: '',
    anthropicApiKey: '',
    // Any OpenAI-compatible API: OpenRouter, Qwen (DashScope), Kimi (Moonshot), DeepSeek, Groq, Ollama
    openaiBaseUrl: 'https://openrouter.ai/api/v1',
    openaiApiKey: '',
    translateModel: '',
    libretranslateUrl: '',
    libretranslateKey: '',
    // Path to Chrome / Chromium / Edge used for PDF export. Empty = auto-detect
    chromePath: '',
  },

  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      title: 'Itinerary Studio',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#6D28D9' },
      ],
    },
  },

  // Baseline HTTP security headers applied to all SSR pages and API routes
  routeRules: {
    '/**': {
      headers: {
        'x-content-type-options': 'nosniff',
        'x-frame-options': 'SAMEORIGIN',
        'referrer-policy': 'strict-origin-when-cross-origin',
        'permissions-policy': 'camera=(), microphone=(), geolocation=()',
      },
    },
  },

  nitro: {
    serverAssets: [{ baseName: 'fixtures', dir: './fixtures' }],
    storage: {
      // Persistent cache for translated strings so each sentence is translated once
      translations: { driver: 'fs', base: './.data/translations' },
    },
  },

  vite: {
    css: {
      preprocessorOptions: {
        scss: {
          quietDeps: true,
          silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'mixed-decls', 'if-function'],
        },
      },
    },
  },
})
