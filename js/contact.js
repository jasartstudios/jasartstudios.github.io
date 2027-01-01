const form = document.querySelector('.form');

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const body = `${data.get('message')}\n\n— ${data.get('name')}`;
  window.location.href = `mailto:${form.dataset.email}?subject=${encodeURIComponent(data.get('subject'))}&body=${encodeURIComponent(body)}`;
});
