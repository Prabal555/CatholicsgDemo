# Content Model — Version 2 (Middle Path: single page builder + live data collections)

> Status: **PROPOSED** (2026-07-14). Builds on [content-model-v1.md](content-model-v1.md).
> Customer requirement: "editors build every page in ONE place, from one dynamic
> zone of components." This version delivers that experience without losing
> queryable data, auto-updating feeds, or the community-submission workflow.

## 1. Principle

**One build surface, two kinds of content.**

- **`page` is the ONLY collection editors compose in.** Every rendered URL on the
  site is a `page` entry: home, campaigns, season landings, sacrament pages,
  about, FAQs — everything.
- **Data collections (`article`, `event`, `job`, `notice`, …) are data-only.**
  Editors *fill forms*, never build layouts, there. Their entries appear on the
  site exclusively through blocks placed on pages:
  - `blocks.collection-feed` — a query ("latest 6 events in category X")
  - `blocks.collection-detail` — mounts the detail renderer for a data type on
    a page (e.g. the page `/events` carries the events listing + calendar; the
    detail route `/events/[slug]` is the one fixed template per data type)
- Community submission (events, jobs) keeps working: submissions land as pending
  drafts in the data collections, admins approve, and every feed that matches
  updates automatically. Nothing is hand-curated.

Editor experience: "I make pages in one place, and data shows up on them by
itself." That satisfies the single-collection requirement; the structure lives
underneath, invisible.

## 2. Content types

### `page` (the only dynamic zone in the system)

| Field | Type | Notes |
|---|---|---|
| `title` | string, required | |
| `slug` | uid → full path (`lent-season`, `our-faith/prayerbook`) | catch-all route matches on this |
| `parent` | relation → page (optional) | breadcrumbs + nested slugs |
| `seo` | component `shared.seo` | title, description, ogImage |
| `sections` | **dynamic zone** | the full block library (§3) |

### Data collections (form-driven; NO dynamic zone; detail template fixed)

Carry over from V1 unchanged: `article`, `event`, `job`, `notice`, `prayer`,
`daily-reflection`, `episode`, `artwork`, `confirmation-date`, directory types
(`parish`, `clergy`, `organisation`, `school`), UGC types (`prayer-request`,
`testimony`). Each data type that has its own detail URL gets exactly one fixed
Next.js template (`/events/[slug]`, `/articles/[slug]`). Types without detail
pages (confirmation-date, artwork) render only inside blocks.

### Single types

`global` (site settings, announcement bar), `navigation`, **`theme`** (design
tokens: brand colors, fonts, radius, section spacing scale — lets the whole site
be restyled without touching pages).

### Taxonomies

`category`, `tag`, `liturgical-season`, `series`, `prayer-audience`,
`prayer-intention` — relations everywhere, free text nowhere. These are what
make feed queries possible.

## 3. Component library (~16 blocks, variant-driven)

Every block embeds `shared.design-options` (§4). Namespaces group the picker.

**layout.**
| Block | Purpose |
|---|---|
| `layout.hero` | Slides (existing), variants: full-bleed / split / minimal |
| `layout.section` | The nesting workaround (§5): columns + inner content items |

**blocks.** (content)
| Block | Purpose |
|---|---|
| `blocks.rich-text` | CKEditor prose incl. pull-quotes |
| `blocks.info-cards` | existing card grid |
| `blocks.cta-band` | existing |
| `blocks.image-banner` | existing |
| `blocks.media-embed` | YouTube/Spotify/video |
| `blocks.embed` | 3rd-party iframe (universalis readings, newsletter form) |
| `blocks.download-list` | files w/ language labels (EN/中文/தமிழ்) |
| `blocks.accordion-faq` | repeatable Q/A |
| `blocks.gallery` | image grid w/ optional tag filter |
| `blocks.quote` | attributed pull-quote |
| `blocks.form` | enquiry / prayer request / report — enum picks form |

**blocks.data.** (the bridge to data collections)
| Block | Purpose |
|---|---|
| `blocks.collection-feed` | THE workhorse — replaces `latest-articles` + `latest-events` (§6) |
| `blocks.collection-detail` | mounts a data type's full listing UI (events calendar, jobs board, prayer book with facets, directory + map) on a page |
| `blocks.entry-picker` | rare curated case: hand-pick specific entries (relation, any type) |

