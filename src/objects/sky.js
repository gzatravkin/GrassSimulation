import * as THREE from 'three';
import skyVert from '../shaders/sky.vert.glsl?raw';
import skyFrag from '../shaders/sky.frag.glsl?raw';

export function createSky() {
  const geometry = new THREE.SphereGeometry(400, 32, 16);
  const material = new THREE.ShaderMaterial({
    vertexShader: skyVert,
    fragmentShader: skyFrag,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSunDirection: { value: new THREE.Vector3(1, 1, 1) },
      uZenithColor: { value: new THREE.Color('#274b7a') },
      uHorizonColor: { value: new THREE.Color('#f2a35c') },
      uHorizonLowColor: { value: new THREE.Color('#8a5a3a') },
      uSunColor: { value: new THREE.Color('#fff1d0') },
    },
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = -1;
  return { mesh, material };
}
