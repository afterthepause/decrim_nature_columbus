/**
 * Anti-spam screening shared by the contact and newsletter endpoints.
 *
 * Layers, cheapest first:
 *  1. Same-site: the request must come from a page on this site (Origin/Referer).
 *  2. Honeypot: a hidden "company" field that people never see; bots fill it.
 *  3. Minimum fill time: the form records when it loaded; posts sent < 3s later are bots.
 *  4. Vercel BotID: invisible bot classification (needs the BotID client script on the page).
 *
 * Honeypot and timing failures are "silent": the endpoint pretends it worked, so bots get no
 * signal to adapt. Same-site and BotID failures return 403 with a human-readable message.
 */
import { checkBotId } from 'botid/server';

const MIN_FILL_MS = 3_000;
const MAX_FORM_AGE_MS = 24 * 60 * 60 * 1000;

export type SpamVerdict =
  | { ok: true }
  | { ok: false; reason: 'origin' | 'honeypot' | 'timing' | 'bot'; silent: boolean };

function sameSite(request: Request): boolean {
  const claimed =
    request.headers.get('origin') ??
    (() => {
      try {
        return new URL(request.headers.get('referer') ?? '').origin;
      } catch {
        return null;
      }
    })();
  if (!claimed || claimed === 'null') return false;
  let claimedHost: string;
  try {
    claimedHost = new URL(claimed).host;
  } catch {
    return false;
  }
  const ours = new Set(
    [new URL(request.url).host, request.headers.get('x-forwarded-host'), request.headers.get('host')].filter(
      (h): h is string => Boolean(h),
    ),
  );
  return ours.has(claimedHost);
}

export async function screen(request: Request, form: FormData): Promise<SpamVerdict> {
  if (!sameSite(request)) return { ok: false, reason: 'origin', silent: false };

  if (String(form.get('company') ?? '').trim() !== '') return { ok: false, reason: 'honeypot', silent: true };

  const loadedAt = Number(form.get('ts'));
  const age = Date.now() - loadedAt;
  if (!Number.isFinite(loadedAt) || age < MIN_FILL_MS || age > MAX_FORM_AGE_MS) {
    return { ok: false, reason: 'timing', silent: true };
  }

  // In local development (NODE_ENV !== 'production') BotID treats every request as human.
  const verdict = await checkBotId({
    advancedOptions: { headers: Object.fromEntries(request.headers) },
  });
  if (verdict.isBot) return { ok: false, reason: 'bot', silent: false };

  return { ok: true };
}

const LINK = /https?:\/\/|www\.|\[url=|<a\s/gi;

/** More than `max` links (or any BBCode/HTML link markup) is treated as spam. */
export function tooManyLinks(text: string, max = 2): boolean {
  const n = (text.match(LINK) ?? []).length;
  return n > max || /\[url=|<a\s/i.test(text);
}

export const containsLink = (text: string) => (text.match(LINK) ?? []).length > 0;

export const BLOCKED_MESSAGE =
  'We couldn’t verify your submission. Please reload the page and try again, or email us directly.';
