import { useEffect } from 'react';
import { useStore } from '../../context/StoreContext';
import { imageBank } from '../../data/defaultData';
import { Arrow, Link, ProductCard, imgSrc } from '../../components/Common';
import { ClosePhoto, MAIN_ACTION } from '../../components/Layout';
import { feeRangeText, freeDeliveryEverywhere } from '../../utils/delivery';
import { money } from '../../utils/helpers';

/*
  Plan (tasteskill 2.5)
  1. kind: product (an online beauty shop for all of Ghana: wigs, perfume, skincare, body care; nothing happens at a door)
  2. deal: hero product (photograph edge to edge) · palette: the client's own gold #C9A96E on a warm cream, near-black
     brown ink (start.mjs brand): the gold of the original brand and the amber of perfume and oils · type albert ·
     radius soft · nav-cards · footer-dark · close-photo · rhythm dark-band · buttons arrow · mark stack ·
     moment picture-develops (the wig photograph, in the dark band)
  hero      the goods on gold, big                     photograph, object   1 screen
  ranges    the four ranges, each with its price from  4 photographs, use   1 screen
  in-stock  four featured products with price, stock   4 product photographs 1 screen
  wigs      lace wigs on the dark band, price list     1 photograph, people  1 screen (moment)
  skincare  skincare in use, two views                 pair, use             1 screen
  delivery  fees, payment, returns                     price list, no picture 1 screen
  closing   close-photo + footer-dark                  1 photograph, people  1 screen
*/

function priceFrom(products, slug) {
  const prices = products.filter((p) => p.category === slug && p.available && Number(p.stock) > 0).map((p) => Number(p.price) || 0).filter(Boolean);
  return prices.length ? Math.min(...prices) : 0;
}

// the kit's motion layer (hero entrance, hover) and the dealt moment, loaded once the markup exists
function useKitMotion() {
  useEffect(() => {
    let alive = true;
    const load = (path) => import(/* @vite-ignore */ new URL(path, window.location.origin).href);
    load('/assets/motion/motion.js').then((m) => { if (alive) m.init?.(); }).catch(() => document.querySelector('.hero[data-enter]')?.classList.add('is-entered'));
    load('/assets/moments/moments.js').then((m) => { if (alive) document.querySelectorAll('[data-moment]').forEach((el) => m.mount?.(el)); }).catch(() => document.documentElement.classList.add('mo-safe'));
    return () => { alive = false; };
  }, []);
}

export function HomeClosing({ navigate }) {
  const { settings } = useStore();
  const free = Number(settings.freeDeliveryThreshold) || 0;
  return (
    <ClosePhoto
      navigate={navigate}
      title="Wigs, perfume and skincare, delivered"
      line={free ? `Free delivery across Ghana on orders over ${money(free, settings.currency)}.` : 'Delivered across Ghana, paid by Mobile Money or card.'}
      image={imgSrc(imageBank.profile, 1600)}
      alt="A woman in profile with her hair in a long braided ponytail, against a warm yellow wall"
    />
  );
}

