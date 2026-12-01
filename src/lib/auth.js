/**
 * Email one-time-code sign-in.
 *
 * There is no backend yet, so this runs in DEMO mode: codes are made and
 * checked on the device and handed back as `demoCode` so the UI can show it.
 * To go live, replace `requestCode` / `verifyCode` with calls to your auth
 * provider (they keep the same shapes) and set DEMO_MODE to false.
 */
export const DEMO_MODE = true;
export const CODE_LENGTH = 6;
export const RESEND_SECONDS = 30;
const CODE_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const normalizeEmail = (email) => (email ?? "").trim().toLowerCase();
export const isValidEmail = (email) => EMAIL_RE.test(normalizeEmail(email));

/** A friendly starting name from an address: "sam.lee99@gmail.com" → "Sam". */
export function nameFromEmail(email) {
  const local = normalizeEmail(email).split("@")[0] ?? "";
  const word = local.split(/[._\-+\d]+/).find(Boolean) ?? "";
  return word ? (word[0].toUpperCase() + word.slice(1)).slice(0, 14) : "";
}

// Demo-mode code book: { [email]: { code, expires, attempts } }
const pending = new Map();

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Sends a sign-in code to `email`.
 * @returns {Promise<{ ok: true, demoCode?: string } | { ok: false, error: string }>}
 */
export async function requestCode(email, { now = Date.now(), delay = 600 } = {}) {
  const addr = normalizeEmail(email);
  if (!isValidEmail(addr)) return { ok: false, error: "That doesn't look like an email address." };
  if (delay) await wait(delay);
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) code += Math.floor(Math.random() * 10);
  pending.set(addr, { code, expires: now + CODE_TTL_MS, attempts: 0 });
  return DEMO_MODE ? { ok: true, demoCode: code } : { ok: true };
}

/**
 * Checks the code the player typed.
 * @returns {Promise<{ ok: true, account: { email: string, signedInAt: number } } | { ok: false, error: string }>}
 */
export async function verifyCode(email, code, { now = Date.now(), delay = 500 } = {}) {
  const addr = normalizeEmail(email);
  if (delay) await wait(delay);
  const entry = pending.get(addr);
  if (!entry || now > entry.expires) {
    pending.delete(addr);
    return { ok: false, error: "That code has expired. Send a new one." };
  }
  if (entry.attempts >= MAX_ATTEMPTS) {
    return { ok: false, error: "Too many tries. Send a new code." };
  }
  if (String(code) !== entry.code) {
    entry.attempts += 1;
    return { ok: false, error: "That code isn't right. Try again." };
  }
  pending.delete(addr);
  return { ok: true, account: { email: addr, signedInAt: now } };
}
