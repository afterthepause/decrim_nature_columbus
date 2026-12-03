import { createHash } from 'node:crypto';
import { MAILCHIMP_API_KEY, MAILCHIMP_AUDIENCE_ID, MAILCHIMP_STATUS } from 'astro:env/server';

export type Subscriber = { email: string; firstName: string; lastName: string };

export class MailchimpError extends Error {
  constructor(
    readonly status: number,
    readonly title: string,
    detail: string,
  ) {
    super(`Mailchimp ${status} ${title}: ${detail}`);
  }
  /** Mailchimp rejected the address itself (fake/disposable/role address, etc.). */
  get isBadAddress() {
    return this.status === 400 && /invalid resource|forgotten email/i.test(this.title);
  }
}

export const isConfigured = () => Boolean(MAILCHIMP_API_KEY && MAILCHIMP_AUDIENCE_ID);

/**
 * Add or update a subscriber in the audience.
 *
 * Uses PUT /lists/{id}/members/{md5(email)} (an upsert), so re-submitting an address that is
 * already on the list just updates the name instead of erroring. New members get
 * MAILCHIMP_STATUS ("pending" = Mailchimp emails a confirmation link first). Someone who had
 * unsubscribed is moved to "pending" so they get a re-confirmation email; Mailchimp does
 * not allow silently re-subscribing them.
 */
export async function subscribe({ email, firstName, lastName }: Subscriber): Promise<void> {
  if (!MAILCHIMP_API_KEY || !MAILCHIMP_AUDIENCE_ID) {
    throw new Error('Mailchimp is not configured (MAILCHIMP_API_KEY / MAILCHIMP_AUDIENCE_ID).');
  }
  const dc = MAILCHIMP_API_KEY.split('-').pop();
  const hash = createHash('md5').update(email.toLowerCase()).digest('hex');
  const url = `https://${dc}.api.mailchimp.com/3.0/lists/${MAILCHIMP_AUDIENCE_ID}/members/${hash}`;
  const headers = {
    Authorization: `Basic ${Buffer.from(`dnc:${MAILCHIMP_API_KEY}`).toString('base64')}`,
    'Content-Type': 'application/json',
  };

  const call = async (method: 'PUT' | 'PATCH', body: object) => {
    const res = await fetch(url, {
      method,
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    const json = (await res.json().catch(() => ({}))) as { status?: string; title?: string; detail?: string };
    if (!res.ok) throw new MailchimpError(res.status, json.title ?? 'Error', json.detail ?? '');
    return json;
  };

  const member = await call('PUT', {
    email_address: email,
    status_if_new: MAILCHIMP_STATUS,
    merge_fields: { FNAME: firstName, LNAME: lastName },
  });

  if (member.status === 'unsubscribed') {
    await call('PATCH', { status: 'pending' });
  }
}
