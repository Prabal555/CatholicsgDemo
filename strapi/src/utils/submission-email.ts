/**
 * Sends a notification email to the Strapi admin team whenever a community
 * member submits an Event or Job through the public site. The email contains
 * a deeplink straight to that entry's edit view in the admin panel.
 *
 * Uses the configured email provider (Twilio SendGrid — see config/plugins.ts).
 * Fails soft: any error is logged and swallowed so a mail problem can never
 * break the visitor's submission.
 */

type Kind = 'event' | 'job';

const UID: Record<Kind, string> = {
  event: 'api::event.event',
  job: 'api::job.job',
};

const LABEL: Record<Kind, string> = {
  event: 'Event',
  job: 'Job',
};

async function resolveRecipients(strapi: any): Promise<string[]> {
  // Explicit override wins (comma-separated list).
  const override = process.env.SUBMISSION_NOTIFY_EMAIL;
  if (override) {
    return override
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  // Otherwise notify every active admin-panel user.
  const admins = await strapi.db.query('admin::user').findMany({
    where: { isActive: true, blocked: false },
    select: ['email'],
  });
  return admins.map((a: any) => a.email).filter(Boolean);
}

function buildDeeplink(kind: Kind, documentId: string): string {
  const base = (process.env.STRAPI_ADMIN_URL || 'http://localhost:1337').replace(/\/+$/, '');
  return `${base}/admin/content-manager/collection-types/${UID[kind]}/${documentId}?status=draft`;
}

type Action = 'submitted' | 'resubmitted' | 'edit_requested' | 'archive_requested';

const ACTION_COPY: Record<Action, { subject: (l: string, t: string) => string; intro: (l: string) => string }> = {
  submitted: {
    subject: (l, t) => `New ${l} submission pending review: ${t}`,
    intro: (l) => `A community member submitted a ${l.toLowerCase()} through the public website. It is a <strong>pending draft</strong> waiting for your review.`,
  },
  resubmitted: {
    subject: (l, t) => `${l} resubmitted for review: ${t}`,
    intro: (l) => `A community member updated and <strong>resubmitted</strong> a ${l.toLowerCase()} after your feedback. It is back in the review queue.`,
  },
  edit_requested: {
    subject: (l, t) => `Edit requested on published ${l}: ${t}`,
    intro: (l) => `A community member requested to <strong>edit a published ${l.toLowerCase()}</strong>. Approve the edit request so they can make changes.`,
  },
  archive_requested: {
    subject: (l, t) => `Archive requested for ${l}: ${t}`,
    intro: (l) => `A community member requested to <strong>archive a published ${l.toLowerCase()}</strong>. Review and archive it to remove it from the public site.`,
  },
};

/**
 * Notifies the admin team when a visitor submits an Enquiry through the
 * public site's Form block. Same fail-soft contract as event/job emails:
 * the visitor's submission is never broken by a mail problem.
 */
export async function sendEnquiryNotification(strapi: any, entry: any) {
  try {
    if (!process.env.SENDGRID_API_KEY) {
      strapi.log.warn(
        `[submission-email] SENDGRID_API_KEY not set — skipping enquiry notification from "${entry?.email}".`
      );
      return;
    }

    const recipients = await resolveRecipients(strapi);
    if (recipients.length === 0) {
      strapi.log.warn('[submission-email] No admin recipients found — skipping notification.');
      return;
    }

    const base = (process.env.STRAPI_ADMIN_URL || 'http://localhost:1337').replace(/\/+$/, '');
    const deeplink = `${base}/admin/content-manager/collection-types/api::enquiry.enquiry/${entry.documentId}`;
    const subject = `New enquiry from ${entry.name}`;

    const html = `
      <div style="font-family:Helvetica,Arial,sans-serif;max-width:560px;margin:0 auto;color:#333;">
        <h2 style="color:#c81e32;margin-bottom:4px;">${subject}</h2>
        <p style="margin-top:0;">A visitor submitted an enquiry through the public website.</p>
        <table style="border-collapse:collapse;margin:16px 0;">
          <tr><td style="padding:4px 14px 4px 0;color:#666;">Name</td><td style="padding:4px 0;"><strong>${entry.name}</strong></td></tr>
          <tr><td style="padding:4px 14px 4px 0;color:#666;">Email</td><td style="padding:4px 0;"><strong>${entry.email}</strong></td></tr>
          ${entry.sourcePage ? `<tr><td style="padding:4px 14px 4px 0;color:#666;">Page</td><td style="padding:4px 0;"><strong>${entry.sourcePage}</strong></td></tr>` : ''}
        </table>
        <p style="white-space:pre-wrap;border-left:4px solid #c81e32;padding-left:12px;">${entry.message}</p>
        <p>
          <a href="${deeplink}"
             style="display:inline-block;background:#c81e32;color:#fff;text-decoration:none;
                    padding:12px 22px;border-radius:4px;font-weight:bold;">
            Open in Strapi &rarr;
          </a>
        </p>
      </div>`;

    const text =
      `New enquiry from ${entry.name} <${entry.email}>\n\n${entry.message}\n\nOpen it here: ${deeplink}`;

    await strapi.plugin('email').service('email').send({ to: recipients, subject, html, text });
    strapi.log.info(`[submission-email] Sent enquiry notification to ${recipients.join(', ')}`);
  } catch (err: any) {
    strapi.log.error(`[submission-email] Failed to send enquiry notification: ${err?.message || err}`);
  }
}

export async function sendSubmissionNotification(
  strapi: any,
  kind: Kind,
  entry: any,
  action: Action = 'submitted'
) {
  try {
    if (!process.env.SENDGRID_API_KEY) {
      strapi.log.warn(
        `[submission-email] SENDGRID_API_KEY not set — skipping ${kind} "${action}" notification for "${entry?.title}".`
      );
      return;
    }

    const recipients = await resolveRecipients(strapi);
    if (recipients.length === 0) {
      strapi.log.warn('[submission-email] No admin recipients found — skipping notification.');
      return;
    }

    const label = LABEL[kind];
    const copy = ACTION_COPY[action] ?? ACTION_COPY.submitted;
    const deeplink = buildDeeplink(kind, entry.documentId);
    const subject = copy.subject(label, entry.title);

    const rows: string[] = [];
    const row = (k: string, v?: string | null) => {
      if (v)
        rows.push(
          `<tr><td style="padding:4px 14px 4px 0;color:#666;">${k}</td><td style="padding:4px 0;"><strong>${v}</strong></td></tr>`
        );
    };
    row('Title', entry.title);
    row('Submitted by', entry.submitterEmail);
    if (kind === 'event') {
      row('When', entry.startDate ? new Date(entry.startDate).toLocaleString('en-SG') : undefined);
      row('Venue', entry.venue);
      row('Address', entry.address);
    } else {
      row('Department', entry.department);
      row('Location', entry.location);
      row('Employment type', entry.employmentType);
    }

    const html = `
      <div style="font-family:Helvetica,Arial,sans-serif;max-width:560px;margin:0 auto;color:#333;">
        <h2 style="color:#c81e32;margin-bottom:4px;">${subject}</h2>
        <p style="margin-top:0;">${copy.intro(label)}</p>
        <table style="border-collapse:collapse;margin:16px 0;">${rows.join('')}</table>
        <p>
          <a href="${deeplink}"
             style="display:inline-block;background:#c81e32;color:#fff;text-decoration:none;
                    padding:12px 22px;border-radius:4px;font-weight:bold;">
            Review in Strapi &rarr;
          </a>
        </p>
        <p style="color:#888;font-size:12px;">Or paste this link into your browser:<br>${deeplink}</p>
      </div>`;

    const text =
      `New ${label} submission pending review\n\n` +
      `Title: ${entry.title}\n` +
      `Submitted by: ${entry.submitterEmail || 'n/a'}\n\n` +
      `Review it here: ${deeplink}`;

    await strapi.plugin('email').service('email').send({ to: recipients, subject, html, text });
    strapi.log.info(`[submission-email] Sent ${kind} notification to ${recipients.join(', ')}`);
  } catch (err: any) {
    strapi.log.error(`[submission-email] Failed to send ${kind} notification: ${err?.message || err}`);
  }
}
