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

void main() {
  vec2 c = vUv - 0.5;
  float r = length(c) * 2.0;
  float ang = atan(c.y, c.x);

  float typeBucket = clamp(vType, 0.0, 0.9999) * 3.0;
  float typeSel = fract(typeBucket);
  int type = int(floor(typeBucket));

  float petals = 6.0;
  vec3 petalColor;
  vec3 centerColor;
  float centerR;

  if (type == 0) {
    petalColor = vec3(0.97, 0.96, 0.92);
    centerColor = vec3(0.85, 0.62, 0.10);
    centerR = 0.32;
    petals = 8.0;
  } else if (type == 1) {
    petalColor = vec3(0.55, 0.16, 0.42);
    centerColor = vec3(0.9, 0.75, 0.2);
    centerR = 0.26;
    petals = 5.0;
  } else {
    petalColor = vec3(0.85, 0.28, 0.16);
    centerColor = vec3(0.25, 0.12, 0.06);
    centerR = 0.30;
    petals = 5.0;
  }

  float lobe = 0.62 + 0.38 * cos(petals * ang + typeSel * 20.0);
  float shape = lobe;
  float alpha = 1.0 - smoothstep(shape - 0.06, shape, r);
  if (r > shape) discard;

  vec3 col = mix(petalColor, centerColor, 1.0 - smoothstep(centerR - 0.05, centerR + 0.05, r));
  col *= mix(0.85, 1.05, 1.0 - r);

  vec3 N = normalize(vNormal);
  vec3 sunDir = normalize(uSunDirection);
  float NdotL = clamp(dot(N, sunDir), 0.0, 1.0);
  vec3 diffuse = uSunColor * (NdotL * 0.8 + 0.2);
  float hemi = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 ambient = mix(uGroundColor, uSkyColor, hemi);

  vec3 lit = col * (ambient * 0.6 + diffuse * 0.95) + col * 0.12;

  float fogFactor = clamp((vFogDepth - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
  lit = mix(lit, uFogColor, fogFactor * fogFactor);

  gl_FragColor = vec4(lit, 1.0);
}
