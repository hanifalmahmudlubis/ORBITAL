import { LAST, STOPS } from '../content/stops';
import { lerp, smootherstep, splitU } from './math';

const LOGS = STOPS.map((s) => Math.log10(s.lightSeconds));

/** Umur cahaya di posisi u, dalam skala logaritmik di antara perhentian. */
export function lightSecondsAt(u: number): number {
  const { i, t } = splitU(u, LAST);
  return 10 ** lerp(LOGS[i], LOGS[i + 1], smootherstep(t));
}

const UNITS: [limit: number, size: number, name: string][] = [
  [60, 1, 'detik'],
  [90 * 60, 60, 'menit'],
  [48 * 3600, 3600, 'jam'],
  [31_557_600, 86_400, 'hari'],
  [31_557_600e3, 31_557_600, 'tahun'],
  [31_557_600e6, 31_557_600e3, 'ribu tahun'],
  [Infinity, 31_557_600e6, 'juta tahun'],
];

const small = new Intl.NumberFormat('id-ID', { maximumSignificantDigits: 2 });
const medium = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });
const large = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });

export function formatLightTime(seconds: number): { value: string; unit: string } {
  const [, size, unit] = UNITS.find(([limit]) => seconds < limit) ?? UNITS[UNITS.length - 1];
  const n = seconds / size;
  const format = n < 1 ? small : n < 100 ? medium : large;
  return { value: format.format(n), unit };
}
