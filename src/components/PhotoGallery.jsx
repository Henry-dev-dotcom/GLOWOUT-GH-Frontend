import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createSpring, project, rubberBand } from '../utils/spring';
import { imgSrc } from './Common';

// Product photos as a strip you can swipe like a phone's photo app: it follows the finger 1:1, can be
// caught mid-slide, a flick carries on to the next photo (one photo per flick), the ends stretch softly,
// and a thumbnail or an arrow key slides there on the same spring. Vertical swipes still scroll the page.
export function PhotoGallery({ images, alt, badge = null }) {
  const [index, setIndex] = useState(0);
  const frame = useRef(null);
  const track = useRef(null);
  const spring = useRef(null);
  const width = useRef(0);
  const drag = useRef(null);
  const indexRef = useRef(0); indexRef.current = index;
  const count = images.length;

  const paint = (x) => { if (track.current) track.current.style.transform = `translate3d(${x}px, 0, 0)`; };

  useLayoutEffect(() => {
    spring.current = createSpring({ from: 0, onUpdate: paint });
    const measure = () => {
      width.current = frame.current?.offsetWidth || 0;
      spring.current.set(-indexRef.current * width.current); // a resize keeps the same photo in place
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (frame.current) ro.observe(frame.current);
    return () => { ro.disconnect(); spring.current?.stop(); };
  }, []);

  // a new product starts on its first photo
  useEffect(() => { setIndex(0); spring.current?.set(0); }, [images[0]]); // eslint-disable-line react-hooks/exhaustive-deps

  function go(next, velocity) {
    const i = Math.max(0, Math.min(count - 1, next));
    setIndex(i);
    spring.current.to(-i * width.current, { velocity, ratio: 1, response: 0.36 });
  }

  const onPointerDown = (e) => {
    if (count < 2 || (e.pointerType === 'mouse' && e.button !== 0)) return;
    spring.current.stop(); // catch it where it is
    drag.current = { id: e.pointerId, startX: e.clientX, startY: e.clientY, origin: spring.current.value, from: indexRef.current, axis: null, samples: [] };
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.startX; const dy = e.clientY - d.startY;
    if (!d.axis) {
      if (Math.hypot(dx, dy) < 6) return;
      d.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; // decide once, then stay with it
      if (d.axis === 'y') { drag.current = null; go(d.from); return; }
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    }
    const min = -(count - 1) * width.current;
    let x = d.origin + dx;
    if (x > 0) x = rubberBand(x, width.current);
    else if (x < min) x = min - rubberBand(min - x, width.current);
    d.samples.push({ x, t: e.timeStamp });
    d.samples = d.samples.filter((s) => e.timeStamp - s.t < 100);
    spring.current.set(x);
  };
  const onPointerUp = (e) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.axis) return; // a tap, not a swipe
    // only the last 100 ms count: a finger that stopped before lifting carries no speed
    const recent = d.samples.filter((s) => e.timeStamp - s.t < 100);
    const a = recent[0]; const b = recent[recent.length - 1];
    const dt = a && b ? (b.t - a.t) / 1000 : 0;
    const velocity = dt > 0 ? (b.x - a.x) / dt : 0;
    const landing = spring.current.value + project(velocity);
    const nearest = Math.round(-landing / (width.current || 1));
    go(Math.max(d.from - 1, Math.min(d.from + 1, nearest)), velocity); // one photo per flick, like Photos
  };
  const onKeyDown = (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1); }
  };

  return (
    <div>
      <div ref={frame} className={`gallery ${count > 1 ? 'is-swipeable' : ''}`}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
        {...(count > 1 ? { role: 'region', 'aria-roledescription': 'carousel', 'aria-label': `${alt} photos`, tabIndex: 0, onKeyDown } : {})}>
        <div ref={track} className="gallery__track">
          {images.map((img, i) => (
            <div key={img} className="gallery__slide" aria-hidden={i !== index} {...(count > 1 ? { role: 'group', 'aria-roledescription': 'slide', 'aria-label': `Photo ${i + 1} of ${count}` } : {})}>
              <img src={imgSrc(img, 1200)} alt={i === 0 ? alt : `${alt}, photo ${i + 1}`} className="img-cover" draggable="false"
                {...(i === 0 ? { fetchPriority: 'high' } : { loading: 'lazy' })} />
            </div>
          ))}
        </div>
        {badge && <span className="absolute left-4 top-4 rounded-full bg-surface-1 px-3 py-1 text-[13px] font-medium">{badge}</span>}
        {count > 1 && <span className="gallery__counter" aria-live="polite">{index + 1} / {count}</span>}
      </div>
      {count > 1 && (
        <div className="mt-3 flex gap-3">
          {images.map((img, i) => (
            <button key={img} type="button" onClick={() => go(i)} aria-pressed={index === i} aria-label={`Show photo ${i + 1} of ${count}`}
              className={`gallery__thumb h-24 w-20 shrink-0 overflow-hidden rounded-xl border-2 ${index === i ? 'border-fg' : 'border-transparent'}`}>
              <img src={imgSrc(img, 200)} alt="" className="img-cover" loading="lazy" draggable="false" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