## 4. `shared.design-options` — configurability without component explosion

Embedded in every block as `design`:

| Field | Type | Values |
|---|---|---|
| `variant` | enum (per-block meaning) | e.g. hero: fullBleed / split / minimal |
| `background` | enum | none / tint / brand / dark / image |
| `backgroundImage` | media | when background=image (conditional field, Strapi ≥5.13) |
| `spacing` | enum | compact / normal / spacious |
| `containerWidth` | enum | narrow / default / fullBleed |
| `alignment` | enum | left / center |

Frontend maps these + `theme` tokens to Tailwind classes. ~16 blocks × variants
≈ hundreds of distinct section designs. **Rule: a new look = a new variant, not
a new component.**

## 5. `layout.section` — the nesting workaround

Strapi dynamic zones cannot nest, components nest one level. `layout.section`
covers multi-column layouts:

- `design` (design-options), `columns` (enum: 1/2/3), `heading` (optional)
- `items`: repeatable `shared.content-item` — a "poor man's block": enum
  `kind` (text / image / card / button / stat) + the union of their fields,
  conditional fields showing only the relevant ones.

If reusable cross-page sections become a requirement later, add a `section`
collection + `blocks.section-ref` (documented trade-off: second build surface).

## 6. `blocks.collection-feed` spec (generalizes latest-articles/latest-events)

| Field | Type | Notes |
|---|---|---|
| `heading` | string | |
| `contentType` | enum | article / event / job / notice / prayer / episode / artwork / testimony |
| `category` | relation → category (optional) | |
| `tags` | relation → tag, many (optional) | |
| `sort` | enum | newest / upcoming (events) / alphabetical |
| `count` | int 1–12 | |
| `layout` | enum | grid / list / carousel / compact |
| `showViewAll` | boolean + `viewAllLink` (shared.link) | |
| `design` | shared.design-options | |

Frontend resolver: one server-side function per contentType builds the Strapi
query (filters + sort + pagination) and renders with the layout's card
component. Adding a new feedable type = 1 enum value + 1 resolver case.

## 7. Rendering & delivery

- Next.js catch-all `app/[[...slug]]/page.tsx` → fetch page by slug → block
  registry maps `__component` → React component. Plus one fixed detail route
  per data type (`/events/[slug]`, `/articles/[slug]`, …).
- Explicit deep `populate` per component (the DZ is large — never `populate=*`).
- ISR + Strapi webhook → `revalidateTag()`; feed blocks revalidate when their
  target collection changes.
- Strapi Draft & Publish + Preview (live preview) for pages AND data entries.

## 8. Editor workflow

1. **Templates, not blank pages**: seed 6 template pages (home, season landing,
   campaign, topic lander, simple page, form page); editors duplicate.
2. Picker hygiene: icons, one-line descriptions, display names like
   "Feed — from a collection", "Section — multi-column".
3. Conditional fields hide advanced config until a variant needs it.
4. Data entry stays in the data collections' list views — Strapi's content
   manager is the "admin table" UX; approval = publish on pending drafts.

## 9. Governance rules

1. Block fields are an API: add optional fields only; never rename/repurpose.
2. New look = new variant, not new component. Hard cap the DZ at ~18 blocks.
3. Feeds are queries; `entry-picker` needs a stated reason.
4. All categorisation via taxonomy relations.
5. i18n: Strapi localization on `page` and data types (EN / 简体中文 / தமிழ்).

## 10. Migration steps from current POC

1. Replace `blocks.latest-articles` + `blocks.latest-events` with
   `blocks.data.collection-feed` (§6); port the two existing renderers into the
   resolver as the first two cases.
2. Add `shared.design-options`; embed in the 7 existing blocks (all optional →
   non-breaking); map to Tailwind in each renderer.
3. Add `layout.section` + `shared.content-item`.
4. Add `blocks.embed`, `blocks.accordion-faq`, `blocks.download-list`,
   `blocks.media-embed`, `blocks.quote`, `blocks.form`, `blocks.gallery`,
   `blocks.data.collection-detail`, `blocks.data.entry-picker`.
5. Add `theme` single type; wire tokens into Tailwind config.
6. Convert demo pages: `/events` listing page becomes a `page` entry carrying
   `collection-detail(event)` — proving "every URL is a page".
7. Seed the 6 template pages.
