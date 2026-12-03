import type { APIRoute } from 'astro';
import { MAILCHIMP_STATUS } from 'astro:env/server';
import { z } from 'astro/zod';
import { MailchimpError, subscribe } from '../../lib/mailchimp';
import { successMessage } from '../../lib/newsletter';
import { BLOCKED_MESSAGE, screen } from '../../lib/spam';

// Newsletter signup → Mailchimp. Runs as a Vercel function.
export const prerender = false;

const Input = z.object({
  firstName: z.string().trim().min(1, { error: 'Please enter your first name.' }).max(100),
  lastName: z.string().trim().min(1, { error: 'Please enter your last name.' }).max(100),
  email: z.email({ error: 'Please enter a valid email address.' }).max(254),
});

/**
 * The form posts here with `Accept: application/json` and shows the result inline.
 * (Plain HTML posts get a redirect to a confirmation page, but the form needs JavaScript
 * anyway for the anti-spam checks.)
 */
export const POST: APIRoute = async ({ request, redirect }) => {
  const wantsJson = (request.headers.get('accept') ?? '').includes('application/json');
  const reply = (status: number, body: Record<string, unknown>, page: string) =>
    wantsJson ? Response.json(body, { status }) : redirect(page, 303);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return reply(400, { ok: false, message: 'Invalid request.' }, '/newsletter/error/');
  }

  const success = { ok: true, message: successMessage(MAILCHIMP_STATUS) };

  const verdict = await screen(request, form);
  if (!verdict.ok) {
    console.warn('[subscribe] blocked:', verdict.reason);
    // Silent drops (honeypot / too fast) look like success so bots learn nothing.
    return verdict.silent ? reply(200, success, '/newsletter/thanks/') : reply(403, { ok: false, message: BLOCKED_MESSAGE }, '/newsletter/error/');
  }

  const parsed = Input.safeParse({
    firstName: form.get('firstName') ?? '',
    lastName: form.get('lastName') ?? '',
    email: String(form.get('email') ?? '').trim(),
  });
  if (!parsed.success) {
    const fields = z.flattenError(parsed.error).fieldErrors;
    return reply(400, { ok: false, message: 'Please check the highlighted fields.', fields }, '/newsletter/error/');
  }

  try {
    await subscribe(parsed.data);
    return reply(200, success, '/newsletter/thanks/');
  } catch (err) {
    if (err instanceof MailchimpError && err.isBadAddress) {
      return reply(
        400,
        { ok: false, message: 'That email address was not accepted. Please check it and try again.', fields: { email: ['Please check this email address.'] } },
        '/newsletter/error/',
      );
    }
    console.error('[subscribe]', err);
    return reply(502, { ok: false, message: 'Sorry, something went wrong. Please try again later.' }, '/newsletter/error/');
  }
};
