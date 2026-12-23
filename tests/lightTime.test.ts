import { describe, expect, it } from 'vitest';
import { STOPS } from '../src/content/stops';
import { formatLightTime, lightSecondsAt } from '../src/journey/lightTime';

const text = (s: number) => {
  const { value, unit } = formatLightTime(s);
  return `${value} ${unit}`;
};

describe('formatLightTime', () => {
  it('menulis umur cahaya tiap perhentian', () => {
    expect(STOPS.map((s) => text(s.lightSeconds))).toEqual([
      '0,0013 detik',
      '12,5 menit',
      '80 menit',
      '40,7 tahun',
      '2,5 juta tahun',
      '28 juta tahun',
    ]);
  });

  it('memakai satuan di antaranya', () => {
    expect(text(1.3)).toBe('1,3 detik');
    expect(text(3 * 3600)).toBe('3 jam');
    expect(text(86_400 * 30)).toBe('30 hari');
    expect(text(31_557_600 * 26_000)).toBe('26 ribu tahun');
  });
});

describe('lightSecondsAt', () => {
  it('tepat di tiap perhentian dan selalu naik', () => {
    STOPS.forEach((s, i) => expect(lightSecondsAt(i) / s.lightSeconds).toBeCloseTo(1));
    for (let u = 0; u < 5; u += 0.01) {
      expect(lightSecondsAt(u + 0.01)).toBeGreaterThanOrEqual(lightSecondsAt(u));
    }
  });
});
