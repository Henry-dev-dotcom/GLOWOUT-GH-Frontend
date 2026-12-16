import { useEffect, useState } from 'react';
import { AdminLayout } from '../../components/AdminLayout';
import { AdminIcon } from '../../components/AdminIcon';
import { useStore } from '../../context/StoreContext';
import { Button, Card } from '../../components/Common';
import { Sheet } from '../../components/Sheet';
import { money, safeNumber } from '../../utils/helpers';
import { askConfirm, splitMessage } from '../../components/ConfirmSheet';

export function AdminShell({ view, navigate, title, lead, actions, children }) {
  const { apiStatus, syncWithBackend } = useStore();
  const lastSync = apiStatus.lastSync ? new Date(apiStatus.lastSync).toLocaleString() : 'Not synced yet';
  const healthy = apiStatus.connected && !apiStatus.lastError;
  return <AdminLayout view={view} navigate={navigate} title={title} lead={lead} actions={actions}>
    {healthy ? (
      // all is well: one quiet line, so the page's own work comes first (most of all on a phone)
      <div className="-mt-3 mb-5 flex flex-wrap items-center gap-x-2 text-[13px] text-muted lg:-mt-5" role="status" aria-live="polite">
        <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
        <span>Saved to the server{apiStatus.lastSync ? ` · ${new Date(apiStatus.lastSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}</span>
        <button onClick={syncWithBackend} className="inline-flex min-h-[44px] items-center gap-1 px-1 text-fg/80 underline-offset-4 hover:text-fg hover:underline disabled:opacity-50" disabled={apiStatus.loading}><AdminIcon name="refresh-cw" size={14} className={apiStatus.loading ? 'animate-spin' : ''} />{apiStatus.loading ? 'Refreshing…' : 'Refresh'}</button>
      </div>
    ) : <div className={`mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-sm ${apiStatus.connected ? 'status-ok' : 'status-wait'}`} role="status" aria-live="polite">
      <div className="flex min-w-0 gap-3">
        <AdminIcon name="triangle-alert" size={20} className="mt-0.5" />
        <div className="min-w-0">
          <p className="font-medium">{apiStatus.connected ? 'Connected, with a problem' : 'Not connected: changes are kept on this device only'}</p>
          <p className="mt-0.5 opacity-80">{apiStatus.message}{apiStatus.lastError ? ` · ${apiStatus.lastError}` : ''} · Last saved: {lastSync}</p>
        </div>
      </div>
      <button onClick={syncWithBackend} className="btn btn--secondary min-h-[44px]" disabled={apiStatus.loading}>{apiStatus.loading ? 'Trying…' : 'Try again'}</button>
    </div>}
    {children}
  </AdminLayout>;
}

export function Toolbar({ children }) {
  // phones: a two-column grid, the first control (usually search) across both columns
  return <Card className="mb-6 tw-grid grid-cols-2 items-end gap-3 p-4 sm:p-5 [&>*:first-child]:col-span-2 [&_.field]:w-full sm:flex sm:flex-wrap sm:gap-4 sm:[&>*:first-child]:col-span-1">{children}</Card>;
}

export function MiniInput(props) {
  return <input className="field py-2" {...props} />;
}

export function Action({ children, tone, ...props }) {
  const look = tone === 'danger' ? 'text-rose-deep hover:border-rose-deep/40 hover:bg-rose-deep/5' : 'text-fg hover:border-line/40 hover:bg-surface-2';
  return <button className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-line/20 bg-surface-1 px-3 text-sm font-medium transition-colors max-sm:min-h-[44px] disabled:opacity-40 ${look}`} {...props}>{children}</button>;
}

function usePhone() {
  const query = '(max-width: 639px)';
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setPhone(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return phone;
}

export function Modal({ title, children, onClose, footer, wide = false }) {
  const phone = usePhone();
  if (!title && !children) return null;
  if (phone) {
    return (
      <Sheet open onClose={onClose} title={title} labelledBy="admin-sheet-title" footer={footer}
        action={<button type="button" onClick={onClose} className="press flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg px-2 text-sm text-fg/80"><AdminIcon name="x" size={18} />Close</button>}>
        {children}
      </Sheet>
    );
  }
  return (
    <div className="modal-in fixed inset-0 z-[100] flex items-end justify-center bg-ink/40 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title} onKeyDown={(e) => e.key === 'Escape' && onClose?.()}>
      <div className={`modal-in__card flex max-h-[94vh] w-full flex-col overflow-hidden rounded-t-2xl bg-surface-1 shadow-2xl sm:max-h-[90vh] sm:rounded-2xl ${wide ? 'sm:max-w-5xl' : 'sm:max-w-2xl'}`}>
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line/15 px-5 py-3">
          <h2 className="min-w-0 truncate text-xl tracking-tight text-fg">{title}</h2>
          <button onClick={onClose} autoFocus className="flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 text-sm text-fg/80 hover:bg-surface-2 hover:text-fg"><AdminIcon name="x" size={18} />Close</button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
        {footer && <div className="shrink-0 border-t border-line/15 bg-surface-1 px-5 py-3 safe-bottom">{footer}</div>}
      </div>
    </div>
  );
}

export function DetailGrid({ items }) {
  return (
    <div className="tw-grid gap-3 md:grid-cols-2">
      {items.map(([label, value]) => (
        <div key={label} className="rounded-xl bg-surface-2 p-4">
          <p className="text-[13px] text-muted">{label}</p>
          <p className="mt-1 text-[15px] text-fg [overflow-wrap:anywhere]">{value || '—'}</p>
        </div>
      ))}
    </div>
  );
}

export function Timeline({ steps = [], current }) {
  const currentIndex = Math.max(0, steps.findIndex((step) => step.key === current));
  return (
    <div className="space-y-3">
      {steps.map((step, index) => {
        const done = index <= currentIndex;
        return (
          <div key={step.key} className="flex gap-3">
            <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${done ? 'border-ink bg-ink text-surface-0' : 'border-line/25 bg-surface-1 text-muted'}`}>{index + 1}</div>
            <div>
              <p className="font-medium text-fg">{step.label}</p>
              <p className="text-sm text-muted">{step.desc}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function BarList({ items = [], currency = '', maxValue }) {
  const max = maxValue || Math.max(1, ...items.map((item) => safeNumber(item.value)));
  return (
    <div className="space-y-4">
      {items.map((item) => {
        const width = Math.max(4, Math.round((safeNumber(item.value) / max) * 100));
        return (
          <div key={item.label}>
            <div className="mb-1 flex justify-between gap-3 text-sm">
              <span className="text-fg">{item.label}</span>
              <span className="tabular-nums text-muted">{currency ? money(item.value, currency) : item.value}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-surface-3"><div className="h-full rounded-full bg-accent" style={{ width: `${width}%` }} /></div>
          </div>
        );
      })}
    </div>
  );
}

export function PermissionMatrix({ roles = [], permissions = [], value = {}, onChange }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-line/15">
      <table className="admin-table">
        <thead><tr><th>Permission</th>{roles.map((role) => <th key={role}>{role}</th>)}</tr></thead>
        <tbody>
          {permissions.map((permission) => <tr key={permission.key}><td><p className="font-medium text-fg">{permission.label}</p><p className="text-xs text-muted">{permission.desc}</p></td>{roles.map((role) => {
            const checked = value?.[role]?.includes(permission.key) || role === 'Owner';
            return <td key={role}><input type="checkbox" disabled={role === 'Owner'} checked={checked} onChange={(e) => onChange?.(role, permission.key, e.target.checked)} /></td>;
          })}</tr>)}
        </tbody>
      </table>
    </div>
  );
}

export function SectionTitle({ title, children, action }) {
  return <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-xl tracking-tight text-fg">{title}</h2>{children && <p className="mt-1 text-sm text-muted">{children}</p>}</div>{action}</div>;
}

export function ConfirmButton({ children, message = 'Are you sure?', onConfirm, ...props }) {
  return <Action tone="danger" {...props} onClick={() => askConfirm({ ...splitMessage(message), confirmLabel: typeof children === 'string' ? children : 'Delete' }).then((ok) => ok && onConfirm?.())}>{children}</Action>;
}
