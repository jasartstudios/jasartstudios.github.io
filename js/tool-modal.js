// Opens a tool's description in a dialog. The browser handles Escape, focus trapping and focus return.
const modal = document.querySelector('.tool-modal');
const thumb = modal.querySelector('.tool-modal__thumb');
const title = modal.querySelector('.tool-modal__title');
const body = modal.querySelector('.tool-modal__body');

document.querySelector('.toolset').addEventListener('click', (event) => {
  const tool = event.target.closest('.tool__button');
  if (!tool) return;
  thumb.replaceChildren(tool.querySelector('.tool__logo').cloneNode(true));
  title.textContent = tool.querySelector('.tool__name').textContent;
  body.firstElementChild.textContent = tool.dataset.description;
  modal.showModal();
  body.scrollTop = 0;
});

for (const button of modal.querySelectorAll('.tool-modal__x, .tool-modal__close')) {
  button.addEventListener('click', () => modal.close());
}
