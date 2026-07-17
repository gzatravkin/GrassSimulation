precision highp float;

attribute vec3 aOffset;     // world-space base position (x, terrainY, z)
attribute float aRotation;  // per-instance facing angle (radians)
attribute vec2 aScaleWH;    // independent width / height multipliers
attribute vec4 aTraits;     // x: maturity 0..1, y: curveSeed, z: colorSeed, w: miscSeed
attribute float aRegional;  // precomputed large-scale biome tint, -1..1

uniform float uTime;
uniform float uBladeHeight;
uniform float uBladeWidth;
uniform float uWindStrength;
uniform vec2 uWindDir;
uniform float uWindScale;
uniform float uWindSpeed;

varying float vHeightFrac;
varying vec4 vTraits;
varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vNormal;
varying float vFogDepth;
varying float vSeedHeadAmt;
varying float vRegional;

float hash1(vec2 p) {
  return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453);
}

void main() {
  float side = position.x;  // unit width coordinate, -1..1
  float hf = position.y;    // height fraction along blade, 0 at root, 1 at tip

  float maturity = aTraits.x;
  float curveSeed = aTraits.y;
  float miscSeed = aTraits.w;

  // --- per-blade width profile: young shoots are needle-thin, mature
  // blades hold a fuller taper, and a fraction of mature-plus blades grow
  // a thickened seed head near the tip instead of tapering to a point ---
  float taperPow = mix(1.15, 0.62, smoothstep(0.0, 1.0, maturity)) + mix(-0.12, 0.12, hash1(vec2(miscSeed, 7.7)));
  float taper = pow(max(0.0, 1.0 - hf), max(0.25, taperPow));

  float seedHeadRoll = hash1(vec2(miscSeed, curveSeed));
  float seedHeadAmt = step(0.87, seedHeadRoll) * smoothstep(0.55, 0.85, maturity);
  float bulge = seedHeadAmt * smoothstep(0.62, 0.82, hf) * (1.0 - smoothstep(0.88, 1.0, hf));
  float widthProfile = taper * (1.0 - seedHeadAmt * 0.5) + bulge * 1.6;

  float widthMult = aScaleWH.x * mix(0.62, 1.0, smoothstep(0.0, 0.4, maturity)) * mix(1.0, 0.82, smoothstep(0.78, 1.0, maturity));
  float heightMult = aScaleWH.y * mix(0.5, 1.0, smoothstep(0.0, 0.5, maturity)) * mix(1.0, 0.9, smoothstep(0.75, 1.0, maturity));

  vec3 lp = vec3(side * widthProfile * uBladeWidth * widthMult * 0.5, hf, 0.0);

  // --- natural static curve: young shoots stand stiffer, mature/aging
  // blades arc more under their own weight. Kept modest so the field reads
  // as upright grass with gentle character, not flattened/wilted. ---
  float curveAngle = mix(0.04, 0.34, curveSeed) * mix(0.8, 1.15, smoothstep(0.0, 1.0, maturity));
  float bend = curveAngle * hf * hf;
  float cb = cos(bend);
  float sb = sin(bend);
  vec3 bp = vec3(lp.x, lp.y * cb, lp.y * sb);

  // normal for a flat card curved around local X axis, starts pointing +Z
  vec3 bn = normalize(vec3(0.0, -sb, cb));
  // fake "round blade" shading: push normal outward based on width position
  // (side is a unit -1..1 coordinate now, so this coefficient is small)
  bn.x += side * widthProfile * 0.45;
  bn = normalize(bn);

  // --- per-instance facing rotation (around Y) ---
  float cf = cos(aRotation);
  float sf = sin(aRotation);
  vec3 rp = vec3(bp.x * cf + bp.z * sf, bp.y, -bp.x * sf + bp.z * cf);
  vec3 rn = vec3(bn.x * cf + bn.z * sf, bn.y, -bn.x * sf + bn.z * cf);

  // --- scale ---
  // inflate blade width with distance so far blades never shrink below
  // roughly a pixel wide, which otherwise breaks triangle rasterization
  // into dashed/sparkly noise (thin-geometry aliasing).
  vec3 toCam = cameraPosition - aOffset;
  float distToCam = length(toCam);
  float distBoost = 1.0 + smoothstep(3.0, 26.0, distToCam) * 1.6;

  // blades viewed nearly edge-on (view direction ~parallel to blade normal)
  // foreshorten to near-zero screen width regardless of distance, which
  // aliases identically. Widen those too, based on view/normal angle.
  vec3 viewDirApprox = normalize(toCam);
  float facing = abs(dot(normalize(rn), viewDirApprox));
  float edgeBoost = mix(1.0, 2.6, smoothstep(0.5, 0.95, facing));

  float widthBoost = min(distBoost * edgeBoost, 4.2);

  rp.x *= widthBoost;
  rp.y *= heightMult * uBladeHeight;
  rp.z *= heightMult * uBladeHeight;

  vec3 worldPos = rp + aOffset;

  // --- wind: coherent traveling gust + per-blade flutter ---
  float h2 = hf * hf;
  vec2 windUV = worldPos.xz * uWindScale + uWindDir * uTime * uWindSpeed;
  float n = noise2(windUV);
  float gust = noise2(worldPos.xz * (uWindScale * 0.28) - uWindDir * uTime * (uWindSpeed * 0.4));
  float strength = (0.35 + 0.65 * clamp(gust * 0.5 + 0.5, 0.0, 1.0)) * (n * 0.5 + 0.5);
  // young shoots are limper and sway more; old/dry blades are stiffer but brittle
  float windGive = mix(1.3, 0.75, smoothstep(0.0, 0.6, maturity));
  worldPos.xz += uWindDir * strength * h2 * uWindStrength * windGive;
  worldPos.y -= strength * h2 * uWindStrength * 0.18;

  float flutter = sin(uTime * 3.2 + miscSeed * 6.283);
  worldPos.x += flutter * 0.018 * hf * windGive;
  worldPos.z += cos(uTime * 2.6 + miscSeed * 6.283) * 0.018 * hf * windGive;

  vec4 worldPos4 = modelMatrix * vec4(worldPos, 1.0);
  vWorldPos = worldPos4.xyz;
  vNormal = normalize((modelMatrix * vec4(rn, 0.0)).xyz);
  vHeightFrac = hf;
  vTraits = aTraits;
  vUv = uv;
  vSeedHeadAmt = seedHeadAmt;
  vRegional = aRegional;

  vec4 mvPosition = viewMatrix * worldPos4;
  vFogDepth = -mvPosition.z;
  gl_Position = projectionMatrix * mvPosition;
}
