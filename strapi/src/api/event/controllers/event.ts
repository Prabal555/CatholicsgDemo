import { factories } from '@strapi/strapi';
import {
  createSubmission,
  resubmitSubmission,
  saveDraftUpdate,
  requestEdit,
  requestArchive,
  listMine,
} from '../../../utils/submission-workflow';

/**
 * Public submission workflow for Events (8 statuses). Every write goes through
 * the shared workflow helper so events and jobs behave identically. Submitters
 * can only ever create/edit DRAFTs; admins approve & publish (see Review
 * Workflows). See src/utils/submission-workflow.ts.
 */
const KIND = 'event' as const;

const mapError = (ctx: any, err: unknown) => {
  if (err === 'not_found') return ctx.notFound('Submission not found');
  if (err === 'forbidden') return ctx.forbidden('This is not your submission');
  if (err === 'bad_state') return ctx.badRequest('This action is not allowed for the current status');
  throw err;
};

export default factories.createCoreController('api::event.event', ({ strapi }) => ({
  async create(ctx) {
    const entry = await createSubmission(strapi, KIND, ctx);
    return (this as any).transformResponse(await (this as any).sanitizeOutput(entry, ctx));
  },

  async resubmit(ctx) {
    try {
      const entry = await resubmitSubmission(strapi, KIND, ctx);
      return (this as any).transformResponse(await (this as any).sanitizeOutput(entry, ctx));
    } catch (err) {
      return mapError(ctx, err);
    }
  },

  async saveDraft(ctx) {
    try {
      const entry = await saveDraftUpdate(strapi, KIND, ctx);
      return (this as any).transformResponse(await (this as any).sanitizeOutput(entry, ctx));
    } catch (err) {
      return mapError(ctx, err);
    }
  },

  async requestEdit(ctx) {
    try {
      const entry = await requestEdit(strapi, KIND, ctx);
      return (this as any).transformResponse(await (this as any).sanitizeOutput(entry, ctx));
    } catch (err) {
      return mapError(ctx, err);
    }
  },

  async requestArchive(ctx) {
    try {
      const entry = await requestArchive(strapi, KIND, ctx);
      return (this as any).transformResponse(await (this as any).sanitizeOutput(entry, ctx));
    } catch (err) {
      return mapError(ctx, err);
    }
  },

  async mine(ctx) {
    if (!ctx.state.user) return ctx.unauthorized('You must be logged in');
    const entries = await listMine(strapi, KIND, ctx);
    return (this as any).transformResponse(await (this as any).sanitizeOutput(entries, ctx));
  },
}));
