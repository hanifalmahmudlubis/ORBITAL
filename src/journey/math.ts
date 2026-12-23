export const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const smoothstep = (lo: number, hi: number, x: number) => {
  const t = clamp((x - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
};

export const smootherstep = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** Pendekatan eksponensial yang hasilnya tidak bergantung pada laju frame. */
export const damp = (from: number, to: number, rate: number, dt: number) =>
  lerp(from, to, 1 - Math.exp(-rate * dt));

/** Memecah posisi u menjadi indeks transit dan bagian di dalamnya. */
export const splitU = (u: number, last: number) => {
  const c = clamp(u, 0, last);
  const i = Math.min(Math.floor(c), last - 1);
  return { i, t: c - i };
};
