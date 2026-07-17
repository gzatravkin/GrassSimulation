precision highp float;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying float vFogDepth;

uniform vec3 uSunDirection;
uniform vec3 uSunColor;
uniform vec3 uSkyColor;
uniform vec3 uGroundColor;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
uniform vec3 cameraPositionWorld;

uniform vec3 uSoilDark;
uniform vec3 uSoilLight;
uniform vec3 uSoilMoss;

void main() {
  vec3 N = normalize(vNormal);

  // procedural mottled soil color from layered noise
  float macro = fbm(vWorldPos.xz * 0.35);
  float micro = fbm(vWorldPos.xz * 3.2);
  float speck = noise2(vWorldPos.xz * 18.0);

  vec3 col = mix(uSoilDark, uSoilLight, clamp(macro * 0.6 + 0.5, 0.0, 1.0));
  col = mix(col, uSoilMoss, smoothstep(0.15, 0.55, micro) * 0.5);
  col *= 1.0 + speck * 0.06;

  // contact AO in low crevices (approximate via macro noise valleys)
  float ao = smoothstep(-0.6, 0.3, macro);
  col *= mix(0.55, 1.0, ao);

  vec3 sunDir = normalize(uSunDirection);
  float NdotL = clamp(dot(N, sunDir), 0.0, 1.0);
  vec3 diffuse = uSunColor * NdotL;

  float hemi = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 ambient = mix(uGroundColor, uSkyColor, hemi);

  vec3 lit = col * (ambient * 0.7 + diffuse * 0.85);

  float fogFactor = clamp((vFogDepth - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
  lit = mix(lit, uFogColor, fogFactor * fogFactor);

  gl_FragColor = vec4(lit, 1.0);
}
