// Scroll-linked motion through the Web Animations API, which leaves no inline styles.
const section = document.querySelector('.ai');

if (section && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const heading = section.querySelector('.glitch');
  const split = section.querySelector('.ai__split');
  const picture = section.querySelector('.tear');
  const wide = window.matchMedia('(min-width: 62rem)');

  const scrubbed = (element, frames) => {
    const animation = element.animate(frames, { duration: 1000, fill: 'both' });
    animation.pause();
    return animation;
  };

  const tilt = scrubbed(heading, [
    { transform: 'perspective(40rem) rotateY(-18deg) rotateX(8deg)' },
    { transform: 'perspective(40rem) rotateY(18deg) rotateX(-8deg)' },
  ]);

  // [sideways shift in % of the width, shear in degrees] for each strip
  const tears = [[-9, -6], [7, 10], [-5, -12], [13, 5], [-11, 11], [6, -8]];
  const strips = [...picture.children].map((strip, i) => {
    const [shift, shear] = tears[i % tears.length];
    return scrubbed(strip, [
      { transform: 'translateX(0) skewX(0deg)' },
      { transform: `translateX(${shift}%) skewX(${shear}deg)` },
    ]);
  });

  const clamp = (value) => Math.min(1, Math.max(0, value));
  let queued = false;

  const update = () => {
    queued = false;
    const view = window.innerHeight;
    const area = section.getBoundingClientRect();
    tilt.currentTime = clamp((view - area.top) / (view + area.height)) * 999;

    // Whole until well on screen. It finishes after the text beside (or above) the
    // picture has scrolled past, while part of the picture is still in view.
    // On wide screens the picture is sticky, so the whole two-column block is measured.
    const box = (wide.matches ? split : picture).getBoundingClientRect();
    const start = view * (wide.matches ? 0.15 : 0.3); // block's top edge when tearing begins
    const end = view * 0.35; // block's bottom edge when it is complete
    const progress = (start - box.top) / Math.max(1, start - end + box.height);
    for (const strip of strips) strip.currentTime = clamp(progress) * 999;
  };

  const request = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  };

  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', request);
  update();
}
