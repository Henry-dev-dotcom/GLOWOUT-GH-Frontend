import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { StockAlert, useWaiting } from '../../components/Alerts';
import { Badge, Button, Card, EmptyState, Field, PageHero, ProductCard, ProductImage, Reveal, SelectField } from '../../components/Common';
import { isSoldOut, money, safeNumber, soldOutLast } from '../../utils/helpers';
import { Sheet } from '../../components/Sheet';

const useWide = () => {
  const q = '(min-width: 64em)';
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => { const m = window.matchMedia(q); const on = () => setWide(m.matches); m.addEventListener('change', on); return () => m.removeEventListener('change', on); }, []);
  return wide;
};

const PAGE_SIZE = 6;

export function ShopPage({ navigate, params }) {
  const { products, categories, settings, addToCart, toggleWishlist, wishlist } = useStore();
  const [query, setQuery] = useState(params.q || '');
  const [category, setCategory] = useState(params.category || 'all');
  const [brand, setBrand] = useState('all');
  const [stock, setStock] = useState('all');
  const [priceMin, setPriceMin] = useState('');
  const [priceMax, setPriceMax] = useState('');
  const [sort, setSort] = useState('featured');
  const [page, setPage] = useState(1);
  const [quickView, setQuickView] = useState(null);
  const quickFrom = useRef(null); // the button that opened it: the window grows from there and returns there
  const [filtersOpen, setFiltersOpen] = useState(false);
  const searchRef = useRef(null);
  const wide = useWide();
  useWaiting();
  // a search started from the menu while already on this page
  useEffect(() => { if (params.q !== undefined) { setQuery(params.q || ''); setPage(1); } }, [params.q]);

  const brands = useMemo(() => [...new Set(products.map((p) => p.brand).filter(Boolean))].sort(), [products]);
  const categoryMap = useMemo(() => Object.fromEntries(categories.map((c) => [c.slug, c])), [categories]);

  const filtered = useMemo(() => {
    let list = products.filter((p) => p.available); // staff also receive hidden products: not part of the shop
    if (stock === 'available') list = list.filter((p) => !isSoldOut(p));
    if (stock === 'low') list = list.filter((p) => !isSoldOut(p) && safeNumber(p.stock) <= safeNumber(settings.lowStockThreshold, 5));
    if (stock === 'out') list = list.filter(isSoldOut);
    if (category !== 'all') list = list.filter((p) => p.category === category);
    if (brand !== 'all') list = list.filter((p) => p.brand === brand);
    if (priceMin !== '') list = list.filter((p) => safeNumber(p.price) >= safeNumber(priceMin));
    if (priceMax !== '') list = list.filter((p) => safeNumber(p.price) <= safeNumber(priceMax));
    // every word must match somewhere: "rose perfume" finds a rose-scented perfume, whatever the order
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length) {
      list = list.filter((p) => {
        const text = `${p.name} ${p.brand} ${categoryMap[p.category]?.name || p.category} ${p.description} ${p.sku} ${(p.tags || []).join(' ')}`.toLowerCase();
        return words.every((w) => text.includes(w));
      });
    }
    if (sort === 'price-low') list.sort((a, b) => safeNumber(a.price) - safeNumber(b.price));
    if (sort === 'price-high') list.sort((a, b) => safeNumber(b.price) - safeNumber(a.price));
    if (sort === 'stock') list.sort((a, b) => safeNumber(b.stock) - safeNumber(a.stock));
    if (sort === 'newest') list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    if (sort === 'featured') list.sort((a, b) => Number(b.featured) - Number(a.featured));
    return soldOutLast(list);
  }, [products, query, category, brand, stock, priceMin, priceMax, sort, settings.lowStockThreshold, categoryMap]);
  const activeFilters = [category !== 'all', brand !== 'all', stock !== 'all', priceMin !== '', priceMax !== ''].filter(Boolean).length;

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visibleProducts = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function clearFilters() {
    setQuery('');
    setCategory('all');
    setBrand('all');
    setStock('all');
    setPriceMin('');
    setPriceMax('');
    setSort('featured');
    setPage(1);
  }

  function applyAndReset(setter) {
    return (event) => { setter(event.target.value); setPage(1); };
  }

  const fields = (
    <div className="space-y-4">
      <SelectField label="Category" value={category} onChange={applyAndReset(setCategory)}>
        <option value="all">All Categories</option>
        {categories.filter((c) => c.visible).map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
      </SelectField>
      <SelectField label="Brand" value={brand} onChange={applyAndReset(setBrand)}>
        <option value="all">All Brands</option>
        {brands.map((name) => <option key={name} value={name}>{name}</option>)}
      </SelectField>
      <div className="tw-grid grid-cols-2 gap-3">
        <Field label="Min Price" type="number" value={priceMin} onChange={applyAndReset(setPriceMin)} placeholder="0" />
        <Field label="Max Price" type="number" value={priceMax} onChange={applyAndReset(setPriceMax)} placeholder="1000" />
      </div>
      <SelectField label="Stock" value={stock} onChange={applyAndReset(setStock)}>
        <option value="all">All products</option>
        <option value="available">In stock</option>
        <option value="low">Low stock</option>
        <option value="out">Sold out</option>
      </SelectField>
      <SelectField label="Sort" value={sort} onChange={applyAndReset(setSort)}>
        <option value="featured">Featured</option>
        <option value="newest">Newest</option>
        <option value="price-low">Price: Low to High</option>
        <option value="price-high">Price: High to Low</option>
        <option value="stock">Stock</option>
      </SelectField>
    </div>
  );

  return (
    <>
      <PageHero eyebrow="Shop" title="Shop wigs, perfume and skincare">
        Lace wigs, perfume, serums and body oils, with the price and the stock on every item. Filter by range, brand or budget.
      </PageHero>
      <section className="pb-16">
        <div className="container-lux mb-6">
          <form role="search" onSubmit={(e) => { e.preventDefault(); searchRef.current?.blur(); }} className="relative">
            <label htmlFor="shop-search" className="sr-only">Search products</label>
            <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <input ref={searchRef} id="shop-search" type="search" enterKeyHint="search" autoComplete="off" value={query} onChange={applyAndReset(setQuery)}
              placeholder="Search wigs, perfume, serums…" className="field !h-14 !rounded-full !pl-12 !pr-14 shadow-sm" />
            {query && <button type="button" onClick={() => { setQuery(''); setPage(1); searchRef.current?.focus(); }} aria-label="Clear the search" className="absolute right-1.5 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-xl text-muted hover:text-fg">×</button>}
          </form>
          <div className="mt-3 flex items-center gap-3 lg:hidden">
            <button type="button" onClick={() => setFiltersOpen(true)} aria-haspopup="dialog" aria-expanded={filtersOpen && !wide} className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-line/20 px-4 text-sm font-bold">
              Filters and sort{activeFilters ? <span className="rounded-full bg-accent px-2 text-xs text-ink">{activeFilters}</span> : null}
            </button>
          </div>
        </div>
        <div className="container-lux tw-grid gap-8 lg:grid-cols-[300px_1fr]">
          <Card id="shop-filters" className="hidden h-fit p-5 lg:sticky lg:top-24 lg:block">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-normal">Filters</h2>
              <button onClick={clearFilters} className="inline-flex min-h-[44px] items-center px-2 text-sm font-semibold text-gold">Reset</button>
            </div>
            {wide ? fields : null}
          </Card>

          <div>
            <div className="mb-5 flex flex-col justify-between gap-3 rounded-2xl border border-line/15 bg-surface-1/70 p-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-muted"><strong className="text-fg">{filtered.length}</strong> {filtered.length === 1 ? 'product' : 'products'}{query.trim() ? <> for “<span className="text-fg">{query.trim()}</span>”</> : ' found'}</p>
                <p className="text-sm text-muted">Page {page} of {pageCount} · {category === 'all' ? 'All categories' : categoryMap[category]?.name || category}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {category !== 'all' && <Badge>{categoryMap[category]?.name || category}</Badge>}
                {brand !== 'all' && <Badge>{brand}</Badge>}
              </div>
            </div>

            {visibleProducts.length ? (
              <>
                <div className="tw-grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                  {visibleProducts.map((product, i) => (
                    <Reveal key={product.id} delay={Math.min(i, 5) * 50} className="relative">
                      <ProductCard product={product} navigate={navigate} whenSoldOut={
                        <StockAlert compact product={product} onExplain={() => navigate('product', { product: product.slug || product.id })}>
                          <Button variant="outline" disabled>Sold out</Button>
                        </StockAlert>} />
                      <button onClick={(e) => { quickFrom.current = e.currentTarget; setQuickView(product); }} className="absolute right-4 top-4 hidden min-h-[44px] items-center rounded-full border border-line/20 bg-surface-0 px-4 text-sm font-bold text-gold sm:inline-flex backdrop-blur hover:bg-accent hover:text-ink">
                        Quick View
                      </button>
                    </Reveal>
                  ))}
                </div>
                <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                  <Button variant="ghost" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>Previous</Button>
                  <span className="rounded-full border border-line/15 px-4 py-2 text-sm text-fg/80">{page} / {pageCount}</span>
                  <Button variant="ghost" disabled={page >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}>Next</Button>
                </div>
              </>
            ) : (
              <EmptyState title={query.trim() ? `Nothing matches “${query.trim()}”` : 'No products found'} action={<Button onClick={clearFilters}>{query.trim() ? 'Clear search and filters' : 'Clear filters'}</Button>}>
                {query.trim() ? 'Check the spelling, try a shorter word such as "wig" or "serum", or clear the filters.' : 'Try another category, price range or search term.'}
              </EmptyState>
            )}
          </div>
        </div>
      </section>

      <Sheet open={filtersOpen && !wide} onClose={() => setFiltersOpen(false)} title="Filters" labelledBy="filters-sheet-title"
        action={<button type="button" onClick={clearFilters} className="inline-flex min-h-[44px] items-center px-2 text-sm font-semibold text-gold">Reset</button>}
        footer={<button type="button" className="btn btn--primary w-full" onClick={() => setFiltersOpen(false)}>Show {filtered.length} {filtered.length === 1 ? 'product' : 'products'}</button>}>
        {fields}
      </Sheet>

      {quickView && (
        <QuickViewModal
          product={quickView}
          from={quickFrom}
          settings={settings}
          liked={wishlist.includes(quickView.id)}
          onClose={() => setQuickView(null)}
          onAdd={() => addToCart(quickView.id)}
          onWishlist={() => toggleWishlist(quickView.id)}
          onDetails={() => { setQuickView(null); navigate('product', { product: quickView.slug || quickView.id }); }}
        />
      )}
    </>
  );
}

