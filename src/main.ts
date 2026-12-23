import './styles/main.css';
import { LAST, STOPS } from './content/stops';
import { damp } from './journey/math';
import { progressAt, scrollFor, scrollForU, type Zone } from './journey/progress';
import type { World } from './scene/world';
import { createDeck } from './ui/deck';
import { createFlight } from './ui/flight';
import { bindSpin } from './ui/spin';

const root = document.documentElement;
const canvas = document.querySelector<HTMLCanvasElement>('#space')!;
const veil = document.querySelector<HTMLElement>('.veil')!;
const log = document.querySelector<HTMLElement>('#log')!;
const pause = document.querySelector<HTMLButtonElement>('#pause')!;
const sections = [...document.querySelectorAll<HTMLElement>('.stop')];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

const deck = createDeck();
const flight = createFlight();
const pointer = { x: 0, y: 0 };
let world: World | null = null;
let zones: Zone[] = [];
let paused = false;
let u = 0;
let last = performance.now();

const measure = () => {
  zones = sections.map((s) => ({ start: s.offsetTop, end: s.offsetTop + s.offsetHeight - window.innerHeight }));
};

const target = () => {
  const exact = progressAt(window.scrollY, zones);
  // Gerak dikurangi: kamera hanya berada di perhentian, tidak pernah di antaranya.
  return reduced.matches ? Math.round(exact) : exact;
};

function frame(now: number) {
  requestAnimationFrame(frame);
  const dt = (now - last) / 1000;
  last = now;
  const docked = log.getBoundingClientRect().top < window.innerHeight * 0.45;
  root.classList.toggle('docked', docked);

  const goal = target();
  const before = u;
  if (reduced.matches) {
    if (goal !== u) veil.animate({ opacity: [1, 0] }, { duration: 320, easing: 'ease-out' });
    u = goal;
  } else {
    u = damp(u, goal, 5, Math.min(dt, 0.1));
    if (Math.abs(u - goal) < 0.0002) u = goal;
  }
  const calm = paused || reduced.matches;
  deck.update(u, (u - before) / Math.max(dt, 0.004), Math.min(dt, 0.1), calm);
  if (world && log.getBoundingClientRect().top > 0) world.render({ u, dt, calm, pointer });
}

function visit(hash: string) {
  const index = STOPS.findIndex((s) => `#${s.id}` === hash);
  const section = document.querySelector<HTMLElement>(hash);
  if (!section) return;
  const y = index < 0 ? section.offsetTop : scrollFor(index, zones);
  const arrive = () => (section.querySelector<HTMLElement>('h1, h2') ?? section).focus({ preventScroll: true });
  if (reduced.matches) {
    window.scrollTo(0, y);
    arrive();
  } else {
    flight.to(y, Math.abs((index < 0 ? LAST + 0.5 : index) - progressAt(window.scrollY, zones)), arrive);
  }
}

document.querySelectorAll('h1, h2').forEach((h) => h.setAttribute('tabindex', '-1'));

document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  const link = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]:not(.skip)');
  if (!link) return;
  e.preventDefault();
  if (location.hash !== link.hash) history.pushState(null, '', link.hash);
  visit(link.hash);
});

pause.addEventListener('click', () => {
  paused = !paused;
  pause.setAttribute('aria-pressed', String(paused));
});

window.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = 1 - (e.clientY / window.innerHeight) * 2;
}, { passive: true });

let size = `${window.innerWidth}x${window.innerHeight}`;
window.addEventListener('resize', () => {
  const next = `${window.innerWidth}x${window.innerHeight}`;
  if (next === size) return;
  size = next;
  // Tinggi seksi ikut berubah; kembalikan pengguna ke titik perjalanan yang sama.
  const travelling = window.scrollY <= zones[LAST].end;
  const at = progressAt(window.scrollY, zones);
  measure();
  if (travelling) window.scrollTo(0, scrollForU(at, zones));
  world?.resize();
});

function goFlat() {
  world = null;
  root.classList.add('flat');
}

root.classList.add('live');
measure();
u = target();
deck.update(u, 0, 0.016, true);
requestAnimationFrame(frame);

(async () => {
  const { createWorld } = await import('./scene/world');
  const w = createWorld(canvas);
  canvas.addEventListener('webglcontextlost', goFlat);
  await w.ready.catch((error: unknown) => console.warn('Garis pantai Bumi tidak tersedia.', error));
  await w.compile();
  deck.setThumbnails(w.thumbnails());
  bindSpin(canvas, document.querySelectorAll<HTMLButtonElement>('[data-turn]'), w, () => paused || reduced.matches);
  world = w;
  root.classList.add('lit');
})().catch((error: unknown) => {
  console.warn('WebGL tidak tersedia; ORBITAL berjalan tanpa tampilan 3D.', error);
  goFlat();
});
