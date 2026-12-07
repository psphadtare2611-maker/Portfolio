import * as THREE from 'three';
import { road, sweep, tangent, TUNNEL_START, TUNNEL_END } from './track.js';
import { glowTexture, ribTexture } from './textures.js';

const PROFILE = [
  [-9.5, 0], [-9.5, 2.4], [-9.5, 4.2], [-9, 5.3], [-7.6, 6.3], [-5.5, 7], [-2.8, 7.4], [0, 7.5],
  [2.8, 7.4], [5.5, 7], [7.6, 6.3], [9, 5.3], [9.5, 4.2], [9.5, 2.4], [9.5, 0],
];
const SPACING = 6.4;

export function buildTunnel() {
  const group = new THREE.Group();

  const shade = (s, j, [, h]) => {
    const height = 0.012 + 0.085 * (h / 7.5) ** 2.6;
    const pulse = 1 + 0.5 * Math.cos((s / SPACING) * Math.PI * 2);
    return height * pulse;
  };
  const inner = new THREE.Mesh(
    sweep(TUNNEL_START, TUNNEL_END, 1.2, PROFILE, { shade, vScale: 1 }),
    new THREE.MeshBasicMaterial({ map: ribTexture(), vertexColors: true, side: THREE.DoubleSide }),
  );
  group.add(inner);

  // The outside of the tunnel: visible as a covered road once the city turns into a model.
  const hullProfile = [[-11, 0], [-11, 9], [11, 9], [11, 0]];
  const hull = new THREE.Mesh(
    sweep(TUNNEL_START, TUNNEL_END, 4, hullProfile),
    new THREE.MeshStandardMaterial({ color: 0x2c2c2c, roughness: 0.8, side: THREE.DoubleSide }),
  );
  hull.castShadow = true;
  group.add(hull);

  // Oval ceiling lights in two rows, with a soft pool around each.
  const count = Math.floor((TUNNEL_END - TUNNEL_START) / SPACING) * 2;
  const disc = new THREE.CircleGeometry(1, 28);
  const lamps = new THREE.InstancedMesh(disc, new THREE.MeshBasicMaterial({
    color: new THREE.Color(5.5, 5.4, 5.2), side: THREE.DoubleSide,
  }), count);
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    map: glowTexture(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    color: new THREE.Color(0.075, 0.075, 0.075), side: THREE.DoubleSide,
  }), count);
  const sheen = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    map: glowTexture(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    color: new THREE.Color(0.05, 0.05, 0.052), side: THREE.DoubleSide,
  }), count);

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const t = new THREE.Vector3();
  const scale = new THREE.Vector3();
  let n = 0;
  for (let i = 0; i < count / 2; i++) {
    const s = TUNNEL_START + 4 + i * SPACING;
    tangent(s, t);
    const yaw = Math.atan2(t.x, t.z);
    for (const side of [-1, 1]) {
      const lat = side * 6.4;
      road(s, lat, 6.72, p);
      // Laid flat against the sloped ceiling, long axis across the road
      e.set(Math.PI / 2 - side * 0.34, 0, 0, 'YXZ');
      e.y = yaw;
      q.setFromEuler(e);
      m.compose(p, q, scale.set(0.3, 0.8, 1));
      lamps.setMatrixAt(n, m);
      p.y -= 0.03;
      m.compose(p, q, scale.set(5.2, 5.4, 1));
      pools.setMatrixAt(n, m);
      road(s, side * 3.8, 0.14, p);
      e.set(Math.PI / 2, 0, 0, 'YXZ');
      e.y = yaw;
      q.setFromEuler(e);
      m.compose(p, q, scale.set(3.4, 9, 1));
      sheen.setMatrixAt(n, m);
      n++;
    }
  }
  group.add(lamps, pools, sheen);
  return group;
}
