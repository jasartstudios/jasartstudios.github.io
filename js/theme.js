const root = document.documentElement;
const button = document.querySelector('.theme-toggle');

const reflect = () => {
  const label = `Switch to ${root.dataset.theme === 'dark' ? 'light' : 'dark'} theme`;
  button.setAttribute('aria-label', label);
  button.title = label;
};

button.addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('theme', root.dataset.theme); } catch { /* storage blocked */ }
  reflect();
});

reflect();
