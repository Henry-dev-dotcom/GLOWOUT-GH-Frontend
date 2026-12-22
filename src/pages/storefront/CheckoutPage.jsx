import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { Badge, Button, Card, EmptyState, Field, PageHero, ProductImage, SelectField } from '../../components/Common';
import { isValidEmail, isValidGhanaPhone, money } from '../../utils/helpers';
import { setLeaveGuard } from '../../hooks/useRouter';
import { askConfirm, ConfirmHost } from '../../components/ConfirmSheet';
import { GHANA_REGIONS, deliveryPrices } from '../../utils/delivery';

const DELIVERY_METHODS = [
  { id: 'standard', name: 'Standard delivery', window: '2–4 business days', note: 'Delivered by courier to any region of Ghana.' },
  { id: 'express', name: 'Express delivery', window: 'Same day / next day', note: 'Faster delivery, in the regions where the courier offers it.' },
  { id: 'pickup', name: 'Store pickup', window: 'Ready after confirmation', note: 'Pick up after your order is confirmed by the GLOWOUT GH team.' }
];

const PAYMENT_METHODS = [
  { id: 'momo', name: 'Mobile Money', badge: 'Recommended', description: 'Pay with MTN, Telecel/Vodafone or AirtelTigo Mobile Money.' },
  { id: 'card', name: 'Card', badge: 'Secure', description: 'Pay securely with your Visa or Mastercard.' },
  { id: 'bank', name: 'Bank Transfer', badge: 'Manual confirmation', description: 'Transfer to the store account and submit your payment reference.' },
  { id: 'cod', name: 'Cash on Delivery', badge: 'Selected areas', description: 'Pay when your package arrives. Subject to confirmation.' }
];

function Row({ label, value, big = false, muted = false }) {
  return <div className={`flex items-center justify-between gap-4 ${big ? 'text-lg font-bold text-fg' : muted ? 'text-sm text-muted' : 'text-sm text-fg/80'}`}><span>{label}</span><span className={big ? 'text-gold' : 'text-fg'}>{value}</span></div>;
}

function StepPill({ active, complete, number, label }) {
  return (
    <div className={`flex items-center gap-3 rounded-full border px-4 py-2 text-sm ${active ? 'border-fg bg-accent/15 text-gold' : complete ? 'border-emerald-400/20 bg-emerald-400/10 text-emerald-800' : 'border-line/15 bg-surface-2 text-muted'}`}>
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-0 text-xs font-bold">{complete ? '✓' : number}</span>
      <span className="hidden font-semibold sm:inline">{label}</span>
    </div>
  );
}

function PaymentFields({ method, form, update }) {
  if (method === 'Mobile Money') {
    return (
      <div className="mt-5 tw-grid gap-4 rounded-2xl border border-line/20 bg-surface-2/70 p-5 sm:grid-cols-2">
        <SelectField label="Network" value={form.momoNetwork} onChange={(e) => update('momoNetwork', e.target.value)}>
          <option>MTN Mobile Money</option>
          <option>Telecel Cash</option>
          <option>AirtelTigo Money</option>
        </SelectField>
        <Field label="MoMo Number" value={form.momo} onChange={(e) => update('momo', e.target.value)} placeholder="024 000 0000" />
        <p className="sm:col-span-2 text-sm leading-7 text-muted">Your Mobile Money payment is verified before your order is processed. Make sure the number you enter is registered for Mobile Money.</p>
      </div>
    );
  }
  if (method === 'Card') {
    return (
      <div className="mt-5 rounded-2xl border border-line/20 bg-surface-2/70 p-5">
        <p className="text-sm leading-7 text-fg/80">Card payments are processed securely. Your order is confirmed as soon as the payment is verified.</p>
        <div className="mt-4 tw-grid gap-4 sm:grid-cols-2">
          <Field label="Cardholder Name" value={form.cardName} onChange={(e) => update('cardName', e.target.value)} placeholder="Name on card" />
          <Field label="Billing Email" type="email" value={form.billingEmail} onChange={(e) => update('billingEmail', e.target.value)} placeholder="you@example.com" />
        </div>
      </div>
    );
  }
  if (method === 'Bank Transfer') {
    return (
      <div className="mt-5 rounded-2xl border border-line/20 bg-surface-2/70 p-5">
        <div className="tw-grid gap-3 text-sm text-fg/80 sm:grid-cols-2">
          <p><span className="block text-xs uppercase tracking-[.14em] text-muted">Bank</span> GLOWOUT GH Business Account</p>
          <p><span className="block text-xs uppercase tracking-[.14em] text-muted">Account Name</span> GLOWOUT GH</p>
          <p><span className="block text-xs uppercase tracking-[.14em] text-muted">Reference</span> Your order ID after checkout</p>
          <p><span className="block text-xs uppercase tracking-[.14em] text-muted">Status</span> Order remains pending until confirmed</p>
        </div>
        <div className="mt-4">
          <Field label="Transfer Reference / Note" value={form.bankReference} onChange={(e) => update('bankReference', e.target.value)} placeholder="Transfer reference, if you have already paid…" />
        </div>
      </div>
    );
  }
  return (
    <div className="mt-5 rounded-2xl border border-line/20 bg-surface-2/70 p-5 text-sm leading-7 text-fg/80">
      Cash on Delivery is available only after order confirmation. The order will be saved as unpaid until the delivery team confirms cash collection.
    </div>
  );
}

