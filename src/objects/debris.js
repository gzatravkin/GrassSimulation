import * as THREE from 'three';
import flowerVert from '../shaders/flower.vert.glsl?raw';
import debrisFrag from '../shaders/debris.frag.glsl?raw';
import { fbm2, mulberry32 } from '../utils/noise.js';

function buildFlakeGeometry(radius = 0.018, ringSegments = 6) {
  const positions = [0, 0, 0];
  const uvs = [0.5, 0.5];
  for (let i = 0; i <= ringSegments; i++) {
    const a = (i / ringSegments) * Math.PI * 2;
    positions.push(Math.cos(a) * radius, 0, Math.sin(a) * radius);
    uvs.push(0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a));
  }
  const indices = [];
  for (let i = 1; i <= ringSegments; i++) indices.push(0, i, i + 1);

  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

export function createDebris({
  width = 26,
  depth = 22,
  centerZ = 0,
  heightAt = () => 0,
  seed = 909,
  cellSize = 0.55,
} = {}) {
  const rand = mulberry32(seed);
  const halfW = width / 2;
  const zStart = centerZ - depth / 2;
  const zEnd = centerZ + depth / 2;

  const offsets = [];
  const scales = [];
  const rotations = [];
  const randoms = [];

  for (let x = -halfW; x < halfW; x += cellSize) {
    for (let z = zStart; z < zEnd; z += cellSize) {
      // sparse: only a fraction of cells get a debris fleck, biased
      // toward the same bare/dry patches used for grass gaps
      const patchNoise = fbm2(x * 0.55, z * 0.55, 2);
      const chance = patchNoise < -0.3 ? 0.55 : 0.12;
      if (rand() > chance) continue;

      const px = x + (rand() - 0.5) * cellSize;
      const pz = z + (rand() - 0.5) * cellSize;
      const py = heightAt(px, pz) + 0.002;

      offsets.push(px, py, pz);
      scales.push(0.5 + rand() * 1.3);
      rotations.push(rand() * Math.PI * 2);
      randoms.push(rand(), rand() * 0.45);
    }
  }

  const instanceCount = offsets.length / 3;
  const geometry = buildFlakeGeometry(0.017, 6);
  geometry.instanceCount = instanceCount;
  geometry.setAttribute('aOffset', new THREE.InstancedBufferAttribute(new Float32Array(offsets), 3));
  geometry.setAttribute('aScale', new THREE.InstancedBufferAttribute(new Float32Array(scales), 1));
  geometry.setAttribute('aRotation', new THREE.InstancedBufferAttribute(new Float32Array(rotations), 1));
  geometry.setAttribute('aRand', new THREE.InstancedBufferAttribute(new Float32Array(randoms), 2));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, centerZ), Math.max(width, depth));

  const material = new THREE.ShaderMaterial({
    vertexShader: flowerVert,
    fragmentShader: debrisFrag,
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

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;

  return { mesh, material, instanceCount };
}
