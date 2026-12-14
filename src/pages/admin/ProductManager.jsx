import { useMemo, useRef, useState } from 'react';
import { ImagePlus, Star, X } from 'lucide-react';
import { Badge, Button, Card, Field, SelectField } from '../../components/Common';
import { useStore } from '../../context/StoreContext';
import { BACKEND_ENABLED, uploadApi } from '../../services';
import { downloadFile, money, safeNumber } from '../../utils/helpers';
import { AdminShell, Toolbar, MiniInput, Action } from './_AdminShared.jsx';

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
                {i > 0 && <button type="button" onClick={() => onChange([src, ...images.filter((_, j) => j !== i)])} className="grid h-7 w-7 place-items-center rounded-md bg-surface-0/90" aria-label={`Make photo ${i + 1} the main photo`}><Star size={14} /></button>}
                <button type="button" onClick={() => onChange(images.filter((_, j) => j !== i))} className="grid h-7 w-7 place-items-center rounded-md bg-surface-0/90" aria-label={`Remove photo ${i + 1}`}><X size={14} /></button>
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
        <ImagePlus size={20} />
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

export function ProductManager({ view, navigate }) {
  const { products, categories, upsertProduct, deleteProduct, duplicateProduct, resetProducts, setProducts, settings } = useStore();
  const empty = { name: '', brand: '', category: categories[0]?.slug || 'perfumes', price: 0, wasPrice: 0, stock: 0, available: true, featured: false, badge: '', rating: 0, reviews: 0, sku: '', description: '', images: [] };
  const [draft, setDraft] = useState(empty);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [selected, setSelected] = useState([]);
  const [sort, setSort] = useState('newest');
  const formRef = useRef(null);

  const filtered = useMemo(() => {
    let list = [...products];
    if (category !== 'all') list = list.filter((p) => p.category === category);
    if (query) { const q = query.toLowerCase(); list = list.filter((p) => `${p.name} ${p.brand} ${p.sku} ${p.description}`.toLowerCase().includes(q)); }
    if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === 'price') list.sort((a, b) => b.price - a.price);
    if (sort === 'stock') list.sort((a, b) => a.stock - b.stock);
    if (sort === 'newest') list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return list;
  }, [products, query, category, sort]);

  function update(key, value) { setDraft((d) => ({ ...d, [key]: value })); setErrors((e) => ({ ...e, [key]: '' })); }

  function edit(product) {
    setDraft({ ...empty, ...product, images: product.images?.length ? product.images : (product.image ? [product.image] : []) });
    setErrors({}); setNotice('');
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function save(e) {
    e.preventDefault();
    const next = {};
    if (!draft.name.trim()) next.name = 'Give the product a name.';
    if (safeNumber(draft.price) <= 0) next.price = 'Set a price above 0.';
    if (safeNumber(draft.wasPrice) > 0 && safeNumber(draft.wasPrice) <= safeNumber(draft.price)) next.wasPrice = 'The old price should be higher than the price.';
    if (safeNumber(draft.stock) < 0) next.stock = 'Stock cannot be below 0.';
    if (!draft.images.length) next.images = 'Add at least one photo.';
    setErrors(next);
    if (Object.keys(next).length) return;
    upsertProduct({ ...draft, name: draft.name.trim() });
    setNotice(`${draft.name.trim()} ${draft.id ? 'updated' : 'added'}.`);
    setDraft(empty);
  }

  function bulk(action) {
    if (!selected.length) return;
    if (action === 'delete') { if (!confirm(`Delete ${selected.length} product${selected.length === 1 ? '' : 's'}? This cannot be undone.`)) return; selected.forEach(deleteProduct); }
    if (action === 'in') setProducts((list) => list.map((p) => selected.includes(p.id) ? { ...p, available: true } : p));
    if (action === 'out') setProducts((list) => list.map((p) => selected.includes(p.id) ? { ...p, available: false } : p));
    setSelected([]);
  }

  function exportProducts() { downloadFile('glowoutgh-products.json', JSON.stringify(products, null, 2)); }
  function importProducts(e) {
    const file = e.target.files?.[0]; if (!file) return;
    file.text().then((text) => {
      try {
        const data = JSON.parse(text);
        if (!Array.isArray(data)) throw new Error();
        if (confirm(`Replace the catalogue with the ${data.length} products in ${file.name}?`)) setProducts(data);
      } catch { alert('That file is not a product export (a JSON list).'); }
    });
    e.target.value = '';
  }
  function resetDemo() { if (confirm('Replace every product with the demo catalogue? Your own products are removed from this browser.')) resetProducts(); }

  const low = safeNumber(settings.lowStockThreshold, 5);

  return (
    <AdminShell view={view} navigate={navigate} title="Product Manager">
      <Toolbar>
        <Field label="Search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, brand or code" />
        <SelectField label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="all">All categories</option>
          {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </SelectField>
        <SelectField label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="newest">Newest</option><option value="name">Name</option><option value="price">Price</option><option value="stock">Lowest stock</option>
        </SelectField>
        <Button variant="outline" onClick={exportProducts}>Export</Button>
        <label className="btn btn--secondary cursor-pointer">Import<input type="file" accept="application/json" className="sr-only" onChange={importProducts} /></label>
        {!BACKEND_ENABLED && <Button variant="danger" onClick={resetDemo}>Reset to demo</Button>}
      </Toolbar>

      <div className="tw-grid gap-6 xl:grid-cols-[440px_1fr]">
        <Card className="h-fit p-5 xl:sticky xl:top-6">
          <form ref={formRef} onSubmit={save} noValidate className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-2xl">{draft.id ? 'Edit product' : 'Add a product'}</h2>
              {draft.id && <Action type="button" onClick={() => { setDraft(empty); setErrors({}); }}>New product</Action>}
            </div>
            <Field label="Name" value={draft.name} onChange={(e) => update('name', e.target.value)} error={errors.name} />
            <div className="tw-grid grid-cols-2 gap-3">
              <Field label="Brand" value={draft.brand} onChange={(e) => update('brand', e.target.value)} />
              <SelectField label="Category" value={draft.category} onChange={(e) => update('category', e.target.value)}>
                {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
              </SelectField>
              <Field label={`Price (${settings.currency})`} type="number" min="0" value={draft.price} onChange={(e) => update('price', safeNumber(e.target.value))} error={errors.price} />
              <Field label="Old price (for a sale)" type="number" min="0" value={draft.wasPrice} onChange={(e) => update('wasPrice', safeNumber(e.target.value))} error={errors.wasPrice} />
              <Field label="Stock" type="number" min="0" value={draft.stock} onChange={(e) => update('stock', safeNumber(e.target.value))} error={errors.stock} />
              <Field label="Badge (optional)" value={draft.badge} placeholder="New, Sale" onChange={(e) => update('badge', e.target.value)} />
            </div>
            <ImagesField images={draft.images} onChange={(images) => update('images', images)} />
            {errors.images && <p className="text-sm text-rose-light" role="alert">{errors.images}</p>}
            <Field label="Description" as="textarea" rows="4" value={draft.description} onChange={(e) => update('description', e.target.value)} />
            <div className="flex flex-wrap gap-5 text-sm">
              <label className="inline-flex min-h-[44px] items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={draft.available} onChange={(e) => update('available', e.target.checked)} /> On sale in the shop</label>
              <label className="inline-flex min-h-[44px] items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={draft.featured} onChange={(e) => update('featured', e.target.checked)} /> Featured on the home page</label>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit">{draft.id ? 'Save changes' : 'Add product'}</Button>
              <Button type="button" variant="ghost" onClick={() => { setDraft(empty); setErrors({}); }}>Clear</Button>
            </div>
            {notice && <p className="text-sm text-gold" role="status">{notice}</p>}
          </form>
        </Card>

        <Card className="overflow-x-auto p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/15 p-4">
            <p>{filtered.length} products{selected.length ? `, ${selected.length} selected` : ''}</p>
            <div className="flex gap-2">
              <Action disabled={!selected.length} onClick={() => bulk('in')}>Put on sale</Action>
              <Action disabled={!selected.length} onClick={() => bulk('out')}>Hide</Action>
              <Action disabled={!selected.length} onClick={() => bulk('delete')}>Delete</Action>
            </div>
          </div>
          <table className="admin-table">
            <thead>
              <tr>
                <th><input type="checkbox" aria-label="Select all" checked={selected.length === filtered.length && filtered.length > 0} onChange={(e) => setSelected(e.target.checked ? filtered.map((p) => p.id) : [])} /></th>
                <th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id}>
                  <td><input type="checkbox" aria-label={`Select ${p.name}`} checked={selected.includes(p.id)} onChange={(e) => setSelected(e.target.checked ? [...selected, p.id] : selected.filter((x) => x !== p.id))} /></td>
                  <td>
                    <div className="flex items-center gap-3">
                      <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-surface-2">{p.images?.[0] && <img src={p.images[0]} alt="" className="img-cover" loading="lazy" />}</div>
                      <div><p className="text-fg">{p.name}</p><p className="text-xs text-muted">{p.sku}</p></div>
                    </div>
                  </td>
                  <td>{categories.find((c) => c.slug === p.category)?.name || p.category}</td>
                  <td>{money(p.price, settings.currency)}</td>
                  <td>
                    <MiniInput type="number" min="0" aria-label={`Stock of ${p.name}`} value={p.stock} onChange={(e) => upsertProduct({ ...p, stock: Math.max(0, safeNumber(e.target.value)) })} />
                    {p.stock > 0 && p.stock <= low && <p className="mt-1 text-xs text-gold">Low</p>}
                  </td>
                  <td><Badge status={p.available ? 'active' : 'hidden'}>{p.available ? 'On sale' : 'Hidden'}</Badge></td>
                  <td>
                    <div className="flex flex-wrap gap-2">
                      <Action onClick={() => edit(p)}>Edit</Action>
                      <Action onClick={() => duplicateProduct(p)}>Duplicate</Action>
                      <Action onClick={() => navigate('product', { product: p.slug || p.id })}>View</Action>
                      <Action onClick={() => confirm(`Delete ${p.name}? This cannot be undone.`) && deleteProduct(p.id)}>Delete</Action>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </AdminShell>
  );
}
