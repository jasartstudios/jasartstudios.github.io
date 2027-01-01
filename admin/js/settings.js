import { backupView } from './backup.js';
import { emailPassword } from './email.js';
import { el } from './forms.js';

const MASK = '••••-••••-••••-••••';
const UNITS = [['never', 'Do not generate a new password'], ['days', 'Days'], ['weeks', 'Weeks'], ['months', 'Months'], ['years', 'Years']];

export async function settingsView({ view, client, report, branch }) {
  const file = await client.read('content/settings.json');
  const settings = JSON.parse(file.text);
  const state = JSON.parse((await client.read('content/password.json')).text);

  const auto = el('input', { type: 'checkbox', checked: settings.autoRotate });
  const every = el('input', { type: 'number', min: 1, step: 1, value: settings.interval.every, required: true });
  const unit = el('select', {}, ...UNITS.map(([value, textContent]) => el('option', { value, textContent })));
  unit.value = settings.interval.unit;
  const mail = el('input', { type: 'checkbox', checked: settings.emailEnabled });
  const to = el('input', { type: 'email', value: settings.emailTo, required: true });
  const secret = el('code', { textContent: MASK });

  const run = (action, message) => report(() => client.run(action, branch), message);

  const form = el('form', { className: 'panel' },
    el('h2', { textContent: 'Password settings' }),
    el('label', { className: 'check' }, auto, 'Generate new passwords automatically'),
    el('label', {}, 'Every', every),
    el('label', {}, 'Frequency', unit),
    el('label', { className: 'check' }, mail, 'Email each new password'),
    el('label', {}, 'Send to', to),
    el('button', { type: 'submit', textContent: 'Save settings' }),
    el('h2', { textContent: 'Current password' }),
    el('p', {}, state.password ? secret : 'None yet. One is created when a project is marked sensitive.'),
    state.generatedAt && el('p', { textContent: `Generated ${state.generatedAt}` }),
    el('div', { className: 'row' },
      state.password && el('button', {
        type: 'button', textContent: 'Show password',
        onclick: (event) => {
          const show = event.target.textContent === 'Show password';
          secret.textContent = show ? state.password : MASK;
          event.target.textContent = show ? 'Hide password' : 'Show password';
        },
      }),
      el('button', {
        type: 'button', textContent: 'Generate now',
        onclick: () => {
          if (window.confirm('Create a new password? The current one stops working once the site updates.')) {
            run('generate', 'Requested. Reopen Settings in a few minutes to see the new password.');
          }
        },
      }),
      el('button', {
        type: 'button', textContent: 'Email current password',
        onclick: async (event) => {
          const button = event.target;
          button.disabled = true;
          await emailPassword(client, branch);
          button.disabled = false;
        },
      })));

  form.onsubmit = (event) => {
    event.preventDefault();
    report(async () => {
      const next = {
        autoRotate: auto.checked,
        interval: { every: Number(every.value), unit: unit.value },
        emailEnabled: mail.checked,
        emailTo: to.value,
      };
      await client.write('content/settings.json', `${JSON.stringify(next, null, 2)}\n`, file.sha);
      await settingsView({ view, client, report, branch });
    }, 'Settings saved.');
  };
  const reload = () => settingsView({ view, client, report, branch });
  view.replaceChildren(form, await backupView({ client, branch, reload }));
}
