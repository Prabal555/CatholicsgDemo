/**
 * Shared logic for the public event/job submission workflow (8 statuses).
 * Used by both the event and job controllers so the two content types behave
 * identically. Kept UI-agnostic: the public site and parishioner portal read
 * `submissionStatus`; Strapi Review Workflows (EE) mirrors it via a lifecycle.
 */

export type SubmissionStatus =
  | 'draft'
  | 'pending'
  | 'changes'
  | 'rejected'
  | 'published'
  | 'edit_requested'
  | 'archive_requested'
  | 'archived';

export type Kind = 'event' | 'job';

export const UID: Record<Kind, 'api::event.event' | 'api::job.job'> = {
  event: 'api::event.event',
  job: 'api::job.job',
};

// Fields a submitter is allowed to set. Everything else (status, publish state,
// admin feedback) is controlled server-side.
const EVENT_FIELDS = [
  'title',
  'slug',
  'description',
  'startDate',
  'endDate',
  'venue',
  'address',
  'eventVenue',
  'cost',
  'website',
  'categories',
  'tags',
  'organizerName',
  'organiserPhone',
  'organiserEmail',
  'organiserWebsite',
  'otherDetails',
  'flyer',
];
const JOB_FIELDS = [
  'title',
  'slug',
  'department',
  'description',
  'location',
  'employmentType',
  'applyEmail',
  'closingDate',
];

export const allowedFields = (kind: Kind) => (kind === 'event' ? EVENT_FIELDS : JOB_FIELDS);

/** Keep only submitter-editable fields from an incoming payload. */
export const pickAllowed = (kind: Kind, data: Record<string, unknown>) => {
  const out: Record<string, unknown> = {};
  for (const f of allowedFields(kind)) {
    if (data[f] !== undefined) out[f] = data[f];
  }
  return out;
};

const slugify = (title: string) =>
  `${(title || 'untitled')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')}-${Math.random().toString(36).slice(2, 8)}`;

/**
 * Loads the current draft entry by documentId and asserts the caller owns it.
 * Returns the entry, or throws a string error the controller maps to 403/404.
 */
export async function loadOwned(strapi: any, kind: Kind, documentId: string, email: string) {
  const entry = await strapi.documents(UID[kind]).findOne({ documentId, status: 'draft' });
  if (!entry) throw 'not_found';
  if (!entry.submitterEmail || entry.submitterEmail !== email) throw 'forbidden';
  return entry;
}

/** Which statuses permit a submitter "edit & resubmit". */
export const canResubmit = (s: SubmissionStatus) =>
  s === 'draft' || s === 'changes' || s === 'rejected';

export { slugify };

/* ------------------------------------------------------------------ *
 * Action functions — shared by the event & job controllers.
 * Each returns the affected entry (or an array for `listMine`), or
 * throws a short string the controller maps to an HTTP error.
 * All writes target the DRAFT version only; the published version is
 * managed by the admin (approve+publish / archive+unpublish).
 * ------------------------------------------------------------------ */

// Lazy imports to avoid a require cycle at module load.
const notify = async (strapi: any, kind: Kind, entry: any, action: string) => {
  try {
    const { sendSubmissionNotification } = await import('./submission-email');
    await sendSubmissionNotification(strapi, kind, entry, action as any);
  } catch (e: any) {
    strapi.log.error(`[submission-workflow] notify failed: ${e?.message || e}`);
  }
};

// Move the entry's Review Workflow stage to match the new status (EE only).
const syncStage = async (strapi: any, kind: Kind, entry: any, status: string) => {
  try {
    const { applyStageForStatus } = await import('../services/review-workflow');
    await applyStageForStatus(strapi, UID[kind], entry?.id, status);
  } catch (e: any) {
    strapi.log.error(`[submission-workflow] stage sync failed: ${e?.message || e}`);
  }
};

