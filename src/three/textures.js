import * as THREE from 'three';

function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function roadTexture() {
  const tex = canvas(512, 512, (g, w, h) => {
    g.fillStyle = '#464646';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) {
      const v = 44 + Math.random() * 46;
      g.fillStyle = `rgba(${v},${v},${v},0.5)`;
      g.fillRect(Math.random() * w, Math.random() * h, 1.6, 1.6);
    }
    const shine = g.createLinearGradient(0, 0, w, 0);
    shine.addColorStop(0, 'rgba(255,255,255,0)');
    shine.addColorStop(0.5, 'rgba(255,255,255,0.09)');
    shine.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = shine;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#e9e9e9';
    g.fillRect(14, 0, 9, h);
    g.fillRect(w - 23, 0, 9, h);
  });
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// Lengthwise ribs that catch the light along the tunnel walls.
export function ribTexture() {
  const tex = canvas(1024, 4, (g, w, h) => {
    g.fillStyle = '#b4b4b4';
    g.fillRect(0, 0, w, h);
    for (const u of [0.07, 0.12, 0.17, 0.22, 0.27, 0.72, 0.77, 0.81, 0.85, 0.89, 0.93]) {
      g.fillStyle = '#ffffff';
      g.fillRect(u * w, 0, 3.4, h);
      g.fillStyle = '#272727';
      g.fillRect(u * w + 3.4, 0, 7, h);
    }
  });
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function glowTexture() {
  return canvas(128, 128, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.35, 'rgba(255,255,255,0.32)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, w, w);
  });
}

export function ledTexture() {
  const tex = canvas(48, 96, (g, w, h) => {
    g.fillStyle = '#120002';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff';
    for (let y = 6; y < h; y += 12) {
      for (let x = 6; x < w; x += 12) {
        g.beginPath();
        g.arc(x, y, 3.8, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

export function kerbTexture() {
  const tex = canvas(8, 64, (g, w, h) => {
    g.fillStyle = '#b3161b';
    g.fillRect(0, 0, w, h / 2);
    g.fillStyle = '#e8e8e8';
    g.fillRect(0, h / 2, w, h / 2);
  });
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function fabricBump() {
  const tex = canvas(256, 256, (g, w, h) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 16000; i++) {
      const v = 95 + Math.random() * 100;
      g.fillStyle = `rgba(${v},${v},${v},0.55)`;
      g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1.4);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

export function nameDecal(text) {
  return canvas(1024, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#ffffff';
    g.font = '800 92px "Inter Variable", Inter, Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.letterSpacing = '12px';
    g.fillText(text, w / 2, h / 2 + 4);
  });
}
