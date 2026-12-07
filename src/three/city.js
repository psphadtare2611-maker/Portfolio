import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  circuitPoints, distanceToRoad, HARBOUR, LENGTH, road, ROAD_HALF, sweep, TUNNEL_END, TUNNEL_START,
} from './track.js';
import { kerbTexture, roadTexture } from './textures.js';

// Small seeded generator so the city comes out the same on every visit.
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CENTRE = { x: 120, z: -235 };

function outline() {
  const pts = circuitPoints();
  const N = 160;
  const radius = new Array(N).fill(0);
  for (const p of pts) {
    const a = Math.atan2(p.z - CENTRE.z, p.x - CENTRE.x);
    const i = Math.floor(((a + Math.PI) / (Math.PI * 2)) * N) % N;
    radius[i] = Math.max(radius[i], Math.hypot(p.x - CENTRE.x, p.z - CENTRE.z));
  }
  for (let i = 0; i < N; i++) {
    if (!radius[i]) radius[i] = 360;
  }
  let smooth = radius;
  for (let pass = 0; pass < 6; pass++) {
    smooth = smooth.map((_, i) => Math.max(smooth[i], (smooth[(i + 1) % N] + smooth[(i + N - 1) % N]) / 2) * 0.5
      + (smooth[(i + 1) % N] + smooth[(i + N - 1) % N]) * 0.25);
  }
  return smooth.map((r, i) => {
    const a = (i / N) * Math.PI * 2 - Math.PI;
    const R = r + 92 + Math.sin(a * 5) * 10 + Math.sin(a * 9 + 1) * 5;
    return [CENTRE.x + Math.cos(a) * R, CENTRE.z + Math.sin(a) * R, R];
  });
}

export function insideModel(x, z, border, rim) {
  const a = Math.atan2(z - CENTRE.z, x - CENTRE.x);
  const i = Math.floor(((a + Math.PI) / (Math.PI * 2)) * rim.length) % rim.length;
  return Math.hypot(x - CENTRE.x, z - CENTRE.z) < rim[i][2] - border;
}

function inHarbour(x, z, margin) {
  const dx = (x - HARBOUR.x) / (HARBOUR.rx + margin);
  const dz = (z - HARBOUR.z) / (HARBOUR.rz + margin);
  return dx * dx + dz * dz < 1;
}

function ground(rim, env) {
  const shape = new THREE.Shape();
  rim.forEach(([x, z], i) => (i ? shape.lineTo(x, z) : shape.moveTo(x, z)));
  shape.closePath();
  const hole = new THREE.Path();
  hole.absellipse(HARBOUR.x, HARBOUR.z, HARBOUR.rx, HARBOUR.rz, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 22, bevelEnabled: true, bevelSize: 5, bevelThickness: 5, bevelSegments: 3, curveSegments: 72,
  });
  geo.rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x2b2b2d, roughness: 0.82 }));
  mesh.position.y = -5.05;
  mesh.receiveShadow = true;

  const water = new THREE.Mesh(
    new THREE.CircleGeometry(1, 64),
    new THREE.MeshStandardMaterial({ color: 0x060607, metalness: 1, roughness: 0.2, envMap: env, envMapIntensity: 0.7 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.scale.set(HARBOUR.rx + 8, HARBOUR.rz + 8, 1);
  water.position.set(HARBOUR.x, -6, HARBOUR.z);

  const group = new THREE.Group();
  group.add(mesh, water);
  return group;
}

function circuit() {
  const group = new THREE.Group();
  const shade = (s) => (s > TUNNEL_START && s < TUNNEL_END ? 0.34 : 0.92);
  const tex = roadTexture();
  tex.repeat.set(1, 1);
  const asphalt = new THREE.Mesh(
    sweep(-0.0, LENGTH + 2, 3, [[-ROAD_HALF, 0.1], [0, 0.11], [ROAD_HALF, 0.1]], {
      shade: (s) => shade(s > LENGTH + TUNNEL_START ? s - LENGTH : s), vScale: 0.06,
    }),
    new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, side: THREE.DoubleSide }),
  );
  group.add(asphalt);

  // Red and white kerbs on the corners, the way a street circuit marks them
  const kerbs = [[0.125, 0.165], [0.27, 0.33], [0.38, 0.44], [0.56, 0.62], [0.7, 0.76], [0.84, 0.9]];
  const kerbGeo = [];
  for (const [a, b] of kerbs) {
    for (const side of [-1, 1]) {
      const lat = side * (ROAD_HALF + 0.9);
      kerbGeo.push(sweep(a * LENGTH, b * LENGTH, 3, [[lat - 0.9, 0.13], [lat + 0.9, 0.17]], { vScale: 0.25 }));
    }
  }
  group.add(new THREE.Mesh(mergeGeometries(kerbGeo), new THREE.MeshBasicMaterial({
    map: kerbTexture(), side: THREE.DoubleSide,
  })));

  // Barriers beside the road, outside the tunnel
  const rails = [];
  for (const side of [-1, 1]) {
    const lat = side * (ROAD_HALF + 2.4);
    rails.push(sweep(TUNNEL_END + 2, LENGTH + TUNNEL_START - 2, 4, [[lat, 0.1], [lat, 1.1], [lat + side * 0.25, 1.1], [lat + side * 0.25, 0.1]], {}));
  }
  const barrier = new THREE.Mesh(mergeGeometries(rails), new THREE.MeshStandardMaterial({ color: 0x8e8e8e, roughness: 0.55, side: THREE.DoubleSide }));
  barrier.castShadow = true;
  group.add(barrier);
  return group;
}

