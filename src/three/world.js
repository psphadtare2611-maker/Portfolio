import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { buildCar } from './car.js';
import { buildCity } from './city.js';
import { clearance, sampleCamera } from './keys.js';
import { buildRoom } from './room.js';
import { road, tangent } from './track.js';
import { buildTunnel } from './tunnel.js';

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const FilmShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, vignette: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time; uniform float vignette; varying vec2 vUv;
    float n(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec2 d = vUv - 0.5;
      c.rgb *= 1.0 - vignette * smoothstep(0.32, 0.86, length(d)) * 0.72;
      c.rgb += (n(vUv * 917.0) - 0.5) * 0.018;
      gl_FragColor = c;
    }`,
};

// Reflection map: the tunnel's ceiling lights, reduced to what a glossy car would mirror.
function reflections(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020202);
  const strip = new THREE.MeshBasicMaterial({ color: new THREE.Color(18, 18, 17.5) });
  const bar = new THREE.BoxGeometry(0.34, 0.08, 1.5);
  for (let i = -9; i <= 9; i++) {
    for (const x of [-5.2, 5.2]) {
      const m = new THREE.Mesh(bar, strip);
      m.position.set(x, 5.4, i * 3.4);
      m.rotation.z = x > 0 ? 0.3 : -0.3;
      scene.add(m);
    }
  }
  // A broad, dim panel overhead so the bodywork keeps its shape between the sharp highlights
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(9, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.2, 0.21), side: THREE.DoubleSide }));
  panel.rotation.x = Math.PI / 2;
  panel.position.y = 6.2;
  scene.add(panel);

  const wall = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.2, 0.21), side: THREE.DoubleSide });
  for (const x of [-9, 9]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(60, 1.4), wall);
    m.position.set(x, 2.4, 0);
    m.rotation.y = Math.PI / 2;
    scene.add(m);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(scene, 0.012).texture;
  pmrem.dispose();
  return env;
}

export class World {
  constructor(canvas, { low = false } = {}) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x000000, 0.012);
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.05, 16000);
    this.target = new THREE.Vector3();
    this.pointer = new THREE.Vector2();
    this.look = new THREE.Vector3();
    this.low = low;
  }

  // Builds the scene one stage at a time, pausing between stages so the loading screen can move.
  async build(onStep) {
    const stages = [
      () => { this.env = reflections(this.renderer); },
      () => {
        const { car, lamp } = buildCar(this.env);
        const t = tangent(0);
        car.position.copy(road(0));
        car.rotation.y = Math.atan2(-t.x, -t.z);
        this.lamp = lamp;
        this.scene.add(car);
      },
      () => this.scene.add(buildTunnel()),
      () => this.scene.add(buildCity(this.env, clearance)),
      () => this.scene.add(buildRoom(this.env)),
      () => this.finishSetup(),
      () => this.compile(),
      // The first frame is the slowest of all, so warm it up in two halves.
      () => {
        this.bloom.enabled = false;
        this.render(0);
        this.bloom.enabled = true;
      },
      () => this.render(0),
    ];
    for (let i = 0; i < stages.length; i++) {
      await stages[i]();
      onStep((i + 1) / stages.length);
      await new Promise((r) => setTimeout(r, 20));
    }
  }

  // Compiles every shader up front, off the main thread where the browser allows it, so nothing
  // stalls later on. The render target must match or the shaders would be compiled again.
  async compile() {
    this.renderer.setRenderTarget(this.composer.renderTarget1);
    const done = this.renderer.compileAsync(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    await done;
  }

  finishSetup() {
    const { low } = this;
    this.sun = new THREE.DirectionalLight(0xdfe3e8, 2.3);
    this.sun.position.set(-500, 900, 300);
    this.sun.target.position.set(130, 0, -300);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -760, right: 760, top: 760, bottom: -760, near: 100, far: 2600 });
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 1.2;
    this.fill = new THREE.HemisphereLight(0x9aa4b0, 0x101010, 0.55);
    this.roomKey = new THREE.DirectionalLight(0xffffff, 0);
    this.roomKey.position.set(-600, 2400, 2600);
    this.roomKey.target.position.set(130, 0, 400);
    this.scene.add(this.sun, this.sun.target, this.fill, this.roomKey, this.roomKey.target);
    this.renderer.shadowMap.needsUpdate = true;

    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: low ? 0 : 4 });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.5, 1);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.film = new ShaderPass(FilmShader);
    this.composer.addPass(this.film);

    this.pixelRatio = Math.min(window.devicePixelRatio || 1, low ? 1 : 1.5);
    this.resize();
    this.setProgress(0, 0);
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.aspect = w / h;
    this.camera.aspect = this.aspect;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.pixelRatio);
    this.composer.setSize(w, h);
  }

  lowerQuality() {
    if (this.pixelRatio > 1) {
      this.pixelRatio = 1;
      this.resize();
      return true;
    }
    if (this.bloom.enabled) {
      this.bloom.enabled = false;
      return true;
    }
    return false;
  }

  // f: 0-1 through the flight. settle: 0-1 of the slow push-in while the projects are on show.
  // arrive: 1-0 as the camera glides in behind the car when the loading screen opens.
  setProgress(f, settle, arrive = 0) {
    const cam = this.camera;
    let fov = sampleCamera(f, cam.position, this.target);
    cam.position.z -= settle * 170;
    cam.position.y -= settle * 8;
    cam.position.z += arrive * 13 * (1 - smooth(0, 0.1, f));

    // On portrait screens the project card needs the upper part of the frame, so the model sits lower.
    if (this.aspect < 1) this.target.y += 900 * smooth(0.86, 1, f);

    // Tall screens need a wider lens to keep the same sideways view.
    if (this.aspect < 1.5) {
      const tan = Math.tan(THREE.MathUtils.degToRad(fov / 2)) * (1.5 / this.aspect) ** 0.75;
      fov = THREE.MathUtils.radToDeg(Math.atan(tan)) * 2;
    }
    cam.fov = fov;
    cam.near = Math.max(0.05, cam.position.y * 0.03 - 0.1);
    cam.updateProjectionMatrix();

    const out = smooth(0.44, 0.52, f);
    this.scene.fog.density = (1 - out) * 0.0125;
    this.sun.intensity = 2.5 * smooth(0.4, 0.5, f) * (1 - 0.55 * smooth(0.82, 1, f));
    this.fill.intensity = 0.05 + 0.75 * smooth(0.42, 0.52, f);
    this.roomKey.intensity = 0.8 * smooth(0.76, 0.92, f);
    this.bloom.strength = 0.42 - 0.3 * smooth(0.5, 0.7, f) + arrive * 0.75;
    this.film.uniforms.vignette.value = 1 - 0.25 * smooth(0.6, 0.9, f);

    this.flightF = f;
  }

  setPointer(x, y) {
    this.pointer.set(x, y);
  }

  render(time) {
    const f = this.flightF;
    const hero = 1 - smooth(0.0, 0.1, f);
    this.look.lerp(this.pointer, 0.05);
    this.camera.lookAt(
      this.target.x + this.look.x * (0.5 * hero + 0.08),
      this.target.y - this.look.y * 0.3 * hero,
      this.target.z,
    );
    this.lamp.material.color.setRGB(5.2 + Math.sin(time * 3.2) * 0.6, 0.2, 0.14);
    this.film.uniforms.time.value = time % 10;
    this.composer.render();
  }
}

