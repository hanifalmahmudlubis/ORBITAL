import type { World } from '../scene/world';

const PER_PIXEL = 0.0062;

/** Seret, tombol, dan papan ketik untuk memutar planet. */
export function bindSpin(canvas: HTMLCanvasElement, buttons: Iterable<HTMLButtonElement>, world: World, calm: () => boolean) {
  let last: { x: number; y: number; at: number } | null = null;
  let speed = { x: 0, y: 0 };

  const nudge = (direction: number) => {
    if (calm()) world.turn(direction * 0.45, 0);
    else world.push(direction * 1.7, 0);
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !world.hitsPlanet(e.clientX, e.clientY)) return;
    last = { x: e.clientX, y: e.clientY, at: e.timeStamp };
    speed = { x: 0, y: 0 };
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('held');
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!last) {
      if (e.pointerType === 'mouse') canvas.classList.toggle('over', world.hitsPlanet(e.clientX, e.clientY));
      return;
    }
    const dx = (e.clientX - last.x) * PER_PIXEL;
    const dy = (e.clientY - last.y) * PER_PIXEL;
    const dt = Math.max(0.004, (e.timeStamp - last.at) / 1000);
    speed = { x: speed.x * 0.6 + (dx / dt) * 0.4, y: speed.y * 0.6 + (dy / dt) * 0.4 };
    last = { x: e.clientX, y: e.clientY, at: e.timeStamp };
    world.turn(dx, dy);
  });

  const release = (e: PointerEvent) => {
    if (!last) return;
    // Jari yang berhenti sebelum diangkat berarti tidak ada lemparan.
    if (!calm() && e.type === 'pointerup' && e.timeStamp - last.at < 80) world.push(speed.x, speed.y);
    last = null;
    canvas.classList.remove('held');
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  canvas.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    nudge(e.key === 'ArrowLeft' ? -1 : 1);
  });
  for (const button of buttons) button.addEventListener('click', () => nudge(Number(button.dataset.turn)));
}
