'use strict';

// Dnešní otevírací doba podle pražského času, bez ohledu na pásmo návštěvníka.
function openingToday(now) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en', {
    timeZone: 'Europe/Prague', weekday: 'short', hour: 'numeric', hourCycle: 'h23'
  }).formatToParts(now).map(part => [part.type, part.value]));
  const saturday = parts.weekday === 'Sat';
  if (parts.weekday === 'Sun' || saturday && parts.hour >= 17) return 'Zavřeno, otevíráme v pondělí v 10:00';
  if (parts.hour >= 19) return 'Dnes už zavřeno, zítra od ' + (parts.weekday === 'Fri' ? '11:00' : '10:00');
  return saturday ? 'Dnes 11:00–17:00' : 'Dnes 10:00–19:00';
}
const today = one('.today');
const showToday = () => { today.textContent = openingToday(new Date()); today.classList.remove('js-late'); };
showToday();
setInterval(showToday, 60000);

// Filmové pásy jedou při rolování proti sobě.
const films = all('.film');
let frame;
function positionFilms() {
  frame = null;
  films.forEach((film, index) => {
    if (reduce.matches) return film.style.transform = '';
    const { top, height, width } = film.getBoundingClientRect();
    const progress = Math.max(0, Math.min(1, (innerHeight - top) / (innerHeight + height)));
    film.style.transform = `translateX(${(film.parentNode.clientWidth - width) * (index ? 1 - progress : progress)}px)`;
  });
}
function scheduleFilms() {
  frame ??= requestAnimationFrame(positionFilms);
}
addEventListener('scroll', scheduleFilms, { passive: true });
addEventListener('resize', scheduleFilms);
reduce.addEventListener('change', scheduleFilms);
scheduleFilms();

// Červená tužka zakroužkuje vybraný snímek, až když je vidět.
const pick = one('.pick');
if (!reduce.matches) {
  pick.classList.add('waiting');
  new IntersectionObserver((entries, observer) => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    pick.classList.remove('waiting');
    observer.disconnect();
  }, { threshold: .5 }).observe(pick);
}

const wall = one('.wall');
wall.addEventListener('pointermove', event => {
  if (!reduce.matches && event.pointerType === 'mouse') wall.style.setProperty('--x', event.clientX / innerWidth * 2 - 1);
});
