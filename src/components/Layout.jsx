import { useEffect, useState } from 'react';
import { Heart, Home, ShoppingBag, Sparkles, User } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Arrow, Link, imgSrc } from './Common';
import { useWide } from '../hooks/useWide';
import { InstallButton, InstallHost } from './InstallApp';
import { FloatingWhatsApp } from './WhatsAppButton';

// Dealt (sections.md): nav-cards, footer-dark, close-photo, rhythm dark-band, buttons arrow, mark stack.
export const MAIN_ACTION = 'Shop the collection';

const navWords = [
  ['about', 'About'],
  ['blog', 'Journal'],
  ['faq', 'Help'],
  ['contact', 'Contact']
];

function Logo({ navigate, storeName }) {
  return <Link to="home" navigate={navigate} className="nav__logo"><span className="mark" data-mark="stack" aria-hidden="true" />{storeName || 'GlowOut gh'}</Link>;
}

function priceFrom(products, slug) {
  const prices = products.filter((p) => p.category === slug && p.available).map((p) => Number(p.price) || 0).filter(Boolean);
  return prices.length ? Math.min(...prices) : 0;
}

export function Header({ view, navigate }) {
  const { settings, cartItems, wishlist, products, currentUser, visibleCategories } = useStore();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  // a click inside the Shop panel closes it until the pointer leaves, even when the page stays 'shop'
  const [menuShut, setMenuShut] = useState(false);
  function shutMenu(event) {
    if (!event.target.closest('a')) return;
    setMenuShut(true);
    setOpen(false);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }
  const cartCount = cartItems.reduce((sum, item) => sum + (Number(item.qty) || 1), 0);
  useEffect(() => { setOpen(false); }, [view]);
  useWide(() => setOpen(false));
  useEffect(() => {
    const onKey = (event) => { if (event.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    document.documentElement.style.overflow = open ? 'hidden' : '';
    return () => { document.documentElement.style.overflow = ''; };
  }, [open]);

  function submitSearch(e) {
    e.preventDefault();
    setOpen(false);
    navigate('shop', query.trim() ? { q: query.trim() } : {});
  }

  const cards = visibleCategories.slice(0, 4);
  // the admin's announcement banner (Settings), one line above the bar
  const note = settings.announcementActive && String(settings.announcement || '').trim();
  const current = (id) => (view === id ? 'page' : undefined);

  return (
    <header className={`nav${open ? ' is-open' : ''}${note ? ' nav--note' : ''}`}>
      <a className="skip-link" href="#top">Skip to content</a>
      {note && <p className="nav__note">{note}</p>}
      <div className="wrap nav__bar">
        <Logo navigate={navigate} storeName={settings.storeName} />
        <nav className="nav__links" aria-label="Main">
          <div className="nav__sheet-search">
            <form onSubmit={submitSearch} role="search"><label className="label" htmlFor="sheet-search">Search products</label><input id="sheet-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search wigs, perfume, serums…" /></form>
          </div>
          <div className={`nav__item${menuShut ? ' is-shut' : ''}`} onMouseLeave={() => setMenuShut(false)} onClickCapture={shutMenu}>
            <Link to="shop" navigate={navigate} className="nav__link" aria-current={current('shop')}>Shop <svg className="chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg></Link>
            {!!cards.length && (
              <div className="nav__menu">
                <div className="wrap grid">
                  {cards.map((cat) => {
                    const from = priceFrom(products, cat.slug);
                    return (
                      <Link key={cat.id} to="shop" params={{ category: cat.slug }} navigate={navigate} className={`menu-card ${cards.length === 4 ? 'span-3' : 'span-4'}`}>
                        <div className="panel"><img src={imgSrc(cat.image, 520)} alt="" loading="lazy" /></div>
                        <span className="t-card">{cat.name}</span>
                        <span className="muted">{from ? `From ${settings.currency} ${from}` : cat.subtitle}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          {navWords.map(([id, label]) => <div className="nav__item" key={id}><Link to={id} navigate={navigate} className="nav__link" aria-current={current(id)}>{label}</Link></div>)}
          <div className="nav__item nav__install"><InstallButton className="nav__link" onClick={() => setOpen(false)} /></div>
        </nav>
        <div className="nav__actions">
          <Link to="wishlist" navigate={navigate} className="nav__link" aria-label={`Saved items: ${wishlist.length}`}>Saved {wishlist.length > 0 && <span className="nav__count">{wishlist.length}</span>}</Link>
          <Link to="cart" navigate={navigate} className="nav__link" aria-label={`Cart: ${cartCount} items`}>Cart {cartCount > 0 && <span key={cartCount} className="nav__count bump">{cartCount}</span>}</Link>
          <Link to={currentUser ? 'account' : 'login'} navigate={navigate} className="nav__link">{currentUser ? 'Account' : 'Sign in'}</Link>
          {currentUser?.type === 'admin' && <Link to="admin.dashboard" navigate={navigate} className="nav__link">Admin</Link>}
          <Link to="shop" navigate={navigate} className="btn btn--primary">{MAIN_ACTION}</Link>
        </div>
        <Link to="cart" navigate={navigate} className="nav__bag" aria-label={`Cart: ${cartCount} items`}><ShoppingBag size={18} aria-hidden="true" />{cartCount > 0 ? <span key={cartCount} className="nav__count bump">{cartCount}</span> : 'Cart'}</Link>
        <button className="nav__toggle" type="button" aria-expanded={open} aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen((o) => !o)}>
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">{open ? <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /> : <path d="M2 5h14M2 13h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />}</svg>
        </button>
      </div>
    </header>
  );
}

function QuickBar({ view, navigate, wishlistCount, cartCount, signedIn }) {
  const items = [['home', 'Home', Home], ['shop', 'Shop', Sparkles], ['wishlist', 'Saved', Heart, wishlistCount], [signedIn ? 'account' : 'login', signedIn ? 'Account' : 'Sign in', User]];
  return (
    <nav className="quickbar" aria-label="Quick links">
      {items.map(([id, label, Icon, count]) => (
        <Link key={id} to={id} navigate={navigate} aria-current={view === id ? 'page' : undefined}>
          <span className="quickbar__icon"><Icon size={20} strokeWidth={1.75} aria-hidden="true" />{Number(count) > 0 && <span className="nav__count">{count}</span>}</span>
          <span className="quickbar__label">{label}</span>
        </Link>
      ))}
    </nav>
  );
}

function FooterLinks({ navigate }) {
  const { settings, visibleCategories } = useStore();
  const wa = String(settings.whatsapp || '').replace(/[^\d]/g, '');
  const year = new Date().getFullYear();
  return (
    <div className="closing__links">
      <div className="grid">
        <div className="span-4 stack-4">
          <Logo navigate={navigate} storeName={settings.storeName} />
          <p className="footer__lede">Wigs, perfume and skincare, delivered to every region of Ghana.</p>
        </div>
        <div className="span-2 footer__col"><h3>Shop</h3><ul>{visibleCategories.slice(0, 5).map((c) => <li key={c.id}><Link to="shop" params={{ category: c.slug }} navigate={navigate}>{c.name}</Link></li>)}</ul></div>
        <div className="span-2 footer__col"><h3>Orders</h3><ul><li><Link to="tracking" navigate={navigate}>Track an order</Link></li><li><Link to="returns" navigate={navigate}>Returns</Link></li><li><Link to="faq" navigate={navigate}>Questions</Link></li><li><Link to="account" navigate={navigate}>Your account</Link></li></ul></div>
        <div className="span-2 footer__col"><h3>Company</h3><ul><li><Link to="about" navigate={navigate}>About</Link></li><li><Link to="blog" navigate={navigate}>Journal</Link></li><li><Link to="reviews" navigate={navigate}>Reviews</Link></li></ul></div>
        <div className="span-2 footer__col"><h3>Contact</h3><ul>{wa && <li><a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer">WhatsApp</a></li>}{settings.email && <li><a href={`mailto:${settings.email}`}>Email us</a></li>}<li><Link to="contact" navigate={navigate}>Contact form</Link></li><li><InstallButton className="footer__btn" /></li>{[['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['facebook', 'Facebook']].filter(([k]) => /^https?:\/\//.test(settings[k] || '')).map(([k, label]) => <li key={k}><a href={settings[k]} target="_blank" rel="noopener noreferrer">{label}</a></li>)}</ul></div>
      </div>
      <div className="footer__legal">
        <span><span>&copy; {year} {settings.storeName || 'GlowOut gh'}</span><Link to="privacy" navigate={navigate}>Privacy</Link><Link to="terms" navigate={navigate}>Terms</Link></span>
        <div className="socials" />
        <details className="credits"><summary>Photographs via Unsplash</summary><p>Stand-in photographs from Unsplash (Unsplash License), shown until the shop's own product photography replaces them.</p></details>
      </div>
    </div>
  );
}

// The home page ends on footer.closing (the close and the links in one screen, layout-v4.md); inner pages
// end on the same dark footer without the close row.
export function Footer({ navigate, closing = null }) {
  if (closing) {
    return (
      <footer className="footer closing footer--dark ground-inverse" id="contact" aria-labelledby="close-h">
        <div className="wrap">{closing}<FooterLinks navigate={navigate} /></div>
      </footer>
    );
  }
  return (
    <footer className="footer footer--dark ground-inverse site-footer">
      <div className="wrap"><FooterLinks navigate={navigate} /></div>
    </footer>
  );
}

export function ClosePhoto({ navigate, title, line, image, alt }) {
  return (
    <div className="closing__cta close--photo">
      <div className="close__head">
        <div className="section-head"><h2 id="close-h">{title}</h2><p>{line}</p></div>
        <Link to="shop" navigate={navigate} className="btn btn--primary">{MAIN_ACTION}<Arrow /></Link>
      </div>
      <figure className="close__pic"><img src={image} alt={alt} loading="lazy" /></figure>
    </div>
  );
}

export function StoreLayout({ view, navigate, children, closing = null }) {
  const { cartItems, wishlist, currentUser } = useStore();
  const isHome = view === 'home';
  const cartCount = cartItems.reduce((sum, item) => sum + (Number(item.qty) || 1), 0);
  return (
    <>
      <Header view={view} navigate={navigate} />
      <main id="top">{isHome ? children : <div className="page">{children}</div>}</main>
      <Footer navigate={navigate} closing={isHome ? closing : null} />
      {!isHome && <QuickBar view={view} navigate={navigate} wishlistCount={wishlist.length} cartCount={cartCount} signedIn={!!currentUser} />}
      {!isHome && <FloatingWhatsApp />}
      <InstallHost view={view} />
    </>
  );
}