function QuickViewModal({ product, settings, liked, from, onClose: done, onAdd, onWishlist, onDetails }) {
  const card = useRef(null);
  const [shown, setShown] = useState(false);
  // grow out of the Quick View button, and go back into it on close (same path in and out)
  useEffect(() => {
    const btn = from?.current?.getBoundingClientRect(); const box = card.current?.getBoundingClientRect();
    if (btn && box) card.current.style.transformOrigin = `${btn.left + btn.width / 2 - box.left}px ${btn.top + btn.height / 2 - box.top}px`;
    const raf = requestAnimationFrame(() => setShown(true));
    card.current?.focus({ preventScroll: true });
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { cancelAnimationFrame(raf); document.body.style.overflow = prev; };
  }, []);
  const closing = useRef(false);
  const onClose = () => {
    if (closing.current) return; closing.current = true;
    setShown(false);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(() => { done(); from?.current?.focus?.(); }, still ? 0 : 260);
  };
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, []);
  return (
    <div className={`quick-layer${shown ? ' is-shown' : ''}`} role="dialog" aria-modal="true" aria-label={product.name}>
      <div className="quick-scrim" onClick={onClose} aria-hidden="true" />
      <Card ref={card} tabIndex={-1} className="quick-card max-h-[90vh] w-full max-w-4xl overflow-y-auto p-4 md:p-6">
        <div className="mb-4 flex items-center justify-between gap-4">
          <Badge>{product.brand}</Badge>
          <button onClick={onClose} className="rounded-full border border-line/15 px-3 py-1 text-sm text-fg/80 hover:text-fg">Close</button>
        </div>
        <div className="tw-grid gap-6 md:grid-cols-[320px_1fr]">
          <ProductImage product={product} className="h-80" />
          <div>
            <h3 className="font-display text-3xl font-normal">{product.name}</h3>
            <p className="mt-3 leading-7 text-fg/80">{product.description}</p>
            <div className="mt-4 flex items-center gap-3">
              <span className="text-2xl font-bold text-gold">{money(product.price, settings.currency)}</span>
              {product.wasPrice > 0 && <span className="text-muted line-through">{money(product.wasPrice, settings.currency)}</span>}
            </div>
            <div className="mt-5 tw-grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-surface-2 p-3"><p className="text-xs text-muted">Stock</p><p className="font-bold">{isSoldOut(product) ? 'Sold out' : `${product.stock} left`}</p></div>
              <div className="rounded-xl bg-surface-2 p-3"><p className="text-xs text-muted">SKU</p><p className="font-bold">{product.sku}</p></div>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              {product.available && product.stock > 0
                ? <Button onClick={onAdd}>Add to Cart</Button>
                : <StockAlert compact product={product} onExplain={onDetails}><Button disabled>Sold out</Button></StockAlert>}
              <Button variant="outline" onClick={onDetails}>View Details</Button>
              <Button variant="ghost" onClick={onWishlist}>{liked ? 'Saved ♥' : 'Save ♡'}</Button>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
