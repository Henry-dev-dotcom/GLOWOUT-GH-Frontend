import { useEffect, useMemo, useState } from 'react';
import { Heart, Minus, Plus } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { StockAlert } from '../../components/Alerts';
import { Button, EmptyState, Link, ProductCard, imgSrc } from '../../components/Common';
import { PhotoGallery } from '../../components/PhotoGallery';
import { Sheet } from '../../components/Sheet';
import { WhatsAppOrderButton } from '../../components/WhatsAppButton';
import { feeRangeText, freeDeliveryEverywhere } from '../../utils/delivery';
import { money, safeNumber } from '../../utils/helpers';

// How to keep each range: general care, by category, shown under the buy box.
const CARE = {
  wigs: 'Detangle from the ends up with a wide-tooth comb. Wash with sulphate-free shampoo every 10 to 14 wears, air-dry on a stand and keep heat under 180°C.',
  perfumes: 'Keep the bottle closed, upright and out of the sun and the bathroom steam. Spray on pulse points after moisturising; it lasts longer on moisturised skin.',
  skincare: 'Patch-test on the inner arm for 24 hours first. Close the cap after each use and keep it away from heat. Use sunscreen by day with any acid or vitamin C.',
  bodycare: 'Apply to damp skin after a bath to seal in moisture. Store below 30°C; an oil that turns cloudy in the cold clears again at room temperature.'
};

