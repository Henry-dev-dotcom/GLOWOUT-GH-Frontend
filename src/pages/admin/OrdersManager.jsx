import { useEffect, useMemo, useState } from 'react';
import { AdminIcon } from '../../components/AdminIcon';
import { Badge, Button, Card, Field, SelectField } from '../../components/Common';
import { useStore } from '../../context/StoreContext';
import { downloadFile, money, safeNumber, toCSV, uid } from '../../utils/helpers';
import { Action, AdminShell, ConfirmButton, DetailGrid, Modal, SectionTitle, Timeline, Toolbar } from './_AdminShared.jsx';

const statuses = ['pending', 'processing', 'packed', 'shipped', 'delivered', 'cancelled'];
const paymentStatuses = ['unpaid', 'pending', 'paid', 'failed', 'refunded'];
const orderSteps = [
  { key: 'processing', label: 'Processing', desc: 'Order received and being reviewed.' },
  { key: 'packed', label: 'Packed', desc: 'Products have been picked and packed.' },
  { key: 'shipped', label: 'Shipped', desc: 'Courier details have been assigned.' },
  { key: 'delivered', label: 'Delivered', desc: 'Customer has received the order.' }
];

function orderMatchesDate(order, from, to) {
  const date = String(order.createdAt || '').slice(0, 10);
  if (from && date < from) return false;
  if (to && date > to) return false;
  return true;
}

