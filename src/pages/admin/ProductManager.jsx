import { useEffect, useMemo, useRef, useState } from 'react';
import { Badge, Button, Card, Field, SelectField } from '../../components/Common';
import { useStore } from '../../context/StoreContext';
import { uploadApi } from '../../services';
import { downloadFile, money, safeNumber } from '../../utils/helpers';
import { AdminIcon } from '../../components/AdminIcon';
import { Action, AdminShell, Modal, Toolbar } from './_AdminShared.jsx';
import { askConfirm, tell } from '../../components/ConfirmSheet';

const MAX_MB = 5;

// The upload endpoint's answer, whichever shape the backend sends it in
function uploadedUrl(res) {
  return res?.url || res?.secure_url || res?.imageUrl || res?.data?.url || res?.data?.secure_url || res?.image?.url || res?.upload?.url || '';
}

function ImagesField({ images, onChange }) {
  const input = useRef(null);
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState('');

  async function upload(files) {
    setError('');
    const list = [...files];
    const tooBig = list.filter((f) => f.size > MAX_MB * 1024 * 1024);
    if (tooBig.length) setError(`${tooBig.map((f) => f.name).join(', ')} is over ${MAX_MB} MB and was skipped.`);
    const ok = list.filter((f) => f.size <= MAX_MB * 1024 * 1024 && f.type.startsWith('image/'));
    setBusy(ok.length);
    const added = [];
    for (const file of ok) {
      try {
        const url = uploadedUrl(await uploadApi.image(file));
        if (!url) throw new Error('The server did not return an address for the photo.');
        added.push(url);
      } catch (err) {
        setError(`${file.name} did not upload: ${err?.message || 'the server is unreachable'}. Paste a photo link instead, or try again.`);
      }
      setBusy((n) => n - 1);
    }
    if (added.length) onChange([...images, ...added]);
    if (input.current) input.current.value = '';
  }

  function addLink() {
    const url = link.trim();
    if (!/^https?:\/\//.test(url)) { setError('A photo link starts with https://'); return; }
    onChange([...images, url]); setLink(''); setError('');
  }

  return (
    <div>
      <span className="label">Photos</span>
      {!!images.length && (
        <ul className="mb-3 tw-grid grid-cols-4 gap-2">
          {images.map((src, i) => (
            <li key={src + i} className="relative aspect-square overflow-hidden rounded-xl bg-surface-2">
              <img src={src} alt="" className="img-cover" />
              {i === 0 && <span className="absolute bottom-1 left-1 rounded-md bg-surface-0/90 px-1.5 text-[11px]">Main</span>}
              <div className="absolute right-1 top-1 flex gap-1">
                {i > 0 && <button type="button" onClick={() => onChange([src, ...images.filter((_, j) => j !== i)])} className="grid h-7 w-7 place-items-center rounded-md bg-surface-0/90" aria-label={`Make photo ${i + 1} the main photo`}><span aria-hidden="true" className="text-[13px]">★</span></button>}
                <button type="button" onClick={() => onChange(images.filter((_, j) => j !== i))} className="grid h-7 w-7 place-items-center rounded-md bg-surface-0/90" aria-label={`Remove photo ${i + 1}`}><AdminIcon name="x" size={14} /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); upload(e.dataTransfer.files); }}
        className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-line/30 p-4 text-center text-sm text-muted"
      >
        <AdminIcon name="plus" size={20} />
        <p>Drop photos here, or</p>
        <label className="btn btn--secondary cursor-pointer">
          {busy ? `Uploading ${busy}...` : 'Choose photos'}
          <input ref={input} type="file" accept="image/*" multiple className="sr-only" onChange={(e) => upload(e.target.files)} disabled={busy > 0} />
        </label>
        <p className="text-xs">JPG, PNG or WebP, up to {MAX_MB} MB each. The first photo is the one the shop shows.</p>
      </div>
      <div className="mt-3 flex gap-2">
        <input className="field" type="url" placeholder="Or paste a photo link" value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addLink(); } }} aria-label="Photo link" />
        <Button variant="outline" onClick={addLink} disabled={!link.trim()}>Add</Button>
      </div>
      {error && <p className="mt-2 text-sm text-rose-light" role="alert">{error}</p>}
    </div>
  );
}

