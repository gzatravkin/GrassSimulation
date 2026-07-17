import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { SSAARenderPass } from 'three/examples/jsm/postprocessing/SSAARenderPass.js';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';

import { createTerrain } from './objects/terrain.js';
import { createSky } from './objects/sky.js';
import { createGrassField } from './objects/grass.js';
import { createFlowers } from './objects/flowers.js';
import { createDebris } from './objects/debris.js';

const CONFIG = {
  field: { width: 30, depth: 26, centerZ: -7 },
  sun: {
    direction: new THREE.Vector3(0.42, 0.155, -0.895).normalize(),
    color: new THREE.Color('#ffe0ad'),
  },
  sky: {
    zenith: new THREE.Color('#2c5382'),
    horizon: new THREE.Color('#f6a862'),
    horizonLow: new THREE.Color('#8a5636'),
    ambientSky: new THREE.Color('#9fc0e0'),
    ambientGround: new THREE.Color('#5c4a2a'),
  },
  fog: { color: new THREE.Color('#e3a568'), near: 7, far: 19 },
};

const scene = new THREE.Scene();

// eye-level view: ~1.65m eye height for a 1.8m-tall person standing in the field
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.05, 400);
camera.position.set(0.0, 1.65, 4.0);
camera.lookAt(new THREE.Vector3(2.0, 0.3, -16.0));

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.24;
document.body.appendChild(renderer.domElement);

// --- sky ---
const sky = createSky();
sky.material.uniforms.uSunDirection.value.copy(CONFIG.sun.direction);
sky.material.uniforms.uZenithColor.value.copy(CONFIG.sky.zenith);
sky.material.uniforms.uHorizonColor.value.copy(CONFIG.sky.horizon);
sky.material.uniforms.uHorizonLowColor.value.copy(CONFIG.sky.horizonLow);
sky.material.uniforms.uSunColor.value.copy(CONFIG.sun.color);
scene.add(sky.mesh);

// --- terrain ---
const terrain = createTerrain({ size: 70, segments: 110 });
scene.add(terrain.mesh);

// --- grass ---
const grass = createGrassField({
  width: CONFIG.field.width,
  depth: CONFIG.field.depth,
  centerZ: CONFIG.field.centerZ,
  cellSize: 0.098,
  bladeHeight: 0.47,
  heightAt: terrain.heightAt,
  seed: 1337,
});
scene.add(grass.mesh);

// --- flowers ---
const flowers = createFlowers({
  width: CONFIG.field.width,
  depth: CONFIG.field.depth,
  centerZ: CONFIG.field.centerZ,
  heightAt: terrain.heightAt,
  stemHeight: 0.30,
  seed: 4242,
  count: 1300,
});
scene.add(flowers.stemMesh);
scene.add(flowers.headMesh);

// --- ground debris: tiny twigs / dry leaf flecks / soil clumps ---
const debris = createDebris({
  width: CONFIG.field.width,
  depth: CONFIG.field.depth,
  centerZ: CONFIG.field.centerZ,
  heightAt: terrain.heightAt,
  seed: 909,
});
scene.add(debris.mesh);

const shadedMaterials = [terrain.material, grass.material, flowers.stemMaterial, flowers.headMaterial, debris.material];
function applyLighting() {
  for (const m of shadedMaterials) {
    if (m.uniforms.uSunDirection) m.uniforms.uSunDirection.value.copy(CONFIG.sun.direction);
    if (m.uniforms.uSunColor) m.uniforms.uSunColor.value.copy(CONFIG.sun.color);
    if (m.uniforms.uSkyColor) m.uniforms.uSkyColor.value.copy(CONFIG.sky.ambientSky);
    if (m.uniforms.uGroundColor) m.uniforms.uGroundColor.value.copy(CONFIG.sky.ambientGround);
    if (m.uniforms.uFogColor) m.uniforms.uFogColor.value.copy(CONFIG.fog.color);
    if (m.uniforms.uFogNear) m.uniforms.uFogNear.value = CONFIG.fog.near;
    if (m.uniforms.uFogFar) m.uniforms.uFogFar.value = CONFIG.fog.far;
  }
}
applyLighting();
scene.background = null;

