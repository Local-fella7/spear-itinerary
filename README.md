# Itinerary Studio

A premium, translatable redesign of the Spear itinerary API
(`https://spear.co.tz/index.php/api/itinerary/{AGENT}/{ID}`) built with **Nuxt 4, Bootstrap 5 and Zod**.

One data source, three outputs:

| Output | URL |
| --- | --- |
| Interactive web page | `/itinerary/WARRIORS/13107200` |
| Web page in another language | `/itinerary/WARRIORS/13107200?lang=sw` (`en`, `sw`, `fr`, `de`, `es`, `it`) |
| PDF preview (printable) | `/print/{heritage\|savanna\|brief}/WARRIORS/13107200?lang=fr` |
| PDF download | `/api/pdf/WARRIORS/13107200?template=heritage&lang=fr` |

## Quick start

```bash
npm install
cp .env.example .env      # optional: translation key, Chrome path
npm run dev               # http://localhost:3000
```

Open `/` and enter an agent code and itinerary number, or go straight to the URLs above.

Offline development: put the API JSON in `fixtures/{AGENT}-{ID}.json` and start with `NUXT_USE_FIXTURES=true`.
A copy of the real `WARRIORS-13107200` response is included.

Production:

```bash
npm run build
node .output/server/index.mjs
```

## The three PDF templates

| Template | Look | Pages (sample) |
| --- | --- | --- |
| **Heritage** | Ivory, serif, gold ornaments, framed cover. For clients. | 7 |
| **Savanna** | Full-bleed dark cover, bold sans, day cards with image. Magazine feel. | 7 |
| **Field Brief** | Dense two-page summary with route line, day table, payment and terms. For agents and drivers. | 2 |

PDFs are produced by rendering the `/print/...` page in headless Chrome, so the PDF always matches the preview.
**The server needs Chrome, Chromium or Edge installed** (auto-detected; otherwise set `NUXT_CHROME_PATH`).
If no browser is found the export button explains this and the **Preview** link still works:
open it and use *Print → Save as PDF*.

## Translation

Two layers:

1. **Interface text** (labels, headings, dates, list grammar) is translated locally for 6 languages in
   `shared/i18n/messages.ts`. Always on, no key needed.
2. **Itinerary content** (day descriptions, destination text, terms) is translated on the server by a provider:
   - `NUXT_ANTHROPIC_API_KEY` uses Claude (model set by `NUXT_TRANSLATE_MODEL`).
   - `NUXT_LIBRETRANSLATE_URL` uses LibreTranslate.
   - Neither set: content stays English and the page shows a notice.

Every translated sentence is cached on disk in `.data/translations`, so each one is translated once and later
requests, PDFs included, are instant. Names, numbers and payment percentages are never sent for translation.
If the provider fails, the response falls back to English and is flagged, so pages and PDFs never break.

## How Zod is used

`shared/schemas/itinerary.ts` holds both schemas:

- `RawItinerarySchema` accepts the API exactly as it is today (nulls, empty strings, numbers as strings) and
  fails with a clear `502` and the offending paths if the API shape changes.
- `ItinerarySchema` is the clean shape the UI and PDFs consume. The normalizer output and the translated output
  are both validated against it.
- Route params, `?lang=` and `?template=` are validated too, so only known values reach the PDF renderer.

## What the normalizer fixes

- Splits each day into title and paragraphs, and detects the trailing "End of Safari".
- Matches each day to its destination (last place named in the title, so *Maasai Mara to Amboseli* is Amboseli)
  and gives each day a different photo from that destination.
- Repairs image URLs with a doubled slash (`spear.co.tz//images/...`).
- Parses the terms into headings and paragraphs.
- Drops empty placeholders: the sample's experience *Ballon Safari - Serengeti* has no text or images and would
  otherwise render an empty card (it is also a Tanzania activity inside a Kenya itinerary).
- Skips markers without coordinates and the `"desc"` placeholder text.

**One interpretation to confirm:** the payment block `days: ["On Confirmation of safari", "20"]`,
`percentage: ["20", "80"]` is shown as *20% on confirmation* and *80% 20 days before arrival*.

## Customising

- **Branding:** add an entry per agent code in `shared/brands.ts` (name, initials, contact details).
  Unknown agents fall back to a name derived from the code.
- **Colours and fonts:** variables at the top of `app/assets/scss/main.scss` (Bootstrap is compiled from source,
  so any Bootstrap variable can be overridden there).
- **Add a language:** add the code to `LANGS` in `shared/schemas/itinerary.ts`, then add a dictionary,
  locale and name in `shared/i18n/messages.ts`.
- **Add a PDF template:** create `app/components/pdf/PdfYours.vue` (copy `PdfBrief.vue`), add its id to `TEMPLATES`
  in the schema file, register it in `app/pages/print/[template]/[agent]/[id].vue` and add `tpl.yours` strings.
  Each template sets its own `@page` rules through `useHead`.

## Project layout

```
app/
  components/        web view (Hero, DayTimeline, DestinationShowcase, ...) and pdf/ templates
  composables/       useLocale (?lang=), useItineraryView (shared derived data), useLightbox
  pages/             index, itinerary/[agent]/[id], print/[template]/[agent]/[id]
  assets/scss/       Bootstrap build + design tokens
server/
  api/itinerary/     fetch + validate + normalize + translate
  api/pdf/           headless-Chrome PDF export
  utils/             source (cached fetch), normalize, translate (providers + cache)
shared/              Zod schemas, i18n messages, brand config (used by app and server)
fixtures/            offline copies of API responses
```

## Notes

- Image URLs point to `spear.co.tz`, so the machine rendering PDFs must be able to reach it.
- At most two PDFs render at once; others queue.
- The arrival-point map uses an OpenStreetMap embed and needs internet access in the browser.
