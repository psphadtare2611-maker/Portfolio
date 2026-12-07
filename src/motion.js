import { POINTS } from './circuit.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const SVG_BOX = { x: -240, y: -680, w: 740, h: 900 };

// Runs `frame(dt, now)` only while `el` is on screen.
function whileVisible(el, frame) {
  let on = false;
  let last = 0;
  const loop = (now) => {
    if (!on) return;
    // The first frame's timestamp can be slightly earlier than `last`, so never pass a negative step.
    frame(Math.min(0.1, Math.max(0, (now - last) / 1000)), now / 1000);
    last = now;
    requestAnimationFrame(loop);
  };
  new IntersectionObserver(([e]) => {
    const was = on;
    on = e.isIntersecting;
    if (on && !was) {
      last = performance.now();
      requestAnimationFrame(loop);
    }
  }).observe(el);
}

// Closed Catmull-Rom through the circuit, starting at the car's position.
export function circuitPath() {
  const n = POINTS.length;
  const p = (i) => POINTS[(i + n) % n];
  const start = 1;
  let d = `M${p(start).join(' ')}`;
  for (let k = 0; k < n; k++) {
    const i = start + k;
    const [a, b, c, e] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    const c1 = [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6];
    const c2 = [c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6];
    d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${c[0]} ${c[1]}`;
  }
  return `${d}Z`;
}

function trackMarkup(count) {
  const d = circuitPath();
  return `
    <svg viewBox="${SVG_BOX.x} ${SVG_BOX.y} ${SVG_BOX.w} ${SVG_BOX.h}" fill="none">
      <defs>
        <radialGradient id="c-halo">
          <stop offset="0" stop-color="#ff3b41" stop-opacity="0.75" />
          <stop offset="0.35" stop-color="#e5262c" stop-opacity="0.26" />
          <stop offset="1" stop-color="#e5262c" stop-opacity="0" />
        </radialGradient>
      </defs>
      <ellipse class="c-water" cx="130" cy="-440" rx="205" ry="108" />
      <ellipse class="c-water c-ripple" cx="130" cy="-440" rx="205" ry="108" />
      <text class="c-label" x="130" y="-470" text-anchor="middle">SECTOR</text>
      <text class="c-name" x="130" y="-428" text-anchor="middle"></text>
      <text class="c-num" x="486" y="196" text-anchor="end">01</text>
      <path class="c-bed" d="${d}" />
      <path class="c-flow" d="${d}" />
      <path class="c-run" d="${d}" pathLength="1" />
      <path class="c-tail" d="${d}" pathLength="1" />
      <g class="c-ticks"></g>
      <circle class="c-halo" r="74" fill="url(#c-halo)" />
      <circle class="c-car" r="9" />
    </svg>
    <span class="c-caption">One lap, ${count} sectors</span>`;
}

export function initSkills(reduced) {
  const section = document.querySelector('.skills');
  const stage = section.querySelector('.skills-stage');
  const host = document.getElementById('circuit');
  const glow = section.querySelector('.skills-glow');
  const rows = [...section.querySelectorAll('dl > div')];

  rows.forEach((row) => {
    const dd = row.querySelector('dd');
    dd.innerHTML = dd.textContent.split(', ').map((t, i) => `<span style="--i:${i}">${t}</span>`).join(' ');
  });

  host.innerHTML = trackMarkup(rows.length);
  const path = host.querySelector('.c-bed');
  const total = path.getTotalLength();
  const run = host.querySelector('.c-run');
  const tail = host.querySelector('.c-tail');
  const car = host.querySelector('.c-car');
  const halo = host.querySelector('.c-halo');
  const name = host.querySelector('.c-name');
  const num = host.querySelector('.c-num');

  const ticks = [];
  for (let i = 0; i < rows.length; i++) {
    const at = path.getPointAtLength((total * i) / rows.length);
    const ahead = path.getPointAtLength((total * i) / rows.length + 2);
    const a = (Math.atan2(ahead.y - at.y, ahead.x - at.x) * 180) / Math.PI;
    ticks.push(`<rect x="-2.5" y="-24" width="5" height="48" rx="2.5" transform="translate(${at.x.toFixed(1)} ${at.y.toFixed(1)}) rotate(${a.toFixed(1)})" />`);
  }
  const tickGroup = host.querySelector('.c-ticks');
  tickGroup.innerHTML = ticks.join('');
  const tickEls = [...tickGroup.children];

  let sector = -1;
  const setSector = (next, finished) => {
    rows.forEach((r, i) => {
      r.classList.toggle('lit', i <= next);
      r.classList.toggle('now', i === next && !finished);
    });
    tickEls.forEach((t, i) => t.classList.toggle('lit', i <= next));
    if (next === sector) return;
    sector = next;
    name.textContent = rows[next].querySelector('dt').textContent;
    num.textContent = String(next + 1).padStart(2, '0');
    num.classList.remove('flip');
    void num.getBBox();
    num.classList.add('flip');
  };

  const place = (lap) => {
    const p = path.getPointAtLength(total * lap);
    car.setAttribute('cx', p.x);
    car.setAttribute('cy', p.y);
    halo.setAttribute('cx', p.x);
    halo.setAttribute('cy', p.y);
    run.style.strokeDasharray = `${lap} 1`;
    const tailLength = Math.min(lap, 0.055);
    tail.style.strokeDasharray = `${tailLength} 1`;
    tail.style.strokeDashoffset = `${-(lap - tailLength)}`;
    return p;
  };

  if (reduced) {
    section.classList.add('calm');
    place(0.999);
    setSector(rows.length - 1, true);
    return;
  }

  const pinned = window.matchMedia('(min-width: 1000px) and (min-height: 600px)');
  const progress = () => {
    const r = section.getBoundingClientRect();
    const vh = window.innerHeight;
    if (pinned.matches) return clamp(-r.top / (r.height - vh));
    return clamp((vh * 0.6 - r.top) / r.height);
  };

  let lap = progress();
  const frame = (dt) => {
    lap += (clamp((progress() - 0.03) / 0.92) - lap) * (1 - Math.exp(-dt * 6));
    const p = place(lap);
    setSector(clamp(Math.floor(lap * rows.length), 0, rows.length - 1), lap > 0.985);

    const box = host.querySelector('svg').getBoundingClientRect();
    const view = stage.getBoundingClientRect();
    const scale = Math.min(box.width / SVG_BOX.w, box.height / SVG_BOX.h);
    const left = box.left + (box.width - SVG_BOX.w * scale) / 2 + (p.x - SVG_BOX.x) * scale - view.left;
    const top = box.top + (box.height - SVG_BOX.h * scale) / 2 + (p.y - SVG_BOX.y) * scale - view.top;
    glow.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`;
  };
  place(lap);
  setSector(0, false);
  whileVisible(section, frame);
}

