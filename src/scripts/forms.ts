/**
 * Client side for the contact + newsletter forms (both marked `data-ajax-form`).
 *  - starts Vercel BotID for /api/* POSTs (adds its invisible verification to fetch requests)
 *  - stamps each form with its load time (server rejects posts made < 3s later)
 *  - enables the submit buttons (they ship disabled: without JavaScript the anti-spam checks
 *    can't pass, so the noscript message points people elsewhere)
 *  - validates in the browser, posts with fetch, shows field errors and a status message
 */
import { initBotId } from 'botid/client/core';

type Result = { ok: boolean; message?: string; fields?: Record<string, string[] | undefined> };

initBotId({ protect: [{ path: '/api/*', method: 'POST' }] });

const messageFor = (el: HTMLInputElement | HTMLTextAreaElement): string | null => {
  const v = el.validity;
  if (v.valueMissing || (el.required && !el.value.trim())) return 'This field is required.';
  if (v.typeMismatch) return 'Please enter a valid email address.';
  if (v.tooShort) return `Please write at least ${el.minLength} characters.`;
  if (v.tooLong) return `Please keep this under ${el.maxLength} characters.`;
  return null;
};

for (const form of document.querySelectorAll<HTMLFormElement>('form[data-ajax-form]')) {
  const status = form.querySelector<HTMLElement>('[data-form-status]')!;
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const stamp = form.querySelector<HTMLInputElement>('input[name="ts"]');
  const stampNow = () => stamp && (stamp.value = String(Date.now()));
  const fields = () =>
    [...form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-error-for]')]
      .map((e) => form.elements.namedItem(e.dataset.errorFor!) as HTMLInputElement | HTMLTextAreaElement)
      .filter(Boolean);

  stampNow();
  button.disabled = false;

  const showFieldErrors = (errors: Result['fields'] = {}) => {
    for (const el of form.querySelectorAll<HTMLElement>('[data-error-for]')) {
      const name = el.dataset.errorFor!;
      const msg = errors[name]?.[0] ?? '';
      el.textContent = msg;
      el.classList.toggle('hidden', !msg);
      (form.elements.namedItem(name) as HTMLElement | null)?.setAttribute('aria-invalid', String(Boolean(msg)));
    }
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const local: Record<string, string[]> = {};
    for (const el of fields()) {
      const msg = messageFor(el);
      if (msg) local[el.name] = [msg];
    }
    showFieldErrors(local);
    if (Object.keys(local).length) {
      status.textContent = '';
      form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }

    button.disabled = true;
    status.textContent = 'Sending…';
    try {
      const res = await fetch(form.action, {
        method: 'POST',
        body: new FormData(form),
        headers: { Accept: 'application/json' },
      });
      const data = (await res.json()) as Result;
      showFieldErrors(data.fields);
      if (data.ok) {
        form.reset();
        stampNow();
      }
      status.textContent = data.message ?? (data.ok ? 'Thank you!' : 'Sorry, something went wrong. Please try again later.');
    } catch {
      status.textContent = 'Sorry, something went wrong. Please try again later.';
    } finally {
      button.disabled = false;
    }
  });
}

// "Email us" link: the address ships reversed + base64-encoded, so it never appears as plain
// text in the HTML that spam harvesters scrape. Decoded here into a normal mailto link.
for (const a of document.querySelectorAll<HTMLAnchorElement>('a[data-email]')) {
  const address = atob(a.dataset.email!).split('').reverse().join('');
  a.href = `mailto:${address}`;
  a.textContent = address;
}
