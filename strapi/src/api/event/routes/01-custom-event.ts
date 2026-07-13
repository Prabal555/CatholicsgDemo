/**
 * Custom routes are prefixed with "01-" so they register before the core
 * router - otherwise /events/mine would be swallowed by /events/:id.
 * All of these require an authenticated end-user (enforced by permissions +
 * owner checks in the controller).
 */
export default {
  routes: [
    { method: 'GET', path: '/events/mine', handler: 'event.mine', config: { policies: [] } },
    { method: 'PUT', path: '/events/:id/resubmit', handler: 'event.resubmit', config: { policies: [] } },
    { method: 'PUT', path: '/events/:id/save-draft', handler: 'event.saveDraft', config: { policies: [] } },
    { method: 'POST', path: '/events/:id/request-edit', handler: 'event.requestEdit', config: { policies: [] } },
    { method: 'POST', path: '/events/:id/request-archive', handler: 'event.requestArchive', config: { policies: [] } },
  ],
};
