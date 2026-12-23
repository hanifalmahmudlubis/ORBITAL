import { AdditiveBlending, Color, Group, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { PLANET_POS } from '../journey/path';
import { PLANETS } from './planets';

const VERTEX = /* glsl */ `
uniform float uSize;
varying vec2 vUv;
void main() {
  vUv = uv * 2. - 1.;
  vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.);
  mv.xy += position.xy * uSize;
  gl_Position = projectionMatrix * mv;
}
`;

/* Biner sinar-X M51-ULS-1: benda padat dengan piringan gas, dan bintang biru pendampingnya. */
const FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uTime;
varying vec2 vUv;
float ball(vec2 p, float r) { float d = length(p) / r; return exp(-d * d * 2.2) + .05 / (1. + d * d * 1.4); }
void main() {
  float edge = smoothstep(1., .3, length(vUv));
  float a = uTime * .12;
  vec2 orbit = vec2(cos(a), sin(a) * .3) * .12;
  vec2 q = vUv - orbit;
  q = mat2(.94, -.34, .34, .94) * q;
  float disc = exp(-pow(q.y * 95., 2.)) * exp(-abs(q.x) * 13.) * 2.2;
  vec3 c = uColor * (ball(vUv + orbit, .05) * 3. + ball(q, .016) * 5. + disc);
  gl_FragColor = vec4(c * edge, 1.);
}
`;

/** Sumber cahaya yang masuk bingkai: hanya terlihat di perhentian terakhir. */
export function createSuns() {
  const group = new Group();
  const uniforms = { uSize: { value: 46 }, uTime: { value: 0 }, uColor: { value: new Color(0.62, 0.74, 1) } };
  const star = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({
    uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, blending: AdditiveBlending,
  }));
  star.position.copy(PLANET_POS[5]).add(new Vector3().copy(PLANETS[5].sun).multiplyScalar(60));
  star.frustumCulled = false;
  group.add(star);
  return {
    group,
    update(u: number, time: number) {
      star.visible = u > 4.6;
      uniforms.uTime.value = time;
    },
    dispose() {
      star.geometry.dispose();
      star.material.dispose();
    },
  };
}