export function CheckoutPage({ navigate }) {
  const { cartItems, cartTotals, placeOrder, startPaystackPayment, settings, currentUser, savedAddresses, syncPublicData } = useStore();
  useEffect(() => { syncPublicData({ fresh: true }); }, []); // today's prices and stock, not the copy the shop opened with
  const [step, setStep] = useState(1);
  const lastStep = useRef(1);
  const stepDir = step >= lastStep.current ? 'forward' : 'back';
  useEffect(() => { lastStep.current = step; }, [step]);
  const [message, setMessage] = useState({ type: '', text: '' });
  // Ask before leaving once the customer has typed or chosen something (details filled in from
  // their account do not count), and never after the order is placed.
  const dirty = useRef(false);
  const done = useRef(false);
  useEffect(() => { if (step > 1) dirty.current = true; }, [step]);
  useEffect(() => {
    const unsaved = () => dirty.current && !done.current;
    const onUnload = (e) => { if (unsaved()) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', onUnload);
    const removeGuard = setLeaveGuard(() => !unsaved() || askConfirm({
      title: 'Leave checkout?',
      body: 'The details you entered will be cleared. Your bag stays as it is.',
      confirmLabel: 'Leave',
      cancelLabel: 'Stay'
    }));
    return () => { window.removeEventListener('beforeunload', onUnload); removeGuard(); };
  }, []);
  const [form, setForm] = useState({
    name: '', email: '', phone: '', city: '', region: '', address: '', deliveryMethod: 'standard', paymentMethod: 'Mobile Money', momoNetwork: 'MTN Mobile Money', momo: '', cardName: '', billingEmail: '', bankReference: '', notes: '', terms: false
  });

  useEffect(() => {
    if (currentUser) {
      setForm((x) => ({ ...x, name: x.name || currentUser.name || '', email: x.email || currentUser.email || '', billingEmail: x.billingEmail || currentUser.email || '', phone: x.phone || currentUser.phone || '', city: x.city || currentUser.city || '', region: x.region || currentUser.region || '', address: x.address || currentUser.address || '' }));
    }
  }, [currentUser]);

  const selectedAddress = savedAddresses?.[0];
  const selectedDelivery = DELIVERY_METHODS.find((method) => method.id === form.deliveryMethod) || DELIVERY_METHODS[0];
  // The API's own rule (glowout-backend/src/regions.js): the fee depends on the region, pickup is
  // free, and express is missing (null) where the owner does not offer it.
  const deliveryPricing = useMemo(() => deliveryPrices(settings, form.region, cartTotals.subtotal), [cartTotals.subtotal, settings, form.region]);
  // express picked, then a region chosen where it is not offered: fall back to standard
  useEffect(() => {
    if (form.deliveryMethod === 'express' && deliveryPricing.express === null) setForm((x) => ({ ...x, deliveryMethod: 'standard' }));
  }, [deliveryPricing.express, form.deliveryMethod]);
  const checkoutTotals = useMemo(() => {
    const shipping = deliveryPricing[selectedDelivery.id] ?? deliveryPricing.standard;
    const total = cartTotals.subtotal + shipping + cartTotals.tax;
    return { ...cartTotals, shipping, total };
  }, [cartTotals, selectedDelivery.id, deliveryPricing]);

  if (!cartItems.length) {
    return <><PageHero eyebrow="Checkout" title="Your cart is empty" /><section className="pb-16"><div className="container-lux"><EmptyState title="Your checkout is empty" action={<Button onClick={() => navigate('shop')}>Shop Now</Button>}>Add products to your cart first.</EmptyState></div></section></>;
  }

  function update(key, value) { dirty.current = true; setForm((x) => ({ ...x, [key]: value })); setMessage({ type: '', text: '' }); }
  function applyAddress(address) {
    if (!address) return;
    dirty.current = true;
    setForm((x) => ({ ...x, name: x.name || address.name || '', phone: x.phone || address.phone || '', city: address.city || x.city, region: address.region || x.region, address: address.address || x.address }));
  }
  function validateStep(targetStep = step) {
    if (targetStep >= 1 && (!form.name || !form.email || !form.phone || !form.city || !form.address)) return 'Please complete your contact and delivery address details.';
    if (targetStep >= 1 && !form.region) return 'Choose your region so we can work out the delivery fee.';
    if (targetStep >= 1 && !isValidEmail(form.email)) return 'Please enter a valid email address.';
    if (targetStep >= 1 && !isValidGhanaPhone(form.phone)) return 'Please enter a valid Ghana phone number, e.g. 024 000 0000.';
    if (targetStep >= 2 && form.paymentMethod === 'Mobile Money' && !isValidGhanaPhone(form.momo)) return 'Please enter a valid Mobile Money number, e.g. 024 000 0000.';
    if (targetStep >= 2 && form.paymentMethod === 'Card' && !form.cardName) return 'Please enter the cardholder name.';
    if (targetStep >= 2 && form.paymentMethod === 'Card' && !isValidEmail(form.billingEmail)) return 'Please enter a valid billing email.';
    if (targetStep >= 3 && !form.terms) return 'Please accept the order terms before placing your order.';
    return '';
  }
  function nextStep() {
    const err = validateStep(step);
    if (err) return setMessage({ type: 'error', text: err });
    setStep((x) => Math.min(3, x + 1));
  }
  async function submit(e) {
    e.preventDefault();
    const err = validateStep(3);
    if (err) return setMessage({ type: 'error', text: err });
    const isOnlinePayment = form.paymentMethod === 'Card' || form.paymentMethod === 'Mobile Money';
    const paymentStatus = isOnlinePayment ? 'pending' : 'unpaid';
    setMessage({ type: '', text: 'Creating your order…' });
    const result = await placeOrder(
      { name: form.name, email: form.email, phone: form.phone, city: form.city, region: form.region, address: form.address },
      form.paymentMethod,
      {
        deliveryMethod: selectedDelivery.name,
        deliveryWindow: selectedDelivery.window,
        paymentStatus,
        paymentDetails: { momoNetwork: form.momoNetwork, momo: form.momo, cardName: form.cardName, billingEmail: form.billingEmail, bankReference: form.bankReference },
        notes: form.notes,
        totals: checkoutTotals,
        status: paymentStatus === 'pending' ? 'payment pending' : 'processing'
      }
    );
    if (!result.ok) return setMessage({ type: 'error', text: result.message || 'Unable to place order. Please try again.' });
    const order = result.order;
    done.current = true; // the order exists now: leaving is expected
    if (isOnlinePayment) {
      setMessage({ type: '', text: 'Starting secure payment…' });
      const payment = await startPaystackPayment(order);
      if (payment.ok) {
        // Hand over to Paystack's hosted page; the customer returns to the
        // payment-status page where the transaction is verified.
        window.location.assign(payment.url);
        return;
      }
      navigate('payment-status', { order: order.id, status: 'pending', method: form.paymentMethod });
      return;
    }
    navigate('order-confirmation', { order: order.id });
  }

  return (
    <>
      <ConfirmHost />
      <PageHero eyebrow="Checkout" title="Checkout">Choose delivery and payment, then place your order.</PageHero>
      <section className="pb-16">
        <form onSubmit={submit} className="container-lux tw-grid gap-8 lg:grid-cols-[1fr_400px]">
          <div className="space-y-6">
            <div className="flex flex-wrap gap-3">
              <StepPill number="1" label="Delivery" active={step === 1} complete={step > 1} />
              <StepPill number="2" label="Payment" active={step === 2} complete={step > 2} />
              <StepPill number="3" label="Review" active={step === 3} complete={false} />
            </div>

            {step === 1 && <Card key="step-1" className="step-card p-6" data-dir={stepDir}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div><h3 className="font-display text-2xl font-normal">Customer & Delivery</h3><p className="mt-2 text-sm text-muted">Where should we send your GLOWOUT GH order?</p></div>
                {selectedAddress && <Button type="button" variant="outline" onClick={() => applyAddress(selectedAddress)}>Use Saved Address</Button>}
              </div>
              <div className="mt-6 tw-grid gap-4 sm:grid-cols-2">
                <Field label="Full Name" value={form.name} onChange={(e) => update('name', e.target.value)} />
                <Field label="Email" type="email" value={form.email} onChange={(e) => update('email', e.target.value)} />
                <Field label="Phone" value={form.phone} onChange={(e) => update('phone', e.target.value)} />
                <SelectField label="Region" value={form.region} onChange={(e) => update('region', e.target.value)} autoComplete="address-level1">
                  <option value="">Choose your region</option>
                  {GHANA_REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                </SelectField>
                <Field label="City or town" value={form.city} onChange={(e) => update('city', e.target.value)} autoComplete="address-level2" />
              </div>
              <div className="mt-4"><Field label="Delivery Address" as="textarea" rows="4" value={form.address} onChange={(e) => update('address', e.target.value)} /></div>
              <h4 className="mt-8 font-display text-xl font-normal">Delivery Method</h4>
              {!form.region && <p className="mt-2 text-sm text-muted">Choose your region above to see the delivery fee for where you are.</p>}
              <div className="mt-4 tw-grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3">
                {DELIVERY_METHODS.map((method) => ({ method, off: deliveryPricing[method.id] === null })).map(({ method, off }) => <button type="button" key={method.id} disabled={off} aria-disabled={off} onClick={() => update('deliveryMethod', method.id)} className={`press rounded-2xl border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${form.deliveryMethod === method.id ? 'border-fg bg-accent/15' : 'border-line/15 bg-surface-2 hover:border-line/20'}`}>
                  <div className="flex items-center justify-between gap-3"><span className="font-bold text-fg">{method.name}</span><span className="font-bold text-gold">{off ? 'Not in your region' : deliveryPricing[method.id] === 0 ? 'Free' : !form.region && method.id !== 'pickup' ? 'By region' : money(deliveryPricing[method.id], settings.currency)}</span></div>
                  <p className="mt-2 text-sm text-fg/80">{method.window}</p><p className="mt-2 text-xs leading-5 text-muted">{method.note}</p>
                </button>)}
              </div>
              <div className="mt-6 flex justify-end"><Button type="button" onClick={nextStep}>Continue to Payment</Button></div>
            </Card>}

            {step === 2 && <Card key="step-2" className="step-card p-6" data-dir={stepDir}>
              <h3 className="font-display text-2xl font-normal">Payment Method</h3>
              <p className="mt-2 text-sm text-muted">Choose how you would like to pay for your order.</p>
              <div className="mt-5 tw-grid gap-3 sm:grid-cols-2">
                {PAYMENT_METHODS.map((method) => <button type="button" key={method.id} onClick={() => update('paymentMethod', method.name)} className={`press rounded-2xl border p-4 text-left transition ${form.paymentMethod === method.name ? 'border-fg bg-accent/15' : 'border-line/15 bg-surface-2 hover:border-line/20'}`}>
                  <div className="flex items-start justify-between gap-3"><span className="font-display text-lg font-normal text-fg">{method.name}</span><Badge>{method.badge}</Badge></div>
                  <p className="mt-3 text-sm leading-6 text-muted">{method.description}</p>
                </button>)}
              </div>
              <PaymentFields method={form.paymentMethod} form={form} update={update} />
              <div className="mt-6 flex flex-wrap justify-between gap-3"><Button type="button" variant="ghost" onClick={() => setStep(1)}>Back</Button><Button type="button" onClick={nextStep}>Review Order</Button></div>
            </Card>}

            {step === 3 && <Card key="step-3" className="step-card p-6" data-dir={stepDir}>
              <h3 className="font-display text-2xl font-normal">Review Order</h3>
              <div className="mt-5 tw-grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-line/15 bg-surface-2 p-4"><p className="label">Delivery To</p><p className="font-bold text-fg">{form.name}</p><p className="mt-2 text-sm leading-6 text-fg/80">{form.address}<br />{form.city}, {form.region} Region<br />{form.phone}</p></div>
                <div className="rounded-2xl border border-line/15 bg-surface-2 p-4"><p className="label">Method</p><p className="font-bold text-fg">{selectedDelivery.name}</p><p className="mt-2 text-sm leading-6 text-fg/80">{selectedDelivery.window}<br />Payment: {form.paymentMethod}</p></div>
              </div>
              <div className="mt-5"><Field label="Order Notes (Optional)" as="textarea" rows="3" value={form.notes} onChange={(e) => update('notes', e.target.value)} placeholder="Delivery instructions, preferred call time, or packaging note" /></div>
              <label className="mt-5 flex items-start gap-3 text-sm text-fg/80"><input type="checkbox" checked={form.terms} onChange={(e) => update('terms', e.target.checked)} className="mt-1" /> <span>I confirm the order details are correct and accept the <a href="/terms" target="_blank" rel="noopener noreferrer" className="text-gold underline">Terms of Service</a> and <a href="/privacy" target="_blank" rel="noopener noreferrer" className="text-gold underline">Privacy Policy</a>.</span></label>
              <div className="mt-6 flex flex-wrap justify-between gap-3"><Button type="button" variant="ghost" onClick={() => setStep(2)}>Back</Button><Button type="submit">Place Order</Button></div>
            </Card>}

            {message.text && (
              <p className={`rounded-xl border p-4 ${message.type === 'error' ? 'border-rose/20 bg-rose/10 text-rose-light' : 'border-line/20 bg-accent/15 text-gold'}`}>{message.text}</p>
            )}
          </div>

          <Card className="h-fit p-6 lg:sticky lg:top-24">
            <h3 className="font-display text-2xl font-normal">Order Summary</h3>
            <div className="mt-5 space-y-4">
              {cartItems.map(({ product, qty }) => <div key={product.id} className="line-item tw-grid grid-cols-[64px_minmax(0,1fr)_auto] gap-3 rounded-2xl bg-surface-2 p-3 text-sm">
                <ProductImage product={product} className="h-16" />
                <div><p className="font-bold text-fg">{product.name}</p><p className="mt-1 text-muted">Qty {qty} · {money(product.price, settings.currency)}</p></div>
                <span className="font-bold text-gold">{money(product.price * qty, settings.currency)}</span>
              </div>)}
            </div>
            <div className="mt-5 space-y-3 border-t border-line/15 pt-5">
              <Row label="Subtotal" value={money(checkoutTotals.subtotal, settings.currency)} />
              <Row label={`Delivery · ${selectedDelivery.name}`} value={!form.region && selectedDelivery.id !== 'pickup' ? 'Choose region' : money(checkoutTotals.shipping, settings.currency)} />
              <Row label={`VAT (${settings.taxRate}%)`} value={money(checkoutTotals.tax, settings.currency)} />
              <Row label="Total" value={money(checkoutTotals.total, settings.currency)} big />
            </div>
          </Card>
        </form>
      </section>
    </>
  );
}
