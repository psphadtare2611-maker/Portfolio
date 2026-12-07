import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ledTexture, nameDecal } from './textures.js';

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t2 * t);
}

// Skins smooth superellipse cross-sections along z. This is what gives the bodywork its long,
// unbroken reflections.
function loft(sections, { exponent = 2.5, around = 40, between = 8 } = {}) {
  const rings = [];
  const keys = ['z', 'w', 'h', 'y', 'x'];
  const get = (i, k) => {
    const s = sections[Math.min(sections.length - 1, Math.max(0, i))];
    return s[k] ?? 0;
  };
  for (let i = 0; i < sections.length - 1; i++) {
    for (let t = 0; t < between; t++) {
      const f = t / between;
      const ring = {};
      for (const k of keys) ring[k] = catmull(get(i - 1, k), get(i, k), get(i + 1, k), get(i + 2, k), f);
      rings.push(ring);
    }
  }
  const last = sections[sections.length - 1];
  rings.push({ x: 0, ...last });

  const position = [];
  const index = [];
  const pow = 2 / exponent;
  rings.forEach((r) => {
    for (let j = 0; j < around; j++) {
      const a = (j / around) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      position.push(
        r.x + Math.sign(c) * Math.abs(c) ** pow * r.w,
        r.y + Math.sign(s) * Math.abs(s) ** pow * r.h,
        r.z,
      );
    }
  });
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < around; j++) {
      const q = i * around + j;
      const n = i * around + ((j + 1) % around);
      index.push(q, q + around, n, n, q + around, n + around);
    }
  }
  // End caps
  for (const [i, flip] of [[0, false], [rings.length - 1, true]]) {
    const r = rings[i];
    const c = position.length / 3;
    position.push(r.x, r.y, r.z);
    for (let j = 0; j < around; j++) {
      const q = i * around + j;
      const n = i * around + ((j + 1) % around);
      if (flip) index.push(c, q, n);
      else index.push(c, n, q);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

function airfoil(chord, thick, span) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(chord * 0.2, thick, chord * 0.6, thick * 0.9, chord, thick * 0.1);
  s.bezierCurveTo(chord * 0.6, -thick * 0.1, chord * 0.2, -thick * 0.3, 0, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: span, bevelEnabled: false, curveSegments: 10 });
  g.translate(0, 0, -span / 2);
  g.rotateY(Math.PI / 2);
  return g;
}

function plate(points, thickness) {
  const s = new THREE.Shape();
  points.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: thickness, bevelEnabled: false });
  g.translate(0, 0, -thickness / 2);
  g.rotateY(-Math.PI / 2);
  return g;
}

function rod(a, b, r) {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  const len = A.distanceTo(B);
  const g = new THREE.CylinderGeometry(r, r, len, 6);
  g.scale(1, 1, 0.45);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  g.applyQuaternion(q);
  g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  return g;
}

function tyreGeometry(R, W) {
  const hw = W / 2;
  const hub = R * 0.56;
  const pts = [
    [hub, -hw * 0.82], [R * 0.72, -hw * 0.98], [R * 0.9, -hw], [R * 0.98, -hw * 0.9], [R, -hw * 0.66],
    [R, hw * 0.66], [R * 0.98, hw * 0.9], [R * 0.9, hw], [R * 0.72, hw * 0.98], [hub, hw * 0.82],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(36), 64);
  g.rotateZ(Math.PI / 2);
  return g;
}

function wheel(R, W, mats) {
  const group = new THREE.Group();
  group.add(new THREE.Mesh(tyreGeometry(R, W), mats.tyre));

  const stripe = new THREE.Mesh(new THREE.TorusGeometry(R * 0.86, R * 0.018, 8, 72), mats.stripe);
  stripe.rotation.y = Math.PI / 2;
  for (const side of [-1, 1]) {
    const m = stripe.clone();
    m.position.x = side * W * 0.492;
    group.add(m);
  }

  const dish = new THREE.CylinderGeometry(R * 0.58, R * 0.5, W * 0.9, 40, 1, true);
  dish.rotateZ(Math.PI / 2);
  group.add(new THREE.Mesh(dish, mats.metal));
  const face = new THREE.CircleGeometry(R * 0.56, 40);
  for (const side of [-1, 1]) {
    const m = new THREE.Mesh(face, mats.rim);
    m.rotation.y = side * Math.PI / 2;
    m.position.x = side * W * 0.42;
    group.add(m);
  }
  return group;
}

