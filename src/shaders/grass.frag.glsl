precision highp float;

varying float vHeightFrac;
varying vec4 vTraits; // x: maturity, y: curveSeed, z: colorSeed, w: miscSeed
varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vNormal;
varying float vFogDepth;
varying float vSeedHeadAmt;
varying float vRegional;

uniform vec3 uSunDirection; // points FROM surface TOWARD the sun
uniform vec3 uSunColor;
uniform vec3 uSkyColor;
uniform vec3 uGroundColor;
uniform vec3 uColorBase;
uniform vec3 uColorTip;
uniform vec3 uColorDry;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
uniform vec3 cameraPositionWorld;

float hash1(vec2 p) {
  return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453);
}

void main() {
  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;

  float maturity = vTraits.x;
  float colorSeed = vTraits.z;
  float miscSeed = vTraits.w;

  // --- large-scale "biome" map: slow regional drift between a lush, cool
  // patch palette and a drier, warmer one, precomputed per-instance on the
  // CPU (not re-evaluated per pixel) since it only needs meadow-patch scale.
  float regional = vRegional;

  // --- per-blade life stage: young shoots run brighter/cooler green, aged
  // blades shift toward the dry/golden palette. Each blade sits somewhere
  // on this continuum independent of its neighbors. ---
  vec3 baseYoung = uColorBase * vec3(0.86, 1.28, 0.98);
  vec3 tipYoung = uColorTip * vec3(0.82, 1.2, 0.86);
  vec3 baseOld = mix(uColorBase, uColorDry, 0.4) * vec3(1.03, 0.94, 0.72);
  vec3 tipOld = mix(uColorTip, uColorDry, 0.65) * vec3(1.05, 0.97, 0.72);

  float youngW = 1.0 - smoothstep(0.0, 0.28, maturity);
  float oldW = smoothstep(0.72, 1.0, maturity);
  float matureW = clamp(1.0 - youngW - oldW, 0.0, 1.0);

  vec3 baseRegional = mix(uColorBase * vec3(0.9, 1.0, 1.02), uColorBase * vec3(1.12, 1.0, 0.85), smoothstep(-0.5, 0.6, regional));
  vec3 tipRegional = mix(uColorTip * vec3(0.86, 0.93, 1.08), uColorTip * vec3(1.14, 1.02, 0.7), smoothstep(-0.5, 0.6, regional));

  vec3 baseCol = baseYoung * youngW + baseRegional * matureW + baseOld * oldW;
  vec3 tipCol = tipYoung * youngW + tipRegional * matureW + tipOld * oldW;

  vec3 col = mix(baseCol, tipCol, smoothstep(0.0, 0.85, vHeightFrac));

  // fine per-blade fleck variance on top of the broad maturity/region trend
  col = mix(col, col * uColorDry, smoothstep(0.55, 1.0, colorSeed) * 0.35);
  col *= 0.94 + hash1(vec2(colorSeed, miscSeed)) * 0.14;

  // seed-head tip: a distinct warm, slightly desaturated color regardless
  // of the base/tip gradient, so it reads clearly against the blade
  if (vSeedHeadAmt > 0.0) {
    vec3 seedColor = mix(vec3(0.72, 0.6, 0.32), vec3(0.55, 0.42, 0.22), hash1(vec2(miscSeed, 3.1)));
    float seedMask = smoothstep(0.6, 0.72, vHeightFrac) * vSeedHeadAmt;
    col = mix(col, seedColor, seedMask);
  }

  float ao = smoothstep(0.0, 0.38, vHeightFrac);
  col *= mix(0.4, 1.0, ao);

  // --- tiny dirt flecks clinging near the root, locked to world space so
  // they read as ground grime rather than swimming with the blade ---
  float dirtMask = hash1(floor(vWorldPos.xz * 26.0));
  float dirtZone = 1.0 - smoothstep(0.0, 0.2, vHeightFrac);
  if (dirtMask > 0.86) {
    col = mix(col, col * vec3(0.45, 0.38, 0.28), dirtZone * 0.6);
  }

  vec3 sunDir = normalize(uSunDirection);
  float NdotL = clamp(dot(N, sunDir), 0.0, 1.0);
  vec3 diffuse = uSunColor * (NdotL * 0.85 + 0.24);

  float hemi = clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 ambient = mix(uGroundColor, uSkyColor, hemi);

  vec3 viewDir = normalize(cameraPositionWorld - vWorldPos);
  float back = pow(clamp(dot(-sunDir, viewDir), 0.0, 1.0), 1.4);
  vec3 translucency = uSunColor * back * mix(0.12, 0.85, vHeightFrac) * 0.65;

  vec3 lit = col * (ambient * 0.8 + diffuse * 0.85) + translucency * col * 1.2;

  // --- occasional dew/water droplet glint: a handful of blades per patch
  // catch a tiny bright specular point when the geometry lines up with the
  // sun, like moisture beading on the blade ---
  float dropletChance = fract(miscSeed * 91.7 + colorSeed * 13.1);
  if (dropletChance > 0.93) {
    vec2 dropletCenter = vec2(0.5, fract(colorSeed * 7.0) * 0.6 + 0.15);
    vec2 duv = (vUv - dropletCenter) * vec2(1.0, 0.35);
    float d = length(duv);
    float droplet = smoothstep(0.05, 0.0, d);
    float specGate = pow(clamp(dot(reflect(-sunDir, N), viewDir), 0.0, 1.0), 6.0);
    lit += uSunColor * droplet * (0.5 + specGate * 1.5) * 1.4;
  }

  float fogFactor = clamp((vFogDepth - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
  lit = mix(lit, uFogColor, fogFactor * fogFactor);

  gl_FragColor = vec4(lit, 1.0);
}
