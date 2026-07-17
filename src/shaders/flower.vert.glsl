precision highp float;

attribute vec3 aOffset;
attribute float aScale;
attribute float aRotation;
attribute vec2 aRand; // x: type/color seed, y: tilt amount

uniform float uTime;

varying vec2 vUv;
varying float vType;
varying vec3 vNormal;
varying vec3 vWorldPos;
varying float vFogDepth;

void main() {
  vUv = uv;
  vType = aRand.x;

  vec3 lp = position;
  vec3 n = vec3(0.0, 1.0, 0.0);

  float tilt = aRand.y * 0.55;
  float ct = cos(tilt);
  float st = sin(tilt);
  // tilt around local X
  vec3 tp = vec3(lp.x, lp.y * ct - lp.z * st, lp.y * st + lp.z * ct);
  vec3 tn = vec3(n.x, n.y * ct - n.z * st, n.y * st + n.z * ct);

  float cf = cos(aRotation);
  float sf = sin(aRotation);
  vec3 rp = vec3(tp.x * cf + tp.z * sf, tp.y, -tp.x * sf + tp.z * cf);
  vec3 rn = vec3(tn.x * cf + tn.z * sf, tn.y, -tn.x * sf + tn.z * cf);

  rp *= aScale;

  vec3 worldPos = rp + aOffset;

  float sway = sin(uTime * 1.8 + aRand.x * 20.0) * 0.012;
  worldPos.x += sway;
  worldPos.z += cos(uTime * 1.5 + aRand.x * 20.0) * 0.012;

  vec4 worldPos4 = modelMatrix * vec4(worldPos, 1.0);
  vWorldPos = worldPos4.xyz;
  vNormal = normalize((modelMatrix * vec4(rn, 0.0)).xyz);

  vec4 mvPosition = viewMatrix * worldPos4;
  vFogDepth = -mvPosition.z;
  gl_Position = projectionMatrix * mvPosition;
}
