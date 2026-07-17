// Mirrors src/shaders/chunks/noise.glsl so CPU-side placement/displacement
// lines up visually with the GPU wind/terrain noise.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(x, y) {
  const dx = x * 127.1 + y * 311.7;
  const dy = x * 269.5 + y * 183.3;
  const sx = Math.sin(dx) * 43758.5453123;
  const sy = Math.sin(dy) * 43758.5453123;
  return [
    -1 + 2 * (sx - Math.floor(sx)),
    -1 + 2 * (sy - Math.floor(sy)),
  ];
}

function fade(t) {
  return t * t * (3 - 2 * t);
}

export function noise2(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fade(fx);
  const uy = fade(fy);

  const g00 = hash2(ix, iy);
  const g10 = hash2(ix + 1, iy);
  const g01 = hash2(ix, iy + 1);
  const g11 = hash2(ix + 1, iy + 1);

  const a = g00[0] * fx + g00[1] * fy;
  const b = g10[0] * (fx - 1) + g10[1] * fy;
  const c = g01[0] * fx + g01[1] * (fy - 1);
  const d = g11[0] * (fx - 1) + g11[1] * (fy - 1);

  const x1 = a + ux * (b - a);
  const x2 = c + ux * (d - c);
  return x1 + uy * (x2 - x1);
}

export function fbm2(x, y, octaves = 4) {
  let v = 0;
  let a = 0.5;
  let fx = x;
  let fy = y;
  for (let i = 0; i < octaves; i++) {
    v += a * noise2(fx, fy);
    fx *= 2.02;
    fy *= 2.02;
    a *= 0.5;
  }
  return v;
}
