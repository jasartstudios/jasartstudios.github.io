import { el, field } from './forms.js';
import { icon } from './icons.js';
import { bodyEditor } from './richtext.js';

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const NEW = {
  'case-studies': () => ({
    title: '', client: '', disciplines: '', summary: '', role: '', tools: '', metrics: [], metricsNote: '',
    cover: '', sensitive: true, featured: false, order: 10,
  }),
  blog: () => ({ title: '', date: new Date().toISOString().slice(0, 10), summary: '', draft: true }),
};

const parse = (text) => {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  if (!match) throw new Error('This file has no front matter block.');
  return { data: JSON.parse(match[1]), body: match[2] };
};

const serialize = (data, body) => `---\n${JSON.stringify(data, null, 2)}\n---\n${body.replace(/\r\n/g, '\n').trimEnd()}\n`;

/** List, create, edit and delete Markdown documents in one folder. */
export async function documentsView({ view, crumb, client, report, upload }, kind) {
  const dir = `content/${kind}`;

  async function edit(name, data, body, sha) {
    const slug = el('input', { value: name, required: true, readOnly: Boolean(sha) });
    const fields = field(kind === 'blog' ? 'post' : 'case study', data, { upload });
    const editor = bodyEditor(body, { upload });
    const form = el('form', { className: 'panel' },
      el('label', {}, 'Page address (lowercase letters, numbers, hyphens)', slug),
      fields.node,
      editor.node,
      el('div', { className: 'row' },
        el('button', { type: 'submit', textContent: 'Save and publish' }),
        sha && el('button', {
          type: 'button', className: 'trash', ariaLabel: 'Delete', title: 'Delete',
          onclick: () => {
            if (!window.confirm(`Delete "${name}"? It will be removed from the site.`)) return;
            report(async () => { await client.remove(`${dir}/${name}.md`, sha); await list(); }, 'Deleted.');
          },
        }, icon('delete'))));
    form.onsubmit = (event) => {
      event.preventDefault();
      report(async () => {
        if (!SLUG.test(slug.value)) throw new Error('Use lowercase letters, numbers and hyphens for the page address.');
        await client.write(`${dir}/${slug.value}.md`, serialize(fields.read(), editor.read()), sha);
        await list();
      }, 'Saved. The site will update in a few minutes.');
    };
    crumb.replaceChildren(el('button', { type: 'button', textContent: '← Back', onclick: () => report(list) }));
    view.replaceChildren(form);
  }

  async function list() {
    const files = (await client.list(dir)).filter((f) => f.name.endsWith('.md'));
    crumb.replaceChildren();
    view.replaceChildren(
      el('button', { type: 'button', textContent: 'New', onclick: () => report(() => edit('', NEW[kind](), '')) }),
      el('ul', { className: 'items' }, ...files.map((f) => el('li', {}, el('button', {
        type: 'button',
        textContent: f.name.slice(0, -3),
        onclick: () => report(async () => {
          const file = await client.read(`${dir}/${f.name}`);
          const { data, body } = parse(file.text);
          // A missing switch means "off" for existing documents, unlike new ones.
          const off = kind === 'blog' ? { draft: false } : { sensitive: false };
          await edit(f.name.slice(0, -3), { ...NEW[kind](), ...off, ...data }, body, file.sha);
        }),
      })))),
    );
  }

  await list();
}
