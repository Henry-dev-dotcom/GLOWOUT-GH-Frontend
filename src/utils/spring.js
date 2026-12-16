// Physical motion helpers (the apple-style-ui skill): an interruptible spring set the Apple way
// (damping ratio + response), momentum projection for flicks, and a rubber band for soft edges.

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Where a flick would come to rest: exponential decay, the same curve as scrolling (rate .998).
export const project = (velocity, rate = 0.998) => (velocity / 1000) * rate / (1 - rate);

// Resistance past an edge: follows less and less the further it goes.
export const rubberBand = (overshoot, size, c = 0.55) => (overshoot * size * c) / (size + c * Math.abs(overshoot));

// A spring that can be retargeted mid-flight: it keeps its position and speed, so a reversal never
// jumps. ratio 1 = no bounce, < 1 = bounce; response is roughly how fast it gets there, in seconds.
export function createSpring({ from = 0, ratio = 1, response = 0.35, onUpdate, onRest }) {
  let x = from; let v = 0; let target = from; let raf = 0; let last = 0;
  let k = 0; let c = 0;
  const tune = (r, resp) => { k = (2 * Math.PI / resp) ** 2; c = 4 * Math.PI * r / resp; };
  tune(ratio, response);

  const step = (t) => {
    const dt = Math.min((t - last) / 1000, 1 / 30); last = t;
    for (let i = 0; i < 8; i++) { v += (-k * (x - target) - c * v) * (dt / 8); x += v * (dt / 8); } // small steps keep the bounce true
    if (Math.abs(v) < 0.5 && Math.abs(x - target) < 0.1) { x = target; v = 0; raf = 0; onUpdate(x); onRest?.(x); return; }
    onUpdate(x);
    raf = requestAnimationFrame(step);
  };

  return {
    to(next, { velocity, ratio: r = ratio, response: resp = response } = {}) {
      tune(r, resp);
      target = next;
      if (velocity !== undefined) v = velocity;
      if (prefersReducedMotion()) { this.set(next); onRest?.(next); return; }
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); }
    },
    set(value) { cancelAnimationFrame(raf); raf = 0; x = value; v = 0; target = value; onUpdate(x); },
    stop() { cancelAnimationFrame(raf); raf = 0; v = 0; target = x; },
    get value() { return x; },
    get target() { return target; }
  };
}
