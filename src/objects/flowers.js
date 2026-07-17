import * as THREE from 'three';
import noiseChunk from '../shaders/chunks/noise.glsl?raw';
import grassVert from '../shaders/grass.vert.glsl?raw';
import grassFrag from '../shaders/grass.frag.glsl?raw';
import flowerVert from '../shaders/flower.vert.glsl?raw';
import flowerFrag from '../shaders/flower.frag.glsl?raw';
import { buildUnitBladeGeometry } from '../utils/bladeGeometry.js';
import { fbm2, mulberry32 } from '../utils/noise.js';

function buildHeadGeometry(radius = 0.05, ringSegments = 12) {
  const positions = [0, 0, 0];
  const uvs = [0.5, 0.5];
  for (let i = 0; i <= ringSegments; i++) {
    const a = (i / ringSegments) * Math.PI * 2;
    positions.push(Math.cos(a) * radius, 0, Math.sin(a) * radius);
    uvs.push(0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a));
  }
  const indices = [];
  for (let i = 1; i <= ringSegments; i++) {
    indices.push(0, i, i + 1);
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

export function createFlowers({
  width = 26,
  depth = 22,
  centerZ = 0,
  heightAt = () => 0,
  stemHeight = 0.30,
  seed = 4242,
  count = 900,
} = {}) {
  const rand = mulberry32(seed);
  const halfW = width / 2;
  const zStart = centerZ - depth / 2;
  const zEnd = centerZ + depth / 2;

  const offsets = [];
  const scales = [];
  const rotations = [];
  const randoms = [];

  // a handful of "hero" blooms deliberately in the near-foreground of the
  // eye-level camera's usual view (a few meters ahead, slightly right of
  // center to match the camera's rightward gaze) for focal interest
  const heroSpots = [
    [0.8, 0.5], [1.9, -0.3], [-0.6, -0.1],
    [2.8, -1.6], [-1.6, -1.2], [0.6, -2.4],
  ];
  for (const [hx, hz] of heroSpots) {
    const y = heightAt(hx, hz);
    offsets.push(hx, y, hz);
    scales.push(1.15 + rand() * 0.5);
    rotations.push(rand() * Math.PI * 2);
    randoms.push(rand(), (rand() - 0.5) * 2.0);
  }

  let placed = heroSpots.length;
  let attempts = 0;
  while (placed < count && attempts < count * 30) {
    attempts++;
    const x = -halfW + rand() * width;
    const z = zStart + rand() * depth;
    const clusterNoise = fbm2(x * 0.09, z * 0.09, 3);
    // favor clustering: only place where cluster field is above a threshold,
    // with some probability so clusters have soft edges
    if (clusterNoise < 0.05) {
      if (rand() > 0.06) continue;
    } else if (rand() > 0.5) {
      continue;
    }

    const y = heightAt(x, z);
    const scale = 0.75 + rand() * 0.6;
    offsets.push(x, y, z);
    scales.push(scale);
    rotations.push(rand() * Math.PI * 2);
    randoms.push(rand(), (rand() - 0.5) * 2.0);
    placed++;
  }

  const instanceCount = placed;

  // --- stems (reuse grass-style bend shader, tinted green) ---
  const stemGeom = buildUnitBladeGeometry(4);
  stemGeom.instanceCount = instanceCount;
  stemGeom.setAttribute('aOffset', new THREE.InstancedBufferAttribute(new Float32Array(offsets), 3));
  stemGeom.setAttribute('aRotation', new THREE.InstancedBufferAttribute(new Float32Array(rotations), 1));
  const stemScalesWH = new Float32Array(instanceCount * 2);
  const stemTraits = new Float32Array(instanceCount * 4);
  for (let i = 0; i < instanceCount; i++) {
    stemScalesWH[i * 2] = scales[i];
    stemScalesWH[i * 2 + 1] = scales[i];
    // clamped below the seed-head/dryness thresholds so stems stay a
    // uniform mature green rather than sprouting seed heads under the bloom
    stemTraits[i * 4 + 0] = 0.42 + rand() * 0.13; // maturity
    stemTraits[i * 4 + 1] = 0.1 + rand() * 0.25;  // curveSeed (stiffer than grass)
    stemTraits[i * 4 + 2] = rand() * 0.4;          // colorSeed
    stemTraits[i * 4 + 3] = rand();                // miscSeed
  }
  stemGeom.setAttribute('aScaleWH', new THREE.InstancedBufferAttribute(stemScalesWH, 2));
  stemGeom.setAttribute('aTraits', new THREE.InstancedBufferAttribute(stemTraits, 4));
  stemGeom.setAttribute('aRegional', new THREE.InstancedBufferAttribute(new Float32Array(instanceCount), 1));
  stemGeom.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, centerZ), Math.max(width, depth));

  const stemMaterial = new THREE.ShaderMaterial({
    vertexShader: noiseChunk + '\n' + grassVert,
    fragmentShader: noiseChunk + '\n' + grassFrag,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uBladeHeight: { value: stemHeight },
      uBladeWidth: { value: 0.007 },
      uWindStrength: { value: 0.28 },
      uWindDir: { value: new THREE.Vector2(0.8, 0.35).normalize() },
      uWindScale: { value: 0.06 },
      uWindSpeed: { value: 0.9 },
      uSunDirection: { value: new THREE.Vector3(1, 1, 1) },
      uSunColor: { value: new THREE.Color(1, 1, 1) },
      uSkyColor: { value: new THREE.Color(1, 1, 1) },
      uGroundColor: { value: new THREE.Color(1, 1, 1) },
      uColorBase: { value: new THREE.Color('#213409') },
      uColorTip: { value: new THREE.Color('#5f8a2c') },
      uColorDry: { value: new THREE.Color('#cfa93f') },
      uFogColor: { value: new THREE.Color(1, 1, 1) },
      uFogNear: { value: 10 },
      uFogFar: { value: 60 },
      cameraPositionWorld: { value: new THREE.Vector3() },
    },
  });
  const stemMesh = new THREE.Mesh(stemGeom, stemMaterial);
  stemMesh.frustumCulled = false;

  // --- flower heads ---
  const headGeom = buildHeadGeometry(0.062, 10);
  headGeom.instanceCount = instanceCount;
  const headOffsets = new Float32Array(instanceCount * 3);
  for (let i = 0; i < instanceCount; i++) {
    headOffsets[i * 3] = offsets[i * 3];
    headOffsets[i * 3 + 1] = offsets[i * 3 + 1] + stemHeight * scales[i] * 0.94;
    headOffsets[i * 3 + 2] = offsets[i * 3 + 2];
  }
  headGeom.setAttribute('aOffset', new THREE.InstancedBufferAttribute(headOffsets, 3));
  headGeom.setAttribute('aScale', new THREE.InstancedBufferAttribute(new Float32Array(scales), 1));
  headGeom.setAttribute('aRotation', new THREE.InstancedBufferAttribute(new Float32Array(rotations), 1));
  headGeom.setAttribute('aRand', new THREE.InstancedBufferAttribute(new Float32Array(randoms), 2));
  headGeom.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, centerZ), Math.max(width, depth));

  const headMaterial = new THREE.ShaderMaterial({
    vertexShader: flowerVert,
    fragmentShader: flowerFrag,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uSunDirection: { value: new THREE.Vector3(1, 1, 1) },
      uSunColor: { value: new THREE.Color(1, 1, 1) },
      uSkyColor: { value: new THREE.Color(1, 1, 1) },
      uGroundColor: { value: new THREE.Color(1, 1, 1) },
      uFogColor: { value: new THREE.Color(1, 1, 1) },
      uFogNear: { value: 10 },
      uFogFar: { value: 60 },
    },
  });
  const headMesh = new THREE.Mesh(headGeom, headMaterial);
  headMesh.frustumCulled = false;

  return { stemMesh, headMesh, stemMaterial, headMaterial, instanceCount };
}
