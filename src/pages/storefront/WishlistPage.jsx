import { useMemo } from 'react';
import { useStore } from '../../context/StoreContext';
import { StockAlert, useWaiting } from '../../components/Alerts';
import { Button, Card, EmptyState, PageHero, ProductCard, ProductImage, Reveal } from '../../components/Common';
import { money } from '../../utils/helpers';

export function WishlistPage({ navigate }) {
  const { wishlist, products, addToCart, toggleWishlist, settings } = useStore();
  useWaiting();
  const items = products.filter((p) => wishlist.includes(p.id));
  const recommended = useMemo(() => products.filter((p) => p.available && !wishlist.includes(p.id)).slice(0, 4), [products, wishlist]);

  return (
    <>
      <PageHero eyebrow="Wishlist" title="Saved favourites">Keep products here until you are ready to add them to cart.</PageHero>
      <section className="pb-16">
        <div className="container-lux space-y-8">
          {items.length ? (
            <div className="tw-grid gap-4">
              {items.map((product, i) => (
                <Reveal key={product.id} delay={i * 60}>
                  <Card className="tw-grid gap-4 p-4 transition hover:border-line/20 md:grid-cols-[120px_1fr_auto] md:items-center">
                    <button onClick={() => navigate('product', { product: product.slug || product.id })} className="text-left"><ProductImage product={product} className="h-28" /></button>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[.16em] text-muted">{product.brand}</p>
                      <button onClick={() => navigate('product', { product: product.slug || product.id })} className="min-h-[44px] text-left font-display text-xl font-normal hover:text-gold">{product.name}</button>
                      <p className="mt-1 text-sm text-muted">{product.stock > 0 ? `${product.stock} left` : 'Out of stock'}</p>
                      <p className="mt-2 text-sm leading-6 text-fg/80">{product.description}</p>
                    </div>
                    <div className="flex flex-col gap-3 text-right">
                      <p className="text-xl font-bold text-gold">{money(product.price, settings.currency)}</p>
                      {product.available && product.stock > 0
                        ? <Button onClick={() => addToCart(product.id)}>Move to Cart</Button>
                        : <StockAlert compact product={product} onExplain={() => navigate('product', { product: product.slug || product.id })}><Button disabled>Sold out</Button></StockAlert>}
                      <Button variant="ghost" onClick={() => toggleWishlist(product.id)}>Remove</Button>
                    </div>
                  </Card>
                </Reveal>
              ))}
            </div>
          ) : (
            <EmptyState title="No saved products" action={<Button onClick={() => navigate('shop')}>Browse Products</Button>}>
              Tap the heart on products you want to revisit.
            </EmptyState>
          )}

          {!!recommended.length && (
            <div>
              <div className="mb-5 flex items-end justify-between gap-4">
                <div>
                  <p className="section-eyebrow">Recommended</p>
                  <h3 className="heading-md mt-2">You may also like</h3>
                </div>
                <Button variant="outline" onClick={() => navigate('shop')}>Shop More</Button>
              </div>
              <div className="tw-grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {recommended.map((p, i) => <Reveal key={p.id} delay={i * 70}><ProductCard product={p} navigate={navigate} compact /></Reveal>)}
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
