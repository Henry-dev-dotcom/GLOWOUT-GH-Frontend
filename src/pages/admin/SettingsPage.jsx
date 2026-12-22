import { useEffect, useState } from 'react';
import { Button, Card, Field } from '../../components/Common';
import { ShopAlerts } from '../../components/Alerts';
import { useStore } from '../../context/StoreContext';
import { isValidGhanaPhone, safeNumber } from '../../utils/helpers';
import { AdminShell } from './_AdminShared.jsx';
import { GHANA_REGIONS } from '../../utils/delivery';

// Delivery fee by region. A blank fee uses the store-wide fee above; each region can also turn
// express delivery and the free-delivery offer off (far regions often cost more than the offer covers).
function RegionFees({ draft, setRegion, currency }) {
  const fees = draft.regionFees || {};
  const custom = GHANA_REGIONS.filter((r) => fees[r]).length;
  return (
    <Card className="p-6">
      <h2 className="text-xl">Delivery fee by region</h2>
      <p className="mt-1 text-sm text-muted">The buyer picks their region at checkout and pays that region's fee. Leave a fee blank to use the standard ({currency}{safeNumber(draft.deliveryFee)}) or express ({currency}{safeNumber(draft.expressDeliveryFee)}) fee above. {custom ? `${custom} of 16 regions have their own fees.` : 'Every region uses the fees above for now.'}</p>
      <div className="mt-5 hidden grid-cols-[1.3fr_1fr_1fr_auto_auto] items-center gap-3 border-b border-line/15 pb-2 text-xs font-bold uppercase tracking-[.12em] text-muted md:grid">
        <span>Region</span><span>Standard ({currency})</span><span>Express ({currency})</span><span className="col-span-2">Offered here</span>
      </div>
      <div className="divide-y divide-line/10">
        {GHANA_REGIONS.map((region) => {
          const row = fees[region] || {};
          return (
            <div key={region} className="tw-grid grid-cols-2 items-center gap-3 py-3 md:grid-cols-[1.3fr_1fr_1fr_auto_auto]">
              <p className="col-span-2 font-bold md:col-span-1">{region}</p>
              <label className="block"><span className="mb-1 block text-xs text-muted md:sr-only">Standard fee</span>
                <input className="field" type="number" min="0" step="0.5" inputMode="decimal" aria-label={`Standard delivery fee for ${region}`} placeholder={`Default ${safeNumber(draft.deliveryFee)}`} value={row.standard ?? ''} onChange={(e) => setRegion(region, 'standard', e.target.value)} />
              </label>
              <label className="block"><span className="mb-1 block text-xs text-muted md:sr-only">Express fee</span>
                <input className="field" type="number" min="0" step="0.5" inputMode="decimal" aria-label={`Express delivery fee for ${region}`} placeholder={row.expressOff ? 'Not offered' : `Default ${safeNumber(draft.expressDeliveryFee)}`} disabled={row.expressOff} value={row.expressOff ? '' : row.express ?? ''} onChange={(e) => setRegion(region, 'express', e.target.value)} />
              </label>
              <label className="inline-flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" checked={!row.expressOff} onChange={(e) => setRegion(region, 'expressOff', !e.target.checked)} aria-label={`Offer express delivery in ${region}`} /><span>Express</span></label>
              <label className="inline-flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" checked={!row.noFreeDelivery} onChange={(e) => setRegion(region, 'noFreeDelivery', !e.target.checked)} aria-label={`Free delivery offer applies in ${region}`} /><span>Free offer</span></label>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

// Store settings, grouped the way the storefront uses them. Saving writes locally at once and
// syncs to the backend (PATCH /settings) in the background, as before.
const GROUPS = [
  ['Store', 'Shown in the header, the footer and every page title.', [
    ['storeName', 'Store name'],
    ['tagline', 'Tagline'],
    ['address', 'Where the business is based', { hint: 'Shown on the contact page. A city or "Ghana" is enough; delivery covers every region.' }]
  ]],
  ['Contact', 'Used by the contact page, the footer and every WhatsApp order button.', [
    ['email', 'Email', { type: 'email' }],
    ['phone', 'Phone', { type: 'tel' }],
    ['whatsapp', 'WhatsApp number', { type: 'tel', hint: 'With the country code, e.g. +233 54 000 0000. Leave empty to hide the WhatsApp buttons.' }]
  ]],
  ['Prices and delivery', 'The checkout, the cart and the delivery lists read these.', [
    ['currency', 'Currency symbol'],
    ['taxRate', 'Tax rate (%)', { type: 'number', num: true }],
    ['deliveryFee', 'Standard delivery fee', { type: 'number', num: true, hint: 'Charged in every region without its own fee below.' }],
    ['expressDeliveryFee', 'Express delivery fee', { type: 'number', num: true, hint: 'The same, for express delivery.' }],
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

  // one region's field; a row with nothing left in it is dropped, so that region goes back to the defaults
  function setRegion(region, key, value) {
    setDraft((d) => {
      const all = { ...(d.regionFees || {}) };
      const row = { ...(all[region] || {}), [key]: value };
      if (key === 'expressOff' && value) row.express = '';
      const empty = (v) => v === '' || v === undefined || v === null;
      if (empty(row.standard) && empty(row.express) && !row.expressOff && !row.noFreeDelivery) delete all[region]; else all[region] = row;
      return { ...d, regionFees: all };
    });
    setErrors((e) => ({ ...e, regionFees: '' }));
    setSaved(false);
  }

  function save(e) {
    e.preventDefault();
    const next = {};
    if (!String(draft.storeName || '').trim()) next.storeName = 'The store needs a name.';
    if (draft.email && !/^\S+@\S+\.\S+$/.test(draft.email)) next.email = 'This does not look like an email address.';
    if (draft.whatsapp && !isValidGhanaPhone(draft.whatsapp) && !/^\+\d[\d\s]{7,}$/.test(draft.whatsapp)) next.whatsapp = 'Enter the number with its country code.';
    for (const key of ['instagram', 'tiktok', 'facebook']) if (draft[key] && !/^https?:\/\//.test(draft[key])) next[key] = 'Start the link with https://';
    if (draft.announcementActive && !String(draft.announcement || '').trim()) next.announcement = 'Write the message, or turn the banner off.';
    const badRegion = Object.entries(draft.regionFees || {}).find(([, r]) => ['standard', 'express'].some((k) => r[k] !== '' && r[k] !== null && r[k] !== undefined && !(Number(r[k]) >= 0)));
    if (badRegion) next.regionFees = `Check the fees for ${badRegion[0]}: use a number, 0 or more.`;
    setErrors(next);
    if (Object.keys(next).length) return;
    setSettings(draft);
    setSaved(true);
  }

  return (
    <AdminShell view={view} navigate={navigate} title="Settings" lead="Shop details, payments, delivery fees by region and stock alerts.">
      <ShopAlerts className="mb-6 max-w-4xl" />
      <form onSubmit={save} noValidate className="max-w-4xl space-y-6">
        <Card className="p-6">
          <h2 className="text-xl">Announcement banner</h2>
          <p className="mt-1 text-sm text-muted">One line across the top of every shop page, for a sale, a delivery cut-off or a holiday closure.</p>
          <div className="mt-5 space-y-4">
            <Field label="Message" value={draft.announcement || ''} maxLength={140} onChange={(e) => update('announcement', e.target.value)} error={errors.announcement} placeholder="Free delivery nationwide on orders over GH₵800 this weekend" />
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

        <RegionFees draft={draft} setRegion={setRegion} currency={draft.currency || 'GH₵'} />
        {errors.regionFees && <p className="text-sm font-semibold text-rose-light" role="alert">{errors.regionFees}</p>}

        <div className="sticky bottom-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl border border-line/20 bg-surface-1 p-3 sm:bottom-4 sm:p-4">
          <Button type="submit" disabled={!dirty}>Save settings</Button>
          {dirty && <Button type="button" variant="ghost" onClick={() => { setDraft(settings); setErrors({}); }}>Discard</Button>}
          <p className="w-full text-xs text-muted sm:w-auto sm:text-sm" role="status">{saved && !dirty ? 'Saved. The shop shows the new settings now.' : dirty ? 'Unsaved changes.' : ''}</p>
        </div>
      </form>
    </AdminShell>
  );
}
