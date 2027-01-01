// Entrance, tilt and sparkle effects, using the Web Animations API (no inline styles).
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function reveal() {
  const targets = document.querySelectorAll('.heading, .focus__item, .card, .metric, .feature, .experience, .tool-group, .posts__item, .form');
  const observer = new IntersectionObserver((entries) => {
    entries.filter((entry) => entry.isIntersecting).forEach(({ target }, i) => {
      observer.unobserve(target);
      target.classList.remove('reveal');
      target.animate(
        [{ opacity: 0, translate: '0 2.5rem', scale: 0.96 }, { opacity: 1, translate: '0 0', scale: 1 }],
        { duration: 600, delay: i * 90, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1.25)', fill: 'backwards' },
      );
    });
  }, { rootMargin: '0px 0px -8% 0px' });

  // Only what starts below the screen is hidden, so nothing visible flashes.
  for (const target of targets) {
    if (target.getBoundingClientRect().top < window.innerHeight) continue;
    target.classList.add('reveal');
    observer.observe(target);
  }
}

function tilt(card) {
  let current;
  const move = (x, y) => {
    const next = card.animate(
      { transform: `perspective(60rem) rotateX(${-y * 4}deg) rotateY(${x * 4}deg)` },
      { duration: 250, easing: 'ease-out', fill: 'forwards' },
    );
    next.finished.then(() => current !== next && next.cancel()).catch(() => {});
    current?.cancel();
    current = next;
  };
  card.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    const box = card.getBoundingClientRect();
    move((event.clientX - box.left) / box.width - 0.5, (event.clientY - box.top) / box.height - 0.5);
  });
  card.addEventListener('pointerleave', () => move(0, 0));
}

function sparkle(button) {
  for (let i = 0; i < 8; i += 1) {
    const star = document.createElement('span');
    star.className = 'sparkle';
    star.setAttribute('aria-hidden', 'true');
    button.append(star);
    const angle = (Math.PI * 2 * i) / 8;
    star.animate(
      [
        { translate: '0 0', scale: 0.4, opacity: 1 },
        { translate: `${Math.cos(angle) * 4}rem ${Math.sin(angle) * 2.5}rem`, scale: 1.2, opacity: 0 },
      ],
      { duration: 550, easing: 'ease-out' },
    ).finished.finally(() => star.remove());
  }
}

function progressBar() {
  const header = document.querySelector('.site-header');
  const bar = document.createElement('div');
  bar.className = 'scroll-progress';
  bar.setAttribute('aria-hidden', 'true');
  header.append(bar);
  const animation = bar.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 1000, fill: 'both' });
  animation.pause();
  const update = () => {
    const range = document.documentElement.scrollHeight - window.innerHeight;
    animation.currentTime = range > 0 ? Math.min(1, window.scrollY / range) * 999 : 0;
  };
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
}

progressBar();
if (!calm) {
  reveal();
  document.querySelectorAll('.card').forEach(tilt);
  document.addEventListener('click', (event) => {
    const button = event.target.closest('.button, .theme-toggle');
    if (button) sparkle(button);
  });
}
