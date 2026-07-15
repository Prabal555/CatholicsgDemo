# Content Model — Version 1 (Hybrid: structured types + page builder)

> Status: **RESERVED as V1** (2026-07-14). This is the recommended model from the
> catholic.sg site audit. An alternative "single page collection" approach (V2)
> is under discussion separately.

## Design principle

catholic.sg (~150+ pages) collapses into a small set of repeating templates.
~80% of pages are **structured/data-driven** (events, articles, notices, jobs,
directory) and render through fixed templates from form-driven collection types.
~20% are **composed/marketing** pages (home, season landings, campaigns, topic
landers) built by editors in a single `page` type with a dynamic zone.

Structured content never enters the dynamic zone; composed pages pull structured
content in via a query-driven `collection-feed` block.

## Tier 1 — Single types (global config)

| Type | Purpose |
|---|---|
| `global` / site settings | Site name, default SEO, announcement bar (liturgical season banner) |
| `navigation` | Header mega-menu, footer menus |

## Tier 2 — Structured collection types (fixed templates, no dynamic zone)

| Type | Source template on catholic.sg | Key fields |
|---|---|---|
| `article` | /category/articles/, /articles-liturgy/ | title, slug, excerpt, body (CKEditor), heroImage, author, categories, tags, seo |
| `notice` | /latest-notices-messages/, /archbishop-messages/ | title, referenceNo, noticeType (enum: chancery/obituary/appointment/message), date, body, attachment |
| `event` | /events/ | title, slug, startDateTime, endDateTime, isOnline, location (component), cost, registrationUrl, category, body, image |
| `job` | /work-opportunities/, /volunteering/ | title, organisation, orgTagline, location, employmentType (enum incl. volunteer), postedDate, applyContact |
| `prayer` | /our-faith/prayerbook/ | title, slug, body, background, whoFor (relation), whatFor (relation), audio/video |
| `daily-reflection` | /scripture-reflection/ | date, liturgicalDay, title, body, videoUrl — scheduled unpublish (reflections are not archived by design) |
| `episode` | /heart-to-heart/, /conversation/ | series (relation), sessionNo, title, videoUrl, description, resourceLinks (repeatable) |
| `artwork` | /artworks/ | image, title, tags (drives filter chips) |
| `confirmation-date` | /confirmation-dates/ | parish (relation), date, time, remarks, year |
| `parish`, `clergy`, `organisation`, `school` | /dir/* , /map-of-churches/ | name, type, location (address + lat/lng), contact, website, cross-relations |

## Tier 2b — User-generated (front-end submission + moderation)

| Type | Flow |
|---|---|
| `prayer-request` | Public submits (/send-prayer-requests/) → pending draft → moderated → published on /pray-for-others/; `prayedCount` incremented via custom route ("PRAY" button) |
| `testimony` | /give-thanks/ → moderated → /read-testimonies/ |
| `event`, `job` (community-submitted) | Same pending-draft approval flow (already in POC) |

## Tier 3 — `page` collection type (the only dynamic zone)

Fields: `title`, `slug`, `seo` (component), `blocks` (dynamic zone).
Used for: home, season landings (Lent/Advent/…), campaigns (Pastoral Plan,
Assembly, Synod), sacrament/topic landers, profile/explainer pages
(Cardinal, Cardinalate, Episcopate), audience hubs, giving pages, policy/FAQ
pages, form pages.

## Tier 4 — Component library (namespaced, keep to ~10–12 blocks)

- `layout.hero`, `layout.section`
- `blocks.rich-text` (CKEditor), `blocks.cta-cards`, `blocks.feature-promo`,
  `blocks.quote`, `blocks.media-embed`, `blocks.embed` (3rd-party iframe:
  universalis.com mass readings, newsletter form), `blocks.download-list`
  (multi-language files), `blocks.accordion-faq`, `blocks.gallery`,
  `blocks.form`
- `blocks.collection-feed` — **linchpin**: editor picks content type +
  category/tag + limit; renders "Latest Notices", "Lent Articles", related
  articles, etc. No hand-picking.
- `shared.seo`, `shared.location`, `shared.contact`, `shared.link`, `shared.card`

## Taxonomies (relations, never free text)

`category`, `tag`, `liturgical-season`, `prayer-audience` (Who for?),
`prayer-intention` (What for?), `series`, `language` (EN / 简体中文 / தமிழ்
via Strapi i18n at entry level, not duplicated pages).

## Out of scope (separate subdomains)

history. / cathedral. / stories. / parents. / chancery.catholic.sg, mycatholic.sg.

## Guardrails

1. Dynamic zone limited to ~10–12 well-named, namespaced components.
2. Structured content is form-driven; editors never page-build a record.
3. Feeds are queries, not curated lists.
4. i18n via Strapi localization plugin at field level.
