import { icon } from './icons.js';
import { IMAGE_TYPES } from './upload.js';

/** Builds an editing form from a JSON value. All text goes through textContent/value, never innerHTML. */
export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(Boolean));
  return node;
}

export const humanize = (key) => key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());

// Shapes used when adding to a list that is currently empty.
const ITEM_SHAPES = {
  testimonials: { quote: '', name: '', title: '', image: '' },
  metrics: { value: '', label: '' },
  stats: { value: '', label: '' },
  resources: { title: '', description: '', url: '' },
  enterprise: { name: '', logo: '' },
  tools: { name: '', group: '', logo: '', description: '' },
  focus: { title: '', tags: '', body: '' },
  items: { icon: 'clock', title: '', body: '' },
  roles: '',
};

const blank = (value) => {
  if (Array.isArray(value)) return [];
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, blank(v)]));
  if (typeof value === 'number') return 0;
  if (typeof value === 'boolean') return false;
  return '';
};

const isTestimonial = (value) => ['quote', 'name', 'title', 'image'].every((k) => k in value);

/** Name and title side by side, the quote beside an upload box, then the image address. */
function testimonial(value, { upload }) {
  const quote = el('textarea', { rows: 4, value: value.quote });
  const name = el('input', { value: value.name });
  const title = el('input', { value: value.title });
  const image = el('input', { value: value.image, placeholder: 'Or paste the image URL' });
  image.setAttribute('aria-label', 'Image URL');

  const caption = el('span');
  const preview = el('img', { alt: '', hidden: true });
  const art = icon('upload');
  const picker = el('input', { type: 'file', accept: IMAGE_TYPES, hidden: true });
  const box = el('button', { type: 'button', className: 'dropbox', onclick: () => picker.click() }, preview, art, caption);
  const describe = () => { caption.textContent = image.value ? image.value.split('/').pop() : 'Upload image'; };
  const show = (source) => {
    preview.hidden = !source;
    art.classList.toggle('is-hidden', Boolean(source));
    if (source) preview.src = source;
  };
  image.addEventListener('input', () => { show(''); describe(); });
  picker.onchange = async () => {
    const file = picker.files[0];
    if (!file) return;
    box.disabled = true;
    try {
      image.value = await upload(file);
      describe();
      const reader = new FileReader();
      reader.onload = () => show(reader.result);
      reader.readAsDataURL(file);
    } catch {
      // The status line already says what went wrong.
    } finally {
      box.disabled = false;
      picker.value = '';
    }
  };
  describe();

  const node = el('div', { className: 'testimonial-fields' },
    el('label', {}, 'Name', name),
    el('label', {}, 'Title', title),
    el('div', { className: 'testimonial-fields__quote' }, el('label', {}, 'Quote', quote), box, picker),
    el('div', { className: 'testimonial-fields__url' }, image));
  return { node, read: () => ({ quote: quote.value, name: name.value, title: title.value, image: image.value.trim() }) };
}

/** Returns { node, read() } for any JSON value. */
export function field(key, value, options = {}) {
  if (Array.isArray(value)) {
    const rows = [];
    const list = el('div', { className: 'panel' });
    // The first item cannot move up, nor the last one down.
    const sync = () => rows.forEach((row, i) => {
      row.up.disabled = i === 0;
      row.down.disabled = i === rows.length - 1;
    });
    const add = (item) => {
      const child = field('item', item, options);
      const move = (step) => {
        const i = rows.indexOf(row);
        rows.splice(i, 1);
        rows.splice(i + step, 0, row);
        list.insertBefore(row.node, rows[i + step + 1]?.node ?? null);
        sync();
      };
      const row = { child };
      row.up = el('button', { type: 'button', textContent: 'Move up', onclick: () => move(-1) });
      row.down = el('button', { type: 'button', textContent: 'Move down', onclick: () => move(1) });
      row.node = el('fieldset', {}, child.node, el('div', { className: 'row' }, row.up, row.down,
        el('button', { type: 'button', textContent: 'Remove', onclick: () => { rows.splice(rows.indexOf(row), 1); row.node.remove(); sync(); } })));
      rows.push(row);
      list.append(row.node);
      sync();
    };
    value.forEach(add);
    const node = el('fieldset', {}, el('legend', { textContent: humanize(key) }), list,
      el('button', { type: 'button', textContent: `Add to ${humanize(key).toLowerCase()}`, onclick: () => add(blank(value[0] ?? ITEM_SHAPES[key] ?? '')) }));
    return { node, read: () => rows.map((r) => r.child.read()) };
  }

  if (value && typeof value === 'object' && isTestimonial(value)) return testimonial(value, options);

  if (value && typeof value === 'object') {
    const children = Object.entries(value).map(([k, v]) => [k, field(k, v, options)]);
    const node = el('fieldset', {}, el('legend', { textContent: humanize(key) }), ...children.map(([, c]) => c.node));
    return { node, read: () => Object.fromEntries(children.map(([k, c]) => [k, c.read()])) };
  }

  if (typeof value === 'boolean') {
    const input = el('input', { type: 'checkbox', checked: value });
    return { node: el('label', { className: 'check' }, input, humanize(key)), read: () => input.checked };
  }

  const long = typeof value === 'string' && (value.length > 80 || /body|quote|summary|intro|description|disclaimer/i.test(key));
  const input = long ? el('textarea', { rows: 4, value }) : el('input', { type: typeof value === 'number' ? 'number' : 'text', value });
  return {
    node: el('label', {}, humanize(key), input),
    read: () => (typeof value === 'number' ? Number(input.value) : input.value),
  };
}
