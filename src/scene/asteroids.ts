import {
  Color, DynamicDrawUsage, Group, IcosahedronGeometry, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3,
} from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { smoothstep } from '../journey/math';
import { PLANET_POS, transitPoint } from '../journey/path';

const BELT = 1;

function rock(seed: number) {
  // Titik yang berimpit disatukan supaya permukaannya halus, tidak bersegi.
  const source = new IcosahedronGeometry(1, 6);
  source.deleteAttribute('uv');
  source.deleteAttribute('normal');
  const geometry = mergeVertices(source);
  source.dispose();
  const p = geometry.attributes.position;
  const v = new Vector3();
  const stretch = new Vector3(1, 0.62 + 0.2 * Math.sin(seed * 7), 0.78 + 0.15 * Math.cos(seed * 3));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const bump =
      0.2 * Math.sin(v.x * 2.3 + seed) * Math.sin(v.y * 2.9 + seed * 2) +
      0.12 * Math.sin(v.z * 5.1 + seed * 3) * Math.cos(v.x * 4.7) +
      0.06 * Math.sin(v.y * 11 + seed) * Math.sin(v.z * 9.5) +
      0.03 * Math.sin(v.x * 23 + v.y * 9 + seed) * Math.sin(v.z * 19 - v.x * 7);
    v.multiplyScalar(1 + bump).multiply(stretch);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

interface Rock {
  mesh: InstancedMesh;
  index: number;
  base: Vector3;
  axis: Vector3;
  rate: number;
  size: number;
  /** Bila ada, batu mengorbit planet; bila tidak, melayang di sabuk. */
  orbit?: { planet: number; radius: number; phase: number; speed: number; q: Quaternion };
}

export function createAsteroids(beltCount: number, looseCount: number) {
  const group = new Group();
  const material = new MeshStandardMaterial({ color: 0xb3a394, roughness: 0.96, metalness: 0.04 });
  const perShape = Math.ceil((beltCount + looseCount * PLANET_POS.length) / 3);
  const meshes = [1, 2, 3].map((seed) => {
    const mesh = new InstancedMesh(rock(seed), material, perShape);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    group.add(mesh);
    return mesh;
  });
  const tint = new Color();
  const add = (extra: Pick<Rock, 'base' | 'size' | 'orbit'>) => {
    const mesh = meshes[rocks.length % 3];
    const index = mesh.count++;
    mesh.setColorAt(index, tint.setHSL(0.06 + Math.random() * 0.04, 0.12 + Math.random() * 0.12, 0.35 + Math.random() * 0.4));
    rocks.push({ mesh, index, axis: new Vector3().randomDirection(), rate: 0.1 + Math.random() * 0.5, ...extra });
  };
  const rocks: Rock[] = [];

  const v = new Vector3();
  for (let i = 0; i < beltCount; i++) {
    transitPoint(BELT, 0.12 + Math.random() * 0.7, 1, v);
    const away = 3.5 + Math.random() ** 1.6 * 46;
    const angle = Math.random() * Math.PI * 2;
    const base = v.clone().add(new Vector3(Math.cos(angle) * away * 1.5, Math.sin(angle) * away * 0.55, (Math.random() - 0.5) * 12));
    add({ base, size: (0.12 + Math.random() ** 3 * 1.5) * (0.5 + away / 30) });
  }
  const belt = rocks.length;
  PLANET_POS.forEach((_, planet) => {
    for (let i = 0; i < looseCount; i++) {
      const q = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0.6).normalize(), 0.25 + Math.random() * 0.5);
      add({
        base: new Vector3(),
        size: 0.008 + Math.random() ** 3 * 0.034,
        orbit: { planet, radius: 1.45 + Math.random() * 0.75, phase: Math.random() * Math.PI * 2, speed: 0.03 + Math.random() * 0.05, q },
      });
    }
  });

  const m = new Matrix4();
  const q = new Quaternion();
  const s = new Vector3();
  let beltShown = 0;
  const place = (r: Rock, time: number) => {
    v.copy(r.base);
    if (r.orbit) {
      const a = r.orbit.phase + time * r.orbit.speed;
      v.set(Math.cos(a) * r.orbit.radius, 0, Math.sin(a) * r.orbit.radius).applyQuaternion(r.orbit.q).add(PLANET_POS[r.orbit.planet]);
    }
    r.mesh.setMatrixAt(r.index, m.compose(v, q.setFromAxisAngle(r.axis, time * r.rate), s.setScalar(r.orbit ? r.size : r.size * Math.max(beltShown, 1e-4))));
  };
  rocks.forEach((r) => place(r, 0));

  return {
    group,
    update(u: number, time: number) {
      const inBelt = u > BELT && u < BELT + 1;
      const near = Math.round(u);
      for (let i = 0; i < rocks.length; i++) {
        const r = rocks[i];
        if (i < belt ? inBelt : r.orbit?.planet === near) place(r, time);
      }
      // Sabuk disembunyikan di perhentian supaya tidak mengganggu teks.
      const shown = inBelt ? smoothstep(0.1, 0.24, u - BELT) * (1 - smoothstep(0.8, 0.92, u - BELT)) : 0;
      if (shown !== beltShown) {
        beltShown = shown;
        for (let i = 0; i < belt; i++) place(rocks[i], time);
      }
      for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      meshes.forEach((mesh) => {
        mesh.geometry.dispose();
        mesh.dispose();
      });
      material.dispose();
    },
  };
}
