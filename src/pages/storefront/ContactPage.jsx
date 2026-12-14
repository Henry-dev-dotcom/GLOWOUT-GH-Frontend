import { useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { contactApi } from '../../services';
import { isValidGhanaPhone } from '../../utils/helpers';
import { Card, Field, PageHero, Reveal, SelectField, Button } from '../../components/Common';

export function ContactPage() {
  const { settings } = useStore();
  const [form, setForm] = useState({ name: '', email: '', phone: '', type: 'Product enquiry', subject: '', message: '' });
  const [status, setStatus] = useState({ state: 'idle', text: '' });
  function update(key, value) { setForm((current) => ({ ...current, [key]: value })); }
  async function submit(e) {
    e.preventDefault();
    if (form.phone && !isValidGhanaPhone(form.phone)) return setStatus({ state: 'error', text: 'Please enter a valid Ghana phone number, e.g. 024 000 0000.' });
    setStatus({ state: 'sending', text: 'Sending your message...' });
    try {
      await contactApi.submit(form);
      setStatus({ state: 'sent', text: `Message received. For an urgent response, reach us on WhatsApp at ${settings.whatsapp}.` });
      setForm({ name: '', email: '', phone: '', type: 'Product enquiry', subject: '', message: '' });
    } catch (error) {
      setStatus({ state: 'error', text: error?.message || `Sorry, we could not send your message. Please try again or WhatsApp us at ${settings.whatsapp}.` });
    }
  }
  return (
    <>
      <PageHero eyebrow="Contact" title="Ask about a product, an order or a return">Send the form and we reply by email or WhatsApp.</PageHero>
      <section className="pb-16">
        <div className="container-lux tw-grid gap-8 lg:grid-cols-[.85fr_1.15fr]">
          <div className="tw-grid gap-5">
            <Reveal><Card className="p-6"><h3 className="font-display text-2xl font-normal text-gold">Contact Details</h3><div className="mt-5 space-y-3 text-fg/80"><p><strong className="text-fg">Email:</strong> {settings.email}</p><p><strong className="text-fg">Phone:</strong> {settings.phone}</p><p><strong className="text-fg">WhatsApp:</strong> {settings.whatsapp}</p><p><strong className="text-fg">Location:</strong> {settings.address}</p></div></Card></Reveal>
            <Reveal delay={80}><Card className="p-6"><h3 className="font-display text-2xl font-normal text-gold">Support Hours</h3><p className="mt-3 leading-7 text-muted">Monday to Saturday, 9:00am - 6:00pm. Delivery and order updates are handled during working hours.</p></Card></Reveal>
            <Reveal delay={160}><Card className="p-6"><h3 className="font-display text-2xl font-normal text-gold">Quick Help</h3><div className="mt-4 tw-grid gap-3 text-sm text-fg/80"><p>• Product recommendation and availability</p><p>• Delivery fee and order tracking</p><p>• Returns, exchanges and damaged items</p><p>• Wholesale or partnership requests</p></div></Card></Reveal>
          </div>
          <Reveal delay={120}>
            <Card className="p-7">
              <h3 className="font-display text-3xl font-normal">Send a message</h3>
              <p className="mt-2 text-sm leading-6 text-muted">Send us your enquiry and the team will follow up during support hours. For urgent order questions, WhatsApp or phone is fastest.</p>
              <form onSubmit={submit} className="mt-6 space-y-4">
                <div className="tw-grid gap-4 sm:grid-cols-2"><Field label="Full Name" required value={form.name} onChange={(e) => update('name', e.target.value)} /><Field label="Email" required type="email" value={form.email} onChange={(e) => update('email', e.target.value)} /></div>
                <div className="tw-grid gap-4 sm:grid-cols-2"><Field label="Phone" value={form.phone} onChange={(e) => update('phone', e.target.value)} /><SelectField label="Enquiry Type" value={form.type} onChange={(e) => update('type', e.target.value)}><option>Product enquiry</option><option>Order support</option><option>Delivery question</option><option>Returns and exchange</option><option>Wholesale / partnership</option></SelectField></div>
                <Field label="Subject" required value={form.subject} onChange={(e) => update('subject', e.target.value)} />
                <Field label="Message" as="textarea" required rows="6" value={form.message} onChange={(e) => update('message', e.target.value)} />
                {status.state !== 'idle' && <p className={`rounded-xl p-3 text-sm ${status.state === 'error' ? 'bg-rose/10 text-rose-light' : status.state === 'sent' ? 'bg-emerald-400/10 text-emerald-800' : 'bg-surface-2 text-fg/80'}`}>{status.text}</p>}
                <Button type="submit" className="w-full" disabled={status.state === 'sending'}>{status.state === 'sending' ? 'Sending...' : 'Send Message'}</Button>
              </form>
            </Card>
          </Reveal>
        </div>
      </section>
    </>
  );
}
