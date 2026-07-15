import type { Core } from '@strapi/strapi';

// Maps a content type + document to its public-site path for the admin
// Preview panel. Types without their own page return null (no preview button).
const previewPathname = async (uid: string, documentId: string): Promise<string | null> => {
  const doc: any = await strapi.documents(uid as any).findOne({ documentId });
  if (!doc) return null;
  switch (uid) {
    case 'api::page.page':
      return doc.slug === 'home' ? '/' : `/${doc.slug}`;
    case 'api::article.article':
      return `/articles/${doc.slug}`;
    case 'api::event.event':
      return `/events/${doc.slug}`;
    case 'api::job.job':
      return `/jobs/${doc.slug}`;
    default:
      return null;
  }
};

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Admin => ({
  auth: {
    secret: env('ADMIN_JWT_SECRET')!,
  },
  // Inline preview: the Content Manager shows the public site in a side panel.
  // The handler builds a draft-mode URL on the Next.js app, which sets the
  // draft cookie and redirects to the entry's page.
  preview: {
    enabled: env.bool('PREVIEW_ENABLED', true),
    config: {
      allowedOrigins: [env('CLIENT_URL', 'http://localhost:3000')],
      async handler(uid, { documentId, status }) {
        const pathname = await previewPathname(uid, documentId);
        if (!pathname) return undefined;
        const params = new URLSearchParams({
          url: pathname,
          secret: env('PREVIEW_SECRET', 'demo-preview-secret'),
          status: status ?? 'draft',
        });
        return `${env('CLIENT_URL', 'http://localhost:3000')}/api/preview?${params}`;
      },
    },
  },
  apiToken: {
    salt: env('API_TOKEN_SALT')!,
  },
  transfer: {
    token: {
      salt: env('TRANSFER_TOKEN_SALT')!,
    },
  },
  secrets: {
    encryptionKey: env('ENCRYPTION_KEY')!,
  },
  flags: {
    nps: env.bool('FLAG_NPS', true),
    promoteEE: env.bool('FLAG_PROMOTE_EE', true),
    docLinks: env.bool('FLAG_DOC_LINKS', true),
  },
});

export default config;
