# Catholic.sg — Next.js + Strapi Demo (Presales POC)

A working proof-of-concept for migrating catholic.sg from WordPress to a
**Next.js public site** + **Strapi CMS**, built to demonstrate exactly two things:

1. **Community submissions with admin approval** — public users register/log in on
   the Next.js site, submit *Events* and *Jobs*; submissions land in Strapi as
   **pending drafts** that the admin team reviews, edits and approves/publishes.
2. **No-code page & post building** — Strapi admins compose pages from reusable
   layout blocks (hero, cards, CTA band, article/event feeds…) with drag-and-drop
   reordering, and the Next.js site renders them instantly.

```
catholic-sg-demo/
  strapi/   Strapi 5 (SQLite, TypeScript) — CMS + approval workflow, seeds itself
  web/      Next.js 16 (App Router, Tailwind 4) — public site replica
```

## Running the demo

**1. Start Strapi** (port 1337):

```bash
cd strapi
npm install        # first time only
npm run develop
```

- First run auto-seeds: home page (7 layout blocks), articles, events, jobs,
  role permissions, media, and a demo public user.
- Open http://localhost:1337/admin and create your **admin** account (first visit).

**2. Start the web app** (port 3050):

```bash
cd web
npm install        # first time only
npm run dev -- -p 3050
```

Open http://localhost:3050.

> Port 3050 is used instead of 3000 to avoid clashing with other local dev
> apps (a browser that has cached another Next.js dev app on port 3000 can
> serve stale chunks). Any free port works.

**Demo public user** (already seeded): `parishioner@demo.sg` / `Demo1234!`

---

## Demo script (~10 minutes)

### Part 1 — Public submission → admin approval

