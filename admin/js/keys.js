// The backup password is never stored: only a key derived from it, in the private repository.
// Used by the admin page in the browser and by the tests in Node.
export const ITERATIONS = 600_000;
export const MIN_LENGTH = 12;

const toBase64 = (bytes) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

async function derive(password, salt, iterations) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return toBase64(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, material, 256)));
}

export async function createRecord(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { iterations: ITERATIONS, salt: toBase64(salt), key: await derive(password, salt, ITERATIONS) };
}

export const matches = async (password, record) =>
  (await derive(password, fromBase64(record.salt), record.iterations)) === record.key;

/** The first problem with a new password, or '' when it can be saved. */
export function problem({ next, confirm }) {
  if (next.length < MIN_LENGTH) return `Use at least ${MIN_LENGTH} characters.`;
  if (next !== next.trim()) return 'Remove the space at the start or end.';
  if (next !== confirm) return 'The passwords do not match.';
  return '';
}
