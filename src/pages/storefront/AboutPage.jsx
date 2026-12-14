import { useStore } from '../../context/StoreContext';
import { imageBank } from '../../data/defaultData';
import { Arrow, Button, Link, PageHero, imgSrc } from '../../components/Common';
import { feeRangeText, freeDeliveryEverywhere } from '../../utils/delivery';
import { money, safeNumber } from '../../utils/helpers';

// The about page: who sells what, how an order travels, where to ask. Every figure comes from the
// store's own settings and catalogue, so it stays true when the admin changes them.
export function AboutPage({ navigate }) {
  const { products, visibleCategories, settings } = useStore();
  const cur = settings.currency;
  const free = safeNumber(settings.freeDeliveryThreshold);
  const ranges = visibleCategories.map((c) => {
    const items = products.filter((p) => p.category === c.slug && p.available);
    return { ...c, count: items.length, from: items.length ? Math.min(...items.map((p) => safeNumber(p.price))) : 0 };
  });

  const steps = [
    ['Order', `On this site, or on WhatsApp${settings.whatsapp ? ` at ${settings.whatsapp}` : ''} if you would rather talk it through.`],
    ['Pay', 'Mobile Money or card at checkout. We confirm the payment before anything leaves.'],
    ['Packed', 'Each order is checked and packed by our team, then handed to a courier for delivery to any of Ghana\'s 16 regions.'],
    ['Delivered', `Standard delivery ${feeRangeText(settings, money)}${free ? `, free over ${money(free, cur)}${freeDeliveryEverywhere(settings) ? '' : ' in most regions'}` : ''}. Track it from your account.`]
  ];

  return (
    <>
      <PageHero eyebrow="About" title="A Ghanaian shop for wigs, perfume and skincare" image={imageBank.about}>
        We sell lace wigs, perfume, skincare and body care online, with the price and the stock shown on every item, and deliver to every region of Ghana, from Greater Accra to the Upper West.
      </PageHero>

      <section className="pb-20">
        <div className="container-lux">
          <h2 className="heading-md">What we sell</h2>
          <div className="mt-8 tw-grid grid-cols-2 gap-6 lg:grid-cols-4">
            {ranges.map((range) => (
              <Link key={range.slug} to="shop" params={{ category: range.slug }} navigate={navigate} className="group block">
                <div className="aspect-[4/5] overflow-hidden rounded-[20px] bg-surface-2">
                  {range.image && <img src={imgSrc(range.image, 700)} alt={range.name} loading="lazy" className="img-cover transition-transform duration-500 group-hover:scale-[1.03]" />}
                </div>
                <h3 className="mt-4 text-lg">{range.name}</h3>
                <p className="text-sm text-muted">{range.count} in stock{range.count ? `, from ${money(range.from, cur)}` : ''}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="pb-20">
        <div className="container-lux tw-grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <div>
            <h2 className="heading-md">How an order reaches you</h2>
            <p className="mt-4 max-w-[48ch] leading-7 text-muted">Four steps from the shop to your door. The questions page covers the details.</p>
            <p className="mt-6"><Link to="faq" navigate={navigate} className="inline-flex min-h-[44px] items-center gap-2 underline-offset-4 hover:underline">Read the delivery questions <Arrow /></Link></p>
          </div>
          <ol className="border-t border-line/15">
            {steps.map(([title, body], i) => (
              <li key={title} className="tw-grid grid-cols-[48px_1fr] gap-4 border-b border-line/15 py-5">
                <span className="text-muted">{String(i + 1).padStart(2, '0')}</span>
                <div>
                  <h3 className="text-lg">{title}</h3>
                  <p className="mt-1 leading-7 text-muted">{body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="pb-20">
        <div className="container-lux">
          <div className="tw-grid items-center gap-8 rounded-[20px] bg-surface-2 p-8 md:grid-cols-[1fr_auto] md:p-10">
            <div>
              <h2 className="heading-md">Ask before you buy</h2>
              <p className="mt-3 max-w-[56ch] leading-7 text-muted">Not sure which wig length, scent or serum suits you? Send us a message and we will help you choose.</p>
            </div>
            <Button onClick={() => navigate('contact')}>Send us a message <Arrow /></Button>
          </div>
        </div>
      </section>
    </>
  );
}
