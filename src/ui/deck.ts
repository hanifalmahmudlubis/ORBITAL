import { LAST, STOPS } from '../content/stops';
import { formatLightTime, lightSecondsAt } from '../journey/lightTime';
import { clamp, damp, smoothstep } from '../journey/math';

const all = <T extends HTMLElement>(selector: string) => [...document.querySelectorAll<T>(selector)];
const one = <T extends HTMLElement>(selector: string) => {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`Elemen ${selector} tidak ada`);
  return el;
};

/** Teks, penghitung umur cahaya, dan rel; semuanya mengikuti posisi u. */
export function createDeck() {
  const root = document.documentElement;
  const canvas = one('#space');
  const reading = one('#age');
  const value = one('#age .value');
  const unit = one('#age .unit');
  const panels = all('.stop .panel');
  const captions = all('.caption');
  const links = all<HTMLAnchorElement>('.rail a');
  const orbs = all('.orb');
  let current = -1;
  let stretch = 75;
  let shown = '';

  orbs.forEach((orb, i) => {
    orb.style.setProperty('--own', STOPS[i].accent);
    orb.style.setProperty('--shade', STOPS[i].sky);
  });

  function arrive(index: number) {
    current = index;
    const stop = STOPS[index];
    root.style.setProperty('--sky', stop.sky);
    root.style.setProperty('--accent', stop.accent);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', stop.sky);
    canvas.setAttribute('aria-label', `Planet ${stop.name} dalam tiga dimensi. Tekan tombol panah kiri atau kanan untuk memutarnya.`);
    links.forEach((a, i) => (i === index ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current')));
  }

  return {
    setThumbnails(shots: HTMLCanvasElement[]) {
      shots.forEach((shot, i) => orbs[i].append(shot));
    },
    update(u: number, speed: number, dt: number, calm: boolean) {
      const near = clamp(Math.round(u), 0, LAST);
      if (near !== current) arrive(near);

      panels.forEach((panel, i) => {
        const o = 1 - smoothstep(0.05, 0.17, Math.abs(u - i));
        const copy = panel.firstElementChild as HTMLElement;
        panel.style.setProperty('--shown', o.toFixed(3));
        copy.style.opacity = o.toFixed(3);
        copy.style.visibility = o < 0.01 ? 'hidden' : 'visible';
      });
      captions.forEach((caption, i) => {
        const t = u - i;
        caption.style.opacity = (smoothstep(0.17, 0.27, t) * (1 - smoothstep(0.62, 0.76, t))).toFixed(3);
      });
      root.classList.toggle('adrift', Math.abs(u - near) > 0.12);

      const next = formatLightTime(lightSecondsAt(u));
      const text = next.value + next.unit;
      if (text !== shown) {
        shown = text;
        value.textContent = next.value;
        unit.textContent = next.unit;
      }
      const wanted = calm ? 75 : 75 + 75 * clamp(Math.abs(speed) / 0.55);
      stretch = damp(stretch, wanted, 7, dt);
      reading.style.fontStretch = `${stretch.toFixed(1)}%`;
    },
  };
}