// --- post-processing ---
// SSAARenderPass (real supersampling) gives much cleaner results than
// edge-detection AA (SMAA/FXAA) on the very thin, dense grass geometry —
// confirmed earlier. It's expensive per pass, but the actual bottleneck
// turned out to be BokehPass (removed above), not this: with that gone we
// have a lot of headroom, so this is affordable again.
const composer = new EffectComposer(renderer);
const ssaaPass = new SSAARenderPass(scene, camera);
ssaaPass.sampleLevel = 3;
composer.addPass(ssaaPass);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.55,
  0.6,
  0.86
);
composer.addPass(bloomPass);

const grainVignetteShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVignetteStrength: { value: 0.38 },
    uGrainStrength: { value: 0.035 },
    uTime: { value: 0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uVignetteStrength;
    uniform float uGrainStrength;
    uniform float uTime;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(41.3, 289.1)) + uTime) * 43758.5453);
    }

    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      vec2 c = vUv - 0.5;
      float vig = 1.0 - dot(c, c) * uVignetteStrength;
      color.rgb *= vig;
      float grain = (hash(gl_FragCoord.xy) - 0.5) * uGrainStrength;
      color.rgb += grain;
      gl_FragColor = color;
    }
  `,
};
const grainPass = new ShaderPass(grainVignetteShader);
grainPass.renderToScreen = true;
composer.addPass(grainPass);

// --- free-fly drone camera: click to look around, WASD to move, Space/Shift
// for altitude. Mouse-look prefers the Pointer Lock API (infinite mouse-look,
// cursor hidden); if the browser/embedding context refuses it (some sandboxed
// or automated contexts do), it falls back to click-and-drag looking so the
// camera is always controllable. Movement is our own (not PointerLockControls'
// built-in moveForward/moveRight) so it flies in true 3D — pitch affects
// forward travel like a drone, rather than FPS-style ground-locked walking.
const flyControls = new PointerLockControls(camera, renderer.domElement);
let flyEnabled = false;
let dragLooking = false;
let lastDragX = 0;
let lastDragY = 0;
const lookEuler = new THREE.Euler(0, 0, 0, 'YXZ');

const hint = document.createElement('div');
hint.textContent = 'click to fly — WASD move, drag/mouse to look, space/shift up/down';
Object.assign(hint.style, {
  position: 'fixed', left: '50%', bottom: '24px', transform: 'translateX(-50%)',
  color: 'rgba(255,255,255,0.85)', fontFamily: 'monospace', fontSize: '13px',
  background: 'rgba(0,0,0,0.35)', padding: '8px 14px', borderRadius: '6px',
  zIndex: '6', cursor: 'pointer', letterSpacing: '0.02em',
});
document.body.appendChild(hint);

renderer.domElement.addEventListener('click', () => {
  flyEnabled = true;
  hint.textContent = 'flying — WASD move, drag to look, space/shift up/down';
  flyControls.lock();
});
flyControls.addEventListener('lock', () => {
  hint.textContent = 'flying — WASD move, mouse look, space/shift up/down, esc to release';
});
flyControls.addEventListener('unlock', () => {
  if (flyEnabled) hint.textContent = 'flying — WASD move, drag to look, space/shift up/down';
});

renderer.domElement.addEventListener('mousedown', (e) => {
  if (flyControls.isLocked) return;
  flyEnabled = true;
  dragLooking = true;
  lastDragX = e.clientX;
  lastDragY = e.clientY;
});
window.addEventListener('mousemove', (e) => {
  if (!dragLooking || flyControls.isLocked) return;
  const dx = e.clientX - lastDragX;
  const dy = e.clientY - lastDragY;
  lastDragX = e.clientX;
  lastDragY = e.clientY;
  lookEuler.setFromQuaternion(camera.quaternion);
  lookEuler.y -= dx * 0.0028;
  lookEuler.x -= dy * 0.0028;
  lookEuler.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, lookEuler.x));
  camera.quaternion.setFromEuler(lookEuler);
});
window.addEventListener('mouseup', () => { dragLooking = false; });

// each key drives one axis with a fixed sign; held keys are tracked in a
// set so opposing keys (e.g. W+S) cancel out correctly on release
const KEY_AXES = {
  KeyW: ['forward', 1], KeyS: ['forward', -1],
  KeyD: ['right', 1], KeyA: ['right', -1],
  Space: ['up', 1], ShiftLeft: ['up', -1], ShiftRight: ['up', -1],
};
const heldKeys = new Set();
const moveState = { forward: 0, right: 0, up: 0 };
function recomputeMoveState() {
  moveState.forward = 0; moveState.right = 0; moveState.up = 0;
  for (const code of heldKeys) {
    const axis = KEY_AXES[code];
    if (axis) moveState[axis[0]] += axis[1];
  }
}
window.addEventListener('keydown', (e) => {
  if (!KEY_AXES[e.code]) return;
  heldKeys.add(e.code);
  recomputeMoveState();
});
window.addEventListener('keyup', (e) => {
  heldKeys.delete(e.code);
  recomputeMoveState();
});

let flySpeed = 3.2;
window.addEventListener('wheel', (e) => {
  if (!flyEnabled) return;
  flySpeed = Math.max(0.4, Math.min(20, flySpeed * (e.deltaY > 0 ? 0.9 : 1.1)));
});

const flyForward = new THREE.Vector3();
const flyRight = new THREE.Vector3();
const flyMove = new THREE.Vector3();
function updateFlyCamera(dt) {
  if (!flyEnabled) return;
  if (moveState.forward === 0 && moveState.right === 0 && moveState.up === 0) return;

  camera.getWorldDirection(flyForward);
  flyRight.setFromMatrixColumn(camera.matrix, 0);

  flyMove.set(0, 0, 0);
  flyMove.addScaledVector(flyForward, moveState.forward);
  flyMove.addScaledVector(flyRight, moveState.right);
  flyMove.y += moveState.up;
  if (flyMove.lengthSq() > 0) flyMove.normalize().multiplyScalar(flySpeed * dt);
  camera.position.add(flyMove);
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'i') {
    const stats = document.getElementById('stats');
    stats.style.display = stats.style.display === 'none' ? 'block' : 'none';
  }
});

function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.setSize(w, h);
}
window.addEventListener('resize', onResize);

const clock = new THREE.Clock();
let elapsedTime = 0;
let frameCount = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);
  elapsedTime += dt;
  const t = elapsedTime;

  grass.material.uniforms.uTime.value = t;
  flowers.stemMaterial.uniforms.uTime.value = t;
  flowers.headMaterial.uniforms.uTime.value = t;
  grass.material.uniforms.cameraPositionWorld.value.copy(camera.position);
  terrain.material.uniforms.cameraPositionWorld.value.copy(camera.position);
  grainPass.uniforms.uTime.value = t;

  updateFlyCamera(dt);

  composer.render();

  frameCount++;
  if (frameCount === 3) {
    const loading = document.getElementById('loading');
    if (loading) {
      loading.style.opacity = '0';
      setTimeout(() => loading.remove(), 650);
    }
    window.sceneReady = true;
  }
}
animate();

// expose for QA/iteration via devtools or playwright
window.__scene = scene;
window.__camera = camera;
window.__renderer = renderer;
window.__composer = composer;
window.__config = CONFIG;
window.__bloomPass = bloomPass;
window.__ssaaPass = ssaaPass;
window.__grainPass = grainPass;
window.__flyControls = flyControls;
window.__stats = {
  grassInstances: grass.instanceCount,
  flowerInstances: flowers.instanceCount,
  debrisInstances: debris.instanceCount,
};
document.getElementById('stats').textContent =
  `grass: ${grass.instanceCount.toLocaleString()}  flowers: ${flowers.instanceCount.toLocaleString()}  debris: ${debris.instanceCount.toLocaleString()}`;
