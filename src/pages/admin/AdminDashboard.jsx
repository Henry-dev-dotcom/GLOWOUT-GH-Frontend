import { useEffect, useMemo, useState } from 'react';
import { Badge, Button, Card, ProductImage, StatCard } from '../../components/Common';
import { ShopAlerts } from '../../components/Alerts';
import { AdminIcon } from '../../components/AdminIcon';
import { useStore } from '../../context/StoreContext';
import { BACKEND_ENABLED, contactApi } from '../../services';
import { money, safeNumber } from '../../utils/helpers';
import { AdminShell, BarList, SectionTitle } from './_AdminShared.jsx';

const OPEN_ORDER = ['pending', 'processing', 'packed'];

// The owner's first screen: what needs doing now, then how the shop is selling.
export function AdminDashboard({ view, navigate }) {
  const { products, orders, returns, customers, analytics, settings, } = useStore();
  const [newMessages, setNewMessages] = useState(0);

  useEffect(() => {
    if (!BACKEND_ENABLED) return;
    contactApi.list().then((list) => setNewMessages(list.filter((m) => m.status === 'NEW').length)).catch(() => {});
  }, []);

  const toShip = orders.filter((o) => OPEN_ORDER.includes(o.status));
  const unpaid = orders.filter((o) => !o.paid && o.paymentStatus !== 'paid' && o.status !== 'cancelled');
  const lowStock = products.filter((p) => p.available && safeNumber(p.stock) <= safeNumber(settings.lowStockThreshold));
  const pendingReturns = returns.filter((r) => ['requested', 'reviewing'].includes(r.status));
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  const todo = [
    toShip.length > 0 && { id: 'admin.orders', icon: 'shopping-bag', title: `${plural(toShip.length, 'order', 'orders')} to pack and send`, action: 'Open orders' },
    newMessages > 0 && { id: 'admin.messages', icon: 'mail', title: `${plural(newMessages, 'new message', 'new messages')} from buyers`, action: 'Read messages' },
    lowStock.length > 0 && { id: 'admin.products', icon: 'package', title: `${plural(lowStock.length, 'product is', 'products are')} running low`, action: 'Update stock' },
    pendingReturns.length > 0 && { id: 'admin.returns', icon: 'undo-2', title: `${plural(pendingReturns.length, 'return', 'returns')} to decide`, action: 'Review returns' }
  ].filter(Boolean);

  const weeklyRevenue = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - index));
      return { label: date.toLocaleDateString(undefined, { weekday: 'short' }), iso: date.toISOString().slice(0, 10), value: 0 };
    });
    orders.forEach((order) => {
      const day = days.find((item) => item.iso === String(order.createdAt || '').slice(0, 10));
      if (day) day.value += safeNumber(order.total);
    });
    return days;
  }, [orders]);
  const weekTotal = weeklyRevenue.reduce((sum, d) => sum + d.value, 0);

  const topProducts = useMemo(() => Object.entries(analytics.productSales || {}).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([label, value]) => ({ label, value })), [analytics.productSales]);
  const recentOrders = orders.slice(0, 5);
  const addProduct = () => navigate('admin.products', { new: '1' });

  return (
    <AdminShell view={view} navigate={navigate} title="Overview" lead="What needs doing today, then how the shop is selling."
      actions={<Button onClick={addProduct}><AdminIcon name="plus" size={18} />Add a product</Button>}>

      <ShopAlerts offer className="mb-6" />
      <Card className="mb-6 p-5 sm:p-6">
        <SectionTitle title="To do" />
        {todo.length ? (
          <ul className="divide-y divide-line/10">
            {todo.map((t) => (
              <li key={t.id}>
                <button onClick={() => navigate(t.id)} className="group/todo flex min-h-[56px] w-full items-center gap-4 py-3 text-left">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/20 text-gold"><AdminIcon name={t.icon} size={20} /></span>
                  <span className="flex-1 text-[16px] text-fg">{t.title}</span>
                  <span className="hidden items-center gap-1 text-sm text-fg/80 group-hover/todo:text-fg sm:flex">{t.action}<AdminIcon name="arrow-right" size={16} className="transition-transform group-hover/todo:translate-x-0.5" /></span>
                  <AdminIcon name="arrow-right" size={18} className="text-muted sm:hidden" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex items-center gap-3 rounded-xl bg-surface-2 p-4 text-fg"><AdminIcon name="circle-check" size={22} className="text-emerald-700" /><p>Nothing waiting. New orders, messages and low stock show up here.</p></div>
        )}
        {products.length === 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-line/25 p-4">
            <p className="text-fg">The shop has no products yet. Add the first one so buyers have something to order.</p>
            <Button onClick={addProduct}><AdminIcon name="plus" size={18} />Add the first product</Button>
          </div>
        )}
      </Card>

      <div className="tw-grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
        <StatCard label="Sales, all time" value={money(analytics.revenue, settings.currency)} hint={`${money(analytics.netRevenue, settings.currency)} after refunds`} />
        <StatCard label="Orders" value={orders.length} hint={`${unpaid.length} not paid yet`} />
        <StatCard label="Products" value={products.length} hint={`${lowStock.length} running low`} />
        <StatCard label="Customers" value={customers.length} hint={`${customers.filter((c) => c.vip).length} VIP`} />
      </div>

      <div className="mt-6 tw-grid gap-6 xl:grid-cols-[1.3fr_.7fr]">
        <Card className="p-5 sm:p-6">
          <SectionTitle title="Recent orders" action={orders.length > 0 && <Button variant="outline" onClick={() => navigate('admin.orders')}>All orders</Button>} />
          {recentOrders.length ? <ul className="divide-y divide-line/10">{recentOrders.map((order) => (
            <li key={order.id}>
              <button onClick={() => navigate('admin.orders', { order: order.id })} className="flex min-h-[56px] w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-left">
                <div className="min-w-0"><p className="text-fg">{order.customer?.name || 'Customer'} <span className="whitespace-nowrap text-muted">· {order.id}</span></p><p className="text-[13px] text-muted">{new Date(order.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })} · {order.paymentMethod}</p></div>
                <div className="flex items-center gap-3"><Badge status={order.status}>{order.status}</Badge><span className="tabular-nums text-fg">{money(order.total, settings.currency)}</span></div>
              </button>
            </li>
          ))}</ul> : <p className="text-muted">No orders yet. They appear here as soon as a customer checks out.</p>}
        </Card>

        <Card className="p-5 sm:p-6">
          <SectionTitle title="Last 7 days">{money(weekTotal, settings.currency)} in orders</SectionTitle>
          <BarList items={weeklyRevenue} currency={settings.currency} />
        </Card>
      </div>

      {(lowStock.length > 0 || topProducts.length > 0) && (
        <div className="mt-6 tw-grid gap-6 xl:grid-cols-2">
          {lowStock.length > 0 && <Card className="p-5 sm:p-6">
            <SectionTitle title="Running low" action={<Button variant="outline" onClick={() => navigate('admin.products')}>Update stock</Button>}>At or below {settings.lowStockThreshold} left</SectionTitle>
            <ul className="space-y-2">{lowStock.slice(0, 5).map((product) => <li key={product.id} className="flex items-center gap-3 rounded-xl bg-surface-2 p-3"><ProductImage product={product} className="h-12 w-12 rounded-lg" /><div className="min-w-0 flex-1"><p className="truncate text-fg">{product.name}</p><p className="text-[13px] text-muted">{product.stock} left{product.sku ? ` · ${product.sku}` : ''}</p></div></li>)}</ul>
          </Card>}
          {topProducts.length > 0 && <Card className="p-5 sm:p-6">
            <SectionTitle title="Best sellers">Items sold, from orders</SectionTitle>
            <BarList items={topProducts} />
          </Card>}
        </div>
      )}
    </AdminShell>
  );
}
