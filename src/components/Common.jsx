import { Heart } from 'lucide-react';
import { isSoldOut, money, statusClass } from '../utils/helpers';
import { useStore } from '../context/StoreContext';
import { routeToPath } from '../hooks/useRouter';

// Content no longer fades in on scroll (the page shows at once; the hero has its own entrance).
// Reveal stays as a plain wrapper so older markup keeps its element and classes.
export function Reveal({ children, className = '', delay, as = 'div', ...props }) {
  const Tag = as;
  return <Tag className={className} {...props}>{children}</Tag>;
}

// A real link (href for new tabs, crawlers and screen readers) that routes inside the app on a plain click.
export function Link({ to = 'home', params = {}, navigate, children, className = '', ...props }) {
  const href = routeToPath(to, params);
  function onClick(event) {
    if (!navigate || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(to, params);
  }
  return <a href={href} onClick={onClick} className={className} {...props}>{children}</a>;
}

export function Arrow() {
  return <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true"><path className="m-arrow__stem" d="M1 6h8" /><path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" /></svg>;
}

const variants = {
  gold: 'btn btn--primary',
  primary: 'btn btn--primary',
  outline: 'btn btn--secondary',
  ghost: 'btn btn--secondary',
  secondary: 'btn btn--secondary',
  danger: 'btn btn-danger'
};

export function Button({ children, variant = 'gold', className = '', type = 'button', ...props }) {
  return <button type={type} className={`${variants[variant] || variants.ghost} ${className}`} {...props}>{children}</button>;
}

export function Card({ children, className = '', ...props }) {
  return <div className={`lux-card ${className}`} {...props}>{children}</div>;
}

// A labelled field; an error shows under its own field and is announced with it
// Phones show the right keyboard and offer autofill when a field says what it holds; worked out from
// the label unless the page passes its own type or autoComplete.
function phoneHints(label = '', as) {
  const l = String(label).toLowerCase();
  if (/phone|momo number|whatsapp/.test(l)) return { type: 'tel', inputMode: 'tel', autoComplete: /momo/.test(l) ? 'off' : 'tel' };
  if (/email/.test(l)) return { autoComplete: 'email', inputMode: 'email', spellCheck: false, autoCapitalize: 'none' };
  if (/new password|confirm/.test(l) && /password/.test(l)) return { autoComplete: 'new-password' };
  if (/password/.test(l)) return { autoComplete: 'current-password' };
  if (/cardholder/.test(l)) return { autoComplete: 'cc-name' };
  if (/full name|^name$|^your name|receiver name|^name used/.test(l)) return { autoComplete: 'name' };
  if (/^city/.test(l)) return { autoComplete: 'address-level2' };
  if (/delivery address|^address$/.test(l)) return { autoComplete: 'street-address' };
  if (/order number/.test(l)) return { autoCapitalize: 'characters', autoCorrect: 'off', spellCheck: false };
  return as === 'input' && /price|amount|fee|stock|threshold|rate/.test(l) ? { inputMode: 'decimal' } : {};
}

// A form name from the label ("Delivery address" -> "delivery-address"), so browsers can remember and fill it.
const fieldName = (label = '') => String(label).toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function Field({ label, as = 'input', className = '', id, error, ...props }) {
  const Component = as;
  return (
    <label className="block" htmlFor={id}>
      <span className="label">{label}</span>
      <Component id={id} className={`field ${className}`} name={fieldName(label) || undefined} aria-invalid={error ? true : undefined} {...(as === 'input' || as === 'textarea' ? phoneHints(label, as) : {})} {...props} />
      {error && <span className="mt-1.5 block text-sm text-rose-deep" role="alert">{error}</span>}
    </label>
  );
}

export function SelectField({ label, children, className = '', ...props }) {
  return <label className="block"><span className="label">{label}</span><select className={`field ${className}`} {...props}>{children}</select></label>;
}

export function Badge({ children, status = '' }) {
  return <span className={`inline-flex rounded-full border px-3 py-1 text-[13px] font-medium capitalize ${statusClass(status)}`}>{children}</span>;
}

// The head of every inner page: the h1 on the page's left line, one line under it, an optional photograph
// beside it (never under a gradient or behind the words).
export function PageHero({ eyebrow, title, children, image, imageAlt = '' }) {
  return (
    <section className="page-hero">
      <div className="container-lux page-hero__in">
        <div className="page-hero__text">
          {eyebrow && <p className="section-eyebrow">{eyebrow}</p>}
          <h1 className="heading-xl">{title}</h1>
          {children && <div className="page-hero__lead">{children}</div>}
        </div>
        {image && <div className="page-hero__pic m-zoom"><img src={image} alt={imageAlt} className="img-cover" /></div>}
      </div>
    </section>
  );
}

export function imgSrc(url, width = 900) {
  if (!url) return '';
  if (!/images\.unsplash\.com/.test(url)) return url;
  return url.replace(/([?&])w=\d+/, `$1w=${width}`);
}

export function ProductImage({ product, className = 'aspect-[4/5]', rounded = true, width = 700, eager = false }) {
  const image = product?.images?.[0] || product?.image || '';
  return (
    <div className={`${className} ${rounded ? 'rounded-[20px]' : ''} relative overflow-hidden bg-surface-2`}>
      {image
        ? <img src={imgSrc(image, width)} alt={product?.name || ''} className="img-cover" loading={eager ? 'eager' : 'lazy'} />
        : <div className="flex h-full items-center justify-center text-sm text-muted">{product?.name}</div>}
    </div>
  );
}

// The sold item: an open tile, the photograph on top, its name, price and the two actions under it.
// `whenSoldOut`: what stands in place of "Add to cart" on a sold-out product
export function ProductCard({ product, navigate, compact = false, whenSoldOut = null }) {
  const { addToCart, toggleWishlist, wishlist, settings } = useStore();
  const liked = wishlist.includes(product.id);
  const soldOut = isSoldOut(product);
  const params = { product: product.slug || product.id };
  return (
    <article className={`product-tile${soldOut ? ' is-sold-out' : ''}`}>
      <Link to="product" params={params} navigate={navigate} className="product-tile__link" aria-label={product.name}>
        <div className="tile__media product-tile__media">
          {product.images?.[0]
            ? <img src={imgSrc(product.images[0], compact ? 520 : 700)} alt={product.name} loading="lazy" />
            : <span className="flex h-full items-center justify-center text-sm text-muted">{product.name}</span>}
          {(soldOut || product.badge) && <span className="product-tile__badge">{soldOut ? 'Sold out' : product.badge}</span>}
        </div>
      </Link>
      <div className="product-tile__body">
        <p className="text-[13px] font-medium text-muted">{product.brand}</p>
        <h3 className="product-tile__name"><Link to="product" params={params} navigate={navigate}>{product.name}</Link></h3>
        <p className="product-tile__price">
          <span>{money(product.price, settings.currency)}</span>
          {product.wasPrice > 0 && <s className="text-muted">{money(product.wasPrice, settings.currency)}</s>}
          <span className="ml-auto text-[13px] font-normal text-muted">{soldOut ? 'Sold out' : product.stock <= Number(settings.lowStockThreshold || 5) ? `${product.stock} left` : 'In stock'}</span>
        </p>
        <div className="product-tile__actions">
          {(soldOut && whenSoldOut) || <button type="button" className="btn btn--secondary" disabled={soldOut} onClick={() => addToCart(product.id)}>{soldOut ? 'Sold out' : 'Add to cart'}</button>}
          <button type="button" className={`btn btn--secondary product-tile__save ${liked ? 'is-saved' : ''}`} onClick={() => toggleWishlist(product.id)} aria-label={liked ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`} aria-pressed={liked}><Heart size={18} fill={liked ? 'currentColor' : 'none'} /></button>
        </div>
      </div>
    </article>
  );
}

export function StatCard({ label, value, hint, compact = false }) {
  if (compact) {
    return <Card className="p-3 sm:p-5"><p className="text-[13px] font-medium text-muted">{label}</p><p className="mt-1 text-xl text-fg sm:mt-2 sm:text-3xl">{value}</p>{hint && <p className="mt-1 text-[13px] text-muted">{hint}</p>}</Card>;
  }
  return <Card className="min-w-0 p-4 sm:p-5"><p className="text-[13px] font-medium text-muted">{label}</p><p className="mt-1 text-xl text-fg [overflow-wrap:anywhere] sm:mt-2 sm:text-3xl">{value}</p>{hint && <p className="mt-1 text-sm text-muted">{hint}</p>}</Card>;
}

export function EmptyState({ title, children, action }) {
  return <Card className="p-10 text-center"><h3 className="heading-md">{title}</h3><p className="mx-auto mt-3 max-w-xl text-muted">{children}</p>{action && <div className="mt-6 flex justify-center">{action}</div>}</Card>;
}

export function Notice({ title, children, tone = 'gold' }) {
  const tones = { gold: 'status-info', success: 'status-ok', warning: 'status-wait', danger: 'status-stop' };
  return <div className={`status-panel ${tones[tone] || tones.gold}`} role="status"><p className="font-medium">{title}</p>{children && <div className="mt-1 text-sm">{children}</div>}</div>;
}

export function LoadingBlock({ label = 'Loading…' }) {
  return (
    <div className="lux-card animate-pulse p-6" role="status" aria-live="polite">
      <div className="mb-4 h-4 w-32 rounded bg-surface-3" />
      <div className="mb-3 h-8 w-2/3 rounded bg-surface-3" />
      <div className="h-4 w-full rounded bg-surface-3" />
      <span className="sr-only">{label}</span>
    </div>
  );
}
