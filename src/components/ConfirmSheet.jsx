import { useEffect, useRef, useState } from 'react';
import { Button } from './Common';
import { Sheet } from './Sheet';

// The browser's own confirm() and alert() boxes, replaced by the spring sheet. Ask from anywhere:
//   askConfirm({ title: 'Delete Carrot Oil?', body: 'This cannot be undone.', confirmLabel: 'Delete' }).then((ok) => ...)
//   tell({ title: 'Announcement saved' })
// <ConfirmHost /> renders them; without one mounted, the browser's boxes are the fallback.
let show = null;

export function askConfirm({ title, body = '', confirmLabel = 'Delete', cancelLabel = 'Cancel', tone = 'danger', notice = false } = {}) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (ok) => { if (!settled) { settled = true; resolve(ok); } };
    if (show) { show({ title, body, confirmLabel, cancelLabel, tone, notice, done }); return; }
    const text = [title, body].filter(Boolean).join('\n\n');
    if (notice) { window.alert(text); done(true); } else done(window.confirm(text));
  });
}

export const tell = ({ title, body = '', okLabel = 'OK' }) => askConfirm({ title, body, confirmLabel: okLabel, tone: 'primary', notice: true });

// "Delete order 123? This cannot be undone." -> title "Delete order 123?", body "This cannot be undone."
export function splitMessage(message = '') {
  const at = message.indexOf('?');
  if (at < 0 || at === message.length - 1) return { title: message, body: '' };
  return { title: message.slice(0, at + 1), body: message.slice(at + 1).trim() };
}

export function ConfirmHost() {
  const [req, setReq] = useState(null);
  const [open, setOpen] = useState(false);
  const safe = useRef(null);

  useEffect(() => {
    show = (next) => {
      setReq((prev) => { prev?.done(false); return next; }); // a newer question cancels an unanswered one
      setOpen(true);
    };
    return () => { show = null; };
  }, []);

  // the harmless choice has the focus, so a stray Enter never deletes anything
  useEffect(() => { if (open) safe.current?.focus({ preventScroll: true }); }, [open, req]);

  const answer = (ok) => { req?.done(ok); setOpen(false); };
  if (!req) return null;

  return (
    <Sheet open={open} onClose={() => answer(false)} title={req.title} labelledBy="confirm-sheet-title" layerClassName="sheet-layer--top"
      footer={(
        <div className="flex gap-3">
          {req.notice ? (
            <Button ref={safe} className="flex-1 justify-center" onClick={() => answer(true)}>{req.confirmLabel}</Button>
          ) : (
            <>
              <Button ref={safe} variant="ghost" className="flex-1 justify-center" onClick={() => answer(false)}>{req.cancelLabel}</Button>
              <Button variant={req.tone === 'danger' ? 'danger' : 'primary'} className="flex-1 justify-center" onClick={() => answer(true)}>{req.confirmLabel}</Button>
            </>
          )}
        </div>
      )}>
      {req.body ? <p className="leading-7 text-muted">{req.body}</p> : null}
    </Sheet>
  );
}
