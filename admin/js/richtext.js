// Markdown editor with an optional rich text view. The Markdown is only rewritten after an edit in that view.
// Formats Markdown lacks (underline, super/subscript, alignment, indent, font) are saved as plain HTML with classes.
import TurndownService from '../vendor/turndown.js';
import { marked } from '../vendor/marked.js';
import { el } from './forms.js';
import { icon } from './icons.js';
import { IMAGE_TYPES } from './upload.js';

// Anything else (tables, other HTML) would be lost on the way back, so rich text is refused for it.
const ALLOWED = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'STRONG', 'B', 'EM', 'I', 'U', 'S', 'DEL', 'SUP', 'SUB', 'A', 'CODE', 'PRE', 'BLOCKQUOTE', 'BR', 'HR', 'IMG']);
const ATTRIBUTES = { A: ['href', 'title'], IMG: ['src', 'alt', 'title'], CODE: ['class'], OL: ['start'] };
const BLOCKS = 'p, h1, h2, h3, h4, h5, h6, blockquote';
const BLOCK_CLASS = /^(align-(center|right|justify)|indent-[1-3]|font-(serif|mono))$/;
const SAFE_LINK = /^(https?:|mailto:|tel:|[^a-z]|[^:]*$)/i;

const imageFrom = ({ src, alt, title }) => {
  const image = document.createElement('img');
  image.setAttribute('src', src);
  image.setAttribute('alt', alt);
  if (title) image.setAttribute('title', title);
  return image;
};

/** Repository images cannot be shown here, so their description stands in for them. */
const chip = (src, alt, title = '') => {
  const node = el('span', { className: 'rt-image', contentEditable: 'false', textContent: `Image: ${alt || src}` });
  Object.assign(node.dataset, { src, alt, title });
  return node;
};

const turndown = new TurndownService({ headingStyle: 'atx', bulletListMarker: '-', codeBlockStyle: 'fenced', emDelimiter: '*', hr: '---' });
turndown.keep(['u', 'sup', 'sub']);
turndown.addRule('strike', { filter: ['s', 'strike', 'del'], replacement: (content) => `~~${content}~~` });
turndown.addRule('codeBlock', {
  filter: 'pre',
  replacement: (content, node) => `\n\n\`\`\`\n${node.textContent.replace(/\n$/, '')}\n\`\`\`\n\n`,
});
turndown.addRule('listItem', {
  filter: 'li',
  replacement: (content, node) => {
    const list = node.parentNode;
    const marker = list.nodeName === 'OL' ? `${(Number(list.getAttribute('start')) || 1) + [...list.children].indexOf(node)}. ` : '- ';
    return `${marker}${content.trim().replace(/\n+/g, `\n${' '.repeat(marker.length)}`)}${node.nextSibling ? '\n' : ''}`;
  },
});
turndown.addRule('keptImage', {
  filter: (node) => node.classList?.contains('rt-image'),
  replacement: (content, node) => {
    const title = node.dataset.title ? ` "${node.dataset.title}"` : '';
    return `![${node.dataset.alt}](${node.dataset.src}${title})`;
  },
});
// A block with alignment, indent or font stays HTML so the class survives.
turndown.addRule('styledBlock', {
  filter: (node) => node.matches?.(BLOCKS) && [...node.classList].some((c) => BLOCK_CLASS.test(c)),
  replacement: (content, node) => {
    const copy = node.cloneNode(true);
    for (const kept of copy.querySelectorAll('.rt-image')) kept.replaceWith(imageFrom(kept.dataset));
    return `\n\n${copy.outerHTML.replace(/\n\s*\n/g, '\n')}\n\n`;
  },
});

function toMarkdown(editor) {
  const copy = editor.cloneNode(true);
  // The browser nests an indented list beside its item; Markdown needs it inside.
  for (const list of copy.querySelectorAll('ul > ul, ul > ol, ol > ul, ol > ol')) list.previousElementSibling?.append(list);
  // Some browser editing commands add style attributes, which the site does not allow.
  for (const styled of copy.querySelectorAll('[style]')) styled.removeAttribute('style');
  for (const br of copy.querySelectorAll('pre br')) br.replaceWith('\n');
  return turndown.turndown(copy);
}

