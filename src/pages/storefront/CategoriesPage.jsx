import { useStore } from '../../context/StoreContext';
import { PageHero, Reveal } from '../../components/Common';

export function CategoriesPage({ navigate }) {
  const { visibleCategories, products } = useStore();
  return (
    <>
      <PageHero eyebrow="Categories" title="Shop by range">Four ranges, each with its prices and what is in stock today.</PageHero>
      <section className="pb-16">
        <div className="container-lux tw-grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          {visibleCategories.map((cat, i) => {
            const count = products.filter((p) => p.category === cat.slug).length;
            return (
              <Reveal key={cat.id} delay={i * 70} as="button" onClick={() => navigate('shop', { category: cat.slug })} className="group overflow-hidden rounded-3xl border border-line/15 bg-surface-1 text-left transition hover:-translate-y-1 hover:border-line/20">
                <div className="h-64 product-image transition duration-500 group-hover:scale-105" style={{ backgroundImage: `url(${cat.image})` }} />
                <div className="p-6">
                  <div className="mb-3 flex items-center justify-between">
                    {cat.featured && <span className="badge">Featured</span>}
                    <span className="ml-auto text-sm text-muted">{count} items</span>
                  </div>
                  <h3 className="font-display text-2xl font-normal">{cat.name}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted">{cat.subtitle}</p>
                </div>
              </Reveal>
            );
          })}
        </div>
      </section>
    </>
  );
}
