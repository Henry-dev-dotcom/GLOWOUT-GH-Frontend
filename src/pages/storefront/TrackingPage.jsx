import { useEffect, useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { BACKEND_ENABLED, backendOrderToLocal, orderApi } from '../../services';
import { OrderAlerts } from '../../components/Alerts';
import { Badge, Button, Card, EmptyState, Field, PageHero, ProductImage, Reveal, StatCard } from '../../components/Common';
import { money } from '../../utils/helpers';

// what each history entry is called on the page
const STAGE_NAMES = { placed: 'Order received', paid: 'Payment received', processing: 'Order confirmed', packed: 'Packed', shipped: 'On its way', delivered: 'Delivered', cancelled: 'Cancelled', refunded: 'Refunded', pending: 'Waiting for payment' };

const steps = [
  { key: 'pending', title: 'Waiting for payment', text: 'The order is saved. It moves on as soon as the payment is confirmed.' },
  { key: 'processing', title: 'Order confirmed', text: 'Your order has been received and is being checked.' },
  { key: 'packed', title: 'Packed', text: 'Items have been picked, checked and packed for courier handover.' },
  { key: 'shipped', title: 'Shipped', text: 'The courier has received the package and delivery is in progress.' },
  { key: 'delivered', title: 'Delivered', text: 'The order has reached the customer.' }
];

export function TrackingPage({ params }) {
  const { orders, products, settings, currentUser } = useStore();
  const [orderId, setOrderId] = useState(params.order || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [found, setFound] = useState(null);
  const [state, setState] = useState({ searched: false, loading: false, error: '' });
  // an order this browser already knows (the buyer's own account), else the server checks number and email
  const local = orders.find((o) => o.id.toLowerCase() === orderId.trim().toLowerCase());
  const order = found || (state.searched ? local : null) || (params.order && !state.searched ? local : null);

  // the link in our emails carries a token, so the order opens without asking for the email
  useEffect(() => {
    if (!params.order || !params.t || !BACKEND_ENABLED) return;
    let cancelled = false;
    setState({ searched: false, loading: true, error: '' });
    orderApi.track(params.order.toUpperCase(), '', params.t)
      .then((o) => { if (!cancelled) { setFound(backendOrderToLocal(o)); setState({ searched: true, loading: false, error: '' }); } })
      .catch(() => { if (!cancelled) setState({ searched: false, loading: false, error: 'This link has expired. Enter your order number and email instead.' }); });
    return () => { cancelled = true; };
  }, [params.order, params.t]);

  // the payment step only shows while an online payment is still open
  const timeline = steps.filter((s) => s.key !== 'pending' || order?.status === 'pending');

  async function search(event) {
    event?.preventDefault?.();
    setFound(null);
    if (!orderId.trim()) { setState({ searched: false, loading: false, error: 'Enter your order number.' }); return; }
    if (local || !BACKEND_ENABLED) { setState({ searched: true, loading: false, error: '' }); return; }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setState({ searched: false, loading: false, error: 'Enter the email you used at checkout.' }); return; }
    setState({ searched: false, loading: true, error: '' });
    try {
      setFound(backendOrderToLocal(await orderApi.track(orderId.trim().toUpperCase(), email.trim().toLowerCase())));
      setState({ searched: true, loading: false, error: '' });
    } catch (error) {
      setState({ searched: true, loading: false, error: error?.status === 404 ? '' : (error?.message || 'Tracking is not answering. Try again in a minute.') });
    }
  }

  return (
    <>
      <PageHero eyebrow="Tracking" title="Track your order">Enter your order number to see its status, courier and delivery dates.</PageHero>
      <section className="pb-16">
        <div className="container-lux max-w-5xl">
          <Card className="p-6">
            <form onSubmit={search} className="tw-grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end" noValidate>
              <Field label="Order number" value={orderId} onChange={(e) => setOrderId(e.target.value)} placeholder="GH-7K4M9QXA" autoComplete="off" />
              <Field label="Email used at checkout" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
              <Button type="submit" disabled={state.loading}>{state.loading ? 'Looking…' : 'Track order'}</Button>
            </form>
            {state.error && <p role="alert" className="mt-3 text-sm text-rose-deep">{state.error}</p>}
          </Card>

          {order ? (
            <Reveal>
            <Card className="mt-6 p-6">
              <div className="flex flex-wrap justify-between gap-4 border-b border-line/15 pb-5">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[.16em] text-muted">Order number</p>
                  <h3 className="font-display text-3xl font-normal">{order.id}</h3>
                  <p className="text-muted">Placed {new Date(order.createdAt).toLocaleString()}</p>
                </div>
                <div className="text-right">
                  <Badge status={order.status}>{order.status}</Badge>
                  <p className="mt-2 text-sm text-muted">{order.paid ? 'Payment confirmed' : 'Payment pending'}</p>
                </div>
              </div>

              <div className="mt-6 tw-grid gap-4 sm:grid-cols-3">
                <StatCard label="Total" value={money(order.total, settings.currency)} />
                <StatCard label="Payment" value={order.paymentMethod} hint={order.paid ? 'Paid' : 'Unpaid'} />
                <StatCard label="Tracking" value={order.trackingCode || 'Pending'} hint={order.courier || 'Courier not assigned'} />
              </div>

              <div className="mt-8 tw-grid gap-8 lg:grid-cols-[1fr_320px]">
                <div>
                  <h4 className="font-display text-2xl font-normal">Fulfilment timeline</h4>
                  <div className="mt-5 space-y-4">
                    {order.status === 'cancelled' && <p className="rounded-2xl bg-surface-2 p-4 text-fg">This order was cancelled. If you did not ask for that, send us the order number.</p>}
                    {order.status !== 'cancelled' && timeline.map((step, index) => {
                      const complete = timeline.findIndex((item) => item.key === order.status) >= index;
                      return (
                        <div key={step.key} className="flex gap-4">
                          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-bold ${complete ? 'bg-accent text-ink' : 'bg-surface-3 text-muted'}`}>{index + 1}</div>
                          <div className="pb-4">
                            <p className="font-bold text-fg">{step.title}</p>
                            <p className="mt-1 text-sm leading-6 text-muted">{step.text}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="tw-grid gap-6">
                <OrderAlerts order={order} email={found ? email.trim().toLowerCase() : ''} token={params.order?.toUpperCase() === order.id ? params.t : ''} />
                {order.history?.length > 0 && (
                  <Card className="p-5">
                    <h4 className="font-display text-xl font-normal">History</h4>
                    <ol className="mt-4 space-y-3">
                      {[...order.history].reverse().map((h, i) => (
                        <li key={`${h.stage}-${h.at}`} className="flex gap-3">
                          <span aria-hidden="true" className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${i === 0 ? 'bg-accent' : 'bg-surface-3'}`} />
                          <div>
                            <p className={i === 0 ? 'font-bold text-fg' : 'text-fg/80'}>{STAGE_NAMES[h.stage] || h.stage}</p>
                            <p className="text-sm text-muted"><time dateTime={h.at}>{new Date(h.at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</time></p>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </Card>
                )}
                <Card className="bg-surface-2 p-5">
                  <h4 className="font-display text-xl font-normal">Delivery details</h4>
                  <div className="mt-4 space-y-3 text-sm text-fg/80">
                    <Info label="Customer" value={order.customer?.name || 'Customer'} />
                    {order.customer?.phone && <Info label="Phone" value={order.customer.phone} />}
                    {order.customer?.city && <Info label="City" value={[order.customer.city, order.customer.region].filter(Boolean).join(', ')} />}
                    {order.customer?.address && <Info label="Address" value={order.customer.address} />}
                    <Info label="Courier" value={order.courier || 'Pending assignment'} />
                  </div>
                </Card>
                </div>
              </div>

              <div className="mt-8">
                <h4 className="font-display text-2xl font-normal">Items in this order</h4>
                <div className="mt-4 tw-grid gap-3">
                  {order.items.map((item) => {
                    const product = products.find((p) => p.id === item.productId) || { images: [item.image], name: item.name };
                    return <div key={`${item.productId}-${item.name}`} className="tw-grid gap-3 rounded-2xl border border-line/15 bg-surface-2 p-3 sm:grid-cols-[80px_1fr_auto] sm:items-center"><ProductImage product={product} className="h-20" /><div><p className="font-bold text-fg">{item.name}</p><p className="text-sm text-muted">Qty {item.qty} · {money(item.price, settings.currency)} each</p></div><p className="font-bold text-gold">{money(item.qty * item.price, settings.currency)}</p></div>;
                  })}
                </div>
              </div>
            </Card>
            </Reveal>
          ) : state.searched && !state.error ? (
            <div className="mt-6"><EmptyState title="No order matches">Check the order number and the email you used at checkout. Still stuck? Send us the order number and we will look it up.</EmptyState></div>
          ) : null}
        </div>
      </section>
    </>
  );
}
function Info({ label, value }) { return <div><p className="text-xs font-bold uppercase tracking-[.14em] text-muted">{label}</p><p className="mt-1 text-fg">{value}</p></div>; }