function gradientBox() {
  const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const pos = g.attributes.position;
  const colors = [];
  for (let i = 0; i < pos.count; i++) {
    const v = 0.4 + 0.6 * pos.getY(i);
    colors.push(v, v, v);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return g;
}

function skyline(rim, random, ceiling) {
  const group = new THREE.Group();
  const blocks = [];
  const taken = [];
  const free = (x, z, r) => taken.every((b) => (b.x - x) ** 2 + (b.z - z) ** 2 > (b.r + r) ** 2);

  const place = (x, z, w, d, h) => {
    const r = Math.max(w, d) * 0.72;
    if (!insideModel(x, z, r + 14, rim) || inHarbour(x, z, r + 22)) return false;
    if (distanceToRoad(x, z) < ROAD_HALF + 11 + r) return false;
    if (!free(x, z, r + 2)) return false;
    const limit = ceiling(x, z, r);
    if (limit < 7) return false;
    blocks.push({ x, z, w, d, h: Math.min(h, limit), rot: Math.round(random() * 3) * (Math.PI / 2) + (random() - 0.5) * 0.3 });
    taken.push({ x, z, r });
    return true;
  };

  for (let i = 0, tries = 0; i < 400 && tries < 7000; tries++) {
    const s = random() * LENGTH;
    const lat = (random() < 0.5 ? -1 : 1) * (ROAD_HALF + 14 + random() ** 1.7 * 190);
    const p = road(s, lat);
    const tall = random() < 0.09;
    const w = 12 + random() * (tall ? 16 : 24);
    const d = 12 + random() * (tall ? 16 : 24);
    const h = tall ? 46 + random() * 52 : 8 + random() * 24;
    if (place(p.x, p.z, w, d, h)) i++;
  }

  const solid = blocks.filter((_, i) => i % 9 !== 0);
  const glass = blocks.filter((_, i) => i % 9 === 0);

  const mesh = new THREE.InstancedMesh(gradientBox(), new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.74, metalness: 0.05,
  }), solid.length);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const color = new THREE.Color();
  solid.forEach((b, i) => {
    q.setFromAxisAngle(up, b.rot);
    m.compose(new THREE.Vector3(b.x, 0, b.z), q, new THREE.Vector3(b.w, b.h, b.d));
    mesh.setMatrixAt(i, m);
    const v = 0.24 + random() * 0.3;
    mesh.setColorAt(i, color.setRGB(v, v, v * 1.01));
  });
  group.add(mesh);

  // Glass towers: see-through volumes with lit edges
  const glassMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({
    color: 0x8c9499, transparent: true, opacity: 0.16, roughness: 0.2, metalness: 0.2, depthWrite: false,
  }), glass.length);
  const lines = [];
  const unit = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
  const v = new THREE.Vector3();
  glass.forEach((b, i) => {
    q.setFromAxisAngle(up, b.rot);
    m.compose(new THREE.Vector3(b.x, 0, b.z), q, new THREE.Vector3(b.w, b.h, b.d));
    glassMesh.setMatrixAt(i, m);
    for (let k = 0; k < unit.attributes.position.count; k++) {
      v.fromBufferAttribute(unit.attributes.position, k).applyMatrix4(m);
      lines.push(v.x, v.y, v.z);
    }
  });
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  group.add(glassMesh, new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: new THREE.Color(0.26, 0.27, 0.285) })));
  return { group, taken };
}

