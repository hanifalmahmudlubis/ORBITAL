import { Data3DTexture, HalfFloatType, LinearFilter, RedFormat, RepeatWrapping, DataUtils } from 'three';

const PERIOD = 24;
const TEXELS = 4;

/**
 * Noise gradien yang berulang mulus, dihitung sekali di CPU. Shader cukup membacanya,
 * jauh lebih murah daripada menghitung delapan gradien per oktaf untuk setiap piksel.
 */
export function createNoiseTexture() {
  const n = PERIOD * TEXELS;
  const gradients = new Float32Array(PERIOD ** 3 * 3);
  let seed = 20261223;
  for (let i = 0; i < gradients.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    gradients[i] = (seed / 2 ** 32) * 2 - 1;
  }
  const cell = new Int32Array(n);
  const next = new Int32Array(n);
  const frac = new Float32Array(n);
  const ease = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) / TEXELS;
    cell[i] = Math.floor(x);
    next[i] = (cell[i] + 1) % PERIOD;
    const f = (frac[i] = x - cell[i]);
    ease[i] = f * f * f * (f * (f * 6 - 15) + 10);
  }
  const dot = (cx: number, cy: number, cz: number, x: number, y: number, z: number) => {
    const g = ((cz * PERIOD + cy) * PERIOD + cx) * 3;
    return gradients[g] * x + gradients[g + 1] * y + gradients[g + 2] * z;
  };
  const data = new Uint16Array(n ** 3);
  let o = 0;
  for (let k = 0; k < n; k++) {
    const z = frac[k];
    for (let j = 0; j < n; j++) {
      const y = frac[j];
      for (let i = 0; i < n; i++) {
        const x = frac[i];
        const u = ease[i];
        const row = (cy: number, cz: number, dy: number, dz: number) => {
          const a = dot(cell[i], cy, cz, x, dy, dz);
          return a + u * (dot(next[i], cy, cz, x - 1, dy, dz) - a);
        };
        const a = row(cell[j], cell[k], y, z);
        const b = row(next[j], cell[k], y - 1, z);
        const c = row(cell[j], next[k], y, z - 1);
        const d = row(next[j], next[k], y - 1, z - 1);
        const near = a + ease[j] * (b - a);
        data[o++] = DataUtils.toHalfFloat(near + ease[k] * (c + ease[j] * (d - c) - near));
      }
    }
  }
  const texture = new Data3DTexture(data, n, n, n);
  texture.format = RedFormat;
  texture.type = HalfFloatType;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = RepeatWrapping;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}

export const NOISE = /* glsl */ `
uniform highp sampler3D uNoise;
const float NOISE_PERIOD = ${PERIOD.toFixed(1)};
vec3 hash33(vec3 p) {
  p = fract(p * vec3(.1031, .1030, .0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}

float gnoise(vec3 x) { return textureLod(uNoise, x / NOISE_PERIOD, 0.).r; }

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
    if (fract(r.z * 7.3) < .52) continue;
    float size = .12 + .34 * r.x * r.y;
    float d = length(o + .2 + .6 * r - f) / size;
    h += (smoothstep(.55, 1., d) - 1.) * step(d, 1.) * size * 2.2
       + smoothstep(1.45, 1., d) * smoothstep(.75, 1., d) * size * .9;
  }
  return h;
}
`;
