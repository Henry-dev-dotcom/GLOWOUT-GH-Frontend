import { Button } from './Common';
import { useStore } from '../context/StoreContext';
import { can, PAGE_PERMISSION } from '../utils/access';

const adminNav = [
  ['admin.dashboard', 'Overview', '🏠'],
  ['admin.products', 'Product Manager', '🧴'],
  ['admin.categories', 'Categories', '🗂️'],
  ['admin.orders', 'Orders', '📦'],
  ['admin.returns', 'Returns', '↩️'],
  ['admin.customers', 'Customers', '👥'],
  ['admin.messages', 'Messages', '✉️'],
  ['admin.analytics', 'Analytics', '📊'],
  ['admin.marketing', 'Marketing', '📣'],
  ['admin.finance', 'Finance Reports', '💰'],
  ['admin.settings', 'Store Settings', '⚙️'],
  ['admin.team', 'Team & Access', '🔐']
];

export function AdminLayout({ view, navigate, title, children }) {
  const { currentUser, logout } = useStore();
  const userLabel = currentUser?.name || 'Admin User';
  // each role only sees the pages it can use; the API refuses the rest anyway
  const nav = adminNav.filter(([id]) => can(currentUser, PAGE_PERMISSION[id]));
  return (
    <div className="theme-admin ground-inverse min-h-screen bg-surface-0 text-white">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 border-r border-[rgba(201,169,110,.12)] bg-surface-1 p-5 lg:block">
        <button onClick={() => navigate('home')} className="mb-6 block font-display text-2xl font-bold">GlowOut <span className="text-gold">gh</span></button>
        <div className="mb-4 rounded-2xl border border-gold/20 bg-gold/10 p-4 text-sm text-gold-light"><p className="font-bold">{userLabel}</p><p className="mt-1 text-xs opacity-80">{currentUser?.role || 'Admin access'}</p></div>
        <nav className="space-y-1">
          {nav.map(([id, label, icon]) => <button key={id} onClick={() => navigate(id)} aria-current={view === id ? 'page' : undefined} className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold transition ${view === id ? 'bg-gold text-ink' : 'text-[#D9D0C7] hover:bg-surface-2 hover:text-gold'}`}><span>{icon}</span><span>{label}</span></button>)}
        </nav>
      </aside>
      <div className="lg:pl-72">
        <header className="sticky top-0 z-30 border-b border-[rgba(201,169,110,.12)] bg-ink/90 px-4 py-4 backdrop-blur-xl lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><p className="section-eyebrow">Admin</p><h1 className="font-display text-2xl font-bold sm:text-3xl">{title}</h1></div>
            <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => navigate('home')}>View Store</Button><span className="hidden lg:inline-flex"><Button variant="ghost" onClick={() => navigate('admin.dashboard')}>Dashboard</Button></span>{currentUser && <Button variant="ghost" onClick={() => { logout(); navigate('login'); }}>Logout</Button>}</div>
          </div>
          <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto pb-1 lg:hidden">
            {nav.map(([id, label, icon]) => <button key={id} onClick={() => navigate(id)} aria-current={view === id ? 'page' : undefined} ref={view === id ? (el) => el?.scrollIntoView({ block: 'nearest', inline: 'center' }) : undefined} className={`min-h-[44px] shrink-0 rounded-full px-4 py-2 text-sm ${view === id ? 'bg-gold text-ink' : 'bg-surface-2 text-[#D9D0C7]'}`}>{icon} {label}</button>)}
          </div>
        </header>
        <main id="admin-main" className="p-4 pb-24 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
