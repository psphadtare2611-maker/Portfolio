import '@fontsource-variable/inter';
import './style.css';
import { PROJECTS } from './projects.js';
import { buildBay } from './bay.js';
import { createLoader } from './loader.js';
import { initContact, initSkills } from './motion.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const range = (v, a, b) => clamp((v - a) / (b - a));
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);

// How the page's scroll length is shared out across the flight section.
const FLIGHT_END = 0.64;
const BAY_IN = [0.62, 0.68];
const BAY_SPAN = [0.69, 0.985];
const COUNT = PROJECTS.length;

const root = document.documentElement;
const flight = document.getElementById('flight');
const nav = document.querySelector('.nav');
const hero = document.getElementById('hero');
const rail = document.querySelector('.rail i');
const caps = [...document.querySelectorAll('.cap')].map((el) => ({ el, at: el.dataset.at.split(' ').map(Number) }));

const scrollFor = (p) => flight.offsetTop + p * (flight.offsetHeight - window.innerHeight);
const projectPosition = (i) => {
  const [a, b] = BAY_SPAN;
  return a + ((i + 0.08) / (COUNT - 1 + 0.16)) * (b - a);
};

function solidNav() {
  nav.classList.toggle('solid', window.scrollY > flight.offsetTop + flight.offsetHeight - window.innerHeight - 40);
}
window.addEventListener('scroll', solidNav, { passive: true });

function go(top) {
  window.scrollTo({ top, behavior: 'smooth' });
}

const update = buildBay(document.getElementById('bay'), (i) => go(scrollFor(projectPosition(i))));

function bayIndex(p) {
  const [a, b] = BAY_SPAN;
  const u = range(p, a, b) * (COUNT - 1);
  const i = Math.min(COUNT - 2, Math.floor(u));
  return i + ease(range(u - i, 0.28, 0.72));
}

function layout(p) {
  const f = clamp(p / FLIGHT_END);
  hero.style.transform = `translate3d(0, ${(-f * 620).toFixed(1)}px, 0)`;
  hero.style.opacity = (1 - range(f, 0.035, 0.1)).toFixed(3);
  hero.style.visibility = f > 0.11 ? 'hidden' : 'visible';

  for (const { el, at: [a, b] } of caps) {
    const o = range(f, a, a + 0.03) * (1 - range(f, b - 0.03, b));
    el.style.opacity = o.toFixed(3);
    el.style.transform = `translate3d(-50%, ${((1 - o) * 14).toFixed(1)}px, 0)`;
  }

  update(bayIndex(p), ease(range(p, ...BAY_IN)));
  rail.style.transform = `translateY(${(p * 400).toFixed(1)}%)`;
  return f;
}

document.querySelectorAll('[data-jump="work"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    if (root.classList.contains('still')) return;
    e.preventDefault();
    go(scrollFor(projectPosition(0)));
  });
});

const reveal = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (e.isIntersecting) {
      e.target.classList.add('seen');
      reveal.unobserve(e.target);
    }
  }
}, { threshold: 0.14 });
document.querySelectorAll('.after section').forEach((s) => reveal.observe(s));

const hasGL = (() => {
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
})();
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

initSkills(reduced);
initContact(reduced);

async function start(loader) {
  loader.set(0.1);
  const { World } = await import('./three/world.js');
  loader.set(0.4);
  await document.fonts.ready;
  loader.set(0.46);
  const low = window.innerWidth < 800 || (navigator.hardwareConcurrency || 8) < 4;
  const world = new World(document.getElementById('gl'), { low });
  await world.build((step) => loader.set(0.46 + step * 0.54));

  let target = 0;
  let current = 0;
  const measure = () => {
    target = clamp((window.scrollY - flight.offsetTop) / (flight.offsetHeight - window.innerHeight));
  };
  measure();
  current = target;
  window.addEventListener('scroll', measure, { passive: true });
  window.addEventListener('resize', () => {
    world.resize();
    measure();
    layout(current);
  });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') {
      world.setPointer(e.clientX / window.innerWidth - 0.5, e.clientY / window.innerHeight - 0.5);
    }
  }, { passive: true });

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(flight);

  let last = performance.now();
  let frames = 0;
  let spent = 0;
  let revealed = 0;
  const tick = (now) => {
    requestAnimationFrame(tick);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!visible) return;
    current += (target - current) * (1 - Math.exp(-dt * 5.5));
    if (Math.abs(target - current) < 0.00002) current = target;
    const f = layout(current);
    const glide = revealed ? 1 - range(now - revealed, 0, 2600) : 1;
    world.setProgress(f, range(current, FLIGHT_END, 1), glide * glide * glide);
    world.render(now / 1000);

    // Step quality down if this machine cannot hold a smooth frame rate.
    spent += dt;
    if (++frames === 50) {
      if (spent / frames > 1 / 32) world.lowerQuality();
      frames = 0;
      spent = 0;
    }
  };
  requestAnimationFrame(tick);
  await loader.finish(() => { revealed = performance.now(); });
}

const loader = createLoader();

if (reduced || !hasGL) {
  root.classList.add('still');
  loader.skip();
  layout(0);
  update(0, 1);
  document.querySelectorAll('.win').forEach((w) => {
    w.style.cssText = '';
    w.querySelector('.win-info').removeAttribute('inert');
  });
} else {
  layout(0);
  start(loader).catch((error) => {
    console.error(error);
    root.classList.add('still');
    loader.skip();
  });
}

