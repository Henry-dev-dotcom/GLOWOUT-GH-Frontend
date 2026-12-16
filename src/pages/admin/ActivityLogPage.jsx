import { useEffect, useState } from 'react';
import { Badge, Button, Card, EmptyState } from '../../components/Common';
import { auditApi } from '../../services';
import { AdminShell, MiniInput, Toolbar } from './_AdminShared.jsx';

// Plain words for the account events the API records by name; staff changes read as "METHOD /route".
const NAMES = {
  'staff sign-in': 'Signed in',
  'account locked': 'Account locked after wrong passwords',
  'password reset': 'Password reset by email link',
  'password changed': 'Password changed',
  'email changed': 'Email changed',
  'unconfirmed account taken over by Google sign-in': 'Unconfirmed account claimed with Google'
};
const VERBS = { POST: 'Added', PATCH: 'Changed', PUT: 'Changed', DELETE: 'Deleted' };
const ALERT = new Set(['account locked', 'unconfirmed account taken over by Google sign-in']);

function describe(entry) {
  if (NAMES[entry.action]) return NAMES[entry.action];
  const [method, path = ''] = entry.action.split(' ');
  const what = path.replace(/\/:id/g, '').replace(/^\//, '').replaceAll('/', ' · ') || 'item';
  return `${VERBS[method] || method} ${what}`;
}

function detailText(details) {
  if (!details) return '';
  const { fields, ...values } = details;
  const parts = Object.entries(values).map(([k, v]) => `${k}: ${v}`);
  if (fields?.length) parts.push(`fields: ${fields.join(', ')}`);
  return parts.join(' · ');
}

// The platform owner's record of what staff changed and of sign-in and account events.
export function ActivityLogPage({ view, navigate }) {
  const [entries, setEntries] = useState([]);
  const [query, setQuery] = useState('');
  const [state, setState] = useState({ loading: true, error: '', more: false });

  async function load({ q = query, before } = {}) {
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      const rows = await auditApi.list({ q, before });
      setEntries((list) => (before ? [...list, ...rows] : rows));
      setState({ loading: false, error: '', more: rows.length === 100 });
    } catch (error) {
      setState({ loading: false, error: error?.message || 'The activity log did not load. Try again.', more: false });
    }
  }
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <AdminShell view={view} navigate={navigate} title="Activity log" lead="What the team changed, and every staff sign-in, lockout and password or email change. Kept for a year.">
      <Toolbar>
        <form className="contents" onSubmit={(e) => { e.preventDefault(); load({ q: query }); }}>
          <label className="block"><span className="label">Search by action or email</span><MiniInput type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="orders, locked, ama@…" /></label>
          <Button type="submit" variant="outline">Search</Button>
        </form>
      </Toolbar>
      {state.error && <p role="alert" className="mb-4 rounded-2xl border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-100">{state.error}</p>}
      {!entries.length && !state.loading && !state.error ? (
        <EmptyState title="Nothing recorded yet">Changes made in this dashboard will show here.</EmptyState>
      ) : (
        <Card className="divide-y divide-line/10">
          {entries.map((e) => (
            <div key={e.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{describe(e)} {ALERT.has(e.action) && <Badge>Check this</Badge>}</p>
                <p className="mt-1 text-sm text-muted">{e.actorEmail || 'Unknown'}{e.target ? ` · ${e.target}` : ''}{e.ip ? ` · ${e.ip}` : ''}</p>
                {detailText(e.details) && <p className="mt-1 break-words text-xs text-muted">{detailText(e.details)}</p>}
              </div>
              <time className="shrink-0 text-sm text-muted" dateTime={e.createdAt}>{new Date(e.createdAt).toLocaleString()}</time>
            </div>
          ))}
        </Card>
      )}
      {state.loading && <p role="status" className="mt-4 text-sm text-muted">Loading…</p>}
      {state.more && !state.loading && <Button className="mt-4" variant="outline" onClick={() => load({ before: entries[entries.length - 1].createdAt })}>Show older</Button>}
    </AdminShell>
  );
}
