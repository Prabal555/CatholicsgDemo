import type { Core } from '@strapi/strapi';

const config: Core.Config.Middlewares = [
  'strapi::logger',
  'strapi::errors',
  {
    name: 'strapi::security',
    config: {
      // Helmet defaults Referrer-Policy to "no-referrer", which makes YouTube
      // reject embeds ("Error 153: Video player configuration error") because
      // it receives no Referer. Send the origin so embeds validate.
      referrerPolicy: {
        policy: 'strict-origin-when-cross-origin',
      },
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          // Allow the CKEditor media-embed preview to frame YouTube/Vimeo.
          'frame-src': [
            "'self'",
            'https://www.youtube.com',
            'https://www.youtube-nocookie.com',
            'https://player.vimeo.com',
          ],
          // The YouTube player spawns a web worker from a blob: URL.
          'worker-src': ["'self'", 'blob:'],
          // Video thumbnails / poster images.
          'img-src': [
            "'self'",
            'data:',
            'blob:',
            'market-assets.strapi.io',
            'https://i.ytimg.com',
            'https://i.vimeocdn.com',
          ],
          'media-src': ["'self'", 'data:', 'blob:'],
          upgradeInsecureRequests: null,
        },
      },
    },
  },
  'strapi::cors',
  'strapi::poweredBy',
  'strapi::query',
  'strapi::body',
  'strapi::session',
  'strapi::favicon',
  'strapi::public',
];

export default config;
