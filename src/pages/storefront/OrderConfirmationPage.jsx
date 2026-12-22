import { useMemo } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { OrderAlerts } from '../../components/Alerts';
import { InstallButton } from '../../components/InstallApp';
import { Badge, Button, Card, EmptyState, PageHero, ProductImage, Reveal } from '../../components/Common';
import { money } from '../../utils/helpers';

function Detail({ label, value }) {
  return <div className="rounded-2xl border border-line/15 bg-surface-2 p-4"><p className="label">{label}</p><p className="font-bold text-fg">{value || '—'}</p></div>;
}

export function OrderConfirmationPage({ navigate, params = {} }) {
  const { orders, settings } = useStore();
  const order = useMemo(() => orders.find((item) => item.id === params.order) || orders[0], [orders, params.order]);

  if (!order) {
    return <><PageHero eyebrow="Order Confirmation" title="Order not found" /><section className="pb-16"><div className="container-lux"><EmptyState title="No order to confirm" action={<Button onClick={() => navigate('shop')}>Return to Shop</Button>}>Place an order first, then your confirmation will appear here.</EmptyState></div></section></>;
  }

  return (
    <>
      <PageHero eyebrow="Order Confirmed" title="Thank you for your order">
        <span className="inline-flex items-center gap-2 text-emerald-800"><CheckCircle2 size={18} strokeWidth={2} /> Your order has been received and saved.</span> Use the tracking page to follow fulfilment updates.
      </PageHero>
      <section className="pb-16">
        <div className="container-lux tw-grid gap-8 lg:grid-cols-[1fr_380px]">
          <Reveal>
          <Card className="p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line/15 pb-5">
              <div className="min-w-0">
                <p className="section-eyebrow">Order Number</p>
                <h2 className="mt-2 font-display break-words text-3xl font-normal text-fg">{order.id}</h2>
              </div>
              <Badge status={order.paymentStatus || (order.paid ? 'paid' : 'pending')}>{order.paymentStatus || (order.paid ? 'Paid' : 'Pending')}</Badge>
            </div>

            <div className="mt-6 tw-grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <Detail label="Customer" value={order.customer?.name} />
              <Detail label="Payment" value={order.paymentMethod} />
              <Detail label="Delivery" value={order.deliveryMethod || 'Standard delivery'} />
              <Detail label="Total" value={money(order.total, settings.currency)} />
            </div>

            <h3 className="mt-8 font-display text-2xl font-normal">Items Ordered</h3>
            <div className="mt-4 space-y-3">
              {order.items.map((item) => <div key={`${item.productId}-${item.name}`} className="line-item tw-grid grid-cols-[72px_minmax(0,1fr)_auto] gap-4 rounded-2xl border border-line/15 bg-surface-2 p-3">
                <ProductImage product={{ images: [item.image] }} className="h-20" />
                <div><p className="font-bold text-fg">{item.name}</p><p className="mt-1 text-sm text-muted">Qty {item.qty} · {money(item.price, settings.currency)}</p></div>
                <p className="font-bold text-gold">{money(item.qty * item.price, settings.currency)}</p>
              </div>)}
            </div>

            <div className="mt-8 rounded-2xl border border-line/20 bg-accent/15 p-5 text-sm leading-7 text-gold">
              Keep your order number safe — you can use it any time on the Track Order page. Our team will contact you to confirm delivery details.
            </div>
          </Card>
          </Reveal>

          <Reveal delay={120}>
          <OrderAlerts order={order} className="mb-4" />
          <Card className="h-fit p-6">
            <h3 className="font-display text-2xl font-normal">Next Steps</h3>
            <div className="mt-5 space-y-4 text-sm leading-7 text-fg/80">
              <p><span className="font-bold text-fg">1.</span> GLOWOUT GH reviews and confirms your order.</p>
              <p><span className="font-bold text-fg">2.</span> Payment is verified if Mobile Money, card or bank transfer was used.</p>
              <p><span className="font-bold text-fg">3.</span> Products are packed and dispatched.</p>
              <p><span className="font-bold text-fg">4.</span> Tracking details are updated in your account.</p>
            </div>
            <div className="mt-6 tw-grid gap-3">
              <Button onClick={() => navigate('tracking', { order: order.id })}>Track Order</Button>
              <Button variant="outline" onClick={() => navigate('account')}>Go to Account</Button>
              <Button variant="ghost" onClick={() => navigate('shop')}>Continue Shopping</Button>
              <InstallButton className="btn btn--secondary">Get the app to follow this order</InstallButton>
            </div>
          </Card>
          </Reveal>
        </div>
      </section>
    </>
  );
}