1. **Show the public site** (http://localhost:3050): home, Events, Work
   Opportunities. Point out the *Parish Charity Bazaar* is **not** listed —
   it is a pending submission awaiting review.
2. **Log in as a public user**: click *Login* → `parishioner@demo.sg` /
   `Demo1234!`. This is a *website member*, not a Strapi admin — they never
   see the CMS.
3. **Submit an event**: fill the "Submit an Event" form (attach a flyer image
   for effect) → submit. Show the **My Submissions** table with the amber
   **PENDING** chip. Refresh `/events` — the event is *not* public.
4. **Switch to Strapi admin** (http://localhost:1337/admin): Content Manager →
   **Event**. Show the new entry (Draft). Use filters → `submissionStatus = pending`
   to show the "review queue" view. Open the entry: the admin can edit any
   field, set `submissionStatus` to **approved**, then click **Publish**.
5. **Back on the public site**: refresh `/events` — the event is live.
   Refresh the member's *My Submissions* — chip flips to **APPROVED**.
   (Setting `rejected` + keeping it unpublished shows the rejection path.)

*Under the hood*: the API forces every public submission to be a draft with
`submissionStatus: "pending"` server-side (`strapi/src/api/event/controllers/event.ts`),
so a malicious client can never self-publish. Only published entries are
served to the public site.

### Part 2 — Pages & posts for non-technical editors

1. In Strapi: Content Manager → **Page** → *Home*. Show the **sections**
   dynamic zone: each block (Hero, Info Cards, CTA Band, Latest Articles,
   Upcoming Events, Image Banner) is a form — no HTML anywhere.
2. **Edit live**: change the hero heading (e.g. "Advent"), drag a block to
   reorder, delete/add a block → **Publish** → refresh http://localhost:3050 —
   the layout changed instantly (no rebuild, no developer).
3. **Create a brand-new page**: Page → *Create new entry* → title "Youth Day
   2026" (slug auto-generates) → add a Hero + Rich Text + Upcoming Events
   blocks → Publish → open http://localhost:3050/youth-day-2026. A new page
   with its own layout, zero code.
4. **Create a post**: Article → new entry → title, cover image, category,
   rich-text body (headings, quotes, images) → Publish → it appears in
   `/articles` **and** in the home page's "Latest Articles" block automatically.
5. Optional: show the **Media Library** and the **Content-Type Builder**
   (where new block types are defined once by a developer, then reused
   forever by editors).

---

## Content model (Strapi)

| Type | Purpose |
|---|---|
| **Page** | title + slug + `sections` dynamic zone of layout blocks — powers `/` and any `/:slug` |
| **Article** | posts: title, slug, excerpt, cover, rich-text body, category (Reflection/News/Notice) |
| **Event** | community events + rich-text `description` + `submissionStatus` (8-status workflow) + `submitterEmail`, `adminFeedback`, `archiveReason` |
| **Job** | work opportunities, same workflow fields |
| **Global** (single) | site name, nav links, footer columns |

Blocks (components, category `blocks`): hero, rich-text, info-cards, cta-band,
latest-articles, latest-events, image-banner. Shared pieces: `shared.link`, `shared.card`.

## Submission approval workflow (8 statuses)

Events and jobs move through an 8-status lifecycle, driven by the
`submissionStatus` field (the value the public site + parishioner portal read):

`draft` → `pending` → `published` / `changes` / `rejected`, and for a
published item `edit_requested` / `archive_requested` → `archived`.

- **Parishioner portal** (`/account`, `web/src/app/account/PortalClient.tsx`):
  a full redesign of the customer's mock — welcome band + notifications,
  Event/Job tabs, **TipTap** rich-text description editor
  (`web/src/components/RichTextEditor.tsx`), filter chips + status dropdown +
  search, a detail drawer (admin feedback, activity timeline, actions), and an
  archive-request modal.
- **User transitions** (owner-scoped, `web/src/app/account/actions.ts` →
  Strapi custom routes): submit, save draft, edit & resubmit, request edit,
  request archive. Implemented in `strapi/src/utils/submission-workflow.ts`;
  every write targets the draft version so users can never self-publish.
- **Admin transitions**: approve/publish, request changes (+feedback), reject
  (+feedback), archive — done in the Strapi admin, either in the Content
  Manager (`submissionStatus` + Publish) or via **Review Workflows** below.
- **Strapi Review Workflows (Enterprise)**: on boot,
  `strapi/src/services/review-workflow.ts` auto-creates a **"Submission
  Approval"** workflow with a stage per status, assigned to Event + Job, and
  registers a stage→`submissionStatus` sync. Guarded so Community edition boots
  unaffected. Requires `STRAPI_LICENSE`.

## Key implementation points

- **Rich text everywhere**: TipTap on the public portal, **CKEditor 5** in the
  Strapi admin (article `body`, event/job `description`, the `rich-text` block).
  Both emit HTML, sanitized server-side (`web/src/lib/html.ts`) and rendered
  into `.cms-content`.
- **Approval flow**: custom `create` controllers force `status: draft`;
  custom `GET /events/mine` & `/jobs/mine` return the member's full spread.
- **Permissions** (seeded): Public = read published content; Authenticated =
  read + create events/jobs + upload images.
- **Auth**: Strapi Users & Permissions JWT stored in an **httpOnly cookie**
  by Next.js route handlers (`web/src/app/api/auth/*`) — no token in browser JS.
- **Rendering**: `web/src/components/BlockRenderer.tsx` maps each dynamic-zone
  block to a React section component; data fetched fresh on every request so
  admin changes appear on refresh during the demo.
- **Rich text — CKEditor 5**: Article `body` and the `rich-text` block use the
  `@_sh/strapi-plugin-ckeditor` custom field (`plugin::ckeditor5.CKEditor`,
  `defaultHtml` preset), so editors get a full WYSIWYG toolbar (headings, bold,
  lists, quotes, links, images). The field stores **HTML**, which Next.js
  sanitizes server-side (`web/src/lib/html.ts`, `sanitize-html`) and renders
  into a styled `.cms-content` container (`web/src/app/globals.css`).
- **Submission emails**: when a public user submits an event or job, the
  admin team is emailed a deeplink straight to that entry's edit view in the
  admin panel. Sent via **Twilio SendGrid** — see "Email notifications" below.
- **Seed** (`strapi/src/index.ts`): idempotent bootstrap — safe to restart;
  delete `strapi/.tmp/data.db` to re-seed from scratch. Article bodies are
  seeded as HTML to showcase CKEditor formatting.

## Email notifications (Twilio SendGrid)

On every public **event** or **job** submission, Strapi emails the admin team a
notification containing the submission details and a **deeplink** to review it:

```
{STRAPI_ADMIN_URL}/admin/content-manager/collection-types/api::event.event/{documentId}?status=draft
```

**How it works**
- The email send lives in the custom submission controllers
  (`strapi/src/api/{event,job}/controllers/*.ts`) → shared helper
  `strapi/src/utils/submission-email.ts`. It fires only on **public API
  submissions**, never on admin edits or seeding.
- Provider config: `strapi/config/plugins.ts` (`@strapi/provider-email-sendgrid`).
  The provider is only activated when `SENDGRID_API_KEY` is set, so the app
  still runs before you configure email — submissions just log a skip notice.
- Recipients: `SUBMISSION_NOTIFY_EMAIL` if set (comma-separated), otherwise
  **all active admin-panel users**.
- Fails soft: an email error is logged and never blocks the visitor's submission.

**Environment variables** (`strapi/.env`):

| Variable | Purpose |
|---|---|
| `SENDGRID_API_KEY` | SendGrid API key with **Mail Send** permission |
| `SENDGRID_FROM_EMAIL` | The verified sender address emails are sent *from* |
| `STRAPI_ADMIN_URL` | Absolute URL of this Strapi instance (for the deeplink); default `http://localhost:1337` |
| `SUBMISSION_NOTIFY_EMAIL` | Optional. Recipient(s). Empty → all admin users |

**One-time SendGrid dashboard setup**

1. Create a free account at **sendgrid.com** (SendGrid is a Twilio product; a
   Twilio account can access it via the Twilio Console → *Email* / SendGrid).
2. **Verify a sender** — Settings → *Sender Authentication*:
   - Quickest: **Single Sender Verification** — add + confirm one from-address
     (e.g. `noreply@yourdomain.sg`). Use this address as `SENDGRID_FROM_EMAIL`.
   - Production: **Domain Authentication** — add the CNAME records SendGrid
     gives you to your DNS for better deliverability.
3. **Create an API key** — Settings → *API Keys* → *Create API Key* →
   **Restricted Access**, enable **Mail Send** → create → copy the key
   (shown only once) into `SENDGRID_API_KEY`.
4. Put both values in `strapi/.env`, set `STRAPI_ADMIN_URL` to your Strapi URL,
   and optionally `SUBMISSION_NOTIFY_EMAIL`. Restart Strapi.
5. Test: submit an event/job from the public site → the admin inbox receives
   the notification. Check **SendGrid → Activity Feed** for delivery status.

> Until `SENDGRID_API_KEY` is set, submissions still work — the server logs
> `[submission-email] SENDGRID_API_KEY not set — skipping ...` instead of sending.

## Talking points for production (phase 2)

- Swap SQLite → Postgres; add Strapi RBAC roles (e.g. "Content Reviewer").
- Notify submitters too (approval/rejection emails), and add in-app review queue.
- ISR/webhook-based revalidation instead of always-fresh fetches.
- i18n plugin for English / 简体中文 / தமிழ் — the block model is i18n-ready.
- Preview mode: editors preview drafts on the Next.js site before publishing.
