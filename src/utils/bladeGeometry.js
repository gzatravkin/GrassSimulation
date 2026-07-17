import * as THREE from 'three';

// Shared "unit blade" shape: x is a UNIT signed width coordinate (-1..1),
// not a baked taper — actual per-instance width is computed in the vertex
// shader from height fraction + per-blade traits, so every instance can
// have its own taper/seed-head/maturity profile from one shared geometry.
export function buildUnitBladeGeometry(segments = 6) {
  const positions = [];
  const uvs = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    positions.push(-1, t, 0);
    uvs.push(0, t);
    positions.push(1, t, 0);
    uvs.push(1, t);
  }

  const indices = [];
  for (let i = 0; i < segments; i++) {
    const a = i * 2, b = i * 2 + 1, c = (i + 1) * 2, d = (i + 1) * 2 + 1;
    indices.push(a, b, d, a, d, c);
  }

  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}
