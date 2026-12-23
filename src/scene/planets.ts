import {
  AdditiveBlending, BackSide, Color, DoubleSide, Group, IcosahedronGeometry, Mesh, RingGeometry, type BufferGeometry,
  ShaderMaterial, Vector3, type Texture,
} from 'three';
import { NOISE } from './noise.glsl';

export interface PlanetSpec {
  surface: string;
  sun: Vector3;
  sunColor: Color;
  atmosphere: Color;
  atmosphereStrength: number;
  tilt: number;
  startYaw: number;
  /** Radian per detik; 0 berarti terkunci pasang surut. */
  spin: number;
  ring?: boolean;
  gas?: boolean;
}

const RING = /* glsl */ `
float ringDensity(float r) {
  float grain = .5 + .5 * gnoise(vec3(r * 46., 3.1, 7.7)) + .35 * gnoise(vec3(r * 140., 9.1, 1.7));
  float c = smoothstep(1.24, 1.3, r) * smoothstep(1.54, 1.5, r) * .22;
  float b = smoothstep(1.5, 1.56, r) * smoothstep(1.955, 1.94, r) * .95;
  float a = smoothstep(2.02, 2.035, r) * smoothstep(2.28, 2.26, r) * .62;
  a *= 1. - .85 * smoothstep(.012, .004, abs(r - 2.214));
  return clamp((a + b + c) * (.62 + .55 * grain), 0., 1.);
}
`;

const VERTEX = /* glsl */ `
varying vec3 vObj;
varying vec3 vNormalW;
varying vec3 vPosW;
void main() {
  vObj = position;
  vNormalW = normalize(mat3(modelMatrix) * position);
  vec4 w = modelMatrix * vec4(position, 1.);
  vPosW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const FRAGMENT = (spec: PlanetSpec) => /* glsl */ `
uniform float uTime;
uniform vec3 uSun, uSunColor, uAtmosphere, uCenter, uRingNormal;
uniform float uAtmosphereStrength;
uniform sampler2D uLand, uLandSoft;
varying vec3 vObj, vNormalW, vPosW;
${NOISE}
${RING}

struct Surf { vec3 albedo; float height; float gloss; vec3 night; float cloud; };
const float PI = 3.14159265;
${spec.surface}