function lightSprite(rgb) {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  r.addColorStop(0, `rgba(${rgb},1)`);
  r.addColorStop(0.16, `rgba(${rgb},0.85)`);
  r.addColorStop(0.3, `rgba(${rgb},0.2)`);
  r.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = r;
  g.fillRect(0, 0, 96, 96);
  return c;
}

// A hand-drawn cousin of the 3D tunnel: rings, ceiling lights and road markings rushing at the viewer.
function tunnel(canvas) {
  const g = canvas.getContext('2d');
  const white = lightSprite('255,250,240');
  const COUNT = 16;
  let w = 1;
  let h = 1;
  let reach = 1;
  let phase = 0.3;
  let lean = 0;
  let pace = 0;

  const streaks = Array.from({ length: 34 }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    return {
      lat: side * (0.86 + Math.random() * 0.14),
      ht: -0.9 + Math.random() * 1.7,
      d: 0.5 + Math.random() * 6.5,
      v: 1.6 + Math.random() * 1.6,
      red: i % 5 === 0,
    };
  });

  const size = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    reach = Math.max(w, h * 1.1) * 0.5;
    canvas.width = w * ratio;
    canvas.height = h * ratio;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
  };
  size();
  new ResizeObserver(size).observe(canvas);

  const X = (lat, s) => w * (0.46 + lean * 0.05) + lat * reach * s + (1 - Math.min(s, 1.1) / 1.1) ** 2 * w * 0.2;
  const Y = (ht, s) => h * 0.47 + ht * h * 0.5 * s;
  const depth = (i) => 0.55 + (((i - phase) % COUNT) + COUNT) % COUNT * 0.5;

  const rail = (lat, ht, alpha) => {
    g.beginPath();
    for (let k = 0; k <= 22; k++) {
      const s = 0.05 * 1.16 ** k;
      if (k) g.lineTo(X(lat, s), Y(ht, s));
      else g.moveTo(X(lat, s), Y(ht, s));
    }
    g.strokeStyle = `rgba(255,255,255,${alpha})`;
    g.stroke();
  };

  const draw = () => {
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    g.lineWidth = 1;

    const core = g.createRadialGradient(X(0, 0.06), Y(0, 0.06), 0, X(0, 0.06), Y(0, 0.06), reach * 1.15);
    core.addColorStop(0, 'rgba(255,240,230,0.34)');
    core.addColorStop(0.28, 'rgba(229,38,44,0.13)');
    core.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = core;
    g.fillRect(0, 0, w, h);

    g.lineWidth = 1.5;
    for (let i = 0; i < COUNT; i++) {
      const s = 1 / depth(i);
      const a = clamp(s * 2) * 0.42;
      g.strokeStyle = `rgba(255,255,255,${a})`;
      g.beginPath();
      g.moveTo(X(-1, s), Y(1, s));
      g.lineTo(X(-1, s), Y(-0.55, s));
      g.quadraticCurveTo(X(-1, s), Y(-1, s), X(-0.55, s), Y(-1, s));
      g.lineTo(X(0.55, s), Y(-1, s));
      g.quadraticCurveTo(X(1, s), Y(-1, s), X(1, s), Y(-0.55, s));
      g.lineTo(X(1, s), Y(1, s));
      g.stroke();
    }
    g.lineWidth = 1;
    for (const ht of [-0.25, 0.1, 0.45, 0.8]) {
      rail(-1, ht, 0.2);
      rail(1, ht, 0.2);
    }
    g.lineWidth = 2;
    rail(-0.74, 1, 0.7);
    rail(0.74, 1, 0.7);

    for (let i = 0; i < COUNT * 2; i++) {
      const d = 0.55 + (((i - phase * 2) % (COUNT * 2)) + COUNT * 2) % (COUNT * 2) * 0.25;
      const s0 = 1 / d;
      const s1 = 1 / (d + 0.25);
      const on = i % 2 === 0;
      g.fillStyle = on ? `rgba(229,38,44,${clamp(s0 * 2.2) * 0.95})` : `rgba(240,240,240,${clamp(s0 * 2.2) * 0.8})`;
      for (const side of [-1, 1]) {
        g.beginPath();
        g.moveTo(X(side * 0.75, s0), Y(1, s0));
        g.lineTo(X(side * 0.82, s0), Y(1, s0));
        g.lineTo(X(side * 0.82, s1), Y(1, s1));
        g.lineTo(X(side * 0.75, s1), Y(1, s1));
        g.fill();
      }
    }

    for (let i = 0; i < COUNT; i++) {
      const d = depth(i);
      const s0 = 1 / d;
      const s1 = 1 / (d + 0.22);
      g.fillStyle = `rgba(255,255,255,${clamp(s0 * 1.2) * 0.5})`;
      g.beginPath();
      g.moveTo(X(-0.016, s0), Y(1, s0));
      g.lineTo(X(0.016, s0), Y(1, s0));
      g.lineTo(X(0.016, s1), Y(1, s1));
      g.lineTo(X(-0.016, s1), Y(1, s1));
      g.fill();
    }

    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < COUNT; i++) {
      const s = 1 / depth(i);
      const size = reach * 0.3 * s;
      g.globalAlpha = clamp(s * 2.4);
      for (const side of [-1, 1]) {
        const x = X(side * 0.66, s);
        const y = Y(-0.94, s);
        g.drawImage(white, x - size / 2, y - size * 0.24, size, size * 0.48);
      }
    }
    g.globalAlpha = 1;

    // Light streaks along the walls: their length follows the speed.
    g.lineCap = 'round';
    for (const t of streaks) {
      t.d -= t.v * pace * 0.016;
      if (t.d < 0.4) t.d += 7;
      const s0 = 1 / t.d;
      const s1 = 1 / (t.d + 0.12 + pace * 0.5);
      g.lineWidth = 1 + s0 * 2.4;
      g.strokeStyle = `rgba(${t.red ? '255,60,64' : '255,246,236'},${clamp(s0 * 2) * (0.25 + clamp(pace) * 0.6)})`;
      g.beginPath();
      g.moveTo(X(t.lat, s0), Y(t.ht, s0));
      g.lineTo(X(t.lat, s1), Y(t.ht, s1));
      g.stroke();
    }
    g.lineCap = 'butt';
  };

  return {
    draw,
    advance: (dt, speed, target) => {
      phase += dt * speed * 3.1;
      pace = speed;
      lean += (target - lean) * 0.06;
    },
  };
}

