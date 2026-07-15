import type { Core } from '@strapi/strapi';

const allowedMediaTypes = [
  'image/*',
  'video/*',
  'audio/*',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.*',
  'text/plain',
  'text/csv',
];

const deniedExecutableTypes = [
  'application/vnd.microsoft.portable-executable',
  'application/x-msdownload',
  'application/x-msdos-program',
  'application/x-executable',
  'application/x-dosexec',
  'application/x-sh',
  'text/x-shellscript',
  'application/x-mach-binary',
];

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Plugin => ({
  // Twilio SendGrid email provider — used to notify admins of new
  // event/job submissions. Only enabled when SENDGRID_API_KEY is set, so the
  // app still boots (using Strapi's default mailer) before you configure it.
  // See README "Email notifications" section.
  ...(env('SENDGRID_API_KEY')
    ? {
        email: {
          config: {
            provider: 'sendgrid',
            providerOptions: {
              apiKey: env('SENDGRID_API_KEY'),
            },
            settings: {
              defaultFrom: env('SENDGRID_FROM_EMAIL'),
              defaultReplyTo: env('SENDGRID_FROM_EMAIL'),
            },
          },
        },
      }
    : {}),
  'users-permissions': {
    config: {
      jwtManagement: 'refresh',
      sessions: {
        httpOnly: true,
      },
    },
  },
  // Native hex colour picker (plugin::color-picker.color) — used by every
  // block's Design Options "background" field instead of a fixed enum.
  'color-picker': {
    enabled: true,
  },
  upload: {
    config: {
      security: {
        allowedTypes: allowedMediaTypes,
        deniedTypes: deniedExecutableTypes,
      },
    },
  },
});

export default config;
