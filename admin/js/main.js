import { RESET_HASH } from './backup.js';
import { documentsView } from './documents.js';
import { el, field } from './forms.js';
import { createClient } from './github.js';
import { settingsView } from './settings.js';
import { IMAGE_TYPES, uploadFile } from './upload.js';

const $ = (id) => document.getElementById(id);
const status = $('status');
const view = $('view');
const crumb = $('crumb');
let client;
let branch;

/** Runs a task and shows its outcome. */
async function report(task, success = '') {
  status.className = 'status';
  status.textContent = 'Working…';
  try {
    await task();
    status.textContent = success;
  } catch (error) {
    status.className = 'status is-error';
    status.textContent = error.message;
  }
}

async function jsonView(path, title) {
  const file = await client.read(path);
  const fields = field(title, JSON.parse(file.text), { upload });
  const form = el('form', { className: 'panel' }, fields.node, el('button', { type: 'submit', textContent: 'Save and publish' }));
  form.onsubmit = (event) => {
    event.preventDefault();
    report(async () => {
      await client.write(path, `${JSON.stringify(fields.read(), null, 2)}\n`, file.sha);
      await jsonView(path, title);
    }, 'Saved. The site will update in a few minutes.');
  };
  view.replaceChildren(form);
}

/** Used by the testimonial upload box; returns the path to store. */
const upload = (picked) => {
  const task = uploadFile(client, 'src/assets/images', IMAGE_TYPES, picked);
  report(() => task, 'Picture uploaded. Choose Save and publish to use it.');
  return task.then((name) => `images/${name}`);
};

const FOLDERS = {
  images: { dir: 'src/assets/images', use: 'images/', accept: IMAGE_TYPES },
  files: { dir: 'src/assets/files', use: 'files/', accept: '.pdf' },
  enterprise: { dir: 'src/assets/logos/enterprise', use: 'logos/enterprise/', accept: '.png,.jpg,.jpeg,.webp,.svg' },
  tools: { dir: 'src/assets/logos/tools', use: 'logos/tools/', accept: '.png,.jpg,.jpeg,.webp,.svg' },
};

async function mediaView() {
  const sections = [];
  for (const [name, folder] of Object.entries(FOLDERS)) {
    const files = await client.list(folder.dir);
    const input = el('input', { type: 'file', accept: folder.accept });
    input.onchange = () => report(async () => {
      const file = input.files[0];
      if (!file) return;
      await uploadFile(client, folder.dir, folder.accept, file);
      await mediaView();
    }, 'Uploaded.');
    sections.push(el('fieldset', {}, el('legend', { textContent: name }), el('label', {}, 'Upload', input),
      el('ul', { className: 'items' }, ...files.map((f) => el('li', {}, el('code', { textContent: folder.use + f.name }))))));
  }
  view.replaceChildren(el('p', { textContent: 'Copy a path into any image, logo, cover or resource field.' }), ...sections);
}

const VIEWS = {
  'case-studies': () => documentsView({ view, crumb, client, report, upload }, 'case-studies'),
  blog: () => documentsView({ view, crumb, client, report, upload }, 'blog'),
  testimonials: () => jsonView('content/testimonials.json', 'testimonials'),
  site: () => jsonView('content/site.json', 'site'),
  media: mediaView,
  settings: () => settingsView({ view, client, report, branch }),
};

const tabs = [...document.querySelectorAll('[data-view]')];
const open = (name) => {
  tabs.forEach((t) => t.setAttribute('aria-current', String(t.dataset.view === name)));
  view.replaceChildren();
  crumb.replaceChildren();
  report(VIEWS[name]);
};
tabs.forEach((tab) => tab.addEventListener('click', () => open(tab.dataset.view)));

async function signIn(repo, token) {
  const candidate = createClient(repo, token);
  const info = await candidate.info();
  if (!info.private) throw new Error('That repository is public. Use your private source repository.');
  client = candidate;
  branch = info.default_branch;
  sessionStorage.setItem('admin', JSON.stringify({ repo, token }));
  $('token').value = '';
  $('sign-in').hidden = true;
  $('app').hidden = false;
  $('sign-out').hidden = false;
  open(window.location.hash === RESET_HASH ? 'settings' : 'case-studies');
}

$('sign-in').addEventListener('submit', (event) => {
  event.preventDefault();
  report(() => signIn($('repo').value.trim(), $('token').value.trim()));
});

$('sign-out').addEventListener('click', () => {
  sessionStorage.removeItem('admin');
  window.location.reload();
});

const saved = sessionStorage.getItem('admin');
if (saved) {
  const { repo, token } = JSON.parse(saved);
  report(() => signIn(repo, token));
}