/** Returns cleaned nodes for the editor, or null if something could not be kept. */
function toNodes(markdown) {
  if (/<!--/.test(markdown)) return null;
  const doc = new DOMParser().parseFromString(marked.parse(markdown), 'text/html');
  for (const node of doc.body.querySelectorAll('*')) {
    if (!ALLOWED.has(node.tagName)) return null;
    for (const { name, value } of [...node.attributes]) {
      if (name === 'class' && node.matches(BLOCKS)) node.className = value.split(/\s+/).filter((c) => BLOCK_CLASS.test(c)).join(' ');
      else if (!ATTRIBUTES[node.tagName]?.includes(name)) node.removeAttribute(name);
    }
    if (node.tagName === 'A' && !SAFE_LINK.test(node.getAttribute('href') ?? '')) return null;
    if (node.tagName === 'IMG') node.replaceWith(chip(node.getAttribute('src'), node.alt, node.title));
  }
  return [...doc.body.childNodes];
}

const ALIGN = ['left', 'center', 'right', 'justify'];

export function bodyEditor(markdown, { upload } = {}) {
  const source = el('textarea', { className: 'body', value: markdown });
  source.setAttribute('aria-label', 'Body in Markdown');
  const rich = el('div', { className: 'rich', contentEditable: 'true', hidden: true });
  rich.setAttribute('role', 'textbox');
  rich.setAttribute('aria-multiline', 'true');
  rich.setAttribute('aria-label', 'Body in rich text');
  const notice = el('p', { className: 'notice' });
  notice.setAttribute('role', 'status');
  let dirty = false;
  let range = null; // last selection in the editor, lost when a dropdown or file picker opens

  const restore = () => {
    rich.focus();
    if (!range) return;
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  };
  const run = (name, value) => {
    restore();
    document.execCommand(name, false, value);
    remember();
  };
  /** The closest matching element around the start of the selection, within the editor. */
  const here = (selector) => {
    const node = window.getSelection().anchorNode;
    const found = (node?.nodeType === 1 ? node : node?.parentElement)?.closest(selector);
    return found && found !== rich && rich.contains(found) ? found : null;
  };
  /** The paragraphs, headings and quotes the selection touches. */
  const blocks = () => {
    restore();
    const selection = window.getSelection();
    // Loose text gets a paragraph first; list items are left as they are.
    if (!here(`${BLOCKS}, li, ul, ol`) && !rich.querySelector(BLOCKS)) document.execCommand('formatBlock', false, 'p');
    if (!selection.rangeCount) return [];
    const picked = selection.getRangeAt(0);
    return [...rich.querySelectorAll(BLOCKS)].filter((block) => picked.intersectsNode(block));
  };
  const changed = () => { dirty = true; remember(); };

  const button = (name, label, onclick) => {
    const node = el('button', { type: 'button', title: label, ariaLabel: label, onclick }, icon(name));
    node.onmousedown = (event) => event.preventDefault(); // keeps the text selected
    return node;
  };
  const command = (name, label, action, value) => button(name, label, () => run(action, value));
  const picker = (label, options, onpick) => {
    const node = el('select', { ariaLabel: label, title: label }, ...options.map(([value, textContent]) => el('option', { value, textContent })));
    node.onchange = () => onpick(node.value);
    return node;
  };

  const style = picker('Text style', [['p', 'Normal'], ['h1', 'Heading 1'], ['h2', 'Heading 2'], ['h3', 'Heading 3'], ['h4', 'Heading 4']],
    (tag) => run('formatBlock', tag));
  const font = picker('Font', [['', 'Sans serif'], ['font-serif', 'Serif'], ['font-mono', 'Monospace']], (name) => {
    for (const block of blocks()) {
      block.classList.remove('font-serif', 'font-mono');
      if (name) block.classList.add(name);
    }
    changed();
  });

  // Quote and code block switch back to normal text when pressed again.
  const wrap = (tag) => () => {
    restore();
    run('formatBlock', here(tag) ? 'p' : tag);
  };
  const indent = (step) => () => {
    restore();
    if (here('li, ul, ol')) return run(step > 0 ? 'indent' : 'outdent');
    for (const block of blocks()) {
      const level = Number(/indent-(\d)/.exec(block.className)?.[1] ?? 0);
      const next = Math.min(3, Math.max(0, level + step));
      block.classList.remove('indent-1', 'indent-2', 'indent-3');
      if (next) block.classList.add(`indent-${next}`);
    }
    return changed();
  };
  const align = button('format_align_left', 'Change alignment (left, centre, right, justified)', () => {
    const picked = blocks();
    if (!picked.length) return;
    const now = ALIGN.find((side) => picked[0].classList.contains(`align-${side}`)) ?? 'left';
    const next = ALIGN[(ALIGN.indexOf(now) + 1) % ALIGN.length];
    for (const block of picked) {
      block.classList.remove('align-center', 'align-right', 'align-justify');
      if (next !== 'left') block.classList.add(`align-${next}`);
    }
    changed();
  });

  const link = button('link', 'Link', () => {
    const url = window.prompt('Link address (https://…)')?.trim();
    if (url && SAFE_LINK.test(url)) run('createLink', url);
  });
  const file = el('input', { type: 'file', accept: IMAGE_TYPES, hidden: true });
  file.onchange = async () => {
    const picked = file.files[0];
    file.value = '';
    if (!picked || !upload) return;
    try {
      const path = await upload(picked);
      const alt = (window.prompt('Describe the picture (for people who cannot see it)') ?? '').replace(/[\[\]\n]/g, ' ').trim();
      restore();
      const selection = window.getSelection();
      const at = range ?? selection.getRangeAt(0);
      at.collapse(false);
      at.insertNode(chip(path, alt));
      at.collapse(false);
      changed();
    } catch {
      // The status line already says what went wrong.
    }
  };
  const clear = button('format_clear', 'Clear formatting', () => {
    for (const block of blocks()) block.removeAttribute('class');
    run('removeFormat');
    run('formatBlock', 'p');
    changed();
  });

  const group = (...children) => el('span', { className: 'toolbar__group' }, ...children);
  const toolbar = el('div', { className: 'toolbar', hidden: true },
    group(font, style),
    group(command('format_bold', 'Bold', 'bold'), command('format_italic', 'Italic', 'italic'),
      command('format_underlined', 'Underline', 'underline'), command('strikethrough_s', 'Strikethrough', 'strikeThrough')),
    group(command('superscript', 'Superscript', 'superscript'), command('subscript', 'Subscript', 'subscript')),
    group(button('format_quote', 'Quote', wrap('blockquote')), button('code', 'Code block', wrap('pre'))),
    group(command('format_list_numbered', 'Numbered list', 'insertOrderedList'), command('format_list_bulleted', 'Bulleted list', 'insertUnorderedList'),
      button('format_indent_decrease', 'Decrease indent', indent(-1)), button('format_indent_increase', 'Increase indent', indent(1)), align),
    group(link, button('image', 'Add image', () => file.click()), clear),
    file);
  toolbar.setAttribute('role', 'toolbar');
  toolbar.setAttribute('aria-label', 'Formatting');

  // Keeps the selection, and shows its style, font and alignment in the toolbar.
  function remember() {
    const selection = window.getSelection();
    if (!selection.rangeCount || !rich.contains(selection.anchorNode)) return;
    range = selection.getRangeAt(0).cloneRange();
    const block = (selection.anchorNode.nodeType === 1 ? selection.anchorNode : selection.anchorNode.parentElement).closest(BLOCKS);
    const inside = block && rich.contains(block) ? block : null;
    style.value = /^H[1-4]$/.test(inside?.tagName) ? inside.tagName.toLowerCase() : 'p';
    font.value = ['font-serif', 'font-mono'].find((c) => inside?.classList.contains(c)) ?? '';
    const side = ALIGN.find((s) => inside?.classList.contains(`align-${s}`)) ?? 'left';
    align.replaceChildren(icon(`format_align_${side}`));
  }
  for (const type of ['keyup', 'mouseup', 'focus']) rich.addEventListener(type, remember);
  rich.addEventListener('blur', remember);

  // Turns rich text edits back into Markdown.
  const sync = () => {
    if (dirty) source.value = toMarkdown(rich);
    dirty = false;
  };

  const toggle = el('input', { type: 'checkbox', className: 'switch' });
  toggle.setAttribute('role', 'switch');
  toggle.onchange = () => {
    notice.textContent = '';
    if (toggle.checked) {
      const nodes = toNodes(source.value);
      if (!nodes) {
        toggle.checked = false;
        notice.textContent = 'This text has tables or HTML that rich text cannot keep. Edit it in Markdown.';
        return;
      }
      document.execCommand('defaultParagraphSeparator', false, 'p');
      rich.replaceChildren(...nodes);
      range = null;
      dirty = false;
    } else sync();
    source.hidden = toggle.checked;
    rich.hidden = toolbar.hidden = !toggle.checked;
  };
  rich.addEventListener('input', () => { dirty = true; });
  // Pasted text arrives without outside styling.
  rich.addEventListener('paste', (event) => {
    event.preventDefault();
    document.execCommand('insertText', false, event.clipboardData.getData('text/plain'));
  });

  const node = el('div', { className: 'editor' },
    el('div', { className: 'editor__head' },
      el('span', { textContent: 'Body. Images: ![description](images/file.png)' }),
      el('label', { className: 'check' }, toggle, 'Rich text')),
    notice, toolbar, source, rich);
  return { node, read: () => { sync(); return source.value; } };
}
