import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { Button, Card, EmptyState, PageHero, ProductCard, ProductImage } from '../../components/Common';
import { Collapse, SwipeRow } from '../../components/SwipeRow';
import { feeRangeText, freeDeliveryEverywhere } from '../../utils/delivery';
import { money, safeNumber } from '../../utils/helpers';

export function CartPage({ navigate }) {
  const { cartItems, wishlist, products, addToCart, updateCartQty, removeFromCart, saveForLater, cartTotals, settings, syncPublicData } = useStore();
  useEffect(() => { syncPublicData({ fresh: true }); }, []); // today's prices and stock, not the copy the shop opened with
  const [leaving, setLeaving] = useState({}); // id -> 'remove' | 'save', while its row folds away
  const [undo, setUndo] = useState(null);
  const [barShown, setBarShown] = useState(false);
  const checkoutBtn = useRef(null);

  // a removed item can be put back for a few seconds
  useEffect(() => {
    if (!undo) return undefined;
    const t = setTimeout(() => setUndo(null), 5000);
    return () => clearTimeout(t);
  }, [undo]);

  // on a phone, the total and Checkout ride above the bottom bar whenever the summary's own button is off screen
  useEffect(() => {
    const el = checkoutBtn.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([entry]) => setBarShown(!entry.isIntersecting), { rootMargin: '0px 0px -80px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [cartItems.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const leave = (id, kind) => setLeaving((m) => ({ ...m, [id]: kind }));
  function finish(product, qty) {
    const kind = leaving[product.id];
    setLeaving((m) => { const n = { ...m }; delete n[product.id]; return n; });
    if (kind === 'save') { saveForLater(product.id); return; }
    removeFromCart(product.id);
    setUndo({ product, qty });
  }
  const savedItems = products.filter((p) => wishlist.includes(p.id) && !cartItems.some((item) => item.product.id === p.id)).slice(0, 4);
  const recommended = useMemo(() => products.filter((p) => p.available && p.stock > 0).slice(0, 4), [products]);

  const undoToast = undo && (
    <div className="undo-toast" role="status">
      <span className="min-w-0 truncate">Removed {undo.product.name}</span>
      <button type="button" className="press undo-toast__btn" onClick={() => { addToCart(undo.product.id, undo.qty); setUndo(null); }}>Undo</button>
    </div>
  );

  if (!cartItems.length) {
    return (
      <>
        {undoToast}
        <PageHero eyebrow="Cart" title="Your cart is empty">Add a wig, perfume or serum from the shop and it shows here.</PageHero>
        <section className="pb-16">
          <div className="container-lux space-y-8">
            <EmptyState title="No products in cart" action={<div className="flex flex-wrap justify-center gap-3"><Button onClick={() => navigate('shop')}>Continue Shopping</Button><Button variant="outline" onClick={() => navigate('wishlist')}>View Wishlist</Button></div>}>
              Add products from the shop, or move saved wishlist items into your cart.
            </EmptyState>
            {!!recommended.length && <ProductStrip title="Popular picks to start with" products={recommended} navigate={navigate} />}
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <PageHero eyebrow="Cart" title="Your cart">Change quantities and see the delivery cost before you pay.</PageHero>
      <section className="pb-16">
        <div className="container-lux tw-grid gap-8 lg:grid-cols-[1fr_390px]">
          <div>
            <p className="mb-3 text-sm text-muted lg:hidden">Swipe an item left to remove it.</p>
            {cartItems.map(({ product, qty }) => (
              <Collapse key={product.id} gone={!!leaving[product.id]} onDone={() => finish(product, qty)}>
              <SwipeRow onRemove={() => leave(product.id, 'remove')} className="mb-4">
              <Card className="tw-grid gap-4 p-4 hover:border-line/20 sm:grid-cols-[120px_1fr_auto]">
                <button onClick={() => navigate('product', { product: product.slug || product.id })} className="text-left"><ProductImage product={product} className="h-28" /></button>
                <div>
                  <h3 className="font-display text-xl font-normal">{product.name}</h3>
                  <p className="text-sm text-muted">{product.brand} · {product.sku}</p>
                  <p className="mt-1 text-sm text-muted">{product.stock} available</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Button variant="ghost" className="btn--icon press" aria-label={`One less ${product.name}`} disabled={qty <= 1} onClick={() => updateCartQty(product.id, qty - 1)}>−</Button>
                    <span className="min-w-10 rounded-xl bg-surface-2 px-4 py-2 text-center font-bold">{qty}</span>
                    <Button variant="ghost" className="btn--icon press" aria-label={`One more ${product.name}`} disabled={qty >= product.stock} onClick={() => updateCartQty(product.id, qty + 1)}>+</Button>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-3">
                    <button onClick={() => leave(product.id, 'save')} className="inline-flex min-h-[44px] items-center text-sm font-semibold text-gold">Save for later</button>
                    <button onClick={() => leave(product.id, 'remove')} className="inline-flex min-h-[44px] items-center text-sm font-semibold text-rose-light">Remove</button>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-bold text-gold">{money(product.price * qty, settings.currency)}</p>
                  <p className="text-sm text-muted">{money(product.price, settings.currency)} each</p>
                </div>
              </Card>
              </SwipeRow>
              </Collapse>
            ))}

            <div className="space-y-4"><DeliveryEstimator subtotal={cartTotals.subtotal} settings={settings} />
            {!!savedItems.length && <ProductStrip title="Saved for later" products={savedItems} navigate={navigate} compact />}</div>
          </div>
          <OrderSummary navigate={navigate} buttonRef={checkoutBtn} />
        </div>
      </section>
      {undoToast}
      <div className={`cart-bar lg:hidden ${barShown ? 'is-shown' : ''}`} aria-hidden={!barShown}>
        <div className="min-w-0">
          <p className="text-[13px] text-muted">Total, {cartItems.reduce((n, i) => n + i.qty, 0)} item{cartItems.reduce((n, i) => n + i.qty, 0) === 1 ? '' : 's'}</p>
          <p className="text-lg font-semibold">{money(cartTotals.total, settings.currency)}</p>
        </div>
        <Button onClick={() => navigate('checkout')} tabIndex={barShown ? 0 : -1} className="shrink-0">Checkout</Button>
      </div>
    </>
  );
}

function OrderSummary({ navigate, buttonRef }) {
  const { cartTotals, settings } = useStore();
  return (
    <Card className="h-fit p-6 lg:sticky lg:top-24">
      <h3 className="font-display text-2xl font-normal">Order Summary</h3>
      <div className="mt-5 space-y-3 text-sm">
        <Row label="Subtotal" value={money(cartTotals.subtotal, settings.currency)} />
        <Row label="Shipping" value={cartTotals.shipping ? money(cartTotals.shipping, settings.currency) : 'Free'} />
        <Row label={`Tax (${settings.taxRate}%)`} value={money(cartTotals.tax, settings.currency)} />
        <div className="border-t border-line/15 pt-3"><Row label="Total" value={money(cartTotals.total, settings.currency)} big /></div>
      </div>
      <span ref={buttonRef} className="block"><Button onClick={() => navigate('checkout')} className="mt-6 w-full">Proceed to Checkout</Button></span>
      <p className="mt-4 text-center text-xs leading-5 text-muted">Delivery and tax totals will be rechecked before order creation.</p>
    </Card>
  );
}

function DeliveryEstimator({ subtotal, settings }) {
  const threshold = safeNumber(settings.freeDeliveryThreshold);
  const remaining = Math.max(0, threshold - safeNumber(subtotal));
  const progress = threshold ? Math.min(100, (safeNumber(subtotal) / threshold) * 100) : 100;
  return (
    <Card className="p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-display text-xl font-normal">Delivery estimate</h3>
          <p className="mt-1 text-sm text-muted">{remaining > 0 ? `Add ${money(remaining, settings.currency)} more for free delivery${freeDeliveryEverywhere(settings) ? '' : ' in most regions'}. You choose your region at checkout.` : `This order ships free${freeDeliveryEverywhere(settings) ? '' : ' to most regions'}. You choose your region at checkout.`}</p>
        </div>
        <span className="rounded-full bg-accent/15 px-4 py-2 text-sm font-bold text-gold">{remaining > 0 ? feeRangeText(settings, money) : 'Free'}</span>
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-surface-3"><div className="progress-fill h-full rounded-full bg-accent" style={{ width: `${progress}%` }} /></div>
    </Card>
  );
}

function ProductStrip({ title, products, navigate, compact }) {
  return (
    <div>
      <h3 className="mb-4 font-display text-2xl font-normal">{title}</h3>
      <div className="tw-grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {products.map((product) => <ProductCard key={product.id} product={product} navigate={navigate} compact={compact} />)}
      </div>
    </div>
  );
}
function Row({ label, value, big }) { return <div className={`flex justify-between ${big ? 'text-lg font-bold text-fg' : 'text-fg/80'}`}><span>{label}</span><span className="text-gold">{value}</span></div>; }
