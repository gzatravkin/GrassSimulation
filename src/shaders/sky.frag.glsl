precision highp float;

varying vec3 vDir;

uniform vec3 uSunDirection;
uniform vec3 uZenithColor;
uniform vec3 uHorizonColor;
uniform vec3 uHorizonLowColor;
uniform vec3 uSunColor;

void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, -1.0, 1.0);

  float t = pow(clamp(1.0 - h, 0.0, 1.0), 1.6);
  vec3 sky = mix(uZenithColor, uHorizonColor, clamp(t, 0.0, 1.0));
  float lowT = pow(clamp(-h, 0.0, 1.0), 0.7);
  sky = mix(sky, uHorizonLowColor, lowT);

  vec3 sunDir = normalize(uSunDirection);
  float sunDot = clamp(dot(d, sunDir), 0.0, 1.0);

  float sunDisk = smoothstep(0.9986, 0.9995, sunDot);
  float sunGlow = pow(sunDot, 420.0) * 0.9;
  float sunHalo = pow(sunDot, 10.0) * 0.4;

  vec3 col = sky + uSunColor * (sunGlow + sunHalo) + uSunColor * sunDisk * 1.15;

  gl_FragColor = vec4(col, 1.0);
}
