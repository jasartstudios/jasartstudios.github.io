const toggle = document.querySelector('.nav-toggle');
const nav = document.getElementById('site-nav');

const setOpen = (open) => {
  nav.classList.toggle('is-open', open);
  toggle.setAttribute('aria-expanded', String(open));
};

toggle.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && nav.classList.contains('is-open')) {
    setOpen(false);
    toggle.focus();
  }
});
