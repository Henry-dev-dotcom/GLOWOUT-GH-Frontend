import { useMemo, useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { contactApi } from '../../services';
import { Button, Card, Field, Link, PageHero, ProductImage, SelectField } from '../../components/Common';
import { money, safeNumber } from '../../utils/helpers';

// Ratings come from the catalogue (each product's rating and review count, kept in the admin).
// A new review is sent to the shop through the contact endpoint, so the team reads it before
// it is added to the product's figures; nothing here is shown as a customer quote.

function Stars({ rating }) {
  const full = Math.round(safeNumber(rating));
  return <span className="text-gold" aria-label={`${safeNumber(rating).toFixed(1)} out of 5`}>{'★★★★★'.slice(0, full)}<span className="text-muted">{'★★★★★'.slice(full)}</span></span>;
}

const blank = (product = '') => ({ name: '', email: '', product, rating: '5', title: '', text: '' });

export function ReviewsPage({ navigate }) {
  const { products, settings } = useStore();
  const rated = useMemo(() => products.filter((p) => safeNumber(p.reviews) > 0).sort((a, b) => safeNumber(b.rating) - safeNumber(a.rating)), [products]);
  const total = rated.reduce((sum, p) => sum + safeNumber(p.reviews), 0);
  const avg = total ? rated.reduce((sum, p) => sum + safeNumber(p.rating) * safeNumber(p.reviews), 0) / total : 0;

  const [form, setForm] = useState(blank(products[0]?.name));
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState({ state: 'idle', text: '' });
  const update = (field, value) => { setForm((current) => ({ ...current, [field]: value })); setErrors((e) => ({ ...e, [field]: '' })); };

  async function submit(e) {
    e.preventDefault();
    const next = {};
    if (!form.name.trim()) next.name = 'Enter your name.';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) next.email = 'Enter the email you ordered with.';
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
      setStatus({ state: 'sent', text: 'Thank you. Your review reached the shop and is added once we match it to your order.' });
      setForm(blank(form.product));
    } catch (error) {
      setStatus({ state: 'error', text: error?.message || `We could not send your review. Try again, or send it on WhatsApp to ${settings.whatsapp}.` });
    }
  }

  return (
    <>
      <PageHero eyebrow="Reviews" title="Customer reviews of our wigs, perfume and skincare">
        {total ? `${avg.toFixed(1)} out of 5 from ${total} reviews across ${rated.length} products.` : 'Ratings by product, from customers who bought from us.'}
      </PageHero>

      <section className="pb-16">
        <div className="container-lux tw-grid gap-8 lg:grid-cols-[1fr_380px]">
          <div>
            <h2 className="heading-md">Ratings by product</h2>
            <ul className="mt-6 divide-y divide-line/15 border-y border-line/15">
              {rated.map((product) => (
                <li key={product.id} className="tw-grid grid-cols-[72px_1fr] items-center gap-4 py-4 sm:grid-cols-[88px_1fr_auto]">
                  <ProductImage product={product} className="h-[88px] w-[72px] sm:w-[88px]" />
                  <div className="min-w-0">
                    <p className="text-sm text-muted">{product.brand}</p>
                    <Link to="product" params={{ product: product.slug || product.id }} navigate={navigate} className="inline-flex min-h-[44px] items-center text-lg">{product.name}</Link>
                    <p className="text-sm text-muted">{money(product.price, settings.currency)}</p>
                  </div>
                  <div className="col-span-2 flex items-center gap-3 sm:col-span-1 sm:block sm:text-right">
                    <div className="text-lg"><Stars rating={product.rating} /></div>
                    <p className="text-sm text-muted">{safeNumber(product.rating).toFixed(1)} from {product.reviews} reviews</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <Card className="h-fit p-6 lg:sticky lg:top-24">
            <h2 className="heading-md">Review a product</h2>
            <p className="mt-2 text-sm leading-6 text-muted">Bought from us? Tell us how it went. We match each review to its order before it counts.</p>
            <form onSubmit={submit} noValidate className="mt-5 space-y-4">
              <Field label="Name" value={form.name} onChange={(e) => update('name', e.target.value)} error={errors.name} autoComplete="name" />
              <Field label="Email" type="email" value={form.email} onChange={(e) => update('email', e.target.value)} error={errors.email} autoComplete="email" />
              <SelectField label="Product" value={form.product} onChange={(e) => update('product', e.target.value)}>
                {products.map((product) => <option key={product.id}>{product.name}</option>)}
              </SelectField>
              <SelectField label="Rating" value={form.rating} onChange={(e) => update('rating', e.target.value)}>
                {[5, 4, 3, 2, 1].map((score) => <option key={score} value={score}>{score} star{score === 1 ? '' : 's'}</option>)}
              </SelectField>
              <Field label="Headline (optional)" value={form.title} onChange={(e) => update('title', e.target.value)} />
              <Field label="Your review" as="textarea" rows="4" value={form.text} onChange={(e) => update('text', e.target.value)} error={errors.text} />
              {status.state !== 'idle' && <p role="status" className={`rounded-xl p-3 text-sm ${status.state === 'error' ? 'status-stop' : status.state === 'sent' ? 'status-ok' : 'status-info'}`}>{status.text}</p>}
              <Button type="submit" className="w-full" disabled={status.state === 'sending'}>{status.state === 'sending' ? 'Sending...' : 'Send review'}</Button>
            </form>
          </Card>
        </div>
      </section>
    </>
  );
}