export function ProductManager({ view, navigate, params = {} }) {
  const { products, categories, upsertProduct, setAvailability, deleteProduct, duplicateProduct, settings } = useStore();
  const empty = { name: '', brand: '', category: categories[0]?.slug || 'perfumes', price: 0, wasPrice: 0, stock: 1, available: true, featured: false, badge: '', sku: '', description: '', images: [] };
  const [draft, setDraft] = useState(empty);
  const [editing, setEditing] = useState(false);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [selected, setSelected] = useState([]);
  const [sort, setSort] = useState('newest');

  // "Add a product" from the overview opens the form straight away
  useEffect(() => { if (params.new) openNew(); }, [params.new]);

  const filtered = useMemo(() => {
    let list = [...products];
    if (category === 'low') list = list.filter((p) => safeNumber(p.stock) <= low);
    else if (category === 'hidden') list = list.filter((p) => !p.available);
    else if (category !== 'all') list = list.filter((p) => p.category === category);
    if (query) { const q = query.toLowerCase(); list = list.filter((p) => `${p.name} ${p.brand} ${p.sku} ${p.description}`.toLowerCase().includes(q)); }
    if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === 'price') list.sort((a, b) => b.price - a.price);
    if (sort === 'stock') list.sort((a, b) => a.stock - b.stock);
    if (sort === 'newest') list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return list;
  }, [products, query, category, sort]);

  function update(key, value) { setDraft((d) => ({ ...d, [key]: value })); setErrors((e) => ({ ...e, [key]: '' })); }
  function openNew() { setDraft(empty); setErrors({}); setNotice(''); setEditing(true); }
  function edit(product) {
    setDraft({ ...empty, ...product, images: product.images?.length ? product.images : (product.image ? [product.image] : []) });
    setErrors({}); setNotice(''); setEditing(true);
  }
  function close() { setEditing(false); setErrors({}); }

  function save(e) {
    e?.preventDefault();
    const next = {};
    if (!draft.name.trim()) next.name = 'Give the product a name.';
    if (safeNumber(draft.price) <= 0) next.price = 'Set a price above 0.';
    if (safeNumber(draft.wasPrice) > 0 && safeNumber(draft.wasPrice) <= safeNumber(draft.price)) next.wasPrice = 'The old price should be higher than the price.';
    if (safeNumber(draft.stock) < 0) next.stock = 'Stock cannot be below 0.';
    if (!draft.images.length) next.images = 'Add at least one photo.';
    setErrors(next);
    if (Object.keys(next).length) return;
    upsertProduct({ ...draft, name: draft.name.trim() });
    setNotice(`${draft.name.trim()} ${draft.id ? 'saved' : 'added to the shop'}.`);
    setEditing(false);
    setDraft(empty);
  }

  function bulk(action) {
    if (!selected.length) return;
    if (action === 'delete') {
      const ids = selected;
      askConfirm({ title: `Delete ${ids.length} product${ids.length === 1 ? '' : 's'}?`, body: 'This cannot be undone.' })
        .then((ok) => { if (ok) { ids.forEach(deleteProduct); setSelected([]); } });
      return;
    }
    setAvailability(selected, action === 'in');
    setSelected([]);
  }

  function exportProducts() { downloadFile('glowoutgh-products.json', JSON.stringify(products, null, 2)); }
  function importProducts(e) {
    const file = e.target.files?.[0]; if (!file) return;
    file.text().then((text) => {
      try {
        const data = JSON.parse(text);
        if (!Array.isArray(data) || !data.length || !data.every((p) => typeof p?.name === 'string' && p.name.trim() && safeNumber(p.price) > 0)) throw new Error();
        askConfirm({ title: `Restore the ${data.length} products in ${file.name}?`, body: 'Their prices, stock, text and photos go back to what the file says, and missing ones are added. Other products stay as they are.', confirmLabel: 'Restore' })
          .then((ok) => ok && data.forEach((p) => upsertProduct({ ...p, id: products.some((x) => x.id === p.id) ? p.id : '' })));
      } catch { tell({ title: 'That file is not a product backup', body: 'Choose a .json file made with Download a backup.' }); }
    });
    e.target.value = '';
  }

  const low = safeNumber(settings.lowStockThreshold, 5);
  const catName = (slug) => categories.find((c) => c.slug === slug)?.name || slug;
  const setStock = (p, value) => upsertProduct({ ...p, stock: Math.max(0, safeNumber(value)) });
  const toggleSel = (id, on) => setSelected(on ? [...selected, id] : selected.filter((x) => x !== id));
  const thumb = (p, size = 'h-12 w-12') => <div className={`${size} shrink-0 overflow-hidden rounded-lg bg-surface-2`}>{(p.images?.[0] || p.image) && <img src={p.images?.[0] || p.image} alt="" className="img-cover" loading="lazy" />}</div>;
  const stockNote = (p) => p.stock <= 0 ? <span className="text-[13px] text-rose-light">Sold out</span> : p.stock <= low ? <span className="text-[13px] text-gold">Running low</span> : null;

  return (
    <AdminShell view={view} navigate={navigate} title="Products" lead="Add what you sell, change prices and keep stock right. Changes show in the shop within a minute."
      actions={<Button onClick={openNew}><AdminIcon name="plus" size={18} />Add a product</Button>}>
      {notice && <div className="status-ok mb-5 flex items-center gap-3 rounded-xl border p-4 text-[15px]" role="status"><AdminIcon name="circle-check" size={20} /><p className="flex-1">{notice}</p><button onClick={() => setNotice('')} className="min-h-[44px] px-2 underline underline-offset-4">Dismiss</button></div>}

      <Toolbar>
        <Field label="Search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, brand or code" />
        <SelectField label="Show" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="all">All products</option>
          <option value="low">Running low</option>
          <option value="hidden">Hidden from the shop</option>
          {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </SelectField>
        <SelectField label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="newest">Newest</option><option value="name">Name</option><option value="price">Price</option><option value="stock">Lowest stock</option>
        </SelectField>
      </Toolbar>

      {selected.length > 0 && (
        <div className="admin-dark sticky top-16 z-30 mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 lg:top-4">
          <p>{selected.length} selected</p>
          <div className="flex flex-wrap gap-2">
            <Action onClick={() => bulk('in')}>Show in shop</Action>
            <Action onClick={() => bulk('out')}>Hide</Action>
            <Action tone="danger" onClick={() => bulk('delete')}>Delete</Action>
            <Action onClick={() => setSelected([])}>Cancel</Action>
          </div>
        </div>
      )}

      {products.length === 0 ? (
        <Card className="flex flex-col items-center gap-4 p-10 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent/20 text-gold"><AdminIcon name="package" size={26} /></span>
          <div><h2 className="text-xl text-fg">No products yet</h2><p className="mt-1 text-muted">Add a name, a price, the stock you have and one photo. That is all a product needs.</p></div>
          <Button onClick={openNew}><AdminIcon name="plus" size={18} />Add the first product</Button>
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="p-8 text-center text-muted">No products match. <button className="underline underline-offset-4 min-h-[44px]" onClick={() => { setQuery(''); setCategory('all'); }}>Show all products</button></Card>
      ) : (
        <Card className="p-0">
          {/* phones: one card a product, stock changed with - and + */}
          <ul className="divide-y divide-line/10 md:hidden">
            {filtered.map((p) => (
              <li key={p.id} className="p-4">
                <div className="flex gap-3">
                  <input type="checkbox" className="mt-1 h-5 w-5" aria-label={`Select ${p.name}`} checked={selected.includes(p.id)} onChange={(e) => toggleSel(p.id, e.target.checked)} />
                  {thumb(p, 'h-16 w-16')}
                  <div className="min-w-0 flex-1">
                    <p className="text-fg">{p.name}</p>
                    <p className="text-[13px] text-muted">{catName(p.category)} · {money(p.price, settings.currency)}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2"><Badge status={p.available ? 'active' : 'hidden'}>{p.available ? 'Showing' : 'Hidden'}</Badge>{stockNote(p)}</div>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1" role="group" aria-label={`Stock of ${p.name}`}>
                    <button className="h-11 w-11 rounded-lg border border-line/20 text-lg" aria-label="One less" onClick={() => setStock(p, p.stock - 1)}>−</button>
                    <span className="min-w-[3.5rem] text-center tabular-nums">{p.stock} left</span>
                    <button className="h-11 w-11 rounded-lg border border-line/20 text-lg" aria-label="One more" onClick={() => setStock(p, p.stock + 1)}>+</button>
                  </div>
                  <Button variant="outline" onClick={() => edit(p)}>Edit</Button>
                </div>
              </li>
            ))}
          </ul>

          <div className="hidden overflow-x-auto md:block">
            <table className="admin-table">
              <thead>
                <tr>
                  <th className="w-10"><input type="checkbox" aria-label="Select all" checked={selected.length === filtered.length && filtered.length > 0} onChange={(e) => setSelected(e.target.checked ? filtered.map((p) => p.id) : [])} /></th>
                  <th>Product</th><th>Price</th><th>Stock</th><th>Shop</th><th><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.id}>
                    <td><input type="checkbox" aria-label={`Select ${p.name}`} checked={selected.includes(p.id)} onChange={(e) => toggleSel(p.id, e.target.checked)} /></td>
                    <td>
                      <button onClick={() => edit(p)} className="flex items-center gap-3 text-left">
                        {thumb(p)}
                        <span><span className="block text-fg hover:underline underline-offset-4">{p.name}</span><span className="text-[13px] text-muted">{catName(p.category)}{p.sku ? ` · ${p.sku}` : ''}</span></span>
                      </button>
                    </td>
                    <td className="tabular-nums">{money(p.price, settings.currency)}</td>
                    <td>
                      <input type="number" min="0" className="field w-24 py-2" aria-label={`Stock of ${p.name}`} value={p.stock} onChange={(e) => setStock(p, e.target.value)} />
                      <div className="mt-1">{stockNote(p)}</div>
                    </td>
                    <td>
                      <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2">
                        <input type="checkbox" className="h-5 w-5" checked={!!p.available} onChange={(e) => upsertProduct({ ...p, available: e.target.checked })} />
                        <span className="text-[14px]">{p.available ? 'Showing' : 'Hidden'}</span>
                      </label>
                    </td>
                    <td>
                      <div className="flex justify-end gap-2">
                        <Action onClick={() => edit(p)}>Edit</Action>
                        <Action onClick={() => navigate('product', { product: p.slug || p.id })} title="Open in the shop"><AdminIcon name="store" size={16} /><span className="sr-only">View {p.name} in the shop</span></Action>
                        <Action onClick={() => duplicateProduct(p)}>Copy</Action>
                        <Action tone="danger" onClick={() => askConfirm({ title: `Delete ${p.name}?`, body: 'This cannot be undone.' }).then((ok) => ok && deleteProduct(p.id))}>Delete</Action>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <details className="mt-8 text-[15px] text-muted">
        <summary className="inline-flex min-h-[44px] cursor-pointer items-center hover:text-fg">Back up or restore the catalogue</summary>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="outline" onClick={exportProducts}>Download a backup</Button>
          <label className="btn btn--secondary cursor-pointer">Restore from a backup<input type="file" accept="application/json" className="sr-only" onChange={importProducts} /></label>
        </div>
      </details>

      {editing && (
        <Modal title={draft.id ? `Edit ${draft.name || 'product'}` : 'Add a product'} onClose={close}
          footer={<div className="flex flex-wrap items-center justify-end gap-2"><Button variant="outline" onClick={close}>Cancel</Button><Button onClick={save}>{draft.id ? 'Save changes' : 'Add to the shop'}</Button></div>}>
          <form onSubmit={save} noValidate className="space-y-5">
            <ImagesField images={draft.images} onChange={(images) => update('images', images)} />
            {errors.images && <p className="-mt-3 text-sm text-rose-light" role="alert">{errors.images}</p>}
            <Field label="Name" value={draft.name} onChange={(e) => update('name', e.target.value)} error={errors.name} placeholder="e.g. Body-wave lace front wig, 22 inch" />
            <div className="tw-grid grid-cols-2 gap-3">
              <Field label={`Price (${settings.currency})`} type="number" inputMode="decimal" min="0" value={draft.price || ''} onChange={(e) => update('price', safeNumber(e.target.value))} error={errors.price} />
              <Field label="How many in stock" type="number" inputMode="numeric" min="0" value={draft.stock} onChange={(e) => update('stock', safeNumber(e.target.value))} error={errors.stock} />
              <SelectField label="Category" value={draft.category} onChange={(e) => update('category', e.target.value)}>
                {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
              </SelectField>
              <Field label="Brand (optional)" value={draft.brand} onChange={(e) => update('brand', e.target.value)} />
            </div>
            <Field label="Description" as="textarea" rows="4" value={draft.description} onChange={(e) => update('description', e.target.value)} placeholder="Size, shade, length, how to use it" />
            <div className="flex flex-col gap-1 text-[15px] sm:flex-row sm:gap-6">
              <label className="inline-flex min-h-[44px] items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={draft.available} onChange={(e) => update('available', e.target.checked)} /> Show in the shop</label>
              <label className="inline-flex min-h-[44px] items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={draft.featured} onChange={(e) => update('featured', e.target.checked)} /> Feature on the home page</label>
            </div>
            <details className="rounded-xl bg-surface-2 p-4" open={!!(draft.wasPrice || draft.badge || draft.sku)}>
              <summary className="min-h-[28px] cursor-pointer text-[15px] text-fg">Sale price, badge and product code</summary>
              <div className="mt-4 tw-grid grid-cols-2 gap-3">
                <Field label="Old price, to show a sale" type="number" inputMode="decimal" min="0" value={draft.wasPrice || ''} onChange={(e) => update('wasPrice', safeNumber(e.target.value))} error={errors.wasPrice} />
                <Field label="Badge" value={draft.badge} placeholder="New, Sale" onChange={(e) => update('badge', e.target.value)} />
                <Field label="Product code (SKU)" value={draft.sku} onChange={(e) => update('sku', e.target.value)} />
              </div>
            </details>
            <button type="submit" className="sr-only">Save</button>
          </form>
        </Modal>
      )}
    </AdminShell>
  );
}
