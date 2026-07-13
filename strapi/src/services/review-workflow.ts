/**
 * Strapi Review Workflows (Enterprise) integration for the submission approval
 * process. On boot, when the EE `review-workflows` feature is active, this
 * ensures a "Submission Approval" workflow exists with one stage per
 * submissionStatus, assigned to the Event and Job content types.
 *
 * A lifecycle subscriber mirrors admin stage changes back onto the
 * `submissionStatus` field (the value the public site + parishioner portal
 * read), and publishes/unpublishes accordingly.
 *
 * Everything is guarded and wrapped in try/catch: on Community edition (or an
 * invalid license) the feature is simply skipped and the enum-driven flow
 * continues to work unchanged.
 */

const WORKFLOW_NAME = 'Submission Approval';

// stage name -> submissionStatus, and the colour shown on the Kanban board.
export const STAGES: { name: string; status: string; color: string }[] = [
  { name: 'Draft', status: 'draft', color: '#94A3B8' },
  { name: 'Pending review', status: 'pending', color: '#D97706' },
  { name: 'Changes requested', status: 'changes', color: '#EA580C' },
  { name: 'Rejected', status: 'rejected', color: '#DC2626' },
  { name: 'Published', status: 'published', color: '#16A34A' },
  { name: 'Edit requested', status: 'edit_requested', color: '#2563EB' },
  { name: 'Archive requested', status: 'archive_requested', color: '#9333EA' },
  { name: 'Archived', status: 'archived', color: '#9CA3AF' },
];

const CONTENT_TYPES = ['api::event.event', 'api::job.job'];
const WORKFLOW_MODEL = 'plugin::review-workflows.workflow';
const STAGE_MODEL = 'plugin::review-workflows.workflow-stage';

const stageNameToStatus = new Map(STAGES.map((s) => [s.name, s.status]));
const statusToStageName = new Map(STAGES.map((s) => [s.status, s.name]));

// status -> workflow-stage id, lazily populated from the DB.
let stageIdByStatus: Record<string, number> | null = null;

async function getStageId(strapi: any, status: string): Promise<number | null> {
  if (!stageIdByStatus) {
    const wf = await strapi.db
      .query(WORKFLOW_MODEL)
      .findOne({ where: { name: WORKFLOW_NAME }, populate: { stages: true } });
    if (!wf?.stages) return null;
    stageIdByStatus = {};
    for (const stage of wf.stages) {
      const status2 = stageNameToStatus.get(stage.name);
      if (status2) stageIdByStatus[status2] = stage.id;
    }
  }
  return stageIdByStatus[status] ?? null;
}

/**
 * Move an entry's Review Workflow stage to match its submissionStatus. Called
 * whenever a public submission is created or transitioned via the API so the
 * admin's Kanban board and the Review stage dropdown stay in sync. No-op on
 * Community / when the workflow is absent.
 */
export async function applyStageForStatus(
  strapi: any,
  uid: string,
  entryId: number | undefined,
  status: string
) {
  if (!reviewWorkflowsActive(strapi) || !entryId) return;
  try {
    const stageId = await getStageId(strapi, status);
    if (!stageId) return;
    await strapi.db.query(uid).update({ where: { id: entryId }, data: { strapi_stage: stageId } });
  } catch (err: any) {
    strapi.log.error(`[review-workflow] applyStageForStatus failed: ${err?.message || err}`);
  }
}

function reviewWorkflowsActive(strapi: any): boolean {
  try {
    return !!strapi.contentTypes[WORKFLOW_MODEL];
  } catch {
    return false;
  }
}

const workflowsService = (strapi: any) => strapi.plugin('review-workflows').service('workflows');

export async function setupReviewWorkflow(strapi: any) {
  if (!reviewWorkflowsActive(strapi)) {
    strapi.log.info(
      '[review-workflow] EE Review Workflows not active — skipping (enum-driven approval still works).'
    );
    return;
  }

  try {
    const existing = await strapi.db
      .query(WORKFLOW_MODEL)
      .findOne({ where: { name: WORKFLOW_NAME } });
    if (existing) {
      strapi.log.info(`[review-workflow] "${WORKFLOW_NAME}" workflow already present.`);
      return;
    }

    // Use the plugin service so stages get their RBAC permissions and the
    // content types are assigned/migrated correctly.
    await workflowsService(strapi).create({
      data: {
        name: WORKFLOW_NAME,
        stages: STAGES.map((s) => ({ name: s.name, color: s.color })),
        contentTypes: CONTENT_TYPES,
        stageRequiredToPublishName: 'Published',
      },
    });

    strapi.log.info(
      `[review-workflow] Created "${WORKFLOW_NAME}" with ${STAGES.length} stages on ${CONTENT_TYPES.join(', ')}.`
    );
  } catch (err: any) {
    strapi.log.warn(
      `[review-workflow] Could not auto-create workflow (you can create it in Settings → Review Workflows): ${err?.message || err}`
    );
  }
}

/**
 * Subscribe to Event/Job updates: when an admin moves an entry to a new
 * Review Workflow stage, mirror that onto submissionStatus (+ publish state).
 * Best-effort and guarded.
 */
export function registerStageSync(strapi: any) {
  if (!reviewWorkflowsActive(strapi)) return;

  strapi.db.lifecycles.subscribe({
    models: CONTENT_TYPES,
    async afterUpdate(event: any) {
      try {
        const stageId = event.params?.data?.strapi_stage?.connect?.[0]?.id
          ?? event.params?.data?.strapi_stage?.set?.[0]?.id
          ?? event.params?.data?.strapi_stage;
        if (!stageId) return;

        const stage = await strapi.db
          .query(STAGE_MODEL)
          .findOne({ where: { id: stageId } });
        const status = stage && stageNameToStatus.get(stage.name);
        if (!status) return;

        const result = event.result;
        if (!result?.documentId || result.submissionStatus === status) return;

        const uid = event.model.uid;
        await strapi.documents(uid).update({
          documentId: result.documentId,
          data: { submissionStatus: status },
          status: 'draft',
        });

        // Publish/unpublish to match the workflow decision.
        if (status === 'published') {
          await strapi.documents(uid).publish({ documentId: result.documentId });
        } else if (status === 'archived') {
          await strapi.documents(uid).unpublish({ documentId: result.documentId });
        }
      } catch (err: any) {
        strapi.log.error(`[review-workflow] stage sync failed: ${err?.message || err}`);
      }
    },
  });

  strapi.log.info('[review-workflow] Stage → submissionStatus sync registered.');
}
