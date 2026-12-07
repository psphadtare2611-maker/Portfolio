import { circuitPath, SVG_BOX } from './motion.js';

const root = document.documentElement;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const LIGHT_STEP = 115;

// Named after what is really being built at that point of the load.
const STAGES = [[0, 'Warm-up lap'], [0.46, 'Laying the track'], [0.62, 'Building the city'], [0.8, 'Setting up the room'], [0.96, 'Ready']];

function seenBefore() {
  try {
    const seen = sessionStorage.getItem('paras-intro');
    sessionStorage.setItem('paras-intro', '1');
    return !!seen;
  } catch {
    return false;
  }
}

function markup() {
  const d = circuitPath();
  return `
    <i class="l-panel l-top"></i>
    <i class="l-panel l-bottom"></i>
    <i class="l-grid"></i>
    <div class="l-body">
      <svg class="l-track" viewBox="${SVG_BOX.x} ${SVG_BOX.y} ${SVG_BOX.w} ${SVG_BOX.h}" fill="none">
        <defs>
          <radialGradient id="l-halo">
            <stop offset="0" stop-color="#ff3b41" stop-opacity="0.8" />
            <stop offset="0.35" stop-color="#e5262c" stop-opacity="0.28" />
            <stop offset="1" stop-color="#e5262c" stop-opacity="0" />
          </radialGradient>
        </defs>
        <path class="c-bed" d="${d}" />
        <path class="c-flow" d="${d}" />
        <path class="c-run" d="${d}" pathLength="1" />
        <path class="c-tail" d="${d}" pathLength="1" />
        <circle class="c-halo" r="74" fill="url(#l-halo)" />
        <circle class="c-car" r="9" />
        <text class="l-pct" x="130" y="-398" text-anchor="middle">0</text>
      </svg>
      <div class="start-lights"><i></i><i></i><i></i><i></i><i></i></div>
      <p class="l-name">Paras Phadtare</p>
      <p class="l-status">Warm-up lap</p>
    </div>
    <i class="l-line"></i>`;
}

export function createLoader() {
  const el = document.getElementById('loader');
  el.innerHTML = markup();
  el.classList.add('live');

  const path = el.querySelector('.c-bed');
  const total = path.getTotalLength();
  const run = el.querySelector('.c-run');
  const tail = el.querySelector('.c-tail');
  const car = el.querySelector('.c-car');
  const halo = el.querySelector('.c-halo');
  const pct = el.querySelector('.l-pct');
  const status = el.querySelector('.l-status');
  const lamps = [...el.querySelectorAll('.start-lights i')];

  const quick = seenBefore();
  const pace = quick ? 3 : 1.05; // the fastest the lap may run, in laps per second
  let target = 0;
  let shown = 0;
  let last = performance.now();
  let stopped = false;
  let done;
  const lapped = new Promise((r) => { done = r; });

  const paint = () => {
    const p = path.getPointAtLength(total * shown);
    car.setAttribute('cx', p.x);
    car.setAttribute('cy', p.y);
    halo.setAttribute('cx', p.x);
    halo.setAttribute('cy', p.y);
    run.style.strokeDasharray = `${shown} 1`;
    const length = Math.min(shown, 0.055);
    tail.style.strokeDasharray = `${length} 1`;
    tail.style.strokeDashoffset = `${-(shown - length)}`;
    pct.textContent = String(Math.round(shown * 100));
    status.textContent = STAGES.filter(([at]) => shown >= at).pop()[1];
  };

  const frame = (now) => {
    if (stopped) return;
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    shown = Math.min(target, shown + Math.min(Math.max((target - shown) * dt * 5, dt * 0.05), dt * pace));
    paint();
    if (shown >= 0.9995) {
      done();
      return;
    }
    requestAnimationFrame(frame);
  };
  paint();
  requestAnimationFrame(frame);

  const clear = () => {
    root.classList.remove('loading');
    root.classList.add('ready');
    window.__loaderDone = true;
  };

  return {
    set(p) {
      target = Math.max(target, p);
    },

    // Lights on, lights out, then the screen splits open onto the tunnel.
    async finish(onReveal) {
      target = 1;
      await lapped;
      if (!quick) {
        for (const lamp of lamps) {
          lamp.classList.add('on');
          await wait(LIGHT_STEP);
        }
        await wait(170);
        lamps.forEach((lamp) => lamp.classList.remove('on'));
      }
      el.classList.add('cut');
      await wait(quick ? 160 : 300);
      el.classList.add('open');
      onReveal();
      clear();
      await wait(1150);
      el.remove();
    },

    skip() {
      stopped = true;
      clear();
      el.remove();
    },
  };
}
