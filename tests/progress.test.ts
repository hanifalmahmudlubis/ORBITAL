import { describe, expect, it } from 'vitest';
import { progressAt, scrollFor, scrollForU, type Zone } from '../src/journey/progress';

const zones: Zone[] = [0, 1, 2, 3, 4, 5].map((i) => ({ start: i * 3000, end: i * 3000 + 500 }));

describe('progressAt', () => {
  it('menahan posisi di seluruh zona perhentian', () => {
    zones.forEach((z, i) => {
      expect(progressAt(z.start, zones)).toBe(i);
      expect(progressAt((z.start + z.end) / 2, zones)).toBe(i);
      expect(progressAt(z.end, zones)).toBe(i);
    });
  });

  it('bernilai setengah di tengah transit', () => {
    expect(progressAt((500 + 3000) / 2, zones)).toBeCloseTo(0.5);
  });

  it('terjepit di kedua ujung', () => {
    expect(progressAt(-400, zones)).toBe(0);
    expect(progressAt(999_999, zones)).toBe(5);
  });

  it('tidak pernah mundur saat scroll maju', () => {
    let last = 0;
    for (let y = 0; y <= 16_000; y += 37) {
      const u = progressAt(y, zones);
      expect(u).toBeGreaterThanOrEqual(last);
      last = u;
    }
  });

  it('aman bila tata letak belum terukur', () => {
    const flat = zones.map(() => ({ start: 0, end: 0 }));
    expect(Number.isFinite(progressAt(0, flat))).toBe(true);
    expect(progressAt(0, [])).toBe(0);
  });
});

describe('scrollFor', () => {
  it('membawa ke perhentian yang diminta', () => {
    zones.forEach((_, i) => expect(progressAt(scrollFor(i, zones), zones)).toBe(i));
  });
});

describe('scrollForU', () => {
  it('mempertahankan posisi saat tinggi seksi berubah', () => {
    const resized = zones.map((z) => ({ start: z.start * 0.6, end: z.end * 0.6 }));
    for (const u of [0, 0.25, 1, 2.7, 3.5, 4.99, 5]) {
      expect(progressAt(scrollForU(u, resized), resized)).toBeCloseTo(u);
    }
  });
});
