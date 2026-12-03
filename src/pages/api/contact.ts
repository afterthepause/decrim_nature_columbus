import type { APIRoute } from 'astro';
import { CONTACT_EMAIL, CONTACT_FROM } from 'astro:env/server';
import { z } from 'astro/zod';
import { BLOCKED_MESSAGE, containsLink, screen, tooManyLinks } from '../../lib/spam';
import { escapeHtml, isResendConfigured, sendEmail } from '../../lib/resend';

// Contact form → email to the chapter (CONTACT_EMAIL), sent with Resend. Runs as a Vercel function.
export const prerender = false;

const Input = z.object({
  name: z.string().trim().min(1, { error: 'Please enter your name.' }).max(100, { error: 'Please shorten your name.' }),
  email: z.email({ error: 'Please enter a valid email address.' }).max(254),
  message: z
    .string()
    .trim()
    .min(10, { error: 'Please write a little more (at least 10 characters).' })
    .max(5000, { error: 'Please keep your message under 5,000 characters.' }),
});

const SUCCESS = 'Thank you! Your message has been sent. We’ll get back to you soon.';

export const POST: APIRoute = async ({ request }) => {
  const json = (status: number, body: Record<string, unknown>) => Response.json(body, { status });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json(400, { ok: false, message: 'Invalid request.' });
  }

  const verdict = await screen(request, form);
  if (!verdict.ok) {
    console.warn('[contact] blocked:', verdict.reason);
    // Silent drops look like success so bots learn nothing; no email is sent.
    return verdict.silent ? json(200, { ok: true, message: SUCCESS }) : json(403, { ok: false, message: BLOCKED_MESSAGE });
  }

  const parsed = Input.safeParse({
    name: form.get('name') ?? '',
    email: String(form.get('email') ?? '').trim(),
    message: form.get('message') ?? '',
  });
  if (!parsed.success) {
    return json(400, { ok: false, message: 'Please check the highlighted fields.', fields: z.flattenError(parsed.error).fieldErrors });
  }
  const { email, message } = parsed.data;
  const name = parsed.data.name.replace(/[\r\n\t]+/g, ' '); // no header injection via the subject line

  if (containsLink(name) || tooManyLinks(message)) {
    return json(400, {
      ok: false,
      message: 'Your message looks like spam because of the links in it. Please remove links and try again.',
      fields: containsLink(name) ? { name: ['Please don’t include links in your name.'] } : { message: ['Please include no more than 2 links.'] },
    });
  }

  if (!CONTACT_EMAIL || !CONTACT_FROM || !isResendConfigured()) {
    console.error('[contact] email not configured (CONTACT_EMAIL / CONTACT_FROM / RESEND_API_KEY)');
    return json(503, { ok: false, message: 'Sorry, the contact form isn’t available right now. Please try again later.' });
  }

  const received = new Date().toLocaleString('en-US', { timeZone: 'America/New_York', dateStyle: 'medium', timeStyle: 'short' });
  try {
    await sendEmail({
      from: CONTACT_FROM,
      to: CONTACT_EMAIL,
      replyTo: `${name} <${email}>`,
      subject: `Website message from ${name}`,
      text: `New message from the Decriminalize Nature Columbus website\n\nName: ${name}\nEmail: ${email}\nReceived: ${received} (Eastern)\n\n${message}\n\n— Reply to this email to respond directly to ${name}.`,
      html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#01161e">
  <p style="margin:0 0 12px"><strong>New message from the Decriminalize Nature Columbus website</strong></p>
  <p style="margin:0 0 12px">
    <strong>Name:</strong> ${escapeHtml(name)}<br>
    <strong>Email:</strong> <a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a><br>
    <strong>Received:</strong> ${escapeHtml(received)} (Eastern)
  </p>
  <div style="white-space:pre-wrap;border-left:3px solid #990000;padding:8px 12px;background:#fdf8ef">${escapeHtml(message)}</div>
  <p style="margin:16px 0 0;color:#666;font-size:13px">Reply to this email to respond directly to ${escapeHtml(name)}.</p>
</div>`,
    });
  } catch (err) {
    console.error('[contact] send failed', err);
    return json(502, { ok: false, message: 'Sorry, something went wrong sending your message. Please try again later.' });
  }

  return json(200, { ok: true, message: SUCCESS });
};
