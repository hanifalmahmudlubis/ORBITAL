import { AdditiveBlending, BufferAttribute, BufferGeometry, LineSegments, Points, ShaderMaterial, Vector3, Group } from 'three';

const BOX = 160;

/* Bintang dekat membungkus diri di sekitar kamera, jadi medan ini tidak pernah habis. */
const WRAP = /* glsl */ `
uniform vec3 uCamera, uDrift;
const float BOX = ${BOX.toFixed(1)};
vec3 wrapped(vec3 p) { return mod(p + uDrift - uCamera, BOX) - BOX * .5; }
float fade(vec3 rel) {
  float d = length(rel);
  return smoothstep(5., 24., d) * smoothstep(BOX * .5, BOX * .34, d);
}
`;

const POINT_VERTEX = /* glsl */ `
${WRAP}
uniform float uPixel;
varying float vAlpha;
void main() {
  vec3 rel = wrapped(position);
  vAlpha = fade(rel);
  gl_Position = projectionMatrix * viewMatrix * vec4(uCamera + rel, 1.);
  gl_PointSize = clamp(90. / length(rel), 1., 4.) * uPixel;
}
`;

const LINE_VERTEX = /* glsl */ `
${WRAP}
attribute float aEnd;
uniform vec3 uStreak;
varying float vAlpha;
void main() {
  vec3 rel = wrapped(position);
  float len = length(uStreak);
  vAlpha = fade(rel) * (1. - aEnd) * smoothstep(.15, 3., len);
  gl_Position = projectionMatrix * viewMatrix * vec4(uCamera + rel + uStreak * aEnd, 1.);
}
`;

const FRAGMENT = (point: boolean) => /* glsl */ `
uniform float uGain;
varying float vAlpha;
void main() {
  float a = vAlpha * uGain;
  ${point ? 'a *= smoothstep(1., .1, length(gl_PointCoord - .5) * 2.);' : ''}
  gl_FragColor = vec4(vec3(.8, .88, 1.) * a, 1.);
}
`;

export function createStars(count: number) {
  const single = new Float32Array(count * 3);
  const double = new Float32Array(count * 6);
  const ends = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) {
      single[i * 3 + k] = double[i * 6 + k] = double[i * 6 + 3 + k] = Math.random() * BOX;
    }
    ends[i * 2 + 1] = 1;
  }
  const shared = { uCamera: { value: new Vector3() }, uDrift: { value: new Vector3() }, uPixel: { value: 1 }, uStreak: { value: new Vector3() } };
  const options = { transparent: true, depthWrite: false, blending: AdditiveBlending } as const;
  const pointGain = { value: 0.5 };
  const lineGain = { value: 0.55 };

  const points = new Points(
    new BufferGeometry().setAttribute('position', new BufferAttribute(single, 3)),
    new ShaderMaterial({ ...options, uniforms: { ...shared, uGain: pointGain }, vertexShader: POINT_VERTEX, fragmentShader: FRAGMENT(true) }),
  );
  const lines = new LineSegments(
    new BufferGeometry().setAttribute('position', new BufferAttribute(double, 3)).setAttribute('aEnd', new BufferAttribute(ends, 1)),
    new ShaderMaterial({ ...options, uniforms: { ...shared, uGain: lineGain }, vertexShader: LINE_VERTEX, fragmentShader: FRAGMENT(false) }),
  );
  points.frustumCulled = lines.frustumCulled = false;
  const group = new Group().add(points, lines);

  return {
    group,
    /** `velocity` dalam satuan per detik; garis memanjang ke arah asal gerak. */
    update(camera: Vector3, velocity: Vector3, time: number, pixel: number) {
      shared.uCamera.value.copy(camera);
      shared.uDrift.value.set(time * 0.35, time * 0.08, time * 0.2);
      shared.uStreak.value.copy(velocity).multiplyScalar(0.07).clampLength(0, 34);
      shared.uPixel.value = pixel;
      lines.visible = shared.uStreak.value.lengthSq() > 0.02;
    },
    dispose() {
      for (const o of [points, lines]) {
        o.geometry.dispose();
        o.material.dispose();
      }
    },
  };
}
