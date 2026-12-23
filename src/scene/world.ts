import {
  ACESFilmicToneMapping, AmbientLight, DirectionalLight, PerspectiveCamera, Quaternion, Raycaster, Scene, Sphere, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { LAST, TRANSIT_WARP } from '../content/stops';
import { clamp, damp, lerp, smoothstep, splitU } from '../journey/math';
import { galaxyPos, PLANET_POS, poseAt, transitPoint } from '../journey/path';
import { createAsteroids } from './asteroids';
import { createEarthMap } from './earthMap';
import { createGalaxy, GALAXIES } from './galaxy';
import { createNoiseTexture } from './noise.glsl';
import { createPlanet, MOON_SPEC, PLANETS } from './planets';
import { createPost } from './post';
import { createSky } from './sky';
import { createStars } from './stars';
import { createSuns } from './suns';

export interface Frame {
  u: number;
  dt: number;
  /** Tanpa distorsi, garis bintang, dan putaran otomatis. */
  calm: boolean;
  pointer: { x: number; y: number };
}

export type World = ReturnType<typeof createWorld>;

const THUMB = 176;

export function createWorld(canvas: HTMLCanvasElement) {
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const renderer = new WebGLRenderer({ canvas, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const camera = new PerspectiveCamera(40, 1, 0.05, 3200);
  const light = new DirectionalLight(0xffffff, 3);
  scene.add(light, light.target, new AmbientLight(0x8fa0d0, 0.12));

  const noise = createNoiseTexture();
  const earth = createEarthMap(small ? 2048 : 4096);
  const planets = PLANETS.map((spec, i) => createPlanet(spec, PLANET_POS[i], small ? 24 : 40, noise, earth.land, earth.landSoft));
  // Bulan ada di tengah transit, tepat ketika penghitung melewati 1,3 detik cahaya.
  const moonAt = transitPoint(0, 0.52, 1, new Vector3()).add(new Vector3(9, 1, -8));
  const moon = createPlanet(MOON_SPEC, moonAt, 24, noise, earth.land, earth.landSoft);
  moon.group.scale.setScalar(5);

  const sky = createSky(renderer, noise, small ? 384 : 640, small ? 1600 : 3200);
  const stars = createStars(small ? 900 : 2200);
  const galaxies = { 3: createGalaxy(GALAXIES[3], small ? 14_000 : 42_000), 4: createGalaxy(GALAXIES[4], small ? 14_000 : 42_000) };
  const asteroids = createAsteroids(small ? 260 : 620, small ? 8 : 14);
  const suns = createSuns();
  scene.add(sky.group, stars.group, galaxies[3].group, galaxies[4].group, asteroids.group, suns.group, moon.group);
  planets.forEach((p) => scene.add(p.group));

  const post = createPost(renderer, scene, camera, small ? 0 : 2);

  let width = 1;
  let height = 1;
  let scale = 1;
  let ratio = Math.min(window.devicePixelRatio, 2);
  let shift = { x: 0, y: 0 };
  let time = 0;
  let spinTime = 0;
  let warmup = 0;
  let spent = 0;
  let measured = 0;
  let bloom = true;
  let current = 0;
  const spinVelocity = new Vector2();
  const parallax = new Vector2();
  const lastPos = new Vector3(NaN, NaN, NaN);
  const velocity = new Vector3();
  const rawVelocity = new Vector3();
  const right = new Vector3();
  const up = new Vector3();
  const quat = new Quaternion();
  const raycaster = new Raycaster();
  const ball = new Sphere();
  const ndc = new Vector2();

  function resize() {
    width = canvas.clientWidth || window.innerWidth;
    height = canvas.clientHeight || window.innerHeight;
    const aspect = width / height;
    // Layar tegak: kamera mundur dan planet naik supaya teks punya tempat di bawah.
    scale = aspect < 0.8 ? clamp(0.88 / aspect, 1.2, 2.1) : aspect < 1.25 ? 1.35 : 1;
    shift = aspect < 0.8 ? { x: 0, y: 0.2 } : aspect < 1.25 ? { x: 0.16, y: 0.08 } : { x: 0.2, y: 0.02 };
    camera.aspect = aspect;
    galaxyPos(3, scale, galaxies[3].group.position);
    galaxyPos(4, scale, galaxies[4].group.position);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    post.setSize(width, height, ratio);
  }

  /** Menurunkan mutu bila perangkat tidak sanggup; tidak pernah menaikkannya lagi. */
  function adapt(dt: number) {
    // Detik pertama berisi pemanasan shader, jadi tidak mewakili kecepatan sebenarnya.
    if (dt > 0.25 || (warmup += dt) < 1.2) return;
    measured++;
    spent += dt;
    if (measured < 24 || spent < 0.8) return;
    const average = spent / measured;
    measured = spent = 0;
    if (average < 0.022) return;
    const floor = small ? 1 : 0.7;
    if (ratio > floor) {
      // Beban sebanding dengan jumlah piksel, jadi rasio turun menurut akar kelebihan waktunya.
      ratio = Math.max(floor, ratio * clamp(Math.sqrt(0.017 / average), 0.6, 0.9));
      resize();
    } else if (bloom) post.setBloom((bloom = false));
  }

  function place(u: number, pointer: Frame['pointer'], dt: number, calm: boolean) {
    poseAt(u, scale, camera.position, quat);
    camera.quaternion.copy(quat);
    const nearStop = 1 - smoothstep(0, 0.12, Math.abs(u - Math.round(u)));
    parallax.x = damp(parallax.x, calm ? 0 : pointer.x, 2.5, dt);
    parallax.y = damp(parallax.y, calm ? 0 : pointer.y, 2.5, dt);
    right.set(1, 0, 0).applyQuaternion(quat);
    up.set(0, 1, 0).applyQuaternion(quat);
    camera.position.addScaledVector(right, parallax.x * 0.07 * nearStop).addScaledVector(up, parallax.y * 0.05 * nearStop);

    const { t } = splitU(u, LAST);
    const centered = smoothstep(0.08, 0.3, t) * (1 - smoothstep(0.7, 0.95, t));
    camera.setViewOffset(width, height, -shift.x * width * (1 - centered), shift.y * height * (1 - centered), width, height);
  }

  function render({ u, dt, calm, pointer }: Frame) {
    const step = Math.min(dt, 0.1);
    current = Math.round(u);
    if (!calm) {
      time += step;
      spinTime += step;
    }
    place(u, pointer, step, calm);

    if (Number.isNaN(lastPos.x)) lastPos.copy(camera.position);
    rawVelocity.copy(camera.position).sub(lastPos).divideScalar(Math.max(step, 0.004));
    lastPos.copy(camera.position);
    velocity.lerp(rawVelocity, 1 - Math.exp(-14 * step));
    if (calm) velocity.set(0, 0, 0);

    spinVelocity.multiplyScalar(Math.exp(-2.6 * step));
    planets.forEach((p, i) => {
      if (i === current) {
        p.yaw += spinVelocity.x * step;
        p.pitch = clamp(p.pitch + spinVelocity.y * step, -1, 1);
      } else {
        // Kembali ke sikap awal selagi tidak dilihat.
        p.yaw = damp(p.yaw, 0, 1.5, step);
        p.pitch = damp(p.pitch, 0, 1.5, step);
      }
      p.group.visible = Math.abs(u - i) < 0.62;
      if (p.group.visible) p.update(time, spinTime);
    });
    moon.group.visible = u > 0 && u < 0.9;
    if (moon.group.visible) moon.update(time, spinTime);

    const { i, t } = splitU(u, LAST);
    const { sun, sunColor } = PLANETS[t < 0.5 ? i : i + 1];
    light.color.setRGB(sunColor.r / 3, sunColor.g / 3, sunColor.b / 3);
    light.target.position.copy(camera.position);
    light.position.copy(camera.position).addScaledVector(sun, 100);

    const pixel = ratio;
    sky.update(u, time, camera.position, pixel);
    stars.update(camera.position, velocity, time, pixel);
    asteroids.update(u, time);
    suns.update(u, time);
    for (const k of [3, 4] as const) {
      const v = u - k;
      galaxies[k].update(v > 0 && v < 1 ? smoothstep(0.06, 0.26, v) * (1 - smoothstep(0.56, 0.74, v)) : 0, time, pixel);
    }

    const bell = smoothstep(0.24, 0.5, t) * (1 - smoothstep(0.5, 0.76, t));
    const rush = clamp(velocity.length() / 260) * 0.25;
    const strength = calm ? 0 : Math.min(1, bell * lerp(0.75, 1, rush * 4) * TRANSIT_WARP[i] + rush * TRANSIT_WARP[i]);
    post.render(strength, time);
    adapt(dt);
  }

  function hitsPlanet(x: number, y: number) {
    ndc.set((x / width) * 2 - 1, 1 - (y / height) * 2);
    raycaster.setFromCamera(ndc, camera);
    ball.set(PLANET_POS[current], 1.15);
    return raycaster.ray.intersectsSphere(ball);
  }

  /** Foto kecil tiap planet untuk rel navigasi, dari shader yang sama. */
  function thumbnails(): HTMLCanvasElement[] {
    const lens = new PerspectiveCamera(30, 1, 0.05, 50);
    const wasVisible = scene.children.map((c) => c.visible);
    scene.children.forEach((c) => (c.visible = false));
    renderer.setPixelRatio(1);
    renderer.setSize(THUMB, THUMB, false);
    const shots = planets.map((p, i) => {
      const { sun } = p.spec;
      p.group.visible = true;
      p.setAir(false);
      p.update(0, 0);
      // Untuk rel, setiap planet difoto dari sisi yang cukup terang.
      lens.position.set(0, p.spec.ring ? 0.22 : 0, 1).lerp(sun, sun.z < 0 ? 0.72 : 0).normalize().multiplyScalar(p.spec.ring ? 9.2 : 4.1).add(PLANET_POS[i]);
      lens.lookAt(PLANET_POS[i]);
      renderer.toneMappingExposure = sun.z < 0 ? 0.4 : 1.05;
      renderer.clear();
      renderer.render(scene, lens);
      p.group.visible = false;
      p.setAir(true);
      const shot = document.createElement('canvas');
      shot.width = shot.height = THUMB;
      shot.getContext('2d')?.drawImage(canvas, 0, 0);
      return shot;
    });
    renderer.toneMappingExposure = 1.05;
    scene.children.forEach((c, i) => (c.visible = wasVisible[i]));
    resize();
    return shots;
  }

  resize();

  return {
    ready: earth.ready,
    compile: () => renderer.compileAsync(scene, camera),
    render,
    resize,
    hitsPlanet,
    thumbnails,
    push(dx: number, dy: number) {
      spinVelocity.x += dx;
      spinVelocity.y += dy;
    },
    /** Memutar langsung, untuk seretan dan mode gerak dikurangi. */
    turn(dx: number, dy: number) {
      const p = planets[current];
      p.yaw += dx;
      p.pitch = clamp(p.pitch + dy, -1, 1);
    },
    dispose() {
      [...planets, moon, sky, stars, galaxies[3], galaxies[4], asteroids, suns, post].forEach((o) => o.dispose());
      noise.dispose();
      earth.land.dispose();
      earth.landSoft.dispose();
      renderer.dispose();
    },
  };
}
