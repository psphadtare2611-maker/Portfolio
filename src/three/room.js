import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { fabricBump, glowTexture } from './textures.js';

// The room is built to the same scale as the city, so 1 m of real furniture is about 900 units.
export const TABLE = { x: 130, z: -245, top: -30 };
const FLOOR = -520;

function sofa(fabric, seats, cushions) {
  const group = new THREE.Group();
  const seatW = 860;
  const width = seats * seatW;
  const box = (w, h, d, r, x, y, z, mat = fabric) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 6, r), mat);
    m.position.set(x, y, z);
    group.add(m);
    return m;
  };
  box(width + 300, 200, 1020, 50, 0, 160, 0);
  box(190, 470, 1020, 80, -width / 2 - 70, 300, 0);
  box(190, 470, 1020, 80, width / 2 + 70, 300, 0);
  for (let i = 0; i < seats; i++) {
    const x = (i - (seats - 1) / 2) * (seatW + 22);
    box(seatW, 190, 760, 80, x, 335, 90);
    box(seatW, 500, 240, 100, x, 520, -380).rotation.x = -0.09;
  }
  // Scatter cushions
  if (cushions) {
    for (const [x, rot] of [[-width / 2 + 170, 0.34], [width / 2 - 170, -0.34]]) {
      const c = box(500, 480, 170, 80, x, 700, -220);
      c.rotation.set(-0.22, rot, rot * 0.55);
    }
  }
  group.scale.y = 0.86; // low lounge seating, so the model reads over the top of it
  return group;
}

export function buildRoom(env) {
  const group = new THREE.Group();

  const bump = fabricBump();
  bump.repeat.set(3, 3);
  const fabric = new THREE.MeshStandardMaterial({ color: 0x77777b, roughness: 0.96, bumpMap: bump, bumpScale: 2.4 });

  const back = sofa(fabric, 3, true);
  back.position.set(TABLE.x, FLOOR, TABLE.z + 1440);
  back.rotation.y = Math.PI; // faces the table, back to the camera
  group.add(back);

  for (const side of [-1, 1]) {
    const s = sofa(fabric, 2, false);
    s.position.set(TABLE.x + side * 1500, FLOOR, TABLE.z - 200);
    s.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    group.add(s);
  }

  // Oval table with a soft, glossy edge
  const profile = new THREE.SplineCurve([
    [0, 0], [860, 0], [900, -14], [916, -44], [900, -76], [640, -112], [480, -128],
  ].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(48).reverse();
  const top = new THREE.LatheGeometry(profile, 96);
  const table = new THREE.Mesh(top, new THREE.MeshStandardMaterial({
    color: 0x3e3e40, roughness: 0.46, metalness: 0.15, envMap: env, envMapIntensity: 0.32,
  }));
  table.scale.set(0.76, 1, 0.58);
  table.position.set(TABLE.x, TABLE.top, TABLE.z);
  group.add(table);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(260, 330, TABLE.top - FLOOR - 120, 48), new THREE.MeshStandardMaterial({ color: 0x070707, roughness: 0.6 }));
  stem.position.set(TABLE.x, (TABLE.top + FLOOR - 120) / 2, TABLE.z);
  group.add(stem);

  // A dim pool of light on the floor is all that is visible of the room.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(13000, 13000), new THREE.MeshBasicMaterial({
    map: glowTexture(), color: new THREE.Color(0.1, 0.1, 0.105), transparent: true, depthWrite: false,
  }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(TABLE.x, FLOOR, TABLE.z + 500);
  group.add(floor);

  return group;
}
