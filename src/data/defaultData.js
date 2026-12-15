// Stand-in photographs (Unsplash License) until the shop's own photography replaces them; none shows another brand's label.
export const imageBank = {
  hero: 'https://images.unsplash.com/photo-1622618991746-fe6004db3a47?auto=format&fit=crop&w=1600&q=80',
  perfume: 'https://images.unsplash.com/photo-1784183972601-17a1b00ea05e?auto=format&fit=crop&w=900&q=80',
  skincare: 'https://images.unsplash.com/photo-1693004927824-f2623bbedc8b?auto=format&fit=crop&w=900&q=80',
  wigs: 'https://images.unsplash.com/photo-1663582816222-0058880a9fdc?auto=format&fit=crop&w=900&q=80',
  bodycare: 'https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=900&q=80',
  wigModel: 'https://images.unsplash.com/photo-1645736279976-59f8fd22720c?auto=format&fit=crop&w=1200&q=80',
  mirror: 'https://images.unsplash.com/photo-1775642548371-861fab6cea75?auto=format&fit=crop&w=1000&q=80',
  cream: 'https://images.unsplash.com/photo-1693004925174-d9e06209d0ee?auto=format&fit=crop&w=1000&q=80',
  profile: 'https://images.unsplash.com/photo-1527203561188-dae1bc1a417f?auto=format&fit=crop&w=1600&q=80',
  smile: 'https://images.unsplash.com/photo-1648203276014-20f97ba1f817?auto=format&fit=crop&w=1200&q=80',
  about: 'https://images.unsplash.com/photo-1645736279976-59f8fd22720c?auto=format&fit=crop&w=1200&q=80',
  blog: 'https://images.unsplash.com/photo-1521590832167-7bcbfaa6381f?auto=format&fit=crop&w=900&q=80'
};

export const defaultSettings = {
  storeName: 'GlowOut gh',
  tagline: 'Perfumes · Skincare · Wigs',
  announcement: '',
  email: 'hello@glowoutghbeauty.com',
  phone: '+233 54 189 6440',
  whatsapp: '+233541896440',
  address: 'Ghana',
  regionFees: {},
  currency: 'GH₵',
  taxRate: 7.5,
  deliveryFee: 35,
  expressDeliveryFee: 60,
  freeDeliveryThreshold: 800,
  instagram: 'https://instagram.com/glowoutghbeauty',
  tiktok: 'https://tiktok.com/@glowoutghbeauty',
  facebook: 'https://facebook.com/glowoutghbeauty',
  lowStockThreshold: 5
};

export const defaultCategories = [
  {
    id: 'cat_perfumes',
    slug: 'perfumes',
    name: 'Perfumes',
    subtitle: 'Signature scents, body mists and luxury fragrance picks.',
    image: imageBank.perfume,
    visible: true,
    featured: true,
    core: true,
    order: 1,
    createdAt: '2026-01-01'
  },
  {
    id: 'cat_skincare',
    slug: 'skincare',
    name: 'Skincare',
    subtitle: 'Clean routines for glow, hydration and daily confidence.',
    image: imageBank.skincare,
    visible: true,
    featured: true,
    core: true,
    order: 2,
    createdAt: '2026-01-01'
  },
  {
    id: 'cat_wigs',
    slug: 'wigs',
    name: 'Wigs',
    subtitle: 'Ready-to-wear hair units, care kits and beauty styling support.',
    image: imageBank.wigs,
    visible: true,
    featured: true,
    core: true,
    order: 3,
    createdAt: '2026-01-01'
  },
  {
    id: 'cat_bodycare',
    slug: 'bodycare',
    name: 'Bodycare',
    subtitle: 'Body oils, lotions, scrubs and soft-skin essentials.',
    image: imageBank.bodycare,
    visible: true,
    featured: false,
    core: false,
    order: 4,
    createdAt: '2026-04-12'
  }
];

// No sample products: the catalogue comes from the API and the owner adds every item.
export const defaultProducts = [];

export const demoOrders = [];

export const defaultReturns = [];

export const defaultTeam = [];

export const demoCustomers = [];

export const blogPosts = [
  { id: 'b1', category: 'Perfume Guide', title: 'How to layer fragrance without overpowering your look', image: imageBank.perfume, excerpt: 'A simple routine for making your scent last from morning to evening.' },
  { id: 'b2', category: 'Skincare', title: 'Build a simple glow routine for busy mornings', image: imageBank.skincare, excerpt: 'Cleanse, hydrate, protect and treat without overloading your shelf.' },
  { id: 'b3', category: 'Hair', title: 'Wig care habits that keep units looking premium', image: imageBank.wigs, excerpt: 'Small care steps that protect texture, lace and overall shape.' }
];
