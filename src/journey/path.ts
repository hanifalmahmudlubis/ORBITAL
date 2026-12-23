import { Matrix4, Quaternion, Vector3 } from 'three';
import { LAST } from '../content/stops';
import { smootherstep, smoothstep, splitU } from './math';

/** Semua planet berjari-jari 1; jarak antarperhentian sekitar 400 satuan. */
export const PLANET_POS = [
  new Vector3(0, 0, 0),
  new Vector3(60, 20, -400),
  new Vector3(-40, -15, -800),
  new Vector3(80, 30, -1200),
  new Vector3(-60, -20, -1600),
  new Vector3(40, 10, -2000),
];

const CAMERA_OFFSET = [
  new Vector3(0, 0.2, 3.25),
  new Vector3(0, 0.15, 3.5),
  new Vector3(0, 1.15, 5.6),
  new Vector3(0, 0.1, 3.5),
  new Vector3(0, -0.35, 3.2),
  new Vector3(0, 0.1, 3.7),
];

const UP = new Vector3(0, 1, 0);

type Curve = [Vector3, Vector3, Vector3, Vector3];
const curveCache = new Map<number, Curve[]>();

function curves(scale: number): Curve[] {
  let list = curveCache.get(scale);
  if (!list) {
    const stand = PLANET_POS.map((p, i) => p.clone().addScaledVector(CAMERA_OFFSET[i], scale));
    list = stand.slice(0, -1).map((from, i) => {
      const to = stand[i + 1];
      return [
        from,
        // Berbelok ke kiri lebih dulu, karena planet asal ada tepat di depan kamera.
        from.clone().add(new Vector3(-26, 9, -22)),
        to.clone().add(new Vector3(0, 0, 90)),
        to,
      ];
    });
    curveCache.set(scale, list);
  }
  return list;
}

function pointOn([a, b, c, d]: Curve, t: number, out: Vector3) {
  const s = 1 - t;
  return out
    .set(0, 0, 0)
    .addScaledVector(a, s * s * s)
    .addScaledVector(b, 3 * s * s * t)
    .addScaledVector(c, 3 * s * t * t)
    .addScaledVector(d, t * t * t);
}

function tangentOn([a, b, c, d]: Curve, t: number, out: Vector3) {
  const s = 1 - t;
  return out
    .set(0, 0, 0)
    .addScaledVector(a, -3 * s * s)
    .addScaledVector(b, 3 * s * s - 6 * s * t)
    .addScaledVector(c, 6 * s * t - 3 * t * t)
    .addScaledVector(d, 3 * t * t)
    .normalize();
}

const matrix = new Matrix4();
const origin = new Vector3();
const dir = new Vector3();
const mid = new Vector3();
const qTravel = new Quaternion();
const qPlanet = new Quaternion();

function lookAlong(direction: Vector3, out: Quaternion) {
  return out.setFromRotationMatrix(matrix.lookAt(origin, direction, UP));
}

/** Titik pada jalur transit; dipakai juga untuk menaruh sabuk asteroid. */
export function transitPoint(i: number, e: number, scale: number, out: Vector3) {
  return pointOn(curves(scale)[i], e, out);
}

/** Pusat galaksi tujuan transit ke-i: tepat di tengah jalur, sehingga kamera menembus intinya. */
export function galaxyPos(i: number, scale: number, out: Vector3) {
  return transitPoint(i, 0.5, scale, out);
}

/** Posisi dan arah kamera di u. `scale` memundurkan kamera pada layar sempit. */
export function poseAt(u: number, scale: number, outPos: Vector3, outQuat: Quaternion) {
  const { i, t } = splitU(u, LAST);
  const curve = curves(scale)[i];
  const e = smootherstep(t);
  pointOn(curve, e, outPos);

  // Sebelum titik tengah kamera menatap titik tengah (galaksi tujuan), sesudahnya menatap arah terbang.
  pointOn(curve, 0.5, mid);
  if (e < 0.499) dir.copy(mid).sub(outPos);
  else tangentOn(curve, e, dir);
  lookAlong(dir, qTravel);

  lookAlong(dir.copy(PLANET_POS[i]).sub(curve[0]), qPlanet);
  outQuat.copy(qPlanet).slerp(qTravel, smoothstep(0, 0.34, t));
  lookAlong(dir.copy(PLANET_POS[i + 1]).sub(curve[3]), qPlanet);
  outQuat.slerp(qPlanet, smoothstep(0.6, 0.92, t));
}
