import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { Badge, Button, Card, EmptyState, Field, PageHero, ProductCard, SelectField, StatCard } from '../../components/Common';
import { money, todayISO } from '../../utils/helpers';
import { GHANA_REGIONS } from '../../utils/delivery';

const tabs = [
  ['overview', 'Overview'],
  ['profile', 'Profile'],
  ['addresses', 'Addresses'],
  ['orders', 'Orders'],
  ['wishlist', 'Wishlist'],
  ['returns', 'Returns'],
  ['security', 'Security']
];

export function AccountPage({ navigate }) {
  const {
    currentUser, logout, orders, wishlist, products, settings, customers, returns,
    savedAddresses, updateCurrentUserProfile, changePassword, upsertAddress, deleteAddress,
    requestReturn, toggleWishlist, addToCart
  } = useStore();
  const [activeTab, setActiveTab] = useState('overview');
  const savedProducts = products.filter((p) => wishlist.includes(p.id));
  const customerRecord = useMemo(() => currentUser ? customers.find((customer) => customer.id === currentUser.id || customer.email?.toLowerCase() === currentUser.email.toLowerCase()) : null, [customers, currentUser]);
  const customerOrders = useMemo(() => currentUser ? orders.filter((order) => order.customer?.email?.toLowerCase() === currentUser.email.toLowerCase()) : [], [orders, currentUser]);
  const customerReturns = useMemo(() => currentUser ? returns.filter((ret) => customerOrders.some((order) => order.id === ret.orderId) || ret.email?.toLowerCase() === currentUser.email.toLowerCase()) : [], [returns, customerOrders, currentUser]);
  const accountAddresses = useMemo(() => currentUser ? savedAddresses.filter((address) => address.userEmail?.toLowerCase() === currentUser.email.toLowerCase()) : [], [savedAddresses, currentUser]);

  const [profile, setProfile] = useState(() => ({
    name: currentUser?.name || '',
    email: currentUser?.email || '',
    phone: currentUser?.phone || customerRecord?.phone || '',
    city: currentUser?.city || customerRecord?.city || '',
    region: currentUser?.region || customerRecord?.region || '',
    address: currentUser?.address || customerRecord?.address || '',
    birthday: customerRecord?.birthday || '',
    beautyPreference: customerRecord?.beautyPreference || 'Perfumes'
  }));
  const [profileMessage, setProfileMessage] = useState('');
  // the account is refreshed from the server after the page opens: fill in what the form still lacks
  useEffect(() => {
    if (!currentUser) return;
    setProfile((p) => ({ ...p, phone: p.phone || currentUser.phone || '', city: p.city || currentUser.city || '', region: p.region || currentUser.region || '', address: p.address || currentUser.address || '' }));
  }, [currentUser?.phone, currentUser?.city, currentUser?.region, currentUser?.address]); // eslint-disable-line react-hooks/exhaustive-deps
  const [addressForm, setAddressForm] = useState({ label: 'Home', name: currentUser?.name || '', phone: customerRecord?.phone || '', city: customerRecord?.city || '', region: currentUser?.region || customerRecord?.region || '', address: '', landmark: '', primary: true });
  const [returnForm, setReturnForm] = useState({ orderId: '', reason: 'Wrong item', notes: '' });
  const [securityForm, setSecurityForm] = useState({ currentPassword: '', nextPassword: '', confirmPassword: '' });
  const [securityMessage, setSecurityMessage] = useState('');
  const [returnMessage, setReturnMessage] = useState('');
  const totalSpend = customerOrders.reduce((sum, order) => sum + Number(order.total || 0), 0);
  const latestOrder = customerOrders[0];

  if (!currentUser) {
    return (
      <>
        <PageHero eyebrow="My Account" title="Login required">Sign in to view your profile, saved products and order history.</PageHero>
        <section className="pb-16"><div className="container-lux"><EmptyState title="You are not logged in" action={<Button onClick={() => navigate('login')}>Sign in</Button>}>Sign in to see your orders, saved addresses and returns.</EmptyState></div></section>
      </>
    );
  }

  async function saveProfile(e) {
    e.preventDefault();
    setProfileMessage('Saving…');
    const result = await updateCurrentUserProfile(profile);
    setProfileMessage(result.ok ? 'Your details are saved. Checkout fills them in for you.' : result.message);
  }

  function saveAddress(e) {
    e.preventDefault();
    upsertAddress(addressForm);
    setAddressForm({ label: 'Home', name: currentUser.name, phone: customerRecord?.phone || '', city: '', region: '', address: '', landmark: '', primary: false });
  }

  async function submitReturn(e) {
    e.preventDefault();
    const order = customerOrders.find((item) => item.id === returnForm.orderId);
    if (!order) { setReturnMessage('Choose the order to return.'); return; }
    setReturnMessage('Sending…');
    const result = await requestReturn({
      orderId: order.id,
      customer: currentUser.name,
      email: currentUser.email,
      reason: returnForm.reason,
      status: 'requested',
      refundAmount: order.total,
      createdAt: todayISO(),
      details: returnForm.notes
    });
    setReturnMessage(result.ok ? `Your return request for ${order.id} is in. We will contact you about it by email.` : result.message);
    if (result.ok) setReturnForm({ orderId: '', reason: 'Wrong item', notes: '' });
  }

  async function updatePassword(e) {
    e.preventDefault();
    if (securityForm.nextPassword !== securityForm.confirmPassword) return setSecurityMessage('New passwords do not match.');
    setSecurityMessage('Updating password...');
    const result = await changePassword(securityForm.currentPassword, securityForm.nextPassword);
    setSecurityMessage(result.message);
    if (result.ok) setSecurityForm({ currentPassword: '', nextPassword: '', confirmPassword: '' });
  }

  return (
    <>
      <PageHero eyebrow="My Account" title={`Welcome, ${currentUser.name}`}>Your profile, addresses, orders, returns and saved items.</PageHero>
      <section className="pb-16">
        <div className="container-lux tw-grid gap-8 lg:grid-cols-[320px_1fr]">
          <Card className="h-fit min-w-0 p-6">
            {/* phones: name in one row and the sections as a sideways row of tabs, so a tapped tab's content sits right below */}
            <div className="flex items-center gap-4 lg:block">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-accent text-2xl font-black text-ink lg:h-20 lg:w-20 lg:text-3xl">{currentUser.name.slice(0, 1)}</div>
              <div className="min-w-0">
                <h3 className="font-display text-2xl font-normal lg:mt-4">{currentUser.name}</h3>
                <p className="truncate text-sm text-muted">{currentUser.email}</p>
                <div className="mt-2 lg:mt-3"><Badge>{currentUser.role}</Badge></div>
              </div>
            </div>
            <div className="no-scrollbar -mx-6 mt-5 flex gap-2 overflow-x-auto px-6 pb-1 lg:mx-0 lg:mt-6 lg:grid lg:overflow-visible lg:px-0 lg:pb-0" role="group" aria-label="Account sections">
              {tabs.map(([id, label]) => <button key={id} type="button" aria-pressed={activeTab === id} onClick={(e) => { setActiveTab(id); e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); }} className={`min-h-[44px] shrink-0 rounded-xl px-4 py-3 text-left text-sm font-bold transition ${activeTab === id ? 'bg-accent text-ink' : 'bg-surface-2 text-fg/80 hover:text-gold'}`}>{label}</button>)}
            </div>
            <div className="mt-5 flex flex-wrap gap-3 lg:mt-6 lg:grid">
              <div className={currentUser.type === 'admin' ? '' : 'hidden lg:block'}><Button className="w-full" onClick={() => navigate(currentUser.type === 'admin' ? 'admin.dashboard' : 'shop')}>{currentUser.type === 'admin' ? 'Open Dashboard' : 'Continue Shopping'}</Button></div>
              <Button variant="ghost" onClick={logout}>Logout</Button>
            </div>
          </Card>

          <div className="tw-grid gap-6">
            {activeTab === 'overview' && (
              <>
                <div className="tw-grid gap-4 md:grid-cols-4">
                  <StatCard label="Orders" value={customerOrders.length} />
                  <StatCard label="Wishlist" value={savedProducts.length} />
                  <StatCard label="Returns" value={customerReturns.length} />
                  <StatCard label="Spend" value={money(totalSpend, settings.currency)} />
                </div>
                <div className="tw-grid gap-6 xl:grid-cols-2">
                  <Card className="p-6">
                    <h3 className="font-display text-2xl font-normal">Latest Order</h3>
                    {latestOrder ? <div className="mt-4 rounded-2xl bg-surface-2 p-5"><p className="font-bold text-gold">{latestOrder.id}</p><p className="mt-1 text-sm text-muted">{new Date(latestOrder.createdAt).toLocaleDateString()} · {latestOrder.status}</p><p className="mt-3 text-2xl font-bold">{money(latestOrder.total, settings.currency)}</p><Button className="mt-4" variant="outline" onClick={() => navigate('tracking', { order: latestOrder.id })}>Track Order</Button></div> : <p className="mt-3 text-muted">No orders yet.</p>}
                  </Card>
                  <Card className="p-6">
                    <h3 className="font-display text-2xl font-normal">Account Quick Actions</h3>
                    <div className="mt-4 tw-grid gap-3 sm:grid-cols-2"><Button variant="ghost" onClick={() => setActiveTab('addresses')}>Add Address</Button><Button variant="ghost" onClick={() => setActiveTab('returns')}>Request Return</Button><Button variant="ghost" onClick={() => navigate('wishlist')}>Open Wishlist</Button><Button variant="ghost" onClick={() => navigate('contact')}>Contact Support</Button></div>
                  </Card>
                </div>
              </>
            )}

            {activeTab === 'profile' && (
              <Card className="p-6">
                <h3 className="font-display text-2xl font-normal">Profile Details</h3>
                <form onSubmit={saveProfile} className="mt-6 tw-grid gap-4">
                  <div className="tw-grid gap-4 md:grid-cols-2"><Field label="Full Name" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /><Field label="Email" type="email" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} /></div>
                  <div className="tw-grid gap-4 md:grid-cols-2"><Field label="Phone" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} /><Field label="City or town" value={profile.city} onChange={(e) => setProfile({ ...profile, city: e.target.value })} /><SelectField label="Region" value={profile.region || ''} onChange={(e) => setProfile({ ...profile, region: e.target.value })}><option value="">Choose your region</option>{GHANA_REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}</SelectField></div>
                  <Field label="Delivery address" value={profile.address} onChange={(e) => setProfile({ ...profile, address: e.target.value })} placeholder="Area, street and a landmark" autoComplete="street-address" />
                  {profileMessage && <p className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-3 text-sm text-emerald-800">{profileMessage}</p>}
                  <Button className="w-fit" type="submit">Save Profile</Button>
                </form>
              </Card>
            )}

            {activeTab === 'addresses' && (
              <div className="tw-grid gap-6">
                <Card className="p-6"><h3 className="font-display text-2xl font-normal">Saved Addresses</h3>{accountAddresses.length ? <div className="mt-5 tw-grid gap-4 md:grid-cols-2">{accountAddresses.map((address) => <div key={address.id} className="rounded-2xl bg-surface-2 p-4"><div className="flex items-center justify-between"><p className="font-bold text-gold">{address.label}</p>{address.primary && <Badge>Primary</Badge>}</div><p className="mt-2 text-sm text-fg">{address.name} · {address.phone}</p><p className="mt-1 text-sm text-muted">{address.address}, {address.city}</p>{address.landmark && <p className="mt-1 text-xs text-muted">Landmark: {address.landmark}</p>}<Button variant="danger" className="mt-4" onClick={() => deleteAddress(address.id)}>Remove</Button></div>)}</div> : <p className="mt-3 text-muted">No saved addresses yet.</p>}</Card>
                <Card className="p-6"><h3 className="font-display text-2xl font-normal">Add Delivery Address</h3><form onSubmit={saveAddress} className="mt-6 tw-grid gap-4"><div className="tw-grid gap-4 md:grid-cols-2"><Field label="Label" value={addressForm.label} onChange={(e) => setAddressForm({ ...addressForm, label: e.target.value })} /><Field label="Receiver Name" value={addressForm.name} onChange={(e) => setAddressForm({ ...addressForm, name: e.target.value })} /></div><div className="tw-grid gap-4 md:grid-cols-2"><Field label="Phone" value={addressForm.phone} onChange={(e) => setAddressForm({ ...addressForm, phone: e.target.value })} /><Field label="City or town" value={addressForm.city} onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })} /><SelectField label="Region" value={addressForm.region || ''} onChange={(e) => setAddressForm({ ...addressForm, region: e.target.value })}><option value="">Choose your region</option>{GHANA_REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}</SelectField></div><Field label="Address" value={addressForm.address} onChange={(e) => setAddressForm({ ...addressForm, address: e.target.value })} /><Field label="Landmark" value={addressForm.landmark} onChange={(e) => setAddressForm({ ...addressForm, landmark: e.target.value })} /><label className="flex items-center gap-3 text-sm text-fg/80"><input type="checkbox" checked={addressForm.primary} onChange={(e) => setAddressForm({ ...addressForm, primary: e.target.checked })} /> Make this primary address</label><Button className="w-fit" type="submit">Save Address</Button></form></Card>
              </div>
            )}

            {activeTab === 'orders' && (
              <Card className="p-6"><h3 className="font-display text-2xl font-normal">Order History</h3>{customerOrders.length ? <div className="mt-4 space-y-3">{customerOrders.map((order) => <div key={order.id} className="rounded-2xl bg-surface-2 p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-bold text-gold">{order.id}</p><p className="text-sm text-muted">{new Date(order.createdAt).toLocaleDateString()} · {order.status} · {order.paymentMethod}</p></div><p className="font-bold">{money(order.total, settings.currency)}</p><Button variant="outline" onClick={() => navigate('tracking', { order: order.id })}>Track</Button></div><div className="mt-3 tw-grid gap-2 text-sm text-muted">{order.items.map((item) => <p key={`${order.id}-${item.name}`}>{item.qty} × {item.name} — {money(item.price, settings.currency)}</p>)}</div></div>)}</div> : <EmptyState title="No orders yet" action={<Button onClick={() => navigate('shop')}>Start Shopping</Button>}>Orders placed with this email will appear here.</EmptyState>}</Card>
            )}

            {activeTab === 'wishlist' && (
              <Card className="p-6"><h3 className="font-display text-2xl font-normal">Saved Products</h3>{savedProducts.length ? <div className="mt-5 tw-grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{savedProducts.map((p) => <div key={p.id}><ProductCard product={p} navigate={navigate} compact /><div className="mt-2 tw-grid grid-cols-2 gap-2"><Button variant="ghost" onClick={() => addToCart(p.id)}>Move to Cart</Button><Button variant="danger" onClick={() => toggleWishlist(p.id)}>Remove</Button></div></div>)}</div> : <EmptyState title="No saved products" action={<Button onClick={() => navigate('shop')}>Browse Products</Button>}>Save products you love so you can find them again quickly.</EmptyState>}</Card>
            )}

            {activeTab === 'returns' && (
              <div className="tw-grid gap-6">
                <Card className="p-6"><h3 className="font-display text-2xl font-normal">Return Requests</h3>{customerReturns.length ? <div className="mt-4 space-y-3">{customerReturns.map((ret) => <div key={ret.id} className="rounded-2xl bg-surface-2 p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-bold text-fg">Return for {ret.orderId}</p><p className="text-sm text-muted">{ret.reason} · requested {new Date(ret.createdAt).toLocaleDateString()}</p></div><Badge status={ret.status}>{ret.status}</Badge></div><p className="mt-2 text-sm text-muted">{ret.notes}</p></div>)}</div> : <p className="mt-3 text-muted">No return requests yet.</p>}</Card>
                <Card className="p-6"><h3 className="font-display text-2xl font-normal">Request a Return</h3><form onSubmit={submitReturn} className="mt-6 tw-grid gap-4"><SelectField label="Order" value={returnForm.orderId} onChange={(e) => setReturnForm({ ...returnForm, orderId: e.target.value })} required><option value="">Select order</option>{customerOrders.map((order) => <option key={order.id} value={order.id}>{order.id} — {money(order.total, settings.currency)}</option>)}</SelectField><SelectField label="Reason" value={returnForm.reason} onChange={(e) => setReturnForm({ ...returnForm, reason: e.target.value })}><option>Wrong item</option><option>Damaged item</option><option>Size or fit issue</option><option>Changed mind</option><option>Other</option></SelectField><Field as="textarea" label="Notes" value={returnForm.notes} onChange={(e) => setReturnForm({ ...returnForm, notes: e.target.value })} />{returnMessage && <p role="status" className="rounded-xl border border-line/20 bg-accent/15 p-3 text-sm">{returnMessage}</p>}<Button className="w-fit" disabled={!customerOrders.length} type="submit">Submit Return Request</Button></form></Card>
              </div>
            )}

            {activeTab === 'security' && (
              <Card className="p-6"><h3 className="font-display text-2xl font-normal">Security</h3><p className="mt-2 text-sm leading-6 text-muted">Change your account password. Use at least 8 characters with a mix of letters and numbers.</p><form onSubmit={updatePassword} className="mt-6 tw-grid gap-4"><Field label="Current Password" type="password" value={securityForm.currentPassword} onChange={(e) => setSecurityForm({ ...securityForm, currentPassword: e.target.value })} /><div className="tw-grid gap-4 md:grid-cols-2"><Field label="New Password" type="password" value={securityForm.nextPassword} onChange={(e) => setSecurityForm({ ...securityForm, nextPassword: e.target.value })} /><Field label="Confirm New Password" type="password" value={securityForm.confirmPassword} onChange={(e) => setSecurityForm({ ...securityForm, confirmPassword: e.target.value })} /></div>{securityMessage && <p className="rounded-xl border border-line/20 bg-accent/15 p-3 text-sm text-gold">{securityMessage}</p>}<Button className="w-fit" type="submit">Update Password</Button></form></Card>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
