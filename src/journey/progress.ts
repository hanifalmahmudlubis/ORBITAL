import { clamp } from './math';

/** Rentang scroll (px) tempat kamera menahan satu perhentian. */
export interface Zone {
  start: number;
  end: number;
}

/** Bilangan bulat = perhentian, pecahan = sedang transit. */
export function progressAt(scrollY: number, zones: Zone[]): number {
  for (let i = zones.length - 1; i >= 0; i--) {
    const zone = zones[i];
    if (scrollY < zone.start) continue;
    const next = zones[i + 1];
    if (!next || scrollY <= zone.end) return i;
    return i + clamp((scrollY - zone.end) / Math.max(1, next.start - zone.end));
  }
  return 0;
}

export function scrollFor(index: number, zones: Zone[]): number {
  const { start, end } = zones[index];
  return start + (end - start) * 0.3;
}

/** Kebalikan progressAt, dipakai saat ukuran jendela berubah. */
export function scrollForU(u: number, zones: Zone[]): number {
  const i = clamp(Math.floor(u), 0, zones.length - 1);
  const t = u - i;
  if (t <= 0 || i === zones.length - 1) return scrollFor(i, zones);
  return zones[i].end + (zones[i + 1].start - zones[i].end) * t;
}
