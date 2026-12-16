import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createSpring, project, rubberBand } from '../utils/spring';

// A phone bottom sheet that behaves like a physical object: it rises on a spring, follows the finger 1:1
// from wherever it was grabbed, can be caught mid-flight, keeps the finger's speed on release, decides
// open or closed from where a flick is heading, and resists softly when pulled past the top.
export function Sheet({ open, onClose, title, action = null, footer = null, children, labelledBy = 'sheet-title', layerClassName = '' }) {
  const [mounted, setMounted] = useState(open);
  const panel = useRef(null);
  const scrim = useRef(null);
  const spring = useRef(null);
  const height = useRef(0);
  const drag = useRef(null);
  const returnFocus = useRef(null);
  const openRef = useRef(open); openRef.current = open;
  const closeRef = useRef(onClose); closeRef.current = onClose;

  if (open && !mounted) setMounted(true);

  const paint = (y) => {
    if (!panel.current) return;
    panel.current.style.transform = `translate3d(0, ${y}px, 0)`;
    if (scrim.current) scrim.current.style.opacity = String(Math.max(0, Math.min(1, 1 - y / (height.current || 1))));
  };

  // open and close: the same path up and down, retargeting whatever motion is already running
  useLayoutEffect(() => {
    if (!mounted || !panel.current) return;
    height.current = panel.current.offsetHeight;
    if (!spring.current) {
      spring.current = createSpring({ from: height.current, onUpdate: paint, onRest: (y) => {
        // only once it has fully settled below the screen is it closed (so it can be caught up to that moment)
        if (y >= height.current - 1 && !drag.current) { if (openRef.current) closeRef.current(); setMounted(false); }
      } });
      paint(height.current);
    }
    if (open) {
      returnFocus.current = returnFocus.current || document.activeElement;
      spring.current.to(0, { ratio: 1, response: 0.38 });
    } else {
      spring.current.to(height.current, { ratio: 1, response: 0.32 });
    }
  }, [open, mounted]);

  // unmounted: forget the spring and give focus back to what opened the sheet
  useEffect(() => {
    if (mounted) return undefined;
    spring.current?.stop(); spring.current = null;
    returnFocus.current?.focus?.(); returnFocus.current = null;
    return undefined;
  }, [mounted]);

  // while it is up: no page scroll behind it, Escape closes, focus moves inside
  useEffect(() => {
    if (!mounted) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') closeRef.current(); };
    window.addEventListener('keydown', onKey);
    panel.current?.focus({ preventScroll: true });
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [mounted]);

  if (!mounted) return null;

  const onPointerDown = (e) => {
    if (e.button !== 0 || e.target.closest('button, a, input, select, textarea')) return;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* a pointer the browser no longer tracks */ }
    spring.current.stop(); // catch it where it is, mid-flight or at rest
    drag.current = { id: e.pointerId, startY: e.clientY, origin: spring.current.value, samples: [{ y: spring.current.value, t: e.timeStamp }] };
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    let y = d.origin + (e.clientY - d.startY); // the grab offset is kept: no jump
    if (y < 0) y = -rubberBand(-y, height.current);
    d.samples.push({ y, t: e.timeStamp });
    d.samples = d.samples.filter((s) => e.timeStamp - s.t < 100);
    spring.current.set(y);
  };
  const onPointerUp = (e) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    // only the last 100 ms count: a finger that stopped before lifting carries no speed
    const recent = d.samples.filter((s) => e.timeStamp - s.t < 100);
    const a = recent[0]; const b = recent[recent.length - 1];
    const dt = a && b ? (b.t - a.t) / 1000 : 0;
    const velocity = dt > 0 ? (b.y - a.y) / dt : 0;
    const landing = spring.current.value + project(velocity);
    // the shop already asked it to close (e.g. Show products), or the flick heads past halfway: go down
    if (!openRef.current || landing > height.current * 0.5) {
      spring.current.to(height.current, { velocity, ratio: 1, response: 0.32 }); // keeps the flick's speed
    } else {
      // a flick back up earns a little bounce; a slow release settles without one
      spring.current.to(0, { velocity, ratio: Math.abs(velocity) > 400 ? 0.82 : 1, response: 0.34 });
    }
  };

  return (
    <div className={`sheet-layer ${layerClassName}`} role="presentation">
      <div ref={scrim} className="sheet-scrim" onClick={onClose} aria-hidden="true" />
      <div ref={panel} className="sheet" role="dialog" aria-modal="true" aria-labelledby={labelledBy} tabIndex={-1}>
        <div className="sheet__grip" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
          <span className="sheet__handle" aria-hidden="true" />
          <div className="sheet__head">
            <h2 id={labelledBy} className="sheet__title">{title}</h2>
            {action}
          </div>
        </div>
        <div className="sheet__body">{children}</div>
        {footer && <div className="sheet__foot">{footer}</div>}
      </div>
    </div>
  );
}
