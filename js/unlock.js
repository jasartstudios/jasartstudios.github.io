// Reverses scripts/encrypt.mjs in the browser.
const gate = document.querySelector('.gate');
const form = gate.querySelector('form');
const input = form.querySelector('input');
const status = form.querySelector('.gate__status');
const KEY = 'portfolio-password';

const bytes = (base64) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

async function decrypt({ salt, iv, data, iterations }, password) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: bytes(salt), iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(iv) }, key, bytes(data));
  return new TextDecoder().decode(plain);
}

async function unlock(password) {
  const response = await fetch(gate.dataset.payload, { cache: 'no-store' });
  if (!response.ok) throw new Error('load');
  const payload = await response.json();
  // Either the rotating password or the backup password opens the page.
  const html = await decrypt(payload, password).catch((error) => {
    if (error.name !== 'OperationError' || !payload.backup) throw error;
    return decrypt(payload.backup, password);
  });
  // GCM authenticates the payload, so this is the HTML the build produced.
  const content = document.createElement('div');
  content.innerHTML = html;
  content.tabIndex = -1;
  gate.replaceWith(content);
  return content;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  status.textContent = 'Unlocking…';
  const password = input.value.trim();
  try {
    const content = await unlock(password);
    sessionStorage.setItem(KEY, password);
    content.focus();
  } catch (error) {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      form.animate({ translate: ['0', '-12px', '10px', '-6px', '0'] }, { duration: 400 });
    }
    status.textContent = error.name === 'OperationError' ? 'That password did not work.' : 'Could not load this case study. Try again.';
  }
});

const remembered = sessionStorage.getItem(KEY);
if (remembered) unlock(remembered).catch(() => sessionStorage.removeItem(KEY));