export function buildCar(env) {
  const car = new THREE.Group();

  const body = new THREE.MeshPhysicalMaterial({
    color: 0x08080a, metalness: 0.9, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06,
    envMap: env, envMapIntensity: 1.5,
  });
  const carbon = new THREE.MeshStandardMaterial({ color: 0x050505, metalness: 0.5, roughness: 0.42, envMap: env, envMapIntensity: 1.2 });
  const mats = {
    tyre: new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.46, metalness: 0.1, envMap: env, envMapIntensity: 1.0 }),
    stripe: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.75, 0.03, 0.04) }),
    metal: new THREE.MeshStandardMaterial({ color: 0x161616, metalness: 1, roughness: 0.3, envMap: env }),
    rim: new THREE.MeshStandardMaterial({ color: 0x0e0e0e, metalness: 0.9, roughness: 0.35, envMap: env }),
  };

  // Monocoque, nose and engine cover
  car.add(new THREE.Mesh(loft([
    { z: -2.98, w: 0.07, h: 0.035, y: 0.2 },
    { z: -2.45, w: 0.12, h: 0.07, y: 0.26 },
    { z: -1.65, w: 0.19, h: 0.125, y: 0.36 },
    { z: -0.95, w: 0.26, h: 0.2, y: 0.45 },
    { z: -0.45, w: 0.33, h: 0.26, y: 0.46 },
    { z: 0.05, w: 0.36, h: 0.3, y: 0.46 },
    { z: 0.35, w: 0.34, h: 0.42, y: 0.52 },
    { z: 0.85, w: 0.28, h: 0.38, y: 0.5 },
    { z: 1.45, w: 0.19, h: 0.26, y: 0.46 },
    { z: 2.05, w: 0.11, h: 0.15, y: 0.42 },
    { z: 2.5, w: 0.055, h: 0.07, y: 0.4 },
  ], { exponent: 2.4, between: 10 }), body));

  // Sidepods
  const pod = loft([
    { z: -0.6, w: 0.08, h: 0.1, y: 0.42, x: 0.42 },
    { z: -0.32, w: 0.25, h: 0.17, y: 0.41, x: 0.56 },
    { z: 0.2, w: 0.35, h: 0.2, y: 0.39, x: 0.6 },
    { z: 0.8, w: 0.3, h: 0.19, y: 0.34, x: 0.53 },
    { z: 1.35, w: 0.17, h: 0.13, y: 0.28, x: 0.38 },
    { z: 1.85, w: 0.07, h: 0.07, y: 0.22, x: 0.25 },
  ], { exponent: 3, between: 10 });
  const podL = new THREE.Mesh(pod, body);
  const podR = new THREE.Mesh(pod, body);
  podR.scale.x = -1;
  car.add(podL, podR);

  // Cockpit, helmet, airbox
  const seat = loft([
    { z: -0.62, w: 0.09, h: 0.03, y: 0.715 }, { z: -0.25, w: 0.2, h: 0.075, y: 0.73 },
    { z: 0.05, w: 0.2, h: 0.07, y: 0.77 }, { z: 0.14, w: 0.09, h: 0.03, y: 0.8 },
  ]);
  car.add(new THREE.Mesh(seat, new THREE.MeshStandardMaterial({ color: 0x020202, roughness: 0.8 })));
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.125, 28, 20), new THREE.MeshPhysicalMaterial({
    color: 0x1a1a1c, metalness: 0.4, roughness: 0.25, clearcoat: 1, envMap: env, envMapIntensity: 2,
  }));
  helmet.position.set(0, 0.83, -0.06);
  car.add(helmet);

  // Spine fin, halo
  const fin = plate([[0.45, 0.9], [2.3, 0.56], [2.3, 0.44], [0.45, 0.72]], 0.012);
  car.add(new THREE.Mesh(fin, carbon));
  const haloCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.27, 0.76, 0.14), new THREE.Vector3(-0.27, 0.9, -0.05), new THREE.Vector3(-0.18, 0.96, -0.3),
    new THREE.Vector3(0, 0.98, -0.42), new THREE.Vector3(0.18, 0.96, -0.3), new THREE.Vector3(0.27, 0.9, -0.05),
    new THREE.Vector3(0.27, 0.76, 0.14),
  ]);
  car.add(new THREE.Mesh(new THREE.TubeGeometry(haloCurve, 48, 0.022, 10), body));
  car.add(new THREE.Mesh(rod([0, 0.98, -0.42], [0, 0.7, -0.66], 0.022), body));

  // Floor
  const floorShape = new THREE.Shape();
  [[-0.2, -1.7], [0.2, -1.7], [0.74, -0.75], [0.8, 1.45], [0.6, 2.3], [-0.6, 2.3], [-0.8, 1.45], [-0.74, -0.75]]
    .forEach(([x, z], i) => (i ? floorShape.lineTo(x, z) : floorShape.moveTo(x, z)));
  floorShape.closePath();
  const floor = new THREE.ExtrudeGeometry(floorShape, { depth: 0.03, bevelEnabled: false });
  floor.rotateX(Math.PI / 2);
  floor.translate(0, 0.09, 0);
  car.add(new THREE.Mesh(floor, carbon));

  // Rear wing
  const rearWing = mergeGeometries([
    airfoil(0.36, 0.055, 1.08).translate(0, 1.01, 2.28),
    airfoil(0.17, 0.03, 1.08).rotateX(-0.42).translate(0, 1.09, 2.6),
    airfoil(0.22, 0.03, 0.98).translate(0, 0.72, 2.34),
    rod([0, 0.5, 2.3], [0, 1.02, 2.42], 0.016),
    rod([0.05, 0.42, 2.34], [0.05, 0.78, 2.46], 0.012),
    rod([-0.05, 0.42, 2.34], [-0.05, 0.78, 2.46], 0.012),
  ].map((g) => g.toNonIndexed()));
  rearWing.computeVertexNormals();
  car.add(new THREE.Mesh(rearWing, carbon));
  const endplate = plate([[2.2, 0.56], [2.82, 0.6], [2.86, 1.18], [2.36, 1.2], [2.2, 1.04]], 0.018);
  for (const side of [-1, 1]) {
    const m = new THREE.Mesh(endplate, body);
    m.position.x = side * 0.545;
    car.add(m);
  }
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.09), new THREE.MeshBasicMaterial({
    map: nameDecal('PHADTARE'), transparent: true, color: new THREE.Color(0.7, 0.7, 0.72), side: THREE.DoubleSide,
  }));
  decal.position.set(0, 1.066, 2.615);
  decal.rotation.x = 0.32;
  car.add(decal);

  // Diffuser, crash structure, rain light
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.2, 0.42).translate(0, 0.2, 2.25), carbon);
  car.add(diffuser);
  const strakes = [];
  for (let i = -3; i <= 3; i++) strakes.push(new THREE.BoxGeometry(0.008, 0.2, 0.34).translate(i * 0.15, 0.2, 2.5));
  car.add(new THREE.Mesh(mergeGeometries(strakes), body));
  car.add(new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.5).translate(0, 0.4, 2.42), carbon));

  const led = ledTexture();
  const light = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.2), new THREE.MeshBasicMaterial({
    map: led, color: new THREE.Color(5.2, 0.2, 0.14),
  }));
  light.position.set(0, 0.34, 2.69);
  car.add(light);
  car.add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.02).translate(0, 0.34, 2.675), carbon));

  // Front wing
  const frontWing = mergeGeometries([
    airfoil(0.34, 0.03, 1.86).translate(0, 0.1, -3.12),
    airfoil(0.22, 0.025, 1.8).rotateX(-0.28).translate(0, 0.17, -2.86),
    airfoil(0.15, 0.02, 1.74).rotateX(-0.5).translate(0, 0.25, -2.68),
  ].map((g) => g.toNonIndexed()));
  frontWing.computeVertexNormals();
  car.add(new THREE.Mesh(frontWing, body));
  const frontPlate = plate([[-3.14, 0.06], [-2.56, 0.06], [-2.56, 0.32], [-2.86, 0.28], [-3.14, 0.13]], 0.014);
  for (const side of [-1, 1]) {
    const m = new THREE.Mesh(frontPlate, carbon);
    m.position.x = side * 0.94;
    car.add(m);
  }

  // Wheels and suspension
  const rods = [];
  for (const side of [-1, 1]) {
    const R = wheel(0.365, 0.44, mats);
    R.position.set(side * 0.86, 0.365, 1.85);
    const F = wheel(0.335, 0.34, mats);
    F.position.set(side * 0.86, 0.335, -1.88);
    car.add(R, F);
    const x = side * 0.7;
    rods.push(
      rod([side * 0.14, 0.5, -1.6], [x, 0.44, -1.86], 0.012),
      rod([side * 0.14, 0.5, -2.1], [x, 0.44, -1.9], 0.012),
      rod([side * 0.16, 0.28, -1.55], [x, 0.24, -1.86], 0.012),
      rod([side * 0.16, 0.28, -2.15], [x, 0.24, -1.9], 0.012),
      rod([side * 0.14, 0.52, 1.6], [x * 0.98, 0.5, 1.84], 0.012),
      rod([side * 0.14, 0.52, 2.2], [x * 0.98, 0.5, 1.88], 0.012),
      rod([side * 0.2, 0.22, 1.55], [x, 0.2, 1.84], 0.012),
      rod([side * 0.2, 0.22, 2.15], [x, 0.2, 1.88], 0.012),
    );
  }
  car.add(new THREE.Mesh(mergeGeometries(rods), carbon));

  // Contact shadow and the rain light's spill on the road
  const shadowTex = new THREE.CanvasTexture((() => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 128;
    const g = c.getContext('2d');
    g.setTransform(1, 0, 0, 2, 0, 0);
    const r = g.createRadialGradient(32, 32, 4, 32, 32, 32);
    r.addColorStop(0, 'rgba(0,0,0,0.95)');
    r.addColorStop(0.62, 'rgba(0,0,0,0.8)');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    return c;
  })());
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 8.4), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.16;
  car.add(shadow);

  return { car, lamp: light };
}

