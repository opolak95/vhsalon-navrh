'use strict';

const shades = one('.shades');
const hand = one('.hand');
const pour = one('.pour');
const colourName = one('.shade-name');
let selected = shades.querySelector(':checked');
const palette = Array.from(shades.querySelectorAll('input'));
let rotating = !reduce.matches, inView = false, timer;

function imageFor(name, css) {
  const img = new Image();
  img.className = css;
  img.alt = '';
  img.src = 'assets/lak/' + name + '.webp';
  return img;
}

// The original hand stays still. Its four highlights and the drop change together.
async function applyColour(input, automatic = false) {
  selected = input;
  const shade = input.value;
  const layer = shade === 'puvodni' ? null : imageFor(shade, 'paint');
  const drop = imageFor('kapka-' + shade, 'ribbon');
  try {
    await Promise.all([layer?.decode(),drop.decode()]);
  } catch {
    if (automatic) return stopRotation();
    if (selected === input) {
      selected = shades.querySelector('[data-current]');
      selected.checked = true;
      colourName.textContent = 'Odstín se nepodařilo načíst. Zůstává ' + selected.getAttribute('aria-label') + '.';
    }
    return;
  }
  if (selected !== input || (automatic && !canRotate())) return;
  const duration = reduce.matches ? 0 : automatic ? 500 : 340;
  const old = getComputedStyle(document.body).backgroundColor;
  input.checked = true;
  shades.querySelector('[data-current]').removeAttribute('data-current');
  input.setAttribute('data-current','');
  document.body.style.setProperty('--pigment',input.nextElementSibling.style.getPropertyValue('--swatch'));
  // Samovolné střídání čtečka nehlásí, ruční volbu ano.
  colourName.setAttribute('aria-live',automatic ? 'off' : 'polite');
  colourName.textContent = input.getAttribute('aria-label');
  const retiring = [one('.paint:not(.retiring)'),pour.lastElementChild].filter(Boolean);
  if (layer) hand.append(layer);
  pour.append(drop);
  for (const previous of retiring) {
    previous.classList.add('retiring');
    if (!duration) previous.remove();
    else previous.animate([{opacity:1},{opacity:0}],{duration,easing:'ease-in-out'}).onfinish = () => previous.remove();
  }
  if (!duration) return;
  for (const entering of [layer,drop]) {
    if (entering) entering.animate([{opacity:0},{opacity:1}],{duration,easing:'ease-in-out'});
  }
  // Fade a single underlay, avoiding repeated repaints of the full price list.
  for (const host of [one('.mast'),one('.polish')]) {
    const tone = document.createElement('span');
    tone.className = 'previous-tone';
    tone.style.backgroundColor = old;
    host.prepend(tone);
    tone.animate([{opacity:1},{opacity:0}],{duration,easing:'ease-in-out'}).onfinish = () => tone.remove();
  }
}

// Odstíny se střídají samy, dokud je ruka na obrazovce. Jakmile si návštěvník vybere, zůstane jeho barva.
const canRotate = () => rotating && inView && !document.hidden && !reduce.matches;
function schedule() {
  clearTimeout(timer);
  if (canRotate()) timer = setTimeout(async () => {
    const current = palette.indexOf(shades.querySelector('[data-current]'));
    await applyColour(palette[(current + 1) % palette.length],true);
    schedule();
  },1600);
}
function stopRotation() {
  rotating = false;
  clearTimeout(timer);
}
selected.setAttribute('data-current','');
shades.addEventListener('change',e => applyColour(e.target));
for (const event of ['pointerdown','keydown','focusin']) shades.addEventListener(event,stopRotation);
const watcher = new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
  schedule();
},{threshold:.35});
// Barvy se začnou střídat, až když je ruka stažená.
one('.hand img').decode().catch(() => {}).then(() => watcher.observe(hand));
document.addEventListener('visibilitychange',schedule);
reduce.addEventListener('change',schedule);
