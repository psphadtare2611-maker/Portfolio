import { PROJECTS } from './projects.js';

const external = 'target="_blank" rel="noopener"';

function windowMarkup(p, i) {
  return `
    <article class="win" data-i="${i}" aria-labelledby="win-title-${i}">
      <button class="win-shot" type="button" tabindex="-1" aria-label="Show ${p.title}">
        <img src="${p.shot}" alt="${p.alt}" width="1400" height="875" loading="${i ? 'lazy' : 'eager'}" />
      </button>
      <i class="grab" aria-hidden="true"></i>
      <div class="win-info">
        <p class="kind">${p.kind}</p>
        <h3 id="win-title-${i}">${p.title}</h3>
        <p class="text">${p.text}</p>
        <ul class="facts">
          ${p.facts.map(([n, l]) => `<li><b>${n}</b><span>${l}</span></li>`).join('')}
        </ul>
        <p class="tech">${p.stack.join(' · ')}</p>
        ${p.links.length ? `<div class="win-links">${p.links.map(([l, u], k) => `<a class="pill ${k ? 'ghost' : 'solid'}" href="${u}" ${external}>${l}</a>`).join('')}</div>` : ''}
        ${p.note ? `<p class="note">${p.note}</p>` : ''}
      </div>
    </article>`;
}

export function buildBay(root, onPick) {
  root.innerHTML = `
    <div class="bay-track">${PROJECTS.map(windowMarkup).join('')}</div>
    <div class="ticks" role="tablist" aria-label="Choose a project">
      ${PROJECTS.map((p, i) => `<button type="button" role="tab" aria-label="${p.title}" data-i="${i}"></button>`).join('')}
    </div>`;

  const windows = [...root.querySelectorAll('.win')];
  const ticks = [...root.querySelectorAll('.ticks button')];
  [...windows, ...ticks].forEach((el) => {
    const hit = el.matches('.win') ? el.querySelector('.win-shot') : el;
    hit.addEventListener('click', () => onPick(Number(el.dataset.i)));
  });

  let active = -1;

  return function update(q, reveal) {
    const wide = window.innerWidth >= 1000;
    const W = windows[0].querySelector('.win-shot').offsetWidth;
    const infoW = wide ? windows[0].querySelector('.win-info').offsetWidth + 16 : 0;
    const spread = wide ? W * 0.5 + infoW * 0.5 + W * 0.42 : W * 1.06;

    windows.forEach((el, i) => {
      const d = i - q;
      const dist = Math.abs(d);
      const focus = Math.max(0, 1 - dist);
      const side = Math.max(-1.6, Math.min(1.6, d));
      const scale = 1 - 0.42 * Math.min(1, dist);
      const x = side * spread - (wide ? (infoW / 2) * focus : 0);
      const lift = (1 - reveal) * 90;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${lift.toFixed(1)}px, 0) rotateY(${(-side * 20).toFixed(2)}deg) scale(${scale.toFixed(4)})`;
      el.style.opacity = (reveal * Math.max(0, Math.min(1, 1.9 - dist))).toFixed(3);
      el.style.zIndex = String(10 - Math.round(dist));
      el.style.setProperty('--focus', focus.toFixed(3));
    });

    const now = Math.round(q);
    if (now !== active) {
      active = now;
      windows.forEach((el, i) => {
        el.classList.toggle('on', i === now);
        el.toggleAttribute('inert', i !== now && !wide);
        el.querySelector('.win-info').toggleAttribute('inert', i !== now);
        el.querySelector('.win-shot').tabIndex = i === now ? -1 : 0;
      });
      ticks.forEach((t, i) => t.setAttribute('aria-selected', String(i === now)));
    }
    root.style.pointerEvents = reveal > 0.5 ? '' : 'none';
    root.style.visibility = reveal > 0 ? 'visible' : 'hidden';
    root.querySelector('.ticks').style.opacity = reveal.toFixed(3);
  };
}
