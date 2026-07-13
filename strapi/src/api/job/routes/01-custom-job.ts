export default {
  routes: [
    { method: 'GET', path: '/jobs/mine', handler: 'job.mine', config: { policies: [] } },
    { method: 'PUT', path: '/jobs/:id/resubmit', handler: 'job.resubmit', config: { policies: [] } },
    { method: 'PUT', path: '/jobs/:id/save-draft', handler: 'job.saveDraft', config: { policies: [] } },
    { method: 'POST', path: '/jobs/:id/request-edit', handler: 'job.requestEdit', config: { policies: [] } },
    { method: 'POST', path: '/jobs/:id/request-archive', handler: 'job.requestArchive', config: { policies: [] } },
  ],
};
