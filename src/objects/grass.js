import * as THREE from 'three';
import noiseChunk from '../shaders/chunks/noise.glsl?raw';
import grassVert from '../shaders/grass.vert.glsl?raw';
import grassFrag from '../shaders/grass.frag.glsl?raw';
import { buildUnitBladeGeometry } from '../utils/bladeGeometry.js';
import { fbm2, mulberry32 } from '../utils/noise.js';

export function createGrassField({
  width = 26,
  depth = 22,
  centerZ = 0,
  cellSize = 0.10,
  bladeHeight = 0.42,
  bladeWidth = 0.026,
  heightAt = () => 0,
  seed = 1337,
} = {}) {
  const geometry = buildUnitBladeGeometry(6);

  const rand = mulberry32(seed);
  const offsets = [];
  const rotations = [];
  const scalesWH = [];
  const traits = [];
  const regionals = [];

  const halfW = width / 2;
  const zStart = centerZ - depth / 2;
  const zEnd = centerZ + depth / 2;

  // prevailing wind direction blades statically lean toward (matches the
  // uWindDir uniform below) — grass genuinely grows with a "set" toward
  // whichever way the wind usually blows, it doesn't stand in random
  // directions independent of each other
  const windDirJS = { x: 0.8, y: 0.35 };
  const windLen = Math.hypot(windDirJS.x, windDirJS.y);
  const windAngle = Math.atan2(windDirJS.y / windLen, windDirJS.x / windLen);

  for (let x = -halfW; x < halfW; x += cellSize) {
    for (let z = zStart; z < zEnd; z += cellSize) {
      const clump = fbm2(x * 0.12, z * 0.12, 3);
      const patchNoise = fbm2(x * 0.55, z * 0.55, 2);
      // large-scale "biome" noise (matches the fragment shader's macro
      // color regions) so lusher-colored regions are also visibly denser
      const macro = fbm2(x * 0.022, z * 0.022, 4);
      const density = 0.62 + clump * 0.35 + Math.max(0, macro) * 0.4 - Math.max(0, -macro) * 0.2;
      if (rand() > density) continue;
      // sparse bare-dirt patches
      if (patchNoise < -0.62 && rand() > 0.15) continue;

      const jitterX = (rand() - 0.5) * cellSize * 1.5;
      const jitterZ = (rand() - 0.5) * cellSize * 1.5;
      const px = x + jitterX;
      const pz = z + jitterZ;
      const py = heightAt(px, pz);

      offsets.push(px, py, pz);

      // facing is biased toward the prevailing wind direction (grass
      // develops a "set" leaning downwind) with a wide natural spread, plus
      // an occasional blade facing any which way for chaotic variety
      const facing = rand() < 0.75
        ? windAngle + (rand() - 0.5) * Math.PI * 0.95
        : rand() * Math.PI * 2;
      rotations.push(facing);

      // large-scale regional color/density tint, precomputed once here
      // (rather than re-evaluating fbm per-pixel at render time)
      const meso = fbm2(x * 0.085 + 19.4, z * 0.085 + 19.4, 4);
      regionals.push(Math.max(-1, Math.min(1, macro * 0.65 + meso * 0.35)));

      // width and height vary independently per blade (on top of the
      // regional clump/macro trend) so a blade can be tall-but-thin or
      // short-but-full rather than uniformly "bigger" or "smaller"
      const regionScale = 0.78 + Math.max(0, clump) * 1.0 + Math.max(0, macro) * 0.35;
      const widthMult = (0.5 + rand() * 0.42) * (0.85 + Math.max(0, macro) * 0.25);
      const heightMult = (0.6 + rand() * 0.85) * regionScale;
      scalesWH.push(widthMult, heightMult);

      // per-blade life stage: patch-scale drift (a different noise field
      // than color/density, so "young" and "lush" patches don't perfectly
      // coincide) plus individual jitter, so maturity truly varies blade
      // to blade, not just region to region. Kept centered so most of the
      // field reads as healthy mature grass, with young/old as accents.
      const maturityNoise = fbm2(x * 0.07 + 41.0, z * 0.07 + 41.0, 3);
      const maturity = Math.min(1, Math.max(0, 0.5 + maturityNoise * 0.38 + (rand() - 0.5) * 0.32));
      const curveSeed = rand();
      const colorSeed = rand();
      const miscSeed = rand();
      traits.push(maturity, curveSeed, colorSeed, miscSeed);
    }
  }

  const instanceCount = offsets.length / 3;
  geometry.instanceCount = instanceCount;
  geometry.setAttribute('aOffset', new THREE.InstancedBufferAttribute(new Float32Array(offsets), 3));
  geometry.setAttribute('aRotation', new THREE.InstancedBufferAttribute(new Float32Array(rotations), 1));
  geometry.setAttribute('aScaleWH', new THREE.InstancedBufferAttribute(new Float32Array(scalesWH), 2));
  geometry.setAttribute('aTraits', new THREE.InstancedBufferAttribute(new Float32Array(traits), 4));
  geometry.setAttribute('aRegional', new THREE.InstancedBufferAttribute(new Float32Array(regionals), 1));

  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, centerZ), Math.max(width, depth));

  const material = new THREE.ShaderMaterial({
    vertexShader: noiseChunk + '\n' + grassVert,
    fragmentShader: noiseChunk + '\n' + grassFrag,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uBladeHeight: { value: bladeHeight },
      uBladeWidth: { value: bladeWidth },
      uWindStrength: { value: 0.55 },
      uWindDir: { value: new THREE.Vector2(0.8, 0.35).normalize() },
      uWindScale: { value: 0.06 },
      uWindSpeed: { value: 0.9 },
      uSunDirection: { value: new THREE.Vector3(1, 1, 1) },
      uSunColor: { value: new THREE.Color(1, 1, 1) },
      uSkyColor: { value: new THREE.Color(1, 1, 1) },
      uGroundColor: { value: new THREE.Color(1, 1, 1) },
      uColorBase: { value: new THREE.Color('#243409') },
      uColorTip: { value: new THREE.Color('#bcd453') },
      uColorDry: { value: new THREE.Color('#e3b64a') },
      uFogColor: { value: new THREE.Color(1, 1, 1) },
      uFogNear: { value: 10 },
      uFogFar: { value: 60 },
      cameraPositionWorld: { value: new THREE.Vector3() },
    },
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;

  return { mesh, material, instanceCount };
}
