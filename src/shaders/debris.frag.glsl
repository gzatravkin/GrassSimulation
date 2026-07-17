precision highp float;

varying vec2 vUv;
varying float vType;
varying vec3 vNormal;
varying vec3 vWorldPos;
varying float vFogDepth;

uniform vec3 uSunDirection;
uniform vec3 uSunColor;
uniform vec3 uSkyColor;
uniform vec3 uGroundColor;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;

float hash1(vec2 p) {
  return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453);
}

void main() {
  vec2 c = vUv - 0.5;
  float r = length(c) * 2.0;

  // ragged irregular edge instead of a perfect circle/diamond
  float edgeNoise = hash1(floor(c * 9.0) + floor(vType * 97.0));
  float shape = 0.78 + edgeNoise * 0.28;
  if (r > shape) discard;

  float typeSel = fract(vType * 3.0);
  vec3 col;
  if (typeSel < 0.34) {
    col = vec3(0.32, 0.22, 0.12); // dry twig / bark
  } else if (typeSel < 0.67) {
    col = vec3(0.52, 0.44, 0.28); // pale dry leaf fleck
  } else {
    col = vec3(0.22, 0.19, 0.15); // dark soil clump
  }
  col *= 0.75 + hash1(vUv + vType) * 0.35;

  vec3 N = normalize(vNormal);
  vec3 sunDir = normalize(uSunDirection);
  float NdotL = clamp(dot(N, sunDir), 0.0, 1.0);
  vec3 diffuse = uSunColor * (NdotL * 0.8 + 0.25);
  float hemi = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 ambient = mix(uGroundColor, uSkyColor, hemi);

  vec3 lit = col * (ambient * 0.6 + diffuse * 0.8);

  float fogFactor = clamp((vFogDepth - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
  lit = mix(lit, uFogColor, fogFactor * fogFactor);

  gl_FragColor = vec4(lit, 1.0);
}
