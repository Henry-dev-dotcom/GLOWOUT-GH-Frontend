import { useEffect, useState } from 'react';
import { Button, Card, Field } from '../../components/Common';
import { useStore } from '../../context/StoreContext';
import { isValidGhanaPhone, safeNumber } from '../../utils/helpers';
import { AdminShell } from './_AdminShared.jsx';

// Store settings, grouped the way the storefront uses them. Saving writes locally at once and
// syncs to the backend (PATCH /settings) in the background, as before.
const GROUPS = [
  ['Store', 'Shown in the header, the footer and every page title.', [
    ['storeName', 'Store name'],
    ['tagline', 'Tagline'],
    ['address', 'Area shown on the site', { hint: 'District and city only, e.g. East Legon, Accra.' }]
  ]],
  ['Contact', 'Used by the contact page, the footer and every WhatsApp order button.', [
    ['email', 'Email', { type: 'email' }],
    ['phone', 'Phone', { type: 'tel' }],
    ['whatsapp', 'WhatsApp number', { type: 'tel', hint: 'With the country code, e.g. +233 54 000 0000. Leave empty to hide the WhatsApp buttons.' }]
  ]],
  ['Prices and delivery', 'The checkout, the cart and the delivery lists read these.', [
    ['currency', 'Currency symbol'],
    ['taxRate', 'Tax rate (%)', { type: 'number', num: true }],
    ['deliveryFee', 'Standard delivery fee', { type: 'number', num: true }],
    ['expressDeliveryFee', 'Express delivery fee', { type: 'number', num: true }],
    ['freeDeliveryThreshold', 'Free delivery over', { type: 'number', num: true, hint: 'Set 0 to turn free delivery off.' }],
    ['lowStockThreshold', 'Show "only a few left" at', { type: 'number', num: true }]
  ]],
  ['Social links', 'Full addresses. Each one shows in the footer once it is filled in.', [
    ['instagram', 'Instagram', { type: 'url' }],
    ['tiktok', 'TikTok', { type: 'url' }],
    ['facebook', 'Facebook', { type: 'url' }]
  ]]
];

export function SettingsPage({ view, navigate }) {
  const { settings, setSettings } = useStore();
  const [draft, setDraft] = useState(settings);
  const [errors, setErrors] = useState({});
  const [saved, setSaved] = useState(false);
  useEffect(() => { setDraft(settings); }, [settings]);

  const dirty = JSON.stringify(draft) !== JSON.stringify(settings);
  function update(key, value) { setDraft((d) => ({ ...d, [key]: value })); setErrors((e) => ({ ...e, [key]: '' })); setSaved(false); }

  function save(e) {
    e.preventDefault();
    const next = {};
    if (!String(draft.storeName || '').trim()) next.storeName = 'The store needs a name.';
    if (draft.email && !/^\S+@\S+\.\S+$/.test(draft.email)) next.email = 'This does not look like an email address.';
    if (draft.whatsapp && !isValidGhanaPhone(draft.whatsapp) && !/^\+\d[\d\s]{7,}$/.test(draft.whatsapp)) next.whatsapp = 'Enter the number with its country code.';
    for (const key of ['instagram', 'tiktok', 'facebook']) if (draft[key] && !/^https?:\/\//.test(draft[key])) next[key] = 'Start the link with https://';
    if (draft.announcementActive && !String(draft.announcement || '').trim()) next.announcement = 'Write the message, or turn the banner off.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setSettings(draft);
    setSaved(true);
  }

  return (
    <AdminShell view={view} navigate={navigate} title="Store Settings">
      <form onSubmit={save} noValidate className="max-w-4xl space-y-6">
        <Card className="p-6">
          <h2 className="text-xl">Announcement banner</h2>
          <p className="mt-1 text-sm text-muted">One line across the top of every shop page, for a sale, a delivery cut-off or a holiday closure.</p>
          <div className="mt-5 space-y-4">
            <Field label="Message" value={draft.announcement || ''} maxLength={140} onChange={(e) => update('announcement', e.target.value)} error={errors.announcement} placeholder="Free delivery in Accra this weekend" />
            <label className="inline-flex min-h-[44px] items-center gap-3 text-sm">
              <input type="checkbox" className="h-5 w-5 accent-[rgb(var(--tw-gold))]" checked={Boolean(draft.announcementActive)} onChange={(e) => update('announcementActive', e.target.checked)} />
              Show the banner on the shop
            </label>
          </div>
        </Card>

        {GROUPS.map(([title, note, fields]) => (
          <Card key={title} className="p-6">
            <h2 className="text-xl">{title}</h2>
            <p className="mt-1 text-sm text-muted">{note}</p>
            <div className="mt-5 tw-grid gap-4 md:grid-cols-2">
              {fields.map(([key, label, opt = {}]) => (
                <div key={key}>
                  <Field label={label} type={opt.type || 'text'} value={draft[key] ?? ''} error={errors[key]}
                    onChange={(e) => update(key, opt.num ? safeNumber(e.target.value) : e.target.value)} />
                  {opt.hint && <p className="mt-1.5 text-xs text-muted">{opt.hint}</p>}
                </div>
              ))}
            </div>
          </Card>
        ))}

        <div className="sticky bottom-4 flex flex-wrap items-center gap-4 rounded-2xl border border-line/20 bg-surface-1 p-4">
          <Button type="submit" disabled={!dirty}>Save settings</Button>
          <Button type="button" variant="ghost" disabled={!dirty} onClick={() => { setDraft(settings); setErrors({}); }}>Discard changes</Button>
          <p className="text-sm text-muted" role="status">{saved && !dirty ? 'Saved. The shop shows the new settings now.' : dirty ? 'You have unsaved changes.' : ''}</p>
        </div>
      </form>
    </AdminShell>
  );
}
