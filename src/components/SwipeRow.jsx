import { useEffect, useLayoutEffect, useRef } from 'react';
import { createSpring, project, rubberBand } from '../utils/spring';

const OPEN = 96; // how far a row rests open to show its Remove button

// A list row you can swipe left on a touch screen, like Mail: a short swipe uncovers Remove, a long
// swipe or a hard flick removes it outright. It follows the finger, can be caught mid-motion, stretches
// past the right edge, and a tap on an open row closes it. Mouse users keep the row's own Remove button.
export function SwipeRow({ children, onRemove, label = 'Remove', className = '' }) {
  const wrap = useRef(null);
  const front = useRef(null);
  const spring = useRef(null);
  const drag = useRef(null);
  const moved = useRef(false);
  const removeRef = useRef(onRemove); removeRef.current = onRemove;

  const paint = (x) => {
    if (front.current) front.current.style.transform = x ? `translate3d(${x}px, 0, 0)` : '';
    if (wrap.current) wrap.current.style.setProperty('--reveal', String(Math.min(1, -x / OPEN)));
  };

  useLayoutEffect(() => {
    spring.current = createSpring({ from: 0, onUpdate: paint });
    return () => spring.current?.stop();
  }, []);

  // an open row closes when the page is touched anywhere else
  useEffect(() => {
    const close = (e) => { if (spring.current?.target !== 0 && !wrap.current?.contains(e.target)) spring.current.to(0, { ratio: 1, response: 0.3 }); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);

  const width = () => wrap.current?.offsetWidth || 320;

  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse') return;
    spring.current.stop();
    moved.current = false;
    drag.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, origin: spring.current.value, axis: null, samples: [] };
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x0; const dy = e.clientY - d.y0;
    if (!d.axis) {
      if (Math.hypot(dx, dy) < 8) return;
      d.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (d.axis === 'y') { drag.current = null; return; }
      moved.current = true;
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* pointer gone */ }
    }
    let x = d.origin + dx;
    if (x > 0) x = rubberBand(x, width());
    d.samples.push({ x, t: e.timeStamp });
    d.samples = d.samples.filter((s) => e.timeStamp - s.t < 100);
    spring.current.set(x);
  };
  const onPointerUp = (e) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.axis) return;
    const recent = d.samples.filter((s) => e.timeStamp - s.t < 100);
    const a = recent[0]; const b = recent[recent.length - 1];
    const dt = a && b ? (b.t - a.t) / 1000 : 0;
    const velocity = dt > 0 ? (b.x - a.x) / dt : 0;
    const landing = spring.current.value + project(velocity);
    const w = width();
    if (landing < -w * 0.6) {
      spring.current.to(-w, { velocity, ratio: 1, response: 0.28 }); // all the way: it goes
      setTimeout(() => removeRef.current?.(), 180);
    } else if (landing < -OPEN / 2) {
      spring.current.to(-OPEN, { velocity, ratio: 0.86, response: 0.32 });
    } else {
      spring.current.to(0, { velocity, ratio: 1, response: 0.3 });
    }
  };
  // after a swipe, the lifted finger must not also press a link or button in the row
  const onClickCapture = (e) => {
    if (moved.current) { e.preventDefault(); e.stopPropagation(); moved.current = false; return; }
    if (spring.current?.value < -4) { e.preventDefault(); e.stopPropagation(); spring.current.to(0, { ratio: 1, response: 0.3 }); }
  };

  return (
    <div ref={wrap} className={`swipe-row ${className}`}>
      <button type="button" className="swipe-row__action" tabIndex={-1} aria-hidden="true" onClick={() => removeRef.current?.()}>{label}</button>
      <div ref={front} className="swipe-row__front" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onClickCapture={onClickCapture}>
        {children}
      </div>
    </div>
  );
}

// Lets an item fold its height away before it leaves the list, so the rows below slide up instead of jumping.
export function Collapse({ gone, onDone, children }) {
  const box = useRef(null);
  const doneRef = useRef(onDone); doneRef.current = onDone;
  useLayoutEffect(() => {
    const el = box.current;
    if (!gone || !el) return undefined;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { doneRef.current?.(); return undefined; }
    el.style.height = `${el.offsetHeight}px`;
    el.getBoundingClientRect(); // commit the starting height
    el.classList.add('is-collapsing');
    el.style.height = '0px';
    const t = setTimeout(() => doneRef.current?.(), 300);
    return () => clearTimeout(t);
  }, [gone]);
  return <div ref={box} className="collapse-box">{children}</div>;
}
