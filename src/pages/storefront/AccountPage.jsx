import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { ArrowLeft, ChevronRight, Heart, LayoutDashboard, LogOut, MapPin, MessageCircle, Package, Pencil, RotateCcw, ShieldCheck, Truck } from 'lucide-react';
import { AccountAlerts } from '../../components/Alerts';
import { Badge, Button, Card, EmptyState, Field, PageHero, ProductCard, SelectField } from '../../components/Common';
import { money, todayISO } from '../../utils/helpers';
import { GHANA_REGIONS } from '../../utils/delivery';

// each section opens on its own screen; the address bar keeps it, so the phone's back button returns to the overview
const SECTIONS = { orders: 'Orders', wishlist: 'Saved items', addresses: 'Addresses', profile: 'Profile and security', returns: 'Returns' };
const DONE = ['delivered', 'cancelled', 'refunded'];

function Tile({ icon: Icon, title, note, onClick }) {
  return (
    <button type="button" onClick={onClick} className="acct-card acct-tile group flex min-h-[124px] flex-col items-start justify-between p-4 text-left">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EFE6D5] text-gold"><Icon size={19} aria-hidden="true" /></span>
      <span className="mt-3 block">
        <span className="block font-bold text-fg">{title}</span>
        <span className="mt-0.5 block text-sm text-muted">{note}</span>
      </span>
    </button>
  );
}

function Row({ icon: Icon, children, onClick }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-[52px] w-full items-center gap-3 px-4 text-left font-medium text-fg transition hover:text-gold">
      <Icon size={18} aria-hidden="true" className="text-gold" /><span className="flex-1">{children}</span><ChevronRight size={18} aria-hidden="true" className="text-muted" />
    </button>
  );
}

