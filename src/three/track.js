import * as THREE from 'three';
import { POINTS } from '../circuit.js';

// The whole world hangs off one closed circuit. s = 0 is where the car sits, and s grows forward.
export const ROAD_HALF = 7;
export const TUNNEL_START = -70;
export const TUNNEL_END = 235;
export const HARBOUR = { x: 130, z: -440, rx: 215, rz: 115 };

const curve = new THREE.CatmullRomCurve3(
  POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal',
);
curve.arcLengthDivisions = 3000;

const SAMPLES = 6000;
const table = curve.getSpacedPoints(SAMPLES);
export const LENGTH = curve.getLength();

let startIndex = 0;
let best = Infinity;
table.forEach((p, i) => {
  const d = p.lengthSq();
  if (d < best) { best = d; startIndex = i; }
});

const a = new THREE.Vector3();
const b = new THREE.Vector3();

function at(s, out) {
  const f = ((startIndex + (s / LENGTH) * SAMPLES) % SAMPLES + SAMPLES) % SAMPLES;
  const i = Math.floor(f);
  return out.copy(table[i]).lerp(table[(i + 1) % SAMPLES], f - i);
}

export function tangent(s, out = new THREE.Vector3()) {
  at(s + 1, a);
  at(s - 1, b);
  return out.subVectors(a, b).normalize();
}

// Point on the road `s` metres ahead, `lat` metres to the right of centre, `h` metres up.
export function road(s, lat = 0, h = 0, out = new THREE.Vector3()) {
  const t = tangent(s);
  at(s, out);
  out.x += -t.z * lat;
  out.z += t.x * lat;
  out.y = h;
  return out;
}

export function distanceToRoad(x, z) {
  let min = Infinity;
  for (let i = 0; i < SAMPLES; i += 12) {
    const p = table[i];
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < min) min = d;
  }
  return Math.sqrt(min);
}

export const circuitPoints = () => table.filter((_, i) => i % 12 === 0);

// Extrudes a [lateral, height] profile along the road.
export function sweep(s0, s1, step, profile, { shade, vScale = 0.1 } = {}) {
  const rows = Math.ceil((s1 - s0) / step);
  const cols = profile.length;
  const position = [];
  const color = [];
  const uv = [];
  const index = [];

  const lengths = [0];
  for (let j = 1; j < cols; j++) {
    lengths[j] = lengths[j - 1] + Math.hypot(profile[j][0] - profile[j - 1][0], profile[j][1] - profile[j - 1][1]);
  }
  const total = lengths[cols - 1] || 1;

  const p = new THREE.Vector3();
  for (let i = 0; i <= rows; i++) {
    const s = s0 + ((s1 - s0) * i) / rows;
    for (let j = 0; j < cols; j++) {
      road(s, profile[j][0], profile[j][1], p);
      position.push(p.x, p.y, p.z);
      uv.push(lengths[j] / total, s * vScale);
      const c = shade ? shade(s, j, profile[j]) : 1;
      color.push(c, c, c);
    }
  }
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols - 1; j++) {
      const q = i * cols + j;
      index.push(q, q + 1, q + cols, q + 1, q + cols + 1, q + cols);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}