export function initContact(reduced) {
  const section = document.querySelector('.contact');
  const canvas = document.getElementById('drive');
  const lamps = [...section.querySelectorAll('.start-lights i')];
  const title = section.querySelector('h2');

  title.innerHTML = title.textContent.split(' ')
    .map((word, i) => `<span class="w"><span style="--i:${i}">${word}</span></span>`).join(' ');

  const road = tunnel(canvas);

  if (reduced) {
    section.classList.add('calm', 'go');
    road.draw();
    return;
  }

  section.classList.add('armed');

  let speed = 0;
  let cruise = 0;
  let scroll = window.scrollY;
  let pointer = 0;
  window.addEventListener('pointermove', (e) => { pointer = e.clientX / window.innerWidth - 0.5; }, { passive: true });

  // Start lights: five on, one at a time, then all out and away.
  const launch = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    launch.disconnect();
    lamps.forEach((lamp, i) => setTimeout(() => lamp.classList.add('on'), 120 + i * 240));
    setTimeout(() => {
      lamps.forEach((lamp) => lamp.classList.remove('on'));
      section.classList.add('go');
      cruise = 1;
    }, 120 + lamps.length * 240 + 280);
  }, { threshold: 0.4 });
  launch.observe(section);

  road.draw();
  whileVisible(section, (dt) => {
    const moved = Math.abs(window.scrollY - scroll);
    scroll = window.scrollY;
    const boost = cruise * Math.min(1.6, moved * 0.02);
    speed += (cruise + boost - speed) * (1 - Math.exp(-dt * (cruise && speed < 0.6 ? 2.4 : 4)));
    road.advance(dt, speed, pointer);
    road.draw();
  });
}
