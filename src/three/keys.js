import * as THREE from 'three';
import { road, tangent } from './track.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Car-relative point: x right, y up, z behind the car.
function car(x, y, z) {
  const t = tangent(0);
  return road(0).add(V(-t.z * x + t.x * -z, y, t.x * x + t.z * -z));
}
const R = (s, lat, h) => road(s, lat, h);

// One unbroken camera move, in the order of the reference: behind the car, along its bodywork,
// down the tunnel, out onto the street, up over the harbour, back until the city is a model.
export const KEYS = [
  { f: 0.0, pos: car(0, 1, 8.3), tgt: car(0, 2.15, -20), fov: 30 },
  { f: 0.06, pos: car(-0.45, 1, 7), tgt: car(0.15, 1.9, -20), fov: 31 },
  { f: 0.14, pos: car(1.8, 1.2, 4.7), tgt: car(0.3, 0.9, -10), fov: 40 },
  { f: 0.2, pos: car(1.2, 1.03, 1.7), tgt: car(0, 0.74, -10), fov: 56 },
  { f: 0.26, pos: car(1, 0.88, -2.3), tgt: R(40, 0.5, 1.8), fov: 62 },
  { f: 0.32, pos: R(30, 1.5, 1.9), tgt: R(90, 1, 2.3), fov: 62 },
  { f: 0.39, pos: R(115, 0.5, 2.4), tgt: R(170, 0.5, 2.6), fov: 60 },
  { f: 0.46, pos: R(205, 0, 2.6), tgt: R(265, 0, 3), fov: 56 },
  { f: 0.52, pos: R(285, 0, 3.2), tgt: R(350, -2, 4), fov: 50 },
  { f: 0.58, pos: R(345, -1, 7), tgt: V(190, 4, -450), fov: 50 },
  { f: 0.64, pos: V(238, 24, -238), tgt: V(150, 0, -445), fov: 50 },
  { f: 0.7, pos: V(215, 70, -120), tgt: V(140, 0, -420), fov: 48 },
  { f: 0.76, pos: V(180, 170, 160), tgt: V(135, 10, -340), fov: 44 },
  { f: 0.83, pos: V(160, 330, 900), tgt: V(130, 40, -300), fov: 38 },
  { f: 0.91, pos: V(138, 410, 2650), tgt: V(130, 110, -260), fov: 29 },
  { f: 1.0, pos: V(130, 400, 2800), tgt: V(130, 400, -260), fov: 25 },
];

const slope = (i, key) => {
  const a = KEYS[Math.max(0, i - 1)];
  const b = KEYS[Math.min(KEYS.length - 1, i + 1)];
  return (dest) => dest.subVectors(b[key], a[key]).divideScalar(b.f - a.f);
};

const m0 = new THREE.Vector3();
const m1 = new THREE.Vector3();

function hermite(i, key, t, h, out) {
  slope(i, key)(m0);
  slope(i + 1, key)(m1);
  const p0 = KEYS[i][key];
  const p1 = KEYS[i + 1][key];
  const t2 = t * t;
  const t3 = t2 * t;
  out.set(0, 0, 0)
    .addScaledVector(p0, 2 * t3 - 3 * t2 + 1)
    .addScaledVector(m0, (t3 - 2 * t2 + t) * h)
    .addScaledVector(p1, -2 * t3 + 3 * t2)
    .addScaledVector(m1, (t3 - t2) * h);
  return out;
}

export function sampleCamera(f, pos, tgt) {
  const c = Math.min(Math.max(f, 0), 0.99999);
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1].f <= c) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const h = b.f - a.f;
  const t = (c - a.f) / h;
  hermite(i, 'pos', t, h, pos);
  hermite(i, 'tgt', t, h, tgt);
  return a.fov + (b.fov - a.fov) * (t * t * (3 - 2 * t));
}

// Keeps buildings clear of the flight path.
const flight = [];
{
  const p = new THREE.Vector3();
  const q = new THREE.Vector3();
  for (let i = 0; i <= 400; i++) {
    sampleCamera(i / 400, p, q);
    flight.push([p.x, p.y, p.z]);
  }
}
export function clearance(x, z, radius) {
  let limit = Infinity;
  for (const [px, py, pz] of flight) {
    if (Math.hypot(px - x, pz - z) < radius + 34) limit = Math.min(limit, py - 12);
  }
  return limit;
}
