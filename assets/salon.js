'use strict';
const one = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
document.body.classList.add('ready');

// Reserve the layout, but leave the second and later photographs off the critical path.
function watchPhotographs() {
  const distant = all('img[data-src]');
  if (!distant.length) return;
  function reveal(image) {
    image.src = image.dataset.src;
    delete image.dataset.src;
  }
  if ('IntersectionObserver' in window) {
    const near = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        near.unobserve(entry.target);
        reveal(entry.target);
      }
    }, {rootMargin:'650px 0px'});
    distant.forEach(image => near.observe(image));
  } else distant.forEach(reveal);
}

// Measure after the film has reserved its scroll distance.
document.addEventListener('DOMContentLoaded', watchPhotographs);

// Keep the headers legible once they leave the dark parts of the photograph.
if (one('.window, .polish, .wall')) {
  const mast = one('.mast');
  function header() {
    mast.classList.toggle('at-top',scrollY < 12);
  }
  header();
  addEventListener('scroll',header,{passive:true});
  addEventListener('pageshow',header);
}

