// The list is complete without JavaScript; this collapses it and enables the toggle.
const toolset = document.querySelector('.toolset');
const button = toolset.querySelector('.toolset__toggle');
const label = button.querySelector('.toolset__label');
const total = toolset.querySelectorAll('.tool').length;

const tools = [...toolset.querySelectorAll('.tool')];
const syncHidden = () => {
  const collapsed = toolset.classList.contains('is-collapsed');
  for (const tool of tools) tool.inert = false;
  if (!collapsed) return;
  const top = tools[0].offsetTop;
  for (const tool of tools) tool.inert = tool.offsetTop > top;
};
window.addEventListener('resize', syncHidden);

const setOpen = (open) => {
  toolset.classList.toggle('is-collapsed', !open);
  button.setAttribute('aria-expanded', String(open));
  label.textContent = open ? 'Show fewer tools' : `Show all ${total} tools`;
  syncHidden();
};

button.addEventListener('click', () => {
  const open = button.getAttribute('aria-expanded') !== 'true';
  setOpen(open);
  if (!open) toolset.scrollIntoView({ block: 'nearest' });
});

button.hidden = false;
setOpen(false);
