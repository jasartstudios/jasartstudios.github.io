import { el } from './forms.js';

const HIDE_AFTER = 8000;

/** One notification at the bottom of the screen. Errors stay until dismissed. */
export function toast(message, kind = 'pending') {
  document.querySelector('.toast')?.remove();
  const node = el('div', { className: `toast is-${kind}` },
    el('span', { textContent: message }),
    el('button', { type: 'button', textContent: '×', ariaLabel: 'Dismiss', onclick: () => node.remove() }));
  node.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  document.body.append(node);
  if (kind === 'success') setTimeout(() => node.remove(), HIDE_AFTER);
}
