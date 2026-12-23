export const NOISE = /* glsl */ `
vec3 hash33(vec3 p) {
  p = fract(p * vec3(.1031, .1030, .0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}

float gnoise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  vec3 u = f * f * f * (f * (f * 6. - 15.) + 10.);
  #define G(o) dot(hash33(i + o) * 2. - 1., f - o)
  return mix(
    mix(mix(G(vec3(0,0,0)), G(vec3(1,0,0)), u.x), mix(G(vec3(0,1,0)), G(vec3(1,1,0)), u.x), u.y),
    mix(mix(G(vec3(0,0,1)), G(vec3(1,0,1)), u.x), mix(G(vec3(0,1,1)), G(vec3(1,1,1)), u.x), u.y),
    u.z);
  #undef G
}

float fbm(vec3 p, int octaves) {
  float a = .5, s = 0.;
  for (int i = 0; i < 8; i++) {
    if (i >= octaves) break;
    s += a * gnoise(p);
    p = p * 2.03 + 17.1;
    a *= .5;
  }
  return s;
}

/* Kawah: cekungan dengan bibir terangkat di sekitar titik acak. */
float craters(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  float h = 0.;
  for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) for (int c = -1; c <= 1; c++) {
    vec3 o = vec3(a, b, c);
    vec3 r = hash33(i + o);
    float size = .12 + .34 * r.x * r.y;
    float d = length(o + .2 + .6 * r - f) / size;
    h += (smoothstep(.55, 1., d) - 1.) * step(d, 1.) * size * 2.2
       + smoothstep(1.45, 1., d) * smoothstep(.75, 1., d) * size * .9;
  }
  return h;
}
`;
