import { clamp } from '../journey/math';

const CANCEL = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;

/** Menggulir halaman secara halus ke `target`; masukan apa pun dari pengguna membatalkannya. */
export function createFlight() {
  let frame = 0;
  const cancel = () => {
    if (!frame) return;
    cancelAnimationFrame(frame);
    frame = 0;
    CANCEL.forEach((type) => window.removeEventListener(type, cancel));
  };

  return {
    cancel,
    to(target: number, hops: number, done: () => void) {
      cancel();
      const from = window.scrollY;
      const duration = clamp(1100 + hops * 1300, 1600, 6000);
      const start = performance.now();
      const step = (now: number) => {
        const t = clamp((now - start) / duration);
        const eased = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
        window.scrollTo(0, from + (target - from) * eased);
        if (t < 1) frame = requestAnimationFrame(step);
        else {
          cancel();
          done();
        }
      };
      frame = requestAnimationFrame(step);
      CANCEL.forEach((type) => window.addEventListener(type, cancel, { passive: true }));
    },
  };
}
