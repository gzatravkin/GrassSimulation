import * as THREE from 'three';
import noiseChunk from '../shaders/chunks/noise.glsl?raw';
import terrainVert from '../shaders/terrain.vert.glsl?raw';
import terrainFrag from '../shaders/terrain.frag.glsl?raw';
import { fbm2 } from '../utils/noise.js';

export function createTerrain({ size = 60, segments = 160 } = {}) {
  const geometry = new THREE.PlaneGeometry(size, size, segments, segments);
  geometry.rotateX(-Math.PI / 2);

  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const macro = fbm2(x * 0.045, z * 0.045, 4) * 0.9;
    const micro = fbm2(x * 0.25, z * 0.25, 2) * 0.08;
    pos.setY(i, macro + micro);
  }
  geometry.computeVertexNormals();

  const material = new THREE.ShaderMaterial({
    vertexShader: terrainVert,
    fragmentShader: noiseChunk + '\n' + terrainFrag,
    uniforms: {
      uSunDirection: { value: new THREE.Vector3(1, 1, 1) },
      uSunColor: { value: new THREE.Color(1, 1, 1) },
      uSkyColor: { value: new THREE.Color(1, 1, 1) },
      uGroundColor: { value: new THREE.Color(1, 1, 1) },
      uFogColor: { value: new THREE.Color(1, 1, 1) },
      uFogNear: { value: 10 },
      uFogFar: { value: 60 },
      cameraPositionWorld: { value: new THREE.Vector3() },
      uSoilDark: { value: new THREE.Color('#1c1408') },
      uSoilLight: { value: new THREE.Color('#4a3a1c') },
      uSoilMoss: { value: new THREE.Color('#2f3a14') },
    },
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = false;

  return { mesh, material, geometry, heightAt: (x, z) => fbm2(x * 0.045, z * 0.045, 4) * 0.9 + fbm2(x * 0.25, z * 0.25, 2) * 0.08 };
}
