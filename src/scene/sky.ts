import {
  BackSide, BufferAttribute, BufferGeometry, Color, CubeCamera, Group, LinearFilter, Mesh, NoColorSpace, Points,
  Scene, ShaderMaterial, SphereGeometry, Vector3, WebGLCubeRenderTarget, type WebGLRenderer, AdditiveBlending, type Texture,
} from 'three';
import { LAST } from '../content/stops';
import { smoothstep, splitU } from '../journey/math';
import { NOISE } from './noise.glsl';

interface Nebula {
  base: string;
  a: string;
  b: string;
  /** Arah kutub pita galaksi. */
  pole: [number, number, number];
  band: number;
  cloud: number;
}

const NEBULAE: Nebula[] = [
  { base: '#050d2c', a: '#1a3f9c', b: '#8d6f9e', pole: [0.5, 0.8, 0.25], band: 0.9, cloud: 0.35 },
  { base: '#1b070d', a: '#7a2a24', b: '#c0774a', pole: [0.35, 0.85, -0.2], band: 0.6, cloud: 0.5 },
  { base: '#140f05', a: '#5d4a1c', b: '#97774a', pole: [-0.4, 0.85, 0.2], band: 0.7, cloud: 0.35 },
  { base: '#1c050b', a: '#8a1f35', b: '#d0633f', pole: [0.7, 0.6, 0.3], band: 0.5, cloud: 0.75 },
  { base: '#021a1f', a: '#0d6a6c', b: '#5f8fb8', pole: [-0.6, 0.7, 0.1], band: 0.8, cloud: 0.7 },
  { base: '#0f0628', a: '#4a23a0', b: '#c257a8', pole: [0.3, 0.8, 0.5], band: 0.5, cloud: 0.9 },
];

const BAKE_FRAGMENT = /* glsl */ `
uniform vec3 uBase, uA, uB, uPole;
uniform float uBand, uCloud, uSeed;
varying vec3 vDir;
${NOISE}
void main() {
  vec3 d = normalize(vDir);
  vec3 q = d * 2.1 + uSeed;
  vec3 w = vec3(fbm(q, 5), fbm(q + 5.2, 5), fbm(q - 3.7, 5));
  float n = fbm(q * 1.3 + w * 2.4, 7);
  float wisps = smoothstep(-.12, .55, n + w.x * .5);
  float band = exp(-pow(dot(d, normalize(uPole)) + w.y * .22, 2.) * 14.);
  float dust = smoothstep(-.05, .3, fbm(d * 5. + w * 1.5 + uSeed, 6)) * band;
  vec3 c = uBase * (.65 + .6 * smoothstep(-1., 1., d.y));
  c += uA * wisps * wisps * uCloud * .55;
  c += mix(uA, uB, smoothstep(-.1, .4, n)) * band * uBand * (.3 + .4 * wisps);
  c += uB * pow(wisps, 4.) * uCloud * .5;
  c *= 1. - dust * .55;
  /* Disimpan sebagai akar kuadrat supaya warna gelap tidak bergaris pada 8 bit. */
  gl_FragColor = vec4(sqrt(max(c, 0.)), 1.);
}
`;

