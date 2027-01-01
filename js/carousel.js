const track = document.querySelector('.carousel__track');

document.querySelector('.carousel__next').addEventListener('click', () => {
  const atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
  const step = track.firstElementChild.getBoundingClientRect().width;
  track.scrollTo({ left: atEnd ? 0 : track.scrollLeft + step, behavior: 'smooth' });
});
