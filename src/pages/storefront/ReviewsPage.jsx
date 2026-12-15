import { useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { contactApi } from '../../services';
import { Button, Card, Field, PageHero, SelectField } from '../../components/Common';

// A review is sent to the shop's inbox through the contact endpoint. The shop shows no star
// ratings or review counts: nothing here is published as a customer quote.

const blank = (product = '') => ({ name: '', email: '', product, rating: '5', title: '', text: '' });

export function ReviewsPage({ navigate }) {
  const { products, settings } = useStore();

  const [form, setForm] = useState(blank(products[0]?.name));
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState({ state: 'idle', text: '' });
  const update = (field, value) => { setForm((current) => ({ ...current, [field]: value })); setErrors((e) => ({ ...e, [field]: '' })); };

  async function submit(e) {
    e.preventDefault();
    const next = {};
    if (!form.name.trim()) next.name = 'Enter your name.';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) next.email = 'Enter the email you ordered with.';
    if (!form.product.trim()) next.product = 'Name the product you bought.';
    if (!form.text.trim()) next.text = 'Write a line or two about the product.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setStatus({ state: 'sending', text: 'Sending your review...' });
    try {
      await contactApi.submit({
        name: form.name, email: form.email, phone: '', type: 'Product enquiry',
        subject: `Review: ${form.product} (${form.rating} of 5)`,
        message: `${form.title ? form.title + '\n\n' : ''}${form.text}`
      });
      setStatus({ state: 'sent', text: 'Thank you. Your review reached the shop, and we read every one.' });
      setForm(blank(form.product));
    } catch (error) {
      setStatus({ state: 'error', text: error?.message || `We could not send your review. Try again, or send it on WhatsApp to ${settings.whatsapp}.` });
    }
  }

  return (
    <>
      <PageHero eyebrow="Reviews" title="Review a wig, perfume or skincare product you bought">
        Tell us how it went. Your review goes straight to the shop, and it helps us choose what to stock.
      </PageHero>

      <section className="pb-16">
        <div className="container-lux max-w-2xl">
          <Card className="p-6">
            <h2 className="heading-md">Your review</h2>
            <form onSubmit={submit} noValidate className="mt-5 space-y-4">
              <div className="tw-grid gap-4 sm:grid-cols-2">
                <Field label="Name" value={form.name} onChange={(e) => update('name', e.target.value)} error={errors.name} autoComplete="name" />
                <Field label="Email" type="email" value={form.email} onChange={(e) => update('email', e.target.value)} error={errors.email} autoComplete="email" />
              </div>
              <div className="tw-grid gap-4 sm:grid-cols-2">
                {products.length ? (
                  <SelectField label="Product" value={form.product} onChange={(e) => update('product', e.target.value)}>
                    {products.map((product) => <option key={product.id}>{product.name}</option>)}
                  </SelectField>
                ) : (
                  <Field label="Product" value={form.product} onChange={(e) => update('product', e.target.value)} error={errors.product} />
                )}
                <SelectField label="Your rating" value={form.rating} onChange={(e) => update('rating', e.target.value)}>
                  {[5, 4, 3, 2, 1].map((score) => <option key={score} value={score}>{score} star{score === 1 ? '' : 's'}</option>)}
                </SelectField>
              </div>
              <Field label="Headline (optional)" value={form.title} onChange={(e) => update('title', e.target.value)} />
              <Field label="Your review" as="textarea" rows="5" value={form.text} onChange={(e) => update('text', e.target.value)} error={errors.text} />
              {status.state !== 'idle' && <p role="status" className={`rounded-xl p-3 text-sm ${status.state === 'error' ? 'status-stop' : status.state === 'sent' ? 'status-ok' : 'status-info'}`}>{status.text}</p>}
              <Button type="submit" className="w-full sm:w-auto" disabled={status.state === 'sending'}>{status.state === 'sending' ? 'Sending...' : 'Send review'}</Button>
            </form>
          </Card>
        </div>
      </section>
    </>
  );
}