function trees(rim, random, taken, ceiling) {
  const crowns = [];
  const trunks = [];
  const add = (x, z, size) => {
    trunks.push([x, z, size]);
    const blobs = 2 + Math.floor(random() * 2);
    for (let b = 0; b < blobs; b++) {
      crowns.push({
        x: x + (random() - 0.5) * size * 1.1,
        y: size * (1.7 + random() * 0.7),
        z: z + (random() - 0.5) * size * 1.1,
        r: size * (0.72 + random() * 0.4),
      });
    }
  };
  for (let i = 0, tries = 0; i < 300 && tries < 3000; tries++) {
    const s = random() * LENGTH;
    if (s < TUNNEL_END + 10 || s > LENGTH + TUNNEL_START - 10) continue;
    const side = random() < 0.5 ? -1 : 1;
    const p = road(s, side * (ROAD_HALF + 5.5 + random() * 3));
    if (!insideModel(p.x, p.z, 8, rim) || inHarbour(p.x, p.z, 4) || ceiling(p.x, p.z, 4) < 16) continue;
    if (taken.some((b) => (b.x - p.x) ** 2 + (b.z - p.z) ** 2 < (b.r + 3) ** 2)) continue;
    add(p.x, p.z, 2.3 + random() * 1.9);
    i++;
  }

  const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({
    roughness: 0.9, flatShading: true,
  }), crowns.length);
  crown.castShadow = true;
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  crowns.forEach((b, i) => {
    m.makeScale(b.r, b.r * 0.9, b.r).setPosition(b.x, b.y, b.z);
    crown.setMatrixAt(i, m);
    const g = 0.1 + random() * 0.1;
    crown.setColorAt(i, c.setRGB(g * 0.7, g, g * 0.5));
  });
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.16, 1, 5).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x2c2926, roughness: 1 }), trunks.length);
  trunks.forEach(([x, z, size], i) => {
    m.makeScale(size * 0.9, size * 1.9, size * 0.9).setPosition(x, 0, z);
    trunk.setMatrixAt(i, m);
  });
  const group = new THREE.Group();
  group.add(crown, trunk);
  return group;
}

function hullGeometry() {
  const rings = [
    [-1, 0.02, 0.1, 0.5], [-0.72, 0.5, 0.18, 0.56], [-0.2, 1, 0.14, 0.6], [0.5, 1, 0.1, 0.6], [1, 0.82, 0.06, 0.5],
  ];
  const position = [];
  const index = [];
  const around = 14;
  rings.forEach(([z, w, keel, top]) => {
    for (let j = 0; j <= around; j++) {
      const a = (j / around) * Math.PI;
      position.push(Math.cos(a) * w * 0.5, top - Math.sin(a) ** 0.8 * (top - keel), z * 1.5);
    }
  });
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < around; j++) {
      const q = i * (around + 1) + j;
      index.push(q, q + around + 1, q + 1, q + 1, q + around + 1, q + around + 2);
    }
  }
  // Deck
  for (let i = 0; i < rings.length - 1; i++) {
    const q = i * (around + 1);
    index.push(q, q + around, q + around + 1, q + around, q + 2 * around + 1, q + around + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function marina(random) {
  const group = new THREE.Group();
  const piers = [];
  const hulls = [];
  const rows = [
    { z: HARBOUR.z - 52, x0: HARBOUR.x - 155, length: 215, facing: [-1, 1] },
    { z: HARBOUR.z + 34, x0: HARBOUR.x - 120, length: 270, facing: [-1, 1] },
  ];
  for (const r of rows) {
    piers.push(new THREE.BoxGeometry(r.length, 3, 7).translate(r.x0 + r.length / 2, -3.2, r.z));
    for (const side of r.facing) {
      for (let x = r.x0 + 12; x < r.x0 + r.length - 8;) {
        const size = 5 + random() * 6;
        if (random() > 0.14) hulls.push({ x, z: r.z + side * (3.5 + size * 1.5), size, rot: side > 0 ? 0 : Math.PI });
        x += size * 1.02 + 2;
      }
    }
  }
  const pier = new THREE.Mesh(mergeGeometries(piers), new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 0.8 }));
  pier.castShadow = true;
  group.add(pier);

  const boat = new THREE.InstancedMesh(hullGeometry(), new THREE.MeshStandardMaterial({
    color: 0x9c9c9e, roughness: 0.4, side: THREE.DoubleSide,
  }), hulls.length);
  const cabin = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.3, 1.1).translate(0, 0.72, 0.45), new THREE.MeshStandardMaterial({ color: 0x9a9a9a, roughness: 0.3 }), hulls.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  hulls.forEach((h, i) => {
    q.setFromAxisAngle(up, h.rot + (random() - 0.5) * 0.08);
    m.compose(new THREE.Vector3(h.x, -6.4, h.z), q, new THREE.Vector3(h.size, h.size, h.size));
    boat.setMatrixAt(i, m);
    cabin.setMatrixAt(i, m);
  });
  boat.castShadow = true;
  group.add(boat, cabin);
  return group;
}

// `clearance(x, z, r)` returns how tall a building may be here without blocking the camera.
export function buildCity(env, clearance) {
  const random = rng(20261102);
  const rim = outline();
  const group = new THREE.Group();
  group.add(ground(rim, env), circuit());
  const { group: blocks, taken } = skyline(rim, random, clearance);
  group.add(blocks, trees(rim, random, taken, clearance), marina(random));
  return group;
}