export function AccountPage({ navigate, params = {} }) {
  const {
    currentUser, logout, orders, wishlist, products, settings, customers, returns,
    savedAddresses, updateCurrentUserProfile, changePassword, changeEmail, resendVerification, downloadMyData, deleteMyAccount, upsertAddress, deleteAddress,
    requestReturn, toggleWishlist, addToCart
  } = useStore();
  const activeTab = SECTIONS[params.tab] ? params.tab : 'overview';
  const open = (tab) => { navigate('account', tab === 'overview' ? {} : { tab }); window.scrollTo(0, 0); };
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
  const [emailForm, setEmailForm] = useState({ newEmail: '', currentPassword: '' });
  const [emailMessage, setEmailMessage] = useState('');
  const [verifyMessage, setVerifyMessage] = useState('');
  const [dataMessage, setDataMessage] = useState('');
  const [deleteForm, setDeleteForm] = useState({ currentPassword: '', confirm: '' });
  const [deleteMessage, setDeleteMessage] = useState('');
  const latestOrder = customerOrders[0];
  const activeOrders = customerOrders.filter((order) => !DONE.includes(String(order.status).toLowerCase())).length;
  const count = (n, one, many, none) => (n ? `${n} ${n === 1 ? one : many}` : none);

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

  async function sendVerification() {
    setVerifyMessage('Sending…');
    setVerifyMessage((await resendVerification()).message);
  }

  async function getMyData() {
    setDataMessage('Preparing your file…');
    setDataMessage((await downloadMyData()).message);
  }

  async function submitDelete(e) {
    e.preventDefault();
    if (deleteForm.confirm.trim().toUpperCase() !== 'DELETE') return setDeleteMessage('Type DELETE to confirm.');
    setDeleteMessage('Deleting…');
    const result = await deleteMyAccount(deleteForm.currentPassword, deleteForm.confirm.trim());
    if (!result.ok) return setDeleteMessage(result.message);
    navigate('home');
  }

  async function submitEmailChange(e) {
    e.preventDefault();
    setEmailMessage('Sending…');
    const result = await changeEmail(emailForm.newEmail, emailForm.currentPassword);
    setEmailMessage(result.message);
    if (result.ok) setEmailForm({ newEmail: '', currentPassword: '' });
  }

  async function updatePassword(e) {
    e.preventDefault();
    if (securityForm.nextPassword !== securityForm.confirmPassword) return setSecurityMessage('New passwords do not match.');
    setSecurityMessage('Updating password…');
    const result = await changePassword(securityForm.currentPassword, securityForm.nextPassword);
    setSecurityMessage(result.message);
    if (result.ok) setSecurityForm({ currentPassword: '', nextPassword: '', confirmPassword: '' });
  }

  return (
    <>
      <section className="acct pb-16 pt-4 lg:pt-10">
        <div className="container-lux mx-auto max-w-[960px]">
          <h1 className="sr-only">My account</h1>
          {currentUser.emailVerified === false && (
            <div role="status" className="acct-card mb-4 flex flex-wrap items-center justify-between gap-3 border border-line/20 bg-accent/15 p-4 text-sm">
              <p className="min-w-0 flex-1 leading-6">Confirm your email: open the link we sent to <strong>{currentUser.email}</strong>. Orders you placed before signing up show here once it is confirmed.{verifyMessage && <span className="mt-1 block text-gold">{verifyMessage}</span>}</p>
              <Button variant="outline" type="button" onClick={sendVerification}>Send the link again</Button>
            </div>
          )}
          {activeTab === 'overview' ? (
            <div className="acct-card flex items-center gap-4 p-4 sm:p-5">
              <div aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#EFE6D5] font-display text-2xl text-gold">{currentUser.name.slice(0, 1).toUpperCase()}</div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-xl leading-tight text-fg sm:text-2xl">Welcome, {currentUser.name.split(' ')[0]}</p>
                <p className="truncate text-sm text-muted">{currentUser.email}</p>
              </div>
              <button type="button" onClick={() => open('profile')} aria-label="Edit your details" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[rgba(180,155,115,0.35)] text-fg transition hover:text-gold"><Pencil size={17} aria-hidden="true" /></button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => open('overview')} className="-ml-2 flex min-h-[44px] items-center gap-2 rounded-full px-2 text-sm font-bold text-muted transition hover:text-gold"><ArrowLeft size={18} aria-hidden="true" />My account</button>
            </div>
          )}

          <div className="mt-4 tw-grid gap-4">
            {activeTab !== 'overview' && <h2 className="font-display text-3xl font-normal text-fg">{SECTIONS[activeTab]}</h2>}
            {activeTab === 'overview' && (
              <>
                {currentUser.type === 'admin' && <Button className="w-full sm:w-fit" onClick={() => navigate('admin.dashboard')}><LayoutDashboard size={17} aria-hidden="true" /> Go to the dashboard</Button>}
                <div className="tw-grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <Tile icon={Package} title="Orders" note={activeOrders ? `${activeOrders} active` : count(customerOrders.length, 'order', 'orders', 'No orders yet')} onClick={() => open('orders')} />
                  <Tile icon={Heart} title="Saved items" note={count(savedProducts.length, 'saved', 'saved', 'None saved yet')} onClick={() => open('wishlist')} />
                  <Tile icon={MapPin} title="Addresses" note={count(accountAddresses.length, 'address', 'addresses', 'Add one')} onClick={() => open('addresses')} />
                  <Tile icon={ShieldCheck} title="Profile" note="Your details" onClick={() => open('profile')} />
                </div>

                <div className="acct-card p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="font-display text-xl font-normal text-fg">Recent order</h2>
                    {customerOrders.length > 0 && <button type="button" onClick={() => open('orders')} className="min-h-[44px] text-sm font-bold text-gold underline-offset-4 hover:underline">View all</button>}
                  </div>
                  {latestOrder ? (
                    <button type="button" onClick={() => navigate('tracking', { order: latestOrder.id })} className="mt-2 flex w-full items-center gap-4 rounded-2xl bg-[#F7F1E8] p-3 text-left transition hover:bg-[#EFE6D5]">
                      <span className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[#EFE6D5]">{latestOrder.items?.[0]?.image ? <img src={latestOrder.items[0].image} alt="" className="h-full w-full object-cover" /> : <Package size={22} aria-hidden="true" className="m-auto mt-5 text-gold" />}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold text-fg">{latestOrder.id}</span>
                        <span className="block text-sm text-muted">{new Date(latestOrder.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · {money(latestOrder.total, settings.currency)}</span>
                        <span className="mt-1.5 block"><Badge status={latestOrder.status}>{latestOrder.status}</Badge></span>
                      </span>
                      <ChevronRight size={18} aria-hidden="true" className="text-muted" />
                    </button>
                  ) : (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted">Your orders will show here.</p><Button variant="outline" onClick={() => navigate('shop')}>Start shopping</Button></div>
                  )}
                </div>

                <AccountAlerts />

                <div className="acct-card divide-y divide-[rgba(180,155,115,0.2)] py-1">
                  <Row icon={Truck} onClick={() => navigate('tracking')}>Track an order</Row>
                  <Row icon={RotateCcw} onClick={() => open('returns')}>Returns{customerReturns.length ? ` (${customerReturns.length})` : ''}</Row>
                  <Row icon={MessageCircle} onClick={() => navigate('contact')}>Contact us</Row>
                </div>

                <button type="button" onClick={logout} className="mt-2 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-[rgba(180,155,115,0.35)] text-sm font-bold text-muted transition hover:border-gold hover:text-fg"><LogOut size={17} aria-hidden="true" />Log out</button>
              </>
            )}

            {activeTab === 'profile' && (
              <Card className="acct-card p-5 sm:p-6">
                <h3 className="font-display text-xl font-normal">Profile Details</h3>
                <form onSubmit={saveProfile} className="mt-6 tw-grid gap-4">
                  <div className="tw-grid gap-4 md:grid-cols-2"><Field label="Full Name" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /><Field label="Email" type="email" value={currentUser.email} readOnly aria-describedby="email-change-note" /></div><p id="email-change-note" className="-mt-2 text-xs text-muted">To use a different email, use Change email below: we send a link to the new address first.</p>
                  <div className="tw-grid gap-4 md:grid-cols-2"><Field label="Phone" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} /><Field label="City or town" value={profile.city} onChange={(e) => setProfile({ ...profile, city: e.target.value })} /><SelectField label="Region" value={profile.region || ''} onChange={(e) => setProfile({ ...profile, region: e.target.value })}><option value="">Choose your region</option>{GHANA_REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}</SelectField></div>
                  <Field label="Delivery address" value={profile.address} onChange={(e) => setProfile({ ...profile, address: e.target.value })} placeholder="Area, street and a landmark" autoComplete="street-address" />
                  {profileMessage && <p className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-3 text-sm text-emerald-800">{profileMessage}</p>}
                  <Button className="w-fit" type="submit">Save Profile</Button>
                </form>
              </Card>
            )}

            {activeTab === 'addresses' && (
              <div className="tw-grid gap-6">
                <Card className="acct-card p-5 sm:p-6"><h3 className="font-display text-xl font-normal">Saved Addresses</h3>{accountAddresses.length ? <div className="mt-5 tw-grid gap-4 md:grid-cols-2">{accountAddresses.map((address) => <div key={address.id} className="rounded-2xl bg-[#F7F1E8] p-4"><div className="flex items-center justify-between"><p className="font-bold text-gold">{address.label}</p>{address.primary && <Badge>Primary</Badge>}</div><p className="mt-2 text-sm text-fg">{address.name} · {address.phone}</p><p className="mt-1 text-sm text-muted">{address.address}, {address.city}</p>{address.landmark && <p className="mt-1 text-xs text-muted">Landmark: {address.landmark}</p>}<Button variant="danger" className="mt-4" onClick={() => deleteAddress(address.id)}>Remove</Button></div>)}</div> : <p className="mt-3 text-muted">No saved addresses yet.</p>}</Card>
                <Card className="acct-card p-5 sm:p-6"><h3 className="font-display text-xl font-normal">Add Delivery Address</h3><form onSubmit={saveAddress} className="mt-6 tw-grid gap-4"><div className="tw-grid gap-4 md:grid-cols-2"><Field label="Label" value={addressForm.label} onChange={(e) => setAddressForm({ ...addressForm, label: e.target.value })} /><Field label="Receiver Name" value={addressForm.name} onChange={(e) => setAddressForm({ ...addressForm, name: e.target.value })} /></div><div className="tw-grid gap-4 md:grid-cols-2"><Field label="Phone" value={addressForm.phone} onChange={(e) => setAddressForm({ ...addressForm, phone: e.target.value })} /><Field label="City or town" value={addressForm.city} onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })} /><SelectField label="Region" value={addressForm.region || ''} onChange={(e) => setAddressForm({ ...addressForm, region: e.target.value })}><option value="">Choose your region</option>{GHANA_REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}</SelectField></div><Field label="Address" value={addressForm.address} onChange={(e) => setAddressForm({ ...addressForm, address: e.target.value })} /><Field label="Landmark" value={addressForm.landmark} onChange={(e) => setAddressForm({ ...addressForm, landmark: e.target.value })} /><label className="flex items-center gap-3 text-sm text-fg/80"><input type="checkbox" checked={addressForm.primary} onChange={(e) => setAddressForm({ ...addressForm, primary: e.target.checked })} /> Make this primary address</label><Button className="w-fit" type="submit">Save Address</Button></form></Card>
              </div>
            )}

            {activeTab === 'orders' && (
              <Card className="acct-card p-5 sm:p-6"><h3 className="sr-only">Order history</h3>{customerOrders.length ? <div className="space-y-3">{customerOrders.map((order) => <div key={order.id} className="rounded-2xl bg-[#F7F1E8] p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-bold text-gold">{order.id}</p><p className="text-sm text-muted">{new Date(order.createdAt).toLocaleDateString()} · {order.status} · {order.paymentMethod}</p></div><p className="font-bold">{money(order.total, settings.currency)}</p><Button variant="outline" onClick={() => navigate('tracking', { order: order.id })}>Track</Button></div><div className="mt-3 tw-grid gap-2 text-sm text-muted">{order.items.map((item) => <p key={`${order.id}-${item.name}`}>{item.qty} × {item.name} — {money(item.price, settings.currency)}</p>)}</div></div>)}</div> : <EmptyState title="No orders yet" action={<Button onClick={() => navigate('shop')}>Start Shopping</Button>}>Orders placed with this email will appear here.</EmptyState>}</Card>
            )}

            {activeTab === 'wishlist' && (
              <Card className="acct-card p-5 sm:p-6"><h3 className="sr-only">Saved products</h3>{savedProducts.length ? <div className="tw-grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{savedProducts.map((p) => <div key={p.id}><ProductCard product={p} navigate={navigate} compact /><div className="mt-2 tw-grid grid-cols-2 gap-2"><Button variant="ghost" onClick={() => addToCart(p.id)}>Move to Cart</Button><Button variant="danger" onClick={() => toggleWishlist(p.id)}>Remove</Button></div></div>)}</div> : <EmptyState title="No saved products" action={<Button onClick={() => navigate('shop')}>Browse Products</Button>}>Save products you love so you can find them again quickly.</EmptyState>}</Card>
            )}

            {activeTab === 'returns' && (
              <div className="tw-grid gap-6">
                <Card className="acct-card p-5 sm:p-6"><h3 className="font-display text-xl font-normal">Return Requests</h3>{customerReturns.length ? <div className="mt-4 space-y-3">{customerReturns.map((ret) => <div key={ret.id} className="rounded-2xl bg-[#F7F1E8] p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-bold text-fg">Return for {ret.orderId}</p><p className="text-sm text-muted">{ret.reason} · requested {new Date(ret.createdAt).toLocaleDateString()}</p></div><Badge status={ret.status}>{ret.status}</Badge></div><p className="mt-2 text-sm text-muted">{ret.notes}</p></div>)}</div> : <p className="mt-3 text-muted">No return requests yet.</p>}</Card>
                <Card className="acct-card p-5 sm:p-6"><h3 className="font-display text-xl font-normal">Request a Return</h3><form onSubmit={submitReturn} className="mt-6 tw-grid gap-4"><SelectField label="Order" value={returnForm.orderId} onChange={(e) => setReturnForm({ ...returnForm, orderId: e.target.value })} required><option value="">Select order</option>{customerOrders.map((order) => <option key={order.id} value={order.id}>{order.id} — {money(order.total, settings.currency)}</option>)}</SelectField><SelectField label="Reason" value={returnForm.reason} onChange={(e) => setReturnForm({ ...returnForm, reason: e.target.value })}><option>Wrong item</option><option>Damaged item</option><option>Size or fit issue</option><option>Changed mind</option><option>Other</option></SelectField><Field as="textarea" label="Notes" value={returnForm.notes} onChange={(e) => setReturnForm({ ...returnForm, notes: e.target.value })} />{returnMessage && <p role="status" className="rounded-xl border border-line/20 bg-accent/15 p-3 text-sm">{returnMessage}</p>}<Button className="w-fit" disabled={!customerOrders.length} type="submit">Submit Return Request</Button></form></Card>
              </div>
            )}

            {activeTab === 'profile' && (
              <Card className="acct-card p-5 sm:p-6"><h3 className="font-display text-xl font-normal">Security</h3><p className="mt-2 text-sm leading-6 text-muted">Change your account password. Use at least 8 characters with a mix of letters and numbers.</p><form onSubmit={updatePassword} className="mt-6 tw-grid gap-4"><Field label="Current Password" type="password" value={securityForm.currentPassword} onChange={(e) => setSecurityForm({ ...securityForm, currentPassword: e.target.value })} /><div className="tw-grid gap-4 md:grid-cols-2"><Field label="New Password" type="password" value={securityForm.nextPassword} onChange={(e) => setSecurityForm({ ...securityForm, nextPassword: e.target.value })} /><Field label="Confirm New Password" type="password" value={securityForm.confirmPassword} onChange={(e) => setSecurityForm({ ...securityForm, confirmPassword: e.target.value })} /></div>{securityMessage && <p className="rounded-xl border border-line/20 bg-accent/15 p-3 text-sm text-gold">{securityMessage}</p>}<Button className="w-fit" type="submit">Update Password</Button></form><h3 className="mt-8 font-display text-xl font-normal">Change email</h3><p className="mt-2 text-sm leading-6 text-muted">We send a link to the new email and tell your current one. The change happens when you open the link.</p><form onSubmit={submitEmailChange} className="mt-6 tw-grid gap-4"><div className="tw-grid gap-4 md:grid-cols-2"><Field label="New email" type="email" autoComplete="email" required value={emailForm.newEmail} onChange={(e) => setEmailForm({ ...emailForm, newEmail: e.target.value })} /><Field label="Current password" type="password" autoComplete="current-password" value={emailForm.currentPassword} onChange={(e) => setEmailForm({ ...emailForm, currentPassword: e.target.value })} /></div>{emailMessage && <p role="status" className="rounded-xl border border-line/20 bg-accent/15 p-3 text-sm text-gold">{emailMessage}</p>}<Button className="w-fit" type="submit">Send confirmation link</Button></form></Card>
            )}
            {activeTab === 'profile' && (
              <Card className="acct-card mt-4 p-5 sm:p-6">
                <h3 className="font-display text-xl font-normal">Your data</h3>
                <p className="mt-2 text-sm leading-6 text-muted">Download a copy of everything we hold about you: your account, saved details, orders and messages. Read how we use it in our <button type="button" className="text-gold underline" onClick={() => navigate('privacy')}>privacy policy</button>.</p>
                <Button className="mt-4 w-fit" variant="outline" type="button" onClick={getMyData}>Download my data</Button>
                {dataMessage && <p role="status" className="mt-3 text-sm text-muted">{dataMessage}</p>}
                <h3 className="mt-8 font-display text-xl font-normal">Delete my account</h3>
                <p className="mt-2 text-sm leading-6 text-muted">Your account, saved details and messages are deleted for good. Past orders stay in our accounts for 6 years, as the tax rules require, but without your name, phone, email or address. Orders still on their way must arrive first.</p>
                <form onSubmit={submitDelete} className="mt-4 tw-grid gap-4">
                  <div className="tw-grid gap-4 md:grid-cols-2">
                    <Field label="Current password" type="password" autoComplete="current-password" value={deleteForm.currentPassword} onChange={(e) => setDeleteForm({ ...deleteForm, currentPassword: e.target.value })} />
                    <Field label="Type DELETE to confirm" autoComplete="off" value={deleteForm.confirm} onChange={(e) => setDeleteForm({ ...deleteForm, confirm: e.target.value })} />
                  </div>
                  {deleteMessage && <p role="alert" className="rounded-xl border border-rose/20 bg-rose/10 p-3 text-sm">{deleteMessage}</p>}
                  <Button className="w-fit" variant="outline" type="submit">Delete my account</Button>
                </form>
              </Card>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
