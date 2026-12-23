import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { galaxyPos, PLANET_POS, poseAt } from '../src/journey/path';

const pos = new Vector3();
const quat = new Quaternion();

describe.each([1, 1.9])('jalur kamera, skala jarak %s', (scale) => {
  it('tidak pernah menembus planet', () => {
    let nearest = Infinity;
    for (let i = 0; i <= 20_000; i++) {
      poseAt((i / 20_000) * 5, scale, pos, quat);
      for (const p of PLANET_POS) nearest = Math.min(nearest, pos.distanceTo(p));
    }
    expect(nearest).toBeGreaterThan(1.25);
  });

  it('tidak melompat, baik posisi maupun arah', () => {
    const lastPos = new Vector3();
    const lastQuat = new Quaternion();
    poseAt(0, scale, lastPos, lastQuat);
    for (let i = 1; i <= 5000; i++) {
      poseAt(i / 1000, scale, pos, quat);
      expect(pos.distanceTo(lastPos)).toBeLessThan(2);
      expect(quat.angleTo(lastQuat)).toBeLessThan(0.05);
      lastPos.copy(pos);
      lastQuat.copy(quat);
    }
  });

  it('menghadap planet di tiap perhentian', () => {
    PLANET_POS.forEach((p, i) => {
      poseAt(i, scale, pos, quat);
      const look = new Vector3(0, 0, -1).applyQuaternion(quat);
      expect(look.angleTo(p.clone().sub(pos))).toBeLessThan(0.01);
    });
  });

  it('menembus inti galaksi di tengah transit antargalaksi', () => {
    poseAt(3.5, scale, pos, quat);
    expect(pos.distanceTo(galaxyPos(3, scale, new Vector3()))).toBeLessThan(2);
    poseAt(4.5, scale, pos, quat);
    expect(pos.distanceTo(galaxyPos(4, scale, new Vector3()))).toBeLessThan(2);
  });
});