void main() {
  vec3 p = normalize(vObj);
  vec3 n = normalize(vNormalW);
  vec3 v = normalize(cameraPosition - vPosW);
  Surf s = surface(p);

  vec3 dx = dFdx(vPosW), dy = dFdy(vPosW);
  vec3 r1 = cross(dy, n), r2 = cross(n, dx);
  float det = dot(dx, r1);
  vec3 g = sign(det) * (dFdx(s.height) * r1 + dFdy(s.height) * r2);
  vec3 nb = normalize(abs(det) * n - g);

  float flatLight = dot(n, uSun);
  float light = ${spec.gas ? 'smoothstep(-.12, 1., flatLight) * 1.05' : 'max(dot(nb, uSun), 0.) * smoothstep(-.06, .12, flatLight)'};
  ${spec.ring ? /* glsl */ `
  float toPlane = -dot(vPosW - uCenter, uRingNormal) / dot(uSun, uRingNormal);
  if (toPlane > 0.) light *= 1. - .82 * ringDensity(length(vPosW - uCenter + uSun * toPlane));` : ''}

  vec3 col = s.albedo * uSunColor * light;
  vec3 h = normalize(uSun + v);
  col += uSunColor * s.gloss * (pow(max(dot(n, h), 0.), 70.) * .5 + pow(max(dot(n, h), 0.), 12.) * .03) * step(0., flatLight);
  col += s.night * smoothstep(.06, -.16, flatLight);

  float rim = pow(1. - max(dot(n, v), 0.), 3.);
  col += uAtmosphere * uAtmosphereStrength * rim * smoothstep(-.3, .5, flatLight);
  col += s.albedo * .012;

  gl_FragColor = vec4(col, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const ATMOSPHERE_FRAGMENT = /* glsl */ `
uniform vec3 uSun, uAtmosphere, uCenter;
uniform float uAtmosphereStrength;
varying vec3 vPosW;
void main() {
  vec3 dir = normalize(vPosW - cameraPosition);
  vec3 oc = uCenter - cameraPosition;
  vec3 nearest = cameraPosition + dir * dot(oc, dir) - uCenter;
  float b = length(nearest);
  float glow = exp(-max(b - 1., 0.) * 42.) * smoothstep(1.15, 1.03, b);
  glow *= smoothstep(-.45, .55, dot(nearest / b, uSun));
  gl_FragColor = vec4(uAtmosphere * glow * uAtmosphereStrength * .75, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const RING_FRAGMENT = /* glsl */ `
uniform vec3 uSun, uSunColor, uCenter;
varying vec3 vObj, vPosW;
${NOISE}
${RING}
void main() {
  float r = length(vObj.xy);
  float d = ringDensity(r);
  vec3 q = vPosW - uCenter;
  float shade = dot(q, uSun) < 0. ? smoothstep(.97, 1.03, length(cross(q, uSun))) : 1.;
  vec3 tint = mix(vec3(.62, .5, .36), vec3(.95, .86, .7), smoothstep(1.4, 1.9, r));
  gl_FragColor = vec4(tint * uSunColor * (.03 + .62 * shade), d);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const EARTH = /* glsl */ `
float around(vec3 p, float lon, float lat, float width) {
  float o = radians(lon), a = radians(lat);
  vec3 c = vec3(cos(a) * cos(o), sin(a), -cos(a) * sin(o));
  return smoothstep(cos(width), 1., dot(p, c));
}
Surf surface(vec3 p) {
  float latR = asin(clamp(p.y, -1., 1.));
  vec2 uv = vec2(atan(-p.z, p.x) / (2. * PI) + .5, latR / PI + .5);
  float lat = abs(degrees(latR));
  float n1 = fbm(p * 5., 5), n2 = fbm(p * 22. + 4., 4);
  /* Sedikit pergeseran acak menyembunyikan ruas lurus pada data garis pantai. */
  vec2 coast = uv + vec2(gnoise(p * 90.), gnoise(p * 90. + 31.)) * .0006;
  float land = smoothstep(.3, .7, textureLod(uLand, coast, 0.).r);
  float shelf = textureLod(uLandSoft, uv, 0.).r;

  float dry = around(p, 8., 23., .75) + around(p, 46., 24., .38) + around(p, 133., -25., .34) * 1.3
    + around(p, 92., 41., .4) * .9 + around(p, 20., -24., .3) + around(p, -110., 32., .32) * .8 + around(p, 65., 40., .4);
  dry = clamp(dry * 1.55 + n1 * .8 - .16, 0., 1.);
  vec3 forest = mix(vec3(.022, .075, .02), vec3(.06, .12, .035), smoothstep(-.3, .4, n2));
  vec3 temperate = mix(vec3(.07, .11, .04), vec3(.15, .15, .07), smoothstep(-.2, .3, n1 + n2 * .5));
  vec3 sand = mix(vec3(.42, .28, .14), vec3(.58, .43, .25), smoothstep(-.3, .3, n2));
  vec3 ground = mix(forest, temperate, smoothstep(12., 38., lat + n1 * 18.));
  ground = mix(ground, sand, dry);
  ground = mix(ground, vec3(.17, .16, .12), smoothstep(54., 66., lat + n1 * 10.));

  vec3 sea = mix(vec3(.004, .018, .07), vec3(.012, .11, .19), smoothstep(.12, .62, shelf + n1 * .12));
  float greenland = around(p, -41., 73., .24);
  float ice = max(smoothstep(66., 72., lat + n1 * 7.) * mix(step(0., p.y) * .85, 1., land), greenland * 3. * land);
  ice = clamp(ice, 0., 1.);

  vec3 q = p * 2.6 + vec3(uTime * .004, 0., 0.);
  vec3 warp = vec3(fbm(q + 3., 4), fbm(q + 8., 4), fbm(q - 5., 4));
  float cloud = fbm(q * vec3(1., 1.7, 1.) + warp * 1.7, 6);
  cloud = smoothstep(.02, .38, cloud + .05 * cos(latR * 6.));

  Surf s;
  s.albedo = mix(mix(sea, ground, land), vec3(.78, .84, .9), ice);
  s.albedo = mix(s.albedo, vec3(.92), cloud * .9);
  s.height = (n2 * .009 + n1 * .006) * smoothstep(.55, .95, shelf) * (1. - cloud) + cloud * .008;
  s.gloss = (1. - land) * (1. - ice) * (1. - cloud) * .55;
  float city = smoothstep(.16, .5, gnoise(p * 70.) + fbm(p * 11. + 2., 3) * .9) * land * (1. - dry * .9) * smoothstep(62., 50., lat);
  s.night = vec3(1., .62, .26) * city * (1. - cloud * .8) * .9;
  s.cloud = cloud;
  return s;
}
`;

const MARS = /* glsl */ `
Surf surface(vec3 p) {
  vec3 w = vec3(fbm(p * 1.7, 4), fbm(p * 1.7 + 9., 4), fbm(p * 1.7 - 6., 4));
  float broad = fbm(p * 1.5 + w * 1.4, 5);
  float fine = fbm(p * 9. + w, 5);
  float pits = craters(p * 5.) + craters(p * 13. + 4.) * .45;
  vec3 col = mix(vec3(.36, .1, .032), vec3(.56, .2, .075), smoothstep(-.3, .3, broad + fine * .4));
  col = mix(col, vec3(.085, .032, .024), smoothstep(-.02, .22, -broad + fine * .35) * .85);
  col *= 1. + pits * .35;
  float cap = smoothstep(.93, .965, abs(p.y) + fine * .05 + step(p.y, 0.) * -.015);
  Surf s;
  s.albedo = mix(col, vec3(.86, .83, .8), cap);
  s.height = fine * .03 + broad * .03 + pits * .035;
  s.gloss = 0.; s.night = vec3(0.); s.cloud = 0.;
  return s;
}
`;

const MOON = /* glsl */ `
Surf surface(vec3 p) {
  float broad = fbm(p * 1.6, 5);
  float pits = craters(p * 3.) + craters(p * 8. + 4.) * .5 + craters(p * 19.) * .25;
  Surf s;
  s.albedo = mix(vec3(.13), vec3(.36, .35, .33), smoothstep(-.18, .14, broad)) * (1. + pits * .5);
  s.height = pits * .07 + fbm(p * 12., 4) * .02;
  s.gloss = 0.; s.night = vec3(0.); s.cloud = 0.;
  return s;
}
`;

const SATURN = /* glsl */ `
Surf surface(vec3 p) {
  float wob = fbm(vec3(p.x * 2., p.y * 9., p.z * 2.) + uTime * .004, 4) * .035;
  float y = p.y + wob;
  float band = .5 + .5 * gnoise(vec3(0., y * 9., 1.)) + .4 * gnoise(vec3(0., y * 24., 5.)) + .2 * gnoise(vec3(0., y * 60., 9.));
  vec3 col = mix(vec3(.5, .35, .18), vec3(.86, .71, .46), clamp(band, 0., 1.));
  col = mix(col, vec3(.42, .4, .3), smoothstep(.72, .98, abs(p.y)));
  Surf s;
  s.albedo = col; s.height = 0.; s.gloss = 0.; s.night = vec3(0.); s.cloud = 0.;
  return s;
}
`;

/* Planet terkunci: laut cair hanya di tengah sisi siang, sisanya es. */
const EYEBALL = /* glsl */ `
Surf surface(vec3 p) {
  float a = degrees(acos(clamp(dot(p, normalize(vec3(-.62, .12, .72))), -1., 1.)));
  float n = fbm(p * 4., 6), f = fbm(p * 15., 4);
  float edge = a + n * 34.;
  float cracks = smoothstep(.045, .0, abs(fbm(p * 4.5 + n * .6, 4)));
  vec3 sea = mix(vec3(.03, .1, .13), vec3(.006, .03, .05), smoothstep(30., 0., edge));
  vec3 ice = mix(vec3(.6, .54, .53), vec3(.36, .31, .33), smoothstep(-.2, .4, f + n));
  ice = mix(ice, vec3(.3, .14, .12), cracks * .6);
  float frozen = smoothstep(36., 44., edge + f * 14.);
  float swirl = smoothstep(.04, .36, fbm(p * 3. + vec3(n, f * .4, uTime * .008), 6)) * smoothstep(62., 15., a);
  Surf s;
  s.albedo = mix(mix(sea, ice, frozen), vec3(.9), swirl * .75);
  s.height = frozen * f * .02;
  s.gloss = (1. - frozen) * (1. - swirl) * .7;
  s.night = vec3(0.); s.cloud = swirl;
  return s;
}
`;

const SUPER_JUPITER = /* glsl */ `
Surf surface(vec3 p) {
  vec3 q = vec3(p.x, p.y * 3.4, p.z);
  vec3 w = vec3(fbm(q * 2.4 + uTime * .01, 5), fbm(q * 2.4 + 7., 5), fbm(q * 2.4 - 4., 5));
  float y = p.y + w.x * .11;
  float band = gnoise(vec3(2., y * 7., 1.)) + .55 * gnoise(vec3(4., y * 17., 3.));
  float curl = fbm(q * 3.5 + w * 2.6, 6);
  vec3 col = mix(vec3(.012, .11, .13), vec3(.34, .6, .52), smoothstep(-.42, .4, band + curl * .55));
  col = mix(col, vec3(.9, .5, .32), smoothstep(.14, .5, curl + band * .35) * .75);
  vec3 c = normalize(vec3(.12, -.32, .94));
  float d = length((p - c) * vec3(1., 1.9, 1.)) + curl * .05;
  col = mix(col, mix(vec3(.62, .2, .1), vec3(.8, .48, .3), .5 + .5 * sin(d * 34. + curl * 14. + atan(p.y - c.y, p.x - c.x))), smoothstep(.25, .15, d) * .85);
  Surf s;
  s.albedo = col; s.height = curl * .008; s.gloss = 0.; s.cloud = 0.;
  s.night = vec3(.2, .05, .02) * smoothstep(-.1, .5, curl) * .35;
  return s;
}
`;

const VIOLET_GIANT = /* glsl */ `
Surf surface(vec3 p) {
  vec3 q = vec3(p.x, p.y * 5., p.z);
  float w = fbm(q * 1.6 + uTime * .006, 5);
  float band = gnoise(vec3(1., (p.y + w * .07) * 10., 4.)) + .5 * gnoise(vec3(1., (p.y + w * .05) * 26., 8.));
  Surf s;
  s.albedo = mix(vec3(.17, .1, .34), vec3(.62, .52, .86), smoothstep(-.45, .45, band + w * .3));
  s.height = 0.; s.gloss = 0.; s.cloud = 0.;
  float aurora = smoothstep(.1, .0, abs(abs(p.y) - .86 + w * .1)) * (.5 + .5 * gnoise(p * 14. + uTime * .2));
  s.night = vec3(.3, .55, 1.) * aurora * .5 + s.albedo * vec3(.05, .04, .1);
  return s;
}
`;

const sun = (x: number, y: number, z: number) => new Vector3(x, y, z).normalize();

/** Bujur 118° BT menghadap kamera, jadi Nusantara terlihat lebih dulu. */
const NUSANTARA_YAW = -Math.PI / 2 - (118 * Math.PI) / 180;

export const PLANETS: PlanetSpec[] = [
  { surface: EARTH, sun: sun(-0.62, 0.38, 0.68), sunColor: new Color(1.95, 1.88, 1.78), atmosphere: new Color(0.2, 0.46, 1), atmosphereStrength: 0.95, tilt: 0.2, startYaw: NUSANTARA_YAW, spin: 0.012 },
  { surface: MARS, sun: sun(-0.8, 0.3, 0.42), sunColor: new Color(2.2, 2.05, 1.9), atmosphere: new Color(0.95, 0.42, 0.22), atmosphereStrength: 0.3, tilt: 0.3, startYaw: 1, spin: 0.02 },
  { surface: SATURN, sun: sun(-0.62, 0.5, 0.55), sunColor: new Color(1.45, 1.38, 1.24), atmosphere: new Color(0.9, 0.7, 0.4), atmosphereStrength: 0.25, tilt: 0.34, startYaw: 0, spin: 0.03, ring: true, gas: true },
  { surface: EYEBALL, sun: sun(-0.62, 0.12, 0.72), sunColor: new Color(2.1, 1.3, .95), atmosphere: new Color(1, 0.42, 0.3), atmosphereStrength: 0.8, tilt: 0, startYaw: 0, spin: 0 },
  { surface: SUPER_JUPITER, sun: sun(-0.5, 0.5, 0.7), sunColor: new Color(1.75, 1.75, 1.7), atmosphere: new Color(0.3, 0.95, 0.85), atmosphereStrength: 0.6, tilt: -0.25, startYaw: 0, spin: 0.03, gas: true },
  { surface: VIOLET_GIANT, sun: sun(-0.13, 0.3, -0.95), sunColor: new Color(3.2, 3.5, 5), atmosphere: new Color(0.5, 0.42, 1), atmosphereStrength: 2.4, tilt: 0.45, startYaw: 0, spin: 0.03, gas: true },
];

export const MOON_SPEC: PlanetSpec = {
  surface: MOON, sun: sun(-0.6, 0.4, 0.68), sunColor: new Color(3, 2.95, 2.85), atmosphere: new Color(0, 0, 0), atmosphereStrength: 0, tilt: 0, startYaw: 0, spin: 0.01,
};

export interface Planet {
  group: Group;
  spec: PlanetSpec;
  /** Putaran dari pengguna, dalam radian. */
  yaw: number;
  pitch: number;
  /** Selubung udara disembunyikan saat memotret ikon, karena latarnya transparan. */
  setAir(on: boolean): void;
  update(time: number, spinTime: number): void;
  dispose(): void;
}

export function createPlanet(spec: PlanetSpec, center: Vector3, detail: number, noise: Texture, land: Texture, landSoft: Texture): Planet {
  const group = new Group();
  group.position.copy(center);
  const uniforms = {
    uNoise: { value: noise },
    uTime: { value: 0 },
    uSun: { value: spec.sun },
    uSunColor: { value: spec.sunColor },
    uAtmosphere: { value: spec.atmosphere },
    uAtmosphereStrength: { value: spec.atmosphereStrength },
    uCenter: { value: center },
    uRingNormal: { value: new Vector3(0, 1, 0) },
    uLand: { value: land },
    uLandSoft: { value: landSoft },
  };
  const sphere = new IcosahedronGeometry(1, detail);
  const body = new Mesh(sphere, new ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT(spec) }));
  group.add(body);
  let air: Mesh | null = null;
  const meshes: Mesh<BufferGeometry, ShaderMaterial>[] = [body];

  if (spec.atmosphereStrength > 0) {
    const shell = new Mesh(sphere, new ShaderMaterial({
      uniforms, vertexShader: VERTEX, fragmentShader: ATMOSPHERE_FRAGMENT,
      side: BackSide, blending: AdditiveBlending, transparent: true, depthWrite: false,
    }));
    shell.scale.setScalar(1.18);
    group.add(shell);
    meshes.push(shell);
    air = shell;
  }
  if (spec.ring) {
    const ring = new Mesh(new RingGeometry(1.22, 2.3, 200, 1), new ShaderMaterial({
      uniforms, vertexShader: VERTEX, fragmentShader: RING_FRAGMENT,
      side: DoubleSide, transparent: true, depthWrite: false,
    }));
    ring.rotation.x = -Math.PI / 2;
    group.add(ring);
    meshes.push(ring);
  }

  const planet: Planet = {
    group, spec, yaw: 0, pitch: 0,
    setAir(on) {
      if (air) air.visible = on;
    },
    update(time, spinTime) {
      uniforms.uTime.value = time;
      group.rotation.set(planet.pitch, 0, spec.tilt);
      body.rotation.y = spec.startYaw + spinTime * spec.spin + planet.yaw;
      group.updateMatrixWorld();
      uniforms.uRingNormal.value.set(0, 1, 0).transformDirection(group.matrixWorld);
    },
    dispose() {
      for (const m of meshes) {
        m.geometry.dispose();
        m.material.dispose();
      }
    },
  };
  return planet;
}
