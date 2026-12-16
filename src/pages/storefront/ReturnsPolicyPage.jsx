import { useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { Button, Card, Field, PageHero, Reveal, SelectField } from '../../components/Common';

const steps = [
  ['1', 'Submit request', 'Send your order number, item details and reason for return.'],
  ['2', 'Review', 'GLOWOUT GH support checks eligibility, timing and product condition.'],
  ['3', 'Decision', 'The request is approved, rejected or moved to exchange guidance.'],
  ['4', 'Refund or close', 'Approved cases are refunded, exchanged or closed after confirmation.']
];

const policyBlocks = [
  ['Eligible items', ['Wrong item received', 'Damaged item reported quickly', 'Unopened qualifying product', 'Approved exchange request']],
  ['May be declined', ['Used beauty/hygiene-sensitive items', 'Altered or damaged packaging', 'Late request outside policy window', 'Products without order reference']],
  ['Helpful evidence', ['Order number', 'Clear product photos', 'Delivery date', 'Reason for return or exchange']]
];

export function ReturnsPolicyPage({ navigate }) {
  const { requestReturn, settings, currentUser } = useStore();
  const [form, setForm] = useState({ orderId: '', customer: currentUser?.name || '', email: currentUser?.email || '', reason: 'Wrong item received', refundAmount: '', notes: '' });
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');

  function update(field, value) { setForm((current) => ({ ...current, [field]: value })); }
  async function submit(e) {
    e.preventDefault();
    if (!form.orderId || !form.email || !form.reason) {
      setMessage('Please enter your order number, the email used at checkout and the return reason.');
      return;
    }
    setSending(true);
    const result = await requestReturn({ ...form, orderId: form.orderId.trim().toUpperCase(), details: form.notes, refundAmount: Number(form.refundAmount || 0) });
    setSending(false);
    if (!result.ok) { setMessage(result.message); return; }
    setMessage(`Your return request for ${form.orderId.trim().toUpperCase()} is in. We will contact you about it by email.`);
    setForm({ orderId: '', customer: currentUser?.name || '', email: currentUser?.email || '', reason: 'Wrong item received', refundAmount: '', notes: '' });
  }

  return (
    <>
      <PageHero eyebrow="Returns" title="Returns and exchanges">
        Check what can come back, send a return request and follow it until it is settled.
      </PageHero>

      <section className="pb-16">
        <div className="container-lux tw-grid gap-5 md:grid-cols-4">
          {steps.map(([num, title, body], i) => (
            <Reveal key={num} delay={i * 70}>
              <Card className="p-6 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent font-black text-ink">{num}</div>
                <h3 className="mt-5 font-display text-xl font-normal">{title}</h3>
                <p className="mt-3 leading-7 text-muted">{body}</p>
              </Card>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="pb-16">
        <div className="container-lux tw-grid gap-8 lg:grid-cols-[1fr_.9fr]">
          <Card className="p-7">
            <p className="section-eyebrow">Request Form</p>
            <h2 className="heading-md mt-3">Start a return request.</h2>
            <form onSubmit={submit} className="mt-6 tw-grid gap-4">
              <div className="tw-grid gap-4 md:grid-cols-2">
                <Field label="Order number" value={form.orderId} onChange={(e) => update('orderId', e.target.value)} placeholder="GH-7K4M9QXA" />
                <Field label="Name used at checkout" value={form.customer} onChange={(e) => update('customer', e.target.value)} autoComplete="name" />
              </div>
              <Field label="Email used at checkout" type="email" required value={form.email} onChange={(e) => update('email', e.target.value)} autoComplete="email" />
              <div className="tw-grid gap-4 md:grid-cols-2">
                <SelectField label="Return reason" value={form.reason} onChange={(e) => update('reason', e.target.value)}>
                  <option>Wrong item received</option>
                  <option>Damaged item</option>
                  <option>Exchange request</option>
                  <option>Changed mind</option>
                  <option>Other</option>
                </SelectField>
                <Field label={`Requested amount (${settings.currency})`} type="number" value={form.refundAmount} onChange={(e) => update('refundAmount', e.target.value)} placeholder="0.00" />
              </div>
              <Field label="Notes" as="textarea" rows="5" value={form.notes} onChange={(e) => update('notes', e.target.value)} placeholder="Tell us what happened and what resolution you prefer." />
              {message && <div role="status" className="rounded-2xl border border-line/20 bg-accent/15 p-4">{message}</div>}
              <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={sending}>{sending ? 'Sending…' : 'Submit Return Request'}</Button>
                <Button type="button" variant="outline" onClick={() => navigate('tracking')}>Track Order</Button>
              </div>
            </form>
          </Card>

          <div className="space-y-5">
            {policyBlocks.map(([title, items]) => (
              <Card key={title} className="p-6">
                <h3 className="font-display text-2xl font-normal text-gold">{title}</h3>
                <ul className="mt-4 space-y-3">
                  {items.map((item) => <li key={item} className="flex gap-3 text-fg/80"><span className="text-gold">•</span><span>{item}</span></li>)}
                </ul>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="pb-20">
        <div className="container-lux">
          <Card className="tw-grid gap-8 overflow-hidden p-8 md:grid-cols-[1fr_auto] md:items-center">
            <div>
              <p className="section-eyebrow">Already submitted a request?</p>
              <h2 className="heading-md mt-3">Check your return status any time.</h2>
              <p className="mt-4 max-w-2xl leading-8 text-muted">Your order number is all you need to follow a return from submission to refund or exchange.</p>
            </div>
            <Button onClick={() => navigate('tracking')}>Track Your Order</Button>
          </Card>
        </div>
      </section>
    </>
  );
}