const DIR_VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}
`;

const DOME_FRAGMENT = /* glsl */ `
uniform samplerCube uFrom, uTo;
uniform float uMix;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir) * vec3(-1., 1., 1.);
  vec3 a = textureCube(uFrom, d).rgb, b = textureCube(uTo, d).rgb;
  gl_FragColor = vec4(mix(a * a, b * b, uMix), 1.);
}
`;

const STAR_VERTEX = /* glsl */ `
attribute float aSize;
attribute vec3 aColor;
uniform float uTime, uPixel, uDim;
varying vec3 vColor;
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  float twinkle = .82 + .18 * sin(uTime * (1. + fract(aSize * 13.7) * 2.5) + aSize * 90.);
  vColor = aColor * twinkle * uDim;
  gl_PointSize = aSize * uPixel;
}
`;

const STAR_FRAGMENT = /* glsl */ `
varying vec3 vColor;
void main() {
  float d = length(gl_PointCoord - .5) * 2.;
  gl_FragColor = vec4(vColor * pow(max(1. - d, 0.), 2.), 1.);
}
`;

const STAR_TINTS = ['#9fc0ff', '#dfe8ff', '#ffffff', '#fff0d6', '#ffc99a'].map((c) => new Color(c));

export function createSky(renderer: WebGLRenderer, noise: Texture, size: number, starCount: number) {
  const group = new Group();
  const sphere = new SphereGeometry(1400, 48, 32);

  const bakeScene = new Scene();
  const bakeMaterial = new ShaderMaterial({
    side: BackSide, depthTest: false, vertexShader: DIR_VERTEX, fragmentShader: BAKE_FRAGMENT,
    uniforms: {
      uNoise: { value: noise },
      uBase: { value: new Color() }, uA: { value: new Color() }, uB: { value: new Color() },
      uPole: { value: new Vector3() }, uBand: { value: 0 }, uCloud: { value: 0 }, uSeed: { value: 0 },
    },
  });
  bakeScene.add(new Mesh(sphere, bakeMaterial));
  const targets = NEBULAE.map((n, i) => {
    const target = new WebGLCubeRenderTarget(size, { minFilter: LinearFilter, magFilter: LinearFilter, colorSpace: NoColorSpace });
    const u = bakeMaterial.uniforms;
    u.uBase.value.set(n.base);
    u.uA.value.set(n.a);
    u.uB.value.set(n.b);
    u.uPole.value.set(...n.pole);
    u.uBand.value = n.band;
    u.uCloud.value = n.cloud;
    u.uSeed.value = i * 11.3;
    new CubeCamera(1, 3000, target).update(renderer, bakeScene);
    return target;
  });
  bakeMaterial.dispose();

  const dome = new ShaderMaterial({
    side: BackSide, depthWrite: false, depthTest: false, vertexShader: DIR_VERTEX, fragmentShader: DOME_FRAGMENT,
    uniforms: { uFrom: { value: targets[0].texture }, uTo: { value: targets[1].texture }, uMix: { value: 0 } },
  });
  const domeMesh = new Mesh(sphere, dome);
  domeMesh.renderOrder = -10;
  group.add(domeMesh);

  const position = new Float32Array(starCount * 3);
  const color = new Float32Array(starCount * 3);
  const sizes = new Float32Array(starCount);
  const v = new Vector3();
  for (let i = 0; i < starCount; i++) {
    v.randomDirection().multiplyScalar(1200).toArray(position, i * 3);
    const magnitude = Math.random() ** 7;
    sizes[i] = 1.6 + magnitude * 5 + Math.random() * 0.8;
    STAR_TINTS[Math.floor(Math.random() * STAR_TINTS.length)].clone().multiplyScalar(0.35 + magnitude * 2.4).toArray(color, i * 3);
  }
  const starGeometry = new BufferGeometry()
    .setAttribute('position', new BufferAttribute(position, 3))
    .setAttribute('aColor', new BufferAttribute(color, 3))
    .setAttribute('aSize', new BufferAttribute(sizes, 1));
  const starMaterial = new ShaderMaterial({
    vertexShader: STAR_VERTEX, fragmentShader: STAR_FRAGMENT, blending: AdditiveBlending, transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uPixel: { value: 1 }, uDim: { value: 1 } },
  });
  const stars = new Points(starGeometry, starMaterial);
  stars.renderOrder = -9;
  stars.frustumCulled = false;
  group.add(stars);

  return {
    group,
    update(u: number, time: number, camera: Vector3, pixel: number) {
      const { i, t } = splitU(u, LAST);
      const intergalactic = i >= 3;
      dome.uniforms.uFrom.value = targets[i].texture;
      dome.uniforms.uTo.value = targets[i + 1].texture;
      dome.uniforms.uMix.value = intergalactic ? smoothstep(0.42, 0.58, t) : smoothstep(0.2, 0.8, t);
      starMaterial.uniforms.uTime.value = time;
      starMaterial.uniforms.uPixel.value = pixel;
      // Di luar galaksi hampir tidak ada bintang; susunannya berganti saat menembus inti.
      const outside = intergalactic ? smoothstep(0.1, 0.3, t) * (1 - smoothstep(0.55, 0.75, t)) : 0;
      starMaterial.uniforms.uDim.value = 1 - outside * 0.85;
      const galaxy = Math.max(0, Math.floor(u + 0.5) - 3);
      stars.rotation.set(galaxy * 1.1, galaxy * 2.3 + time * 0.0015, 0);
      group.position.copy(camera);
    },
    dispose() {
      targets.forEach((t) => t.dispose());
      sphere.dispose();
      dome.dispose();
      starGeometry.dispose();
      starMaterial.dispose();
    },
  };
}
