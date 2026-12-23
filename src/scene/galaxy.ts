import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Group, Mesh, PlaneGeometry, Points, ShaderMaterial } from 'three';

export interface GalaxySpec {
  arms: number;
  /** Seberapa rapat lengan melilit. */
  winding: number;
  scatter: number;
  core: string;
  arm: string;
  knot: string;
  tilt: [number, number, number];
  /** Galaksi pendamping di ujung lengan, seperti NGC 5195 pada M51. */
  companion: boolean;
}

export const GALAXIES: Record<3 | 4, GalaxySpec> = {
  3: { arms: 2, winding: 5.2, scatter: 1.15, core: '#ffd9a0', arm: '#8fb4ff', knot: '#ff9fb0', tilt: [0.42, 0, -0.5], companion: false },
  4: { arms: 2, winding: 4.4, scatter: 0.72, core: '#ffe2b8', arm: '#8ea8ff', knot: '#ff7fb4', tilt: [1.2, 0, 0.35], companion: true },
};

const RADIUS = 105;

const VERTEX = /* glsl */ `
attribute vec3 aColor;
attribute float aSize;
uniform float uPixel, uTime, uFade;
varying vec3 vColor;
void main() {
  float r = length(position.xz);
  float a = uTime * .5 / (6. + r * .3);
  vec3 p = vec3(position.x * cos(a) - position.z * sin(a), position.y, position.x * sin(a) + position.z * cos(a));
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  float d = -mv.z;
  gl_PointSize = clamp(aSize * 190. / max(d, 1.), 1.3, aSize > 6. ? 90. : 7.) * uPixel;
  vColor = aColor * uFade * smoothstep(1., aSize > 6. ? 60. : 12., d);
  gl_Position = projectionMatrix * mv;
}
`;

const FRAGMENT = /* glsl */ `
varying vec3 vColor;
void main() {
  float d = length(gl_PointCoord - .5) * 2.;
  gl_FragColor = vec4(vColor * pow(max(1. - d, 0.), 1.6), 1.);
}
`;

const GLOW_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uFade;
varying vec2 vUv;
varying float vNear;
void main() {
  float d = length(vUv - .5) * 2.;
  float g = pow(max(1. - d, 0.), 3.5) * .55 + pow(max(1. - d, 0.), 14.) * 1.6;
  gl_FragColor = vec4(uColor * g * uFade * vNear, 1.);
}
`;

const GLOW_VERTEX = /* glsl */ `
varying vec2 vUv;
varying float vNear;
uniform float uSize;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.);
  /* Pijar inti meredup saat didekati, supaya kamera menembus bintang, bukan bidang putih. */
  vNear = smoothstep(4., 130., -mv.z);
  mv.xy += position.xy * uSize;
  gl_Position = projectionMatrix * mv;
}
`;

const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

export function createGalaxy(spec: GalaxySpec, count: number) {
  const position = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  const size = new Float32Array(count);
  const core = new Color(spec.core);
  const arm = new Color(spec.arm);
  const knot = new Color(spec.knot);
  const c = new Color();

  for (let i = 0; i < count; i++) {
    const kind = Math.random();
    let x: number, y: number, z: number;
    let bright = 0.16;
    if (spec.companion && kind < 0.06) {
      const s = 7;
      x = RADIUS * 0.98 + gauss() * s;
      y = gauss() * s * 0.7;
      z = RADIUS * 0.28 + gauss() * s;
      c.copy(core);
      bright = 0.24;
    } else if (kind < 0.26) {
      const r = 20 * Math.random() ** 1.7;
      const a = Math.random() * Math.PI * 2;
      x = Math.cos(a) * r;
      z = Math.sin(a) * r;
      y = gauss() * 7 * Math.exp(-r / 12);
      c.copy(core);
      bright = 0.2;
    } else {
      const f = Math.random() ** 0.72;
      const r = 6 + f * RADIUS;
      const onArm = Math.random() < 0.8;
      const lane = Math.floor(Math.random() * spec.arms) * ((Math.PI * 2) / spec.arms);
      const spiral = Math.log(1 + r / 9) * spec.winding * 0.62;
      const a = onArm ? lane + spiral + gauss() * spec.scatter * (1.3 - f * 0.4) : Math.random() * Math.PI * 2;
      x = Math.cos(a) * r + gauss() * 2;
      z = Math.sin(a) * r + gauss() * 2;
      y = gauss() * 1.6;
      c.copy(core).lerp(arm, Math.min(1, f * 1.7));
      if (onArm && Math.random() < 0.09) {
        c.copy(knot);
        bright = 0.42;
      } else if (!onArm) bright = 0.07;
      bright *= 1.15 - f * 0.55;
    }
    position.set([x, y, z], i * 3);
    // Sebagian kecil titik menjadi awan lebar yang redup, memberi lengan cahaya susu di sela bintang.
    const haze = kind >= 0.26 && Math.random() < 0.05;
    c.multiplyScalar(haze ? bright * 0.17 : bright * (1.1 + Math.random() * 1.5)).toArray(color, i * 3);
    size[i] = haze ? 9 + Math.random() * 14 : 0.9 + Math.random() ** 6 * 3;
  }

  const fade = { value: 0 };
  const pixel = { value: 1 };
  const time = { value: 0 };
  const geometry = new BufferGeometry()
    .setAttribute('position', new BufferAttribute(position, 3))
    .setAttribute('aColor', new BufferAttribute(color, 3))
    .setAttribute('aSize', new BufferAttribute(size, 1));
  const options = { transparent: true, depthWrite: false, blending: AdditiveBlending } as const;
  const points = new Points(geometry, new ShaderMaterial({
    ...options, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { uFade: fade, uPixel: pixel, uTime: time },
  }));
  const glow = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({
    ...options, vertexShader: GLOW_VERTEX, fragmentShader: GLOW_FRAGMENT,
    uniforms: { uFade: fade, uColor: { value: core }, uSize: { value: 70 } },
  }));
  points.frustumCulled = glow.frustumCulled = false;
  const group = new Group().add(points, glow);
  group.rotation.set(...spec.tilt);

  return {
    group,
    update(opacity: number, t: number, px: number) {
      fade.value = opacity;
      pixel.value = px;
      time.value = t;
      group.visible = opacity > 0.002;
    },
    dispose() {
      geometry.dispose();
      points.material.dispose();
      glow.geometry.dispose();
      glow.material.dispose();
    },
  };
}