export function ProductDetailPage({ navigate, params }) {
  const { products, categories, addToCart, toggleWishlist, wishlist, settings } = useStore();
  const product = products.find((p) => p.slug === params.product || p.id === params.product);
  const images = product?.images?.length ? product.images : (product?.image ? [product.image] : []);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  useEffect(() => { setQty(1); setAdded(false); }, [product?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const related = useMemo(() => products
    .filter((p) => p.id !== product?.id && p.available && p.category === product?.category)
    .concat(products.filter((p) => p.id !== product?.id && p.available && p.category !== product?.category && p.featured))
    .slice(0, 4), [products, product]);
  const category = categories.find((c) => c.slug === product?.category);

  if (!product) {
    return <EmptyState title="We could not find that product" action={<Button onClick={() => navigate('shop')}>See every product</Button>}>It may have sold out or moved. The shop lists everything in stock.</EmptyState>;
  }

  const stock = safeNumber(product.stock);
  const inStock = product.available && stock > 0;
  const low = inStock && stock <= safeNumber(settings.lowStockThreshold, 5);
  const liked = wishlist.includes(product.id);
  const free = safeNumber(settings.freeDeliveryThreshold);

  // the bag already holds it once Add is pressed, so the sheet's buttons only move on
  function add() { if (addToCart(product.id, qty)) setAdded(qty); }
  function goTo(view) { setAdded(false); navigate(view); }

  const specs = [
    ['Brand', product.brand],
    ['Range', category?.name || product.category],
    ['Item code', product.sku],
    ['Delivery', `To every region of Ghana: standard ${feeRangeText(settings, money)}${free ? `, free over ${money(free, settings.currency)}${freeDeliveryEverywhere(settings) ? '' : ' in most regions'}` : ''}`],
    ['Returns', 'Unopened items, requested from your account']
  ];

  return (
    <>
      <nav aria-label="Breadcrumb" className="container-lux pt-6 text-sm text-muted">
        <Link to="shop" navigate={navigate} className="inline-flex min-h-[44px] items-center hover:text-fg">Shop</Link>
        <span className="px-2" aria-hidden="true">/</span>
        <Link to="shop" params={{ category: product.category }} navigate={navigate} className="inline-flex min-h-[44px] items-center hover:text-fg">{category?.name || product.category}</Link>
      </nav>

      <section className="pb-16 pt-4">
        <div className="container-lux product-split tw-grid gap-10 lg:gap-16">
          <div className="product-split__photo">
            <PhotoGallery images={images} alt={product.name} badge={product.badge} />
          </div>

          <div>
            <p className="text-muted">{product.brand}</p>
            <h1 className="heading-lg mt-2">{product.name}</h1>
            <div className="mt-5 flex flex-wrap items-baseline gap-3">
              <span className="text-[28px]">{money(product.price, settings.currency)}</span>
              {product.wasPrice > 0 && <span className="text-muted line-through">{money(product.wasPrice, settings.currency)}</span>}
            </div>
            <p className={`mt-2 text-sm ${inStock ? (low ? 'text-rose-deep' : 'text-emerald-800') : 'text-muted'}`}>
              {inStock ? (low ? `Only ${stock} left` : 'In stock, ready to dispatch') : 'Sold out'}
            </p>
            <p className="mt-6 max-w-[60ch] text-lg leading-8 text-fg/80">{product.description}</p>

            {product.available && !inStock && <StockAlert product={product} className="mt-8 max-w-[460px]" />}
            <div className={`${inStock ? 'mt-8' : 'mt-4'} flex flex-wrap items-center gap-3`}>
              {inStock && <div className="inline-flex h-12 items-center rounded-full border border-line/20" role="group" aria-label="Quantity">
                <button type="button" className="press tw-grid h-12 w-12 place-items-center disabled:opacity-40" disabled={qty <= 1} onClick={() => setQty((v) => Math.max(1, v - 1))} aria-label="One fewer"><Minus size={16} /></button>
                <span className="min-w-8 text-center" aria-live="polite">{qty}</span>
                <button type="button" className="press tw-grid h-12 w-12 place-items-center disabled:opacity-40" disabled={qty >= stock} onClick={() => setQty((v) => Math.min(stock, v + 1))} aria-label="One more"><Plus size={16} /></button>
              </div>}
              {inStock && <Button onClick={add} className="flex-1 justify-center sm:flex-none">Add to cart</Button>}
              <button type="button" onClick={() => toggleWishlist(product.id)} aria-pressed={liked} aria-label={liked ? 'Remove from saved' : 'Save for later'}
                className={`press heart-toggle tw-grid h-12 w-12 place-items-center rounded-full border border-line/20 hover:border-fg ${liked ? 'is-on' : ''}`}>
                <Heart size={18} fill={liked ? 'currentColor' : 'none'} />
              </button>
            </div>
            <p className="sr-only" role="status">{added ? `Added ${added} to your bag` : ''}</p>
            <div className="mt-4"><WhatsAppOrderButton product={product} /></div>

            <dl className="mt-10 border-t border-line/15">
              {specs.map(([label, value]) => (
                <div key={label} className="tw-grid grid-cols-[120px_1fr] gap-4 border-b border-line/15 py-3 text-[15px]">
                  <dt className="text-muted">{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>

            {CARE[product.category] && (
              <div className="mt-8">
                <h2 className="text-lg">How to care for it</h2>
                <p className="mt-2 leading-7 text-muted">{CARE[product.category]}</p>
              </div>
            )}
          </div>
        </div>
      </section>

      <Sheet open={!!added} onClose={() => setAdded(false)} title="Added to your bag" labelledBy="added-title"
        action={<button type="button" className="press min-h-[44px] px-2 text-sm underline underline-offset-4" onClick={() => setAdded(false)}>Keep shopping</button>}
        footer={(
          <div className="flex gap-3">
            <Button variant="ghost" className="flex-1 justify-center" onClick={() => goTo('cart')}>View bag</Button>
            <Button className="flex-1 justify-center" onClick={() => goTo('checkout')}>Check out</Button>
          </div>
        )}>
        <div className="flex items-center gap-4">
          {images[0] && <img src={imgSrc(images[0], 200)} alt="" className="h-20 w-16 shrink-0 rounded-xl object-cover" />}
          <div className="min-w-0">
            <p className="truncate font-medium">{product.name}</p>
            <p className="mt-1 text-sm text-muted">{added || qty} × {money(product.price, settings.currency)}</p>
          </div>
          <p className="ml-auto shrink-0">{money(product.price * (added || qty), settings.currency)}</p>
        </div>
      </Sheet>

      {!!related.length && (
        <section className="pb-20">
          <div className="container-lux">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <h2 className="heading-md">More from {category?.name || 'the shop'}</h2>
              <Link to="shop" params={{ category: product.category }} navigate={navigate} className="inline-flex min-h-[44px] items-center underline-offset-4 hover:underline">See all {category?.name || 'products'}</Link>
            </div>
            <div className="tw-grid grid-cols-2 gap-6 lg:grid-cols-4">
              {related.map((item) => <ProductCard key={item.id} product={item} navigate={navigate} />)}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
