import { useEffect, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { can, PAGE_PERMISSION } from '../utils/access';
import { useWide } from '../hooks/useWide';
import { AdminIcon } from './AdminIcon';
import { ConfirmHost } from './ConfirmSheet';

// The menu in the order the work comes: the daily jobs first, set-up last.
const groups = [
  ['Daily work', [
    ['admin.dashboard', 'Overview', 'layout-dashboard'],
    ['admin.orders', 'Orders', 'shopping-bag'],
    ['admin.products', 'Products', 'package'],
    ['admin.messages', 'Messages', 'mail'],
    ['admin.returns', 'Returns', 'undo-2']
  ]],
  ['Store', [
    ['admin.categories', 'Categories', 'folder-tree'],
    ['admin.customers', 'Customers', 'users'],
    ['admin.marketing', 'Marketing', 'megaphone']
  ]],
  ['Reports', [
    ['admin.analytics', 'Sales', 'chart-line'],
    ['admin.finance', 'Finance', 'wallet']
  ]],
  ['Setup', [
    ['admin.settings', 'Settings', 'settings'],
    ['admin.team', 'Team and access', 'shield-check'],
    ['admin.activity', 'Activity log', 'search']
  ]]
];

const OPEN_ORDER = ['pending', 'processing', 'packed'];
const OPEN_RETURN = ['requested', 'reviewing'];

function NavList({ view, navigate, counts, user, onPick }) {
  return (
    <nav aria-label="Admin" className="space-y-6">
      {groups.map(([group, items]) => {
        const shown = items.filter(([id]) => can(user, PAGE_PERMISSION[id]));
        if (!shown.length) return null;
        return (
          <div key={group}>
            <p className="mb-1 px-3 text-[12px] font-medium uppercase tracking-[.12em] text-muted">{group}</p>
            <ul className="space-y-0.5">
              {shown.map(([id, label, icon]) => {
                const active = view === id;
                return (
                  <li key={id}>
                    <button onClick={() => { navigate(id); onPick?.(); }} aria-current={active ? 'page' : undefined}
                      className={`flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 text-left text-[15px] transition-colors ${active ? 'bg-accent/15 text-gold-light' : 'text-fg/80 hover:bg-surface-2 hover:text-fg'}`}>
                      <AdminIcon name={icon} size={18} className={active ? 'text-gold' : 'text-muted'} />
                      <span className="flex-1">{label}</span>
                      {counts[id] > 0 && <span className="min-w-[22px] rounded-full bg-accent px-1.5 text-center text-[12px] font-semibold leading-[22px] text-ink" aria-label={`${counts[id]} waiting`}>{counts[id]}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

export function AdminLayout({ view, navigate, title, lead, actions, children }) {
  const { currentUser, logout, orders = [], returns = [] } = useStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const counts = {
    'admin.orders': orders.filter((o) => OPEN_ORDER.includes(o.status)).length,
    'admin.returns': returns.filter((r) => OPEN_RETURN.includes(r.status)).length
  };
  const signOut = () => { logout(); navigate('login'); };
  useWide(() => setMenuOpen(false));

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [menuOpen]);

  const brand = <button onClick={() => navigate('admin.dashboard')} className="flex min-h-[44px] items-center text-xl tracking-tight">GlowOut <span className="ml-1 text-gold">gh</span></button>;
  const who = (
    <div className="flex items-center justify-between gap-3 border-t border-line/15 pt-4">
      <div className="min-w-0"><p className="truncate text-sm text-fg">{currentUser?.name || 'Signed in'}</p><p className="truncate text-[13px] text-muted">{currentUser?.role || 'Staff'}</p></div>
      <button onClick={signOut} className="flex min-h-[44px] items-center gap-2 rounded-lg px-2 text-sm text-fg/80 hover:bg-surface-2 hover:text-fg"><AdminIcon name="log-out" size={18} />Sign out</button>
    </div>
  );

  return (
    <div className="theme-admin min-h-screen">
      <a href="#admin-main" className="skip-link">Skip to content</a>
      <ConfirmHost />

      {/* desktop: the dark sidebar */}
      <aside className="admin-dark fixed inset-y-0 left-0 z-40 hidden w-64 flex-col px-4 py-5 lg:flex">
        <div className="mb-6 px-2">{brand}</div>
        <div className="no-scrollbar -mx-1 flex-1 overflow-y-auto px-1"><NavList view={view} navigate={navigate} counts={counts} user={currentUser} /></div>
        {who}
      </aside>

      {/* phone and tablet: a dark bar with the menu */}
      <header className="admin-dark sticky top-0 z-40 flex h-14 items-center justify-between px-4 lg:hidden">
        {brand}
        <button onClick={() => setMenuOpen(true)} aria-expanded={menuOpen} aria-controls="admin-menu" className="flex min-h-[44px] items-center gap-2 rounded-lg px-3 text-[15px] hover:bg-surface-2"><AdminIcon name="menu" size={20} />Menu</button>
      </header>
      {menuOpen && (
        <div id="admin-menu" role="dialog" aria-modal="true" aria-label="Admin menu" className="admin-dark fixed inset-0 z-50 flex flex-col px-4 pb-5 lg:hidden">
          <div className="flex h-14 shrink-0 items-center justify-between">{brand}<button onClick={() => setMenuOpen(false)} className="flex min-h-[44px] items-center gap-2 rounded-lg px-3 text-[15px] hover:bg-surface-2"><AdminIcon name="x" size={20} />Close</button></div>
          <div className="flex-1 overflow-y-auto py-4"><NavList view={view} navigate={navigate} counts={counts} user={currentUser} onPick={() => setMenuOpen(false)} /></div>
          <button onClick={() => { setMenuOpen(false); navigate('home'); }} className="mb-3 flex min-h-[44px] items-center gap-2 rounded-lg px-3 text-[15px] text-fg/80 hover:bg-surface-2"><AdminIcon name="store" size={18} />View the shop</button>
          {who}
        </div>
      )}

      <div className="lg:pl-64">
        <main id="admin-main" className="mx-auto max-w-[var(--admin-width)] px-4 pb-24 pt-6 sm:px-6 lg:px-10 lg:pt-10">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4 lg:mb-8">
            <div className="min-w-0">
              <h1 className="text-[28px] leading-tight tracking-tight text-fg sm:text-[34px]">{title}</h1>
              {lead && <p className="mt-1 max-w-[62ch] text-[15px] text-muted">{lead}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {actions}
              <button onClick={() => navigate('home')} className="hidden min-h-[44px] items-center gap-2 rounded-lg px-3 text-[15px] text-fg/80 hover:bg-surface-2 hover:text-fg lg:flex"><AdminIcon name="store" size={18} />View the shop</button>
            </div>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