export async function createSubmission(strapi: any, kind: Kind, ctx: any) {
  const user = ctx.state.user;
  const body = (ctx.request.body ?? {}) as Record<string, any>;
  const raw = (body.data ?? {}) as Record<string, unknown>;
  const intent = body.intent === 'draft' ? 'draft' : 'submit';

  const data = pickAllowed(kind, raw);
  if (!data.slug && data.title) data.slug = slugify(String(data.title));

  const status = intent === 'draft' ? 'draft' : 'pending';
  const entry = await strapi.documents(UID[kind]).create({
    data: {
      ...data,
      submissionStatus: status,
      submitterEmail: user?.email ?? (raw.submitterEmail as string | undefined),
    } as any,
    status: 'draft',
  });

  await syncStage(strapi, kind, entry, status);
  if (status === 'pending') await notify(strapi, kind, entry, 'submitted');
  return entry;
}

export async function resubmitSubmission(strapi: any, kind: Kind, ctx: any) {
  const email = ctx.state.user?.email;
  const documentId = ctx.params.id;
  const current = await loadOwned(strapi, kind, documentId, email);
  if (!canResubmit(current.submissionStatus)) throw 'bad_state';

  const raw = (ctx.request.body?.data ?? {}) as Record<string, unknown>;
  const data = pickAllowed(kind, raw);

  const entry = await strapi.documents(UID[kind]).update({
    documentId,
    data: { ...data, submissionStatus: 'pending', adminFeedback: null } as any,
    status: 'draft',
  });
  await syncStage(strapi, kind, entry, 'pending');
  await notify(strapi, kind, entry, 'resubmitted');
  return entry;
}

export async function saveDraftUpdate(strapi: any, kind: Kind, ctx: any) {
  const email = ctx.state.user?.email;
  const documentId = ctx.params.id;
  const current = await loadOwned(strapi, kind, documentId, email);
  if (!canResubmit(current.submissionStatus)) throw 'bad_state';

  const raw = (ctx.request.body?.data ?? {}) as Record<string, unknown>;
  const data = pickAllowed(kind, raw);

  const entry = await strapi.documents(UID[kind]).update({
    documentId,
    data: { ...data, submissionStatus: 'draft' } as any,
    status: 'draft',
  });
  await syncStage(strapi, kind, entry, 'draft');
  return entry;
}

export async function requestEdit(strapi: any, kind: Kind, ctx: any) {
  const email = ctx.state.user?.email;
  const documentId = ctx.params.id;
  const current = await loadOwned(strapi, kind, documentId, email);
  if (current.submissionStatus !== 'published') throw 'bad_state';

  const entry = await strapi.documents(UID[kind]).update({
    documentId,
    data: { submissionStatus: 'edit_requested' } as any,
    status: 'draft',
  });
  await syncStage(strapi, kind, entry, 'edit_requested');
  await notify(strapi, kind, entry, 'edit_requested');
  return entry;
}

export async function requestArchive(strapi: any, kind: Kind, ctx: any) {
  const email = ctx.state.user?.email;
  const documentId = ctx.params.id;
  const current = await loadOwned(strapi, kind, documentId, email);
  if (current.submissionStatus !== 'published') throw 'bad_state';

  const reason = (ctx.request.body?.reason ?? '') as string;
  const entry = await strapi.documents(UID[kind]).update({
    documentId,
    data: { submissionStatus: 'archive_requested', archiveReason: reason } as any,
    status: 'draft',
  });
  await syncStage(strapi, kind, entry, 'archive_requested');
  await notify(strapi, kind, entry, 'archive_requested');
  return entry;
}

export async function listMine(strapi: any, kind: Kind, ctx: any) {
  const email = ctx.state.user?.email;
  const populate =
    kind === 'event' ? ['flyer', 'categories', 'tags', 'eventVenue', 'otherDetails'] : [];
  return strapi.documents(UID[kind]).findMany({
    filters: { submitterEmail: { $eq: email } },
    sort: { updatedAt: 'desc' },
    populate,
    status: 'draft',
  });
}