const NEXT = { pending: 'processing', processing: 'packed', packed: 'shipped', shipped: 'delivered' };
const NEXT_LABEL = { pending: 'Accept order', processing: 'Mark packed', packed: 'Mark sent', shipped: 'Mark delivered' };
const TABS = [['open', 'To send'], ['shipped', 'On the way'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled'], ['all', 'All']];
const inTab = (o, tab) => tab === 'all' || (tab === 'open' ? ['pending', 'processing', 'packed'].includes(o.status) : o.status === tab);
const payOf = (o) => o.paymentStatus || (o.paid ? 'paid' : 'unpaid');

export function OrdersManager({ view, navigate, params = {} }) {
  const { orders, upsertOrder, deleteOrder, settings } = useStore();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('open');
  const [payment, setPayment] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [selected, setSelected] = useState([]);
  const [activeOrderId, setActiveOrderId] = useState(params.order || null);
  const [invoiceOrderId, setInvoiceOrderId] = useState(null);

  useEffect(() => { if (params.order) setActiveOrderId(params.order); }, [params.order]);

  const matching = useMemo(() => {
    const q = query.toLowerCase();
    return orders
      .filter((o) => payment === 'all' || payOf(o) === payment)
      .filter((o) => orderMatchesDate(o, from, to))
      .filter((o) => `${o.id} ${o.customer?.name} ${o.customer?.email} ${o.customer?.phone} ${o.customer?.city} ${o.customer?.region} ${o.paymentMethod} ${o.trackingCode}`.toLowerCase().includes(q));
  }, [orders, payment, from, to, query]);
  const filtered = matching.filter((o) => inTab(o, tab));

  const activeOrder = orders.find((order) => order.id === activeOrderId);
  const invoiceOrder = orders.find((order) => order.id === invoiceOrderId);

  function updateOrder(id, patch) {
    const order = orders.find((item) => item.id === id);
    if (!order) return;
    const next = { ...order, ...patch, updatedAt: new Date().toISOString() };
    if (patch.paymentStatus) next.paid = patch.paymentStatus === 'paid';
    if (patch.paid !== undefined) next.paymentStatus = patch.paid ? 'paid' : 'unpaid';
    upsertOrder(next);
  }

  function addInternalNote(id, note) {
    if (!note.trim()) return;
    const order = orders.find((item) => item.id === id);
    const notesLog = order.notesLog || [];
    updateOrder(id, { notesLog: [{ id: uid('note'), text: note.trim(), date: new Date().toISOString() }, ...notesLog], notes: note.trim() });
  }

  function bulkStatus(nextStatus) {
    selected.forEach((id) => updateOrder(id, { status: nextStatus }));
    setSelected([]);
  }

  function exportCSV() {
    downloadFile('glowoutgh-orders.csv', toCSV(filtered.map((o) => ({
      id: o.id, date: o.createdAt, status: o.status, paymentStatus: o.paymentStatus, paid: o.paid, total: o.total,
      customer: o.customer?.name, email: o.customer?.email, phone: o.customer?.phone, payment: o.paymentMethod,
      courier: o.courier, trackingCode: o.trackingCode
    }))), 'text/csv');
  }

  const nextButton = (o) => NEXT[o.status] && <Button variant="outline" onClick={() => updateOrder(o.id, { status: NEXT[o.status] })}>{NEXT_LABEL[o.status]}</Button>;
  const toggleSel = (id, on) => setSelected(on ? [...selected, id] : selected.filter((x) => x !== id));
  const filtersOn = payment !== 'all' || from || to;

  return (
    <AdminShell view={view} navigate={navigate} title="Orders" lead="Move each order along: accept, pack, send, delivered. Buyers can follow every step on the tracking page.">
      <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="tablist" aria-label="Order status">
        {TABS.map(([id, label]) => {
          const n = matching.filter((o) => inTab(o, id)).length;
          return <button key={id} role="tab" aria-selected={tab === id} onClick={() => { setTab(id); setSelected([]); }}
            className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full border px-4 text-[15px] transition-colors ${tab === id ? 'border-ink bg-ink text-surface-0' : 'border-line/20 bg-surface-1 text-fg hover:border-line/40'}`}>
            {label}<span className={`tabular-nums text-[13px] ${tab === id ? 'opacity-80' : 'text-muted'}`}>{n}</span></button>;
        })}
      </div>

      <Toolbar>
        <Field label="Search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Order number, name, phone or tracking" />
        <SelectField label="Payment" value={payment} onChange={(e) => setPayment(e.target.value)}><option value="all">Any payment</option>{paymentStatuses.map((p) => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}</SelectField>
        <details className="col-span-2 sm:col-span-1" open={!!(from || to)}>
          <summary className="inline-flex min-h-[44px] cursor-pointer items-center text-[15px] text-fg/80 hover:text-fg">Dates and export</summary>
          <div className="mt-2 flex flex-wrap items-end gap-3">
            <Field label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            <Field label="To" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            <Button variant="outline" onClick={exportCSV}>Download CSV</Button>
          </div>
        </details>
      </Toolbar>

      {selected.length > 0 && (
        <div className="admin-dark sticky top-16 z-30 mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 lg:top-4">
          <p>{selected.length} selected</p>
          <div className="flex flex-wrap gap-2">
            <Action onClick={() => bulkStatus('packed')}>Mark packed</Action>
            <Action onClick={() => bulkStatus('shipped')}>Mark sent</Action>
            <Action onClick={() => bulkStatus('delivered')}>Mark delivered</Action>
            <ConfirmButton message={`Delete ${selected.length} orders? This cannot be undone.`} onConfirm={() => { selected.forEach(deleteOrder); setSelected([]); }}>Delete</ConfirmButton>
            <Action onClick={() => setSelected([])}>Cancel</Action>
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 p-10 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent/20 text-gold"><AdminIcon name={orders.length ? 'circle-check' : 'shopping-bag'} size={26} /></span>
          <p className="text-fg">{!orders.length ? 'No orders yet. They appear here as soon as a customer checks out.' : tab === 'open' && !query && !filtersOn ? 'Nothing to send. Every order is on its way or done.' : 'No orders match.'}</p>
          {(query || filtersOn) && <button className="min-h-[44px] underline underline-offset-4" onClick={() => { setQuery(''); setPayment('all'); setFrom(''); setTo(''); }}>Clear the search</button>}
        </Card>
      ) : (
        <Card className="p-0">
          <ul className="divide-y divide-line/10">
            {filtered.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:px-5">
                <input type="checkbox" className="h-5 w-5" aria-label={`Select order ${o.id}`} checked={selected.includes(o.id)} onChange={(e) => toggleSel(o.id, e.target.checked)} />
                <button onClick={() => setActiveOrderId(o.id)} className="min-w-0 flex-1 basis-[14rem] text-left">
                  <p className="text-fg"><span className="hover:underline underline-offset-4">{o.customer?.name || 'Customer'}</span> <span className="text-muted">· {o.id}</span></p>
                  <p className="text-[13px] text-muted">{new Date(o.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })} · {(() => { const n = o.items?.reduce((sum, i) => sum + safeNumber(i.qty), 0) || 0; return `${n} ${n === 1 ? 'item' : 'items'}`; })()} · {[o.customer?.city, o.customer?.region].filter(Boolean).join(', ')}</p>
                </button>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="tabular-nums text-fg">{money(o.total, settings.currency)}</span>
                  <Badge status={payOf(o)}>{payOf(o)}</Badge>
                  <Badge status={o.status}>{o.status}</Badge>
                </div>
                <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                  {nextButton(o)}
                  <Action onClick={() => setActiveOrderId(o.id)}>Details</Action>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {activeOrder && <OrderDetailModal order={activeOrder} settings={settings} onClose={() => setActiveOrderId(null)} updateOrder={updateOrder} addInternalNote={addInternalNote}
        onInvoice={() => setInvoiceOrderId(activeOrder.id)} onTrack={() => navigate('tracking', { order: activeOrder.id })} onDelete={() => { deleteOrder(activeOrder.id); setActiveOrderId(null); }} />}
      {invoiceOrder && <InvoiceModal order={invoiceOrder} settings={settings} onClose={() => setInvoiceOrderId(null)} />}
    </AdminShell>
  );
}

function OrderDetailModal({ order, settings, onClose, updateOrder, addInternalNote, onInvoice, onTrack, onDelete }) {
  const [note, setNote] = useState('');
  return (
    <Modal title={`${order.customer?.name || 'Order'} · ${order.id}`} onClose={onClose} wide footer={<div className="flex flex-wrap items-center gap-2">
      {NEXT[order.status] && <Button onClick={() => updateOrder(order.id, { status: NEXT[order.status] })}>{NEXT_LABEL[order.status]}</Button>}
      <Button variant="outline" onClick={onInvoice}>Invoice</Button>
      <Button variant="outline" onClick={onTrack}>Tracking page</Button>
      <span className="flex-1" />
      <ConfirmButton message={`Delete order ${order.id}? This cannot be undone.`} onConfirm={onDelete}>Delete order</ConfirmButton>
    </div>}>
      <div className="tw-grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <DetailGrid items={[
            ['Customer', order.customer?.name], ['Email', order.customer?.email], ['Phone', order.customer?.phone], ['City', order.customer?.city], ['Region', order.customer?.region || 'Not given'], ['Address', order.customer?.address], ['Payment', `${order.paymentMethod} · ${order.paymentStatus || (order.paid ? 'paid' : 'unpaid')}`]
          ]} />
          <Card className="p-5">
            <SectionTitle title="Items" />
            <div className="space-y-3">{order.items.map((item, index) => <div key={`${item.productId}-${index}`} className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2 p-3"><div className="flex items-center gap-3"><div className="h-12 w-12 rounded-xl product-image" style={{ backgroundImage: `url(${item.image})` }} /><div><p className="font-bold text-fg">{item.name}</p><p className="text-xs text-muted">Qty {item.qty} × {money(item.price, settings.currency)}</p></div></div><strong className="text-gold">{money(item.qty * item.price, settings.currency)}</strong></div>)}</div>
          </Card>
          <Card className="p-5">
            <SectionTitle title="Notes for the team" />
            <textarea className="field" rows="3" aria-label="New note" placeholder="A call with the buyer, a delivery instruction" value={note} onChange={(e) => setNote(e.target.value)} />
            <div className="mt-2"><Button variant="outline" disabled={!note.trim()} onClick={() => { addInternalNote(order.id, note); setNote(''); }}>Save note</Button></div>
            <div className="mt-4 space-y-2">{(order.notesLog || []).map((n) => <div key={n.id} className="rounded-xl bg-surface-2 p-3"><p className="text-sm text-fg">{n.text}</p><p className="text-xs text-muted">{new Date(n.date).toLocaleString()}</p></div>)}</div>
          </Card>
        </div>
        <div className="space-y-6">
          <Card className="p-5">
            <SectionTitle title="Status and delivery" />
            <SelectField label="Order status" value={order.status} onChange={(e) => updateOrder(order.id, { status: e.target.value })}>{statuses.map((s) => <option key={s}>{s}</option>)}</SelectField>
            <div className="mt-3"><SelectField label="Payment" value={order.paymentStatus || (order.paid ? 'paid' : 'unpaid')} onChange={(e) => updateOrder(order.id, { paymentStatus: e.target.value })}>{paymentStatuses.map((s) => <option key={s}>{s}</option>)}</SelectField></div>
            <div className="mt-3"><Field label="Courier" value={order.courier || ''} onChange={(e) => updateOrder(order.id, { courier: e.target.value })} /></div>
            <div className="mt-3"><Field label="Tracking code" value={order.trackingCode || ''} onChange={(e) => updateOrder(order.id, { trackingCode: e.target.value })} /></div>
          </Card>
          <Card className="p-5"><SectionTitle title="Progress" /><Timeline steps={orderSteps} current={order.status} /></Card>
          <Card className="p-5"><SectionTitle title="Totals" /><div className="space-y-2 text-sm"><div className="flex justify-between"><span>Subtotal</span><b>{money(order.subtotal, settings.currency)}</b></div><div className="flex justify-between"><span>Discount</span><b>-{money(order.discount, settings.currency)}</b></div><div className="flex justify-between"><span>Delivery</span><b>{money(order.shipping || order.deliveryFee, settings.currency)}</b></div><div className="flex justify-between"><span>Tax</span><b>{money(order.tax, settings.currency)}</b></div><div className="flex justify-between border-t border-gold/10 pt-2 text-lg"><span>Total</span><b className="text-gold">{money(order.total, settings.currency)}</b></div></div></Card>
        </div>
      </div>
    </Modal>
  );
}

function InvoiceModal({ order, settings, onClose }) {
  return (
    <Modal title={`Invoice ${order.id}`} onClose={onClose} wide footer={<Button onClick={() => window.print()}>Print invoice</Button>}>
      <div className="rounded-xl border border-line/15 bg-white p-6 text-ink sm:p-8">
        <div className="flex flex-wrap justify-between gap-6 border-b pb-6"><div><h2 className="text-3xl tracking-tight">GlowOut gh</h2><p>Wigs · Perfume · Skincare</p></div><div className="text-right"><p className="text-2xl font-bold">INVOICE</p><p>{order.id}</p><p>{new Date(order.createdAt).toLocaleDateString()}</p></div></div>
        <div className="tw-grid gap-6 py-6 md:grid-cols-2"><div><h3 className="font-bold">Bill To</h3><p>{order.customer?.name}</p><p>{order.customer?.email}</p><p>{order.customer?.phone}</p><p>{order.customer?.address}</p></div><div><h3 className="font-bold">Payment & Delivery</h3><p>{order.paymentMethod} · {order.paymentStatus || (order.paid ? 'paid' : 'unpaid')}</p><p>{order.deliveryMethod}</p><p>{order.courier || 'Courier pending'} {order.trackingCode ? `· ${order.trackingCode}` : ''}</p></div></div>
        <table className="w-full border-collapse text-sm"><thead><tr className="border-b"><th className="py-3 text-left">Item</th><th>Qty</th><th>Price</th><th className="text-right">Total</th></tr></thead><tbody>{order.items.map((item, index) => <tr key={index} className="border-b"><td className="py-3">{item.name}</td><td className="text-center">{item.qty}</td><td className="text-center">{money(item.price, settings.currency)}</td><td className="text-right">{money(item.qty * item.price, settings.currency)}</td></tr>)}</tbody></table>
        <div className="ml-auto mt-6 max-w-sm space-y-2"><div className="flex justify-between"><span>Subtotal</span><b>{money(order.subtotal, settings.currency)}</b></div><div className="flex justify-between"><span>Discount</span><b>-{money(order.discount, settings.currency)}</b></div><div className="flex justify-between"><span>Delivery</span><b>{money(order.shipping || order.deliveryFee, settings.currency)}</b></div><div className="flex justify-between"><span>Tax</span><b>{money(order.tax, settings.currency)}</b></div><div className="flex justify-between border-t pt-3 text-xl"><span>Total</span><b>{money(order.total, settings.currency)}</b></div></div>
      </div>
    </Modal>
  );
}