export function HomePage({ navigate }) {
  const { products, visibleCategories, settings } = useStore();
  useKitMotion();
  const cur = settings.currency || 'GH₵';
  const free = Number(settings.freeDeliveryThreshold) || 0;
  const inStock = products.filter((p) => p.available && Number(p.stock) > 0);
  const featured = [...inStock.filter((p) => p.featured), ...inStock.filter((p) => !p.featured)].slice(0, 4);
  const wigs = inStock.filter((p) => p.category === 'wigs');
  const ranges = visibleCategories.slice(0, 4);

  return (
    <>
      <section className="hero hero--product" data-enter aria-labelledby="hero-h">
        <div className="wrap"><div className="hero-text hero__in">
          <div className="hero__head">
            <div>
              <h1 id="hero-h">Wigs, perfume and skincare in Ghana</h1>
              <p className="hero__lead">Lace wigs, perfume, serums and body oils, delivered to all 16 regions of Ghana.{free ? ` Free delivery over ${money(free, cur)}.` : ' Pay by Mobile Money or card.'}</p>
            </div>
            <div className="btn-row">
              <Link to="shop" navigate={navigate} className="btn btn--primary">{MAIN_ACTION}<Arrow /></Link>
              <Link to="tracking" navigate={navigate} className="btn btn--secondary">Track an order</Link>
            </div>
          </div>
          <div className="hero__stage">
            <img src={imgSrc(imageBank.hero, 1800)} srcSet={[900, 1800, 2600, 3840].map((w) => `${imgSrc(imageBank.hero, w)} ${w}w`).join(', ')} sizes="100vw" alt="A glass perfume bottle and two small jars of face cream on a golden surface, lit by the sun" style={{ '--ly-pos': '50% 42%' }} fetchPriority="high" />
          </div>
        </div></div>
      </section>

      <section className="section" id="ranges" aria-labelledby="ranges-h">
        <div className="wrap">
          <div className="section-head section-head--row">
            <div><h2 id="ranges-h">Four ranges. <span className="muted">Each priced from its lowest item in stock.</span></h2></div>
            <Link to="categories" navigate={navigate} className="link">See every category</Link>
          </div>
          <div className="ranges">
            {ranges.map((cat) => {
              const from = priceFrom(products, cat.slug);
              return (
                <Link key={cat.id} to="shop" params={{ category: cat.slug }} navigate={navigate} className="tile">
                  <div className="tile__media"><img src={imgSrc(cat.image, 640)} alt={`${cat.name} at GlowOut gh`} loading="lazy" /></div>
                  <div><h3>{cat.name}</h3><p>{from ? `From ${money(from, cur)}` : cat.subtitle}</p></div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {featured.length > 0 && (
      <section className="section" id="in-stock" aria-labelledby="stock-h">
        <div className="wrap">
          <div className="section-head section-head--row">
            <div><h2 id="stock-h">Featured products in stock</h2></div>
            <Link to="shop" navigate={navigate} className="link">See all {products.length} products</Link>
          </div>
          <div className="shelf">
            {featured.map((p) => <ProductCard key={p.id} product={p} navigate={navigate} compact />)}
          </div>
        </div>
      </section>
      )}

      <section className="section ground-inverse" id="wigs" aria-labelledby="wigs-h">
        <div className="wrap">
          <div className="section-head section-head--row">
            <div>
              <h2 id="wigs-h">Lace wigs, ready to wear</h2>
              <p>{wigs.length ? `${wigs.length} units in stock, from ${money(Math.min(...wigs.map((w) => Number(w.price) || 0)), cur)}, each with a lace finish.` : 'Ready-to-wear units with a lace finish, each listed with its price.'}</p>
            </div>
            <Link to="shop" params={{ category: 'wigs' }} navigate={navigate} className="link">Shop all wigs</Link>
          </div>
          <figure className="develop develop--wide" data-moment="picture-develops">
            <img src={imgSrc(imageBank.wigModel, 1600)} alt="A woman wearing a long, dark body wave wig, the hair moving as she turns" width="1600" height="2000" loading="lazy" />
          </figure>
        </div>
      </section>

      <section className="section" id="skincare" aria-labelledby="skin-h">
        <div className="wrap">
          <div className="section-head section-head--row">
            <div><h2 id="skin-h">Skincare and body care. <span className="muted">Serums, moisturisers and body oils for dry and uneven skin.</span></h2></div>
            <Link to="shop" params={{ category: 'skincare' }} navigate={navigate} className="link">Shop skincare</Link>
          </div>
          <div className="pair">
            <figure className="m-zoom"><img src={imgSrc(imageBank.mirror, 1000)} alt="A woman in a head towel smoothing cream into her cheek in front of a mirror" loading="lazy" /></figure>
            <figure className="m-zoom"><img src={imgSrc(imageBank.cream, 1000)} alt="Close-up of a woman dabbing white moisturiser onto her cheekbone" loading="lazy" style={{ objectPosition: '50% 40%' }} /></figure>
          </div>
        </div>
      </section>

      <section className="section" id="delivery" aria-labelledby="delivery-h">
        <div className="wrap grid">
          <div className="span-5">
            <div className="section-head">
              <h2 id="delivery-h">Delivery, payment and returns</h2>
              <p>Orders are checked and packed, then handed to a courier for any region of Ghana, with a tracking code you can follow on this site. You see the fee for your region before you pay.</p>
            </div>
            <ul className="rows rows--spec">
              <li><span className="rows__name">Standard delivery</span><span className="rows__value">{feeRangeText(settings, money)}</span></li>
              <li><span className="rows__name">Express delivery</span><span className="rows__value">{money(settings.expressDeliveryFee, cur)}</span></li>
              {!!free && <li><span className="rows__name">Free delivery</span><span className="rows__value">Over {money(free, cur)}{freeDeliveryEverywhere(settings) ? '' : ', most regions'}</span></li>}
              <li><span className="rows__name">Payment</span><span className="rows__value">Mobile Money or card</span></li>
              <li><span className="rows__name">Tracking</span><span className="rows__value">From checkout to your door</span></li>
              <li><span className="rows__name">Returns</span><span className="rows__value">Requested from your account</span></li>
            </ul>
            <p className="mt-8"><Link to="faq" navigate={navigate} className="link">Read the delivery questions</Link></p>
          </div>
          <figure className="delivery__pic span-6 start-7 m-zoom">
            <img src={imgSrc(imageBank.smile, 1200)} alt="A smiling woman in a bath robe and head towel applying cream from a jar in front of a mirror" loading="lazy" />
          </figure>
        </div>
      </section>
    </>
  );
}
