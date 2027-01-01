import { emailResetLink } from './email.js';
import { el } from './forms.js';
import { createRecord, matches, problem } from './keys.js';
import { toast } from './toast.js';

const PATH = 'content/backup-password.json';
export const RESET_HASH = '#reset-backup';

const secretInput = (autocomplete) => el('input', { type: 'password', autocomplete, required: true });

/** The "Backup password" block on the Settings screen. */
export async function backupView({ client, branch, reload }) {
  const file = await client.read(PATH);
  const record = JSON.parse(file.text);
  // Arriving from the emailed link: GitHub sign-in is the proof, so the old password is not asked for.
  const resetting = window.location.hash === RESET_HASH;
  const needsCurrent = Boolean(record.key) && !resetting;

  const current = secretInput('current-password');
  const next = secretInput('new-password');
  const confirm = secretInput('new-password');
  const match = el('p', { className: 'match' });
  match.setAttribute('role', 'status');
  const save = el('button', { type: 'submit', textContent: 'Change backup password', disabled: true });
  const show = el('input', { type: 'checkbox' });
  show.onchange = () => [current, next, confirm].forEach((input) => { input.type = show.checked ? 'text' : 'password'; });

  const check = () => {
    const found = problem({ next: next.value, confirm: confirm.value });
    save.disabled = Boolean(found) || (needsCurrent && !current.value);
    const typed = next.value || confirm.value;
    match.textContent = typed ? found || 'The passwords match.' : '';
    match.className = `match ${found ? 'is-bad' : 'is-good'}`;
  };

  const form = el('form', { className: 'panel' },
    el('h2', { textContent: 'Backup password' }),
    el('p', { textContent: 'Opens locked projects alongside the rotating password. It never changes on its own.' }),
    resetting && el('p', { textContent: 'Reset link opened: choose a new backup password.' }),
    el('label', { className: 'check reveal-toggle' }, show, 'Show passwords'),
    needsCurrent && el('label', {}, 'Current backup password', current),
    el('label', {}, 'New backup password', next),
    el('label', {}, 'Confirm new password', confirm),
    match,
    el('div', { className: 'row' }, save,
      needsCurrent && el('button', {
        type: 'button', textContent: 'Forgot it? Email me a reset link',
        onclick: async (event) => {
          const button = event.target;
          button.disabled = true;
          await emailResetLink(client, branch);
          button.disabled = false;
        },
      })));

  form.addEventListener('input', check);
  form.onsubmit = async (event) => {
    event.preventDefault();
    save.disabled = true;
    toast('Changing the backup password…');
    try {
      const found = problem({ next: next.value, confirm: confirm.value });
      if (found) throw new Error(found);
      if (needsCurrent && !(await matches(current.value, record))) throw new Error('The current backup password is not right.');
      await client.write(PATH, `${JSON.stringify(await createRecord(next.value), null, 2)}\n`, file.sha);
      if (resetting) window.history.replaceState(null, '', window.location.pathname);
      toast('Backup password changed. It takes effect in a few minutes.', 'success');
      await reload();
    } catch (error) {
      toast(error.message, 'error');
      check();
    }
  };
  return form;
}
