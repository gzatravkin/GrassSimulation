precision highp float;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying float vFogDepth;

void main() {
  vec4 worldPos4 = modelMatrix * vec4(position, 1.0);
  vWorldPos = worldPos4.xyz;
  vNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);

  vec4 mvPosition = viewMatrix * worldPos4;
  vFogDepth = -mvPosition.z;
  gl_Position = projectionMatrix * mvPosition;
}
