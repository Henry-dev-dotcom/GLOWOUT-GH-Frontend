import { useEffect, useMemo, useState } from 'react';
import { Badge, Button, Card, StatCard } from '../../components/Common';
import { useStore } from '../../context/StoreContext';
import { BACKEND_ENABLED, contactApi } from '../../services';
import { Action, AdminShell, ConfirmButton, Toolbar } from './_AdminShared.jsx';

const FILTERS = [['open', 'To answer'], ['reviews', 'Reviews'], ['all', 'All'], ['archived', 'Archived']];
const isReview = (m) => /^review:/i.test(m.subject || '') || /review/i.test(m.type || '');

// Contact-form messages and product reviews from buyers, in one inbox.
export function MessagesPage({ view, navigate }) {
  const { settings } = useStore();
  const [messages, setMessages] = useState([]);
  const [state, setState] = useState({ loading: true, error: '' });
  const [filter, setFilter] = useState('open');
  const [openId, setOpenId] = useState(null);

  async function load() {
    if (!BACKEND_ENABLED) { setState({ loading: false, error: 'Messages are kept by the server. Connect the backend to read them.' }); return; }
    setState({ loading: true, error: '' });
    try { setMessages(await contactApi.list()); setState({ loading: false, error: '' }); }
    catch (error) { setState({ loading: false, error: error?.message || 'Messages could not be loaded.' }); }
  }
  useEffect(() => { load(); }, []);

  async function setStatus(m, status) {
    try {
      const saved = await contactApi.update(m.id, status);
      setMessages((list) => list.map((x) => (x.id === m.id ? saved : x)));
    } catch (error) { setState((s) => ({ ...s, error: error?.message || 'Not saved.' })); }
  }
  async function remove(m) {
    try { await contactApi.remove(m.id); setMessages((list) => list.filter((x) => x.id !== m.id)); }
    catch (error) { setState((s) => ({ ...s, error: error?.message || 'Not deleted.' })); }
  }
  function open(m) {
    setOpenId(openId === m.id ? null : m.id);
    if (m.status === 'NEW') setStatus(m, 'READ');
  }

  const shown = useMemo(() => messages.filter((m) => {
    if (filter === 'open') return m.status === 'NEW' || m.status === 'READ';
    if (filter === 'reviews') return isReview(m) && m.status !== 'ARCHIVED';
    if (filter === 'archived') return m.status === 'ARCHIVED';
    return true;
  }), [messages, filter]);

  const replyLink = (m) => `mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}&body=${encodeURIComponent(`Hi ${m.name},\n\n\n\n${settings.storeName}`)}`;
  const whatsappLink = (m) => `https://wa.me/${String(m.phone).replace(/\D/g, '').replace(/^0/, '233')}`;

  return (
    <AdminShell view={view} navigate={navigate} title="Messages" lead="Questions from the contact form and product reviews from buyers.">
      <div className="tw-grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
        <StatCard label="New" value={messages.filter((m) => m.status === 'NEW').length} />
        <StatCard label="Waiting for a reply" value={messages.filter((m) => m.status === 'NEW' || m.status === 'READ').length} />
        <StatCard label="Reviews" value={messages.filter(isReview).length} />
      </div>

      <Toolbar>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Show">
          {FILTERS.map(([id, label]) => <Button key={id} variant={filter === id ? 'gold' : 'ghost'} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</Button>)}
        </div>
        <Button variant="outline" onClick={load} disabled={state.loading}>{state.loading ? 'Loading…' : 'Check for new messages'}</Button>
      </Toolbar>

      {state.error && <p role="alert" className="mb-4 rounded-2xl border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-100">{state.error}</p>}

      <Card className="p-0">
        {!state.loading && !shown.length && <p className="p-6 text-muted">{filter === 'open' ? 'Nothing waiting. New messages from the contact form and reviews land here.' : 'No messages here.'}</p>}
        <ul className="divide-y divide-line/10">
          {shown.map((m) => (
            <li key={m.id} className="p-5">
              <button className="flex w-full flex-wrap items-start justify-between gap-3 text-left" aria-expanded={openId === m.id} onClick={() => open(m)}>
                <span className="min-w-0">
                  <span className={`block text-fg ${m.status === 'NEW' ? 'font-bold' : 'font-semibold'}`}>{m.subject}</span>
                  <span className="mt-1 block text-sm text-muted">{m.name} · {m.email}{m.type ? ` · ${m.type}` : ''} · {new Date(m.createdAt).toLocaleString()}</span>
                </span>
                <Badge status={m.status === 'NEW' ? 'pending' : m.status === 'REPLIED' ? 'active' : 'hidden'}>{m.status.toLowerCase()}</Badge>
              </button>
              {openId === m.id && (
                <div className="mt-4">
                  <p className="whitespace-pre-wrap rounded-2xl bg-surface-2 p-4 text-fg/80">{m.message}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <a className="rounded-lg border border-gold/40 px-3 py-1.5 text-xs font-bold text-gold hover:bg-gold/10" href={replyLink(m)} onClick={() => setStatus(m, 'REPLIED')}>Reply by email</a>
                    {m.phone && <a className="rounded-lg border border-gold/40 px-3 py-1.5 text-xs font-bold text-gold hover:bg-gold/10" href={whatsappLink(m)} target="_blank" rel="noreferrer" onClick={() => setStatus(m, 'REPLIED')}>Reply on WhatsApp</a>}
                    {m.status !== 'REPLIED' && <Action onClick={() => setStatus(m, 'REPLIED')}>Mark as answered</Action>}
                    {m.status !== 'ARCHIVED' ? <Action onClick={() => setStatus(m, 'ARCHIVED')}>Archive</Action> : <Action onClick={() => setStatus(m, 'READ')}>Move back to inbox</Action>}
                    <ConfirmButton message="Delete this message for good?" onConfirm={() => remove(m)}>Delete</ConfirmButton>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </AdminShell>
  );
}
