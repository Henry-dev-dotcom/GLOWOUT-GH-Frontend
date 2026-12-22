import { useEffect, useState, useSyncExternalStore } from 'react';
import { Bell, BellRing } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { readInstall } from '../utils/install';
import { keepOn, readPush, sendTest, turnOff, turnOn, watchPush } from '../utils/push';
import { Button, Card } from './Common';
import { InstallButton } from './InstallApp';

const DONE = ['delivered', 'cancelled', 'refunded'];
const usePush = () => useSyncExternalStore(watchPush, readPush, readPush);
const deviceName = () => (readInstall().kind === 'computer' ? 'computer' : 'phone');

// one thing that can be on or off; `tried` stays true once the person has tapped, so a refusal gets an answer
function useSwitch(on, what, user) {
  const [state, setState] = useState({ busy: false, tried: false, message: '' });
  async function flip() {
    setState({ busy: true, tried: true, message: '' });
    const result = await (on ? turnOff(what) : turnOn(what, user));
    setState({ busy: false, tried: true, message: result.ok ? '' : result.message });
  }
  // the first time, a browser may need half a minute to register: say so instead of looking stuck
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (!state.busy) return undefined;
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(timer);
  }, [state.busy]);
  return { ...state, slow, flip };
}

// how to undo a "no": the browser does not ask a second time
function blockedText() {
  const { kind, isApp } = readInstall();
  if (kind.startsWith('iphone')) return 'Notifications are off for the shop on this iPhone. Open Settings, then Notifications, choose the shop and allow them.';
  if (isApp && kind === 'android') return 'Notifications are blocked for the shop. Hold the shop\'s icon, open App info, then Notifications, and allow them.';
  return `Notifications are blocked for the shop on this ${deviceName()}. Open the icon next to the web address, allow notifications, then come back.`;
}

function Head({ on, title, children }) {
  const Icon = on ? BellRing : Bell;
  return (
    <div className="flex items-start gap-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EFE6D5] text-gold"><Icon size={19} aria-hidden="true" /></span>
      <div className="min-w-0 flex-1"><p className="font-bold text-fg">{title}</p><p className="mt-1 text-sm leading-6 text-muted">{children}</p></div>
    </div>
  );
}
const Answer = ({ slow, message }) => (
  <>
    <p role="status" className="text-sm leading-6 text-muted">{slow && <span className="mt-3 block">Still working. The first time can take up to a minute.</span>}</p>
    {message && <p role="alert" className="mt-3 text-sm leading-6 text-rose-deep">{message}</p>}
  </>
);

// "Tell me when this order moves": for a signed-in buyer it covers all their orders, for a guest this one
export function OrderAlerts({ order, email = '', token = '', className = '' }) {
  const { currentUser, orders } = useStore();
  const push = usePush();
  const account = currentUser?.type === 'customer' && orders.some((o) => o.id === order.id);
  const proof = email || order.customer?.email || '';
  const on = account ? push.updates && push.user === currentUser.id : push.orders.includes(order.id);
  const { busy, tried, slow, message, flip } = useSwitch(on, account ? { updates: true } : { orderNumber: order.id, email: proof, token }, currentUser);

  if (DONE.includes(String(order.status).toLowerCase()) || push.support === 'no' || (!account && !proof && !token)) return null;
  if (push.support === 'blocked') return tried ? <Card className={`p-5 ${className}`}><Head title="Notifications are blocked">{blockedText()}</Head></Card> : null;
  if (push.support === 'needs-app') {
    return (
      <Card className={`p-5 ${className}`}>
        <Head title="Get updates on this iPhone">An iPhone shows them only from the app on your Home Screen. Open the shop there and track this order to turn them on.</Head>
        <InstallButton className="btn btn--secondary mt-4 w-full">Show me how to add it</InstallButton>
      </Card>
    );
  }
  return (
    <Card className={`p-5 ${className}`}>
      <Head on={on} title={on ? 'Updates are on' : `Get updates on this ${deviceName()}`}>
        {on ? `We will tell you here when ${account ? 'an order of yours' : 'this order'} moves.` : 'A notification when it is packed, on its way and delivered. You still get the emails.'}
      </Head>
      <Button variant={on ? 'outline' : 'gold'} className="mt-4 w-full justify-center" disabled={busy} onClick={flip}>{busy ? 'One moment…' : on ? 'Turn off' : 'Turn on updates'}</Button>
      <Answer slow={slow} message={message} />
    </Card>
  );
}

// for a page that lists products: asks once what this device still waits for
export function useWaiting() {
  const { currentUser } = useStore();
  useEffect(() => { if (readPush().stock.length) keepOn(currentUser, true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
}

// "Tell me when it is back", for a sold-out product: one notification, once. `compact` is only the button, for lists,
// where `onExplain` opens the product's page: an iPhone is told there how to get it. `children` is what stands there
// when this device cannot get notifications.
export function StockAlert({ product, compact = false, onExplain, className = '', children = null }) {
  const { currentUser, syncPublicData } = useStore();
  const push = usePush();
  const on = push.stock.includes(product.id);
  const { busy, tried, slow, message, flip } = useSwitch(on, { productId: product.id }, currentUser);
  // the shop may have opened with a copy from before the restock: look at today's stock, also when the message arrives
  useEffect(() => {
    if (compact) return undefined; // a page with several of these asks once, with useWaiting
    syncPublicData({ fresh: true });
    if (on) keepOn(currentUser, true); // it may have been back, and sold out again, since the last visit
    const news = (event) => { if (event.data === 'refresh') syncPublicData({ fresh: true }); };
    navigator.serviceWorker?.addEventListener('message', news);
    return () => navigator.serviceWorker?.removeEventListener('message', news);
  }, [product.id]); // eslint-disable-line react-hooks/exhaustive-deps
  async function tap() { await flip(); syncPublicData({ fresh: true }); } // it may have come back this very moment

  const button = push.support === 'yes' || (push.support === 'blocked' && !tried)
    ? <Button variant={on || compact ? 'outline' : 'gold'} className={compact ? '' : 'mt-4 w-full justify-center'} disabled={busy} aria-label={compact ? `${on ? 'Stop waiting for' : 'Tell me when it is back:'} ${product.name}` : undefined} onClick={tap}>
      {busy ? 'One moment…' : on ? (compact ? 'Stop waiting' : 'Turn off') : 'Tell me when it is back'}
    </Button> : null;
  if (compact) {
    return (
      <div className={`flex max-w-[320px] flex-col gap-2 max-md:max-w-none ${className}`}>
        {button || (push.support === 'needs-app' && onExplain ? <Button variant="outline" onClick={onExplain}>Tell me when it is back</Button> : children)}
        {on && <p className="text-center text-sm leading-6 text-muted">We will tell you when it is back.</p>}
        {push.support === 'blocked' && tried && <p role="alert" className="text-left text-sm leading-6 text-muted">{blockedText()}</p>}
        <Answer slow={slow} message={message} />
      </div>
    );
  }
  if (push.support === 'no') return children;
  return (
    <Card className={`p-5 ${className}`}>
      <Head on={on} title={push.support === 'blocked' && tried ? 'Notifications are blocked' : on ? 'We will tell you' : 'Sold out for now'}>
        {push.support === 'needs-app' ? 'The app on your Home Screen can tell you when this is back. Open the shop there and come to this product.'
          : push.support === 'blocked' && tried ? blockedText()
            : on ? `You get one notification on this ${deviceName()} when it is back in stock.` : `Get one notification on this ${deviceName()} when you can order it again.`}
      </Head>
      {button}
      {push.support === 'needs-app' && <InstallButton className="btn btn--secondary mt-4 w-full">Show me how to add it</InstallButton>}
      <Answer slow={slow} message={message} />
    </Card>
  );
}

function Switch({ on, busy, label, onClick }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} aria-busy={busy} disabled={busy} onClick={onClick} className="switch"><span aria-hidden="true" /></button>;
}

// the buyer's own switch, in My account
export function AccountAlerts() {
  const { currentUser } = useStore();
  const push = usePush();
  const on = push.updates && push.user === currentUser?.id;
  const { busy, slow, message, flip } = useSwitch(on, { updates: true }, currentUser);
  if (push.support === 'no' || currentUser?.type !== 'customer') return null;
  const title = `Order updates on this ${deviceName()}`;
  return (
    <div className="acct-card p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <Head on={on} title={title}>
            {push.support === 'blocked' ? blockedText() : push.support === 'needs-app' ? 'An iPhone shows them only from the app on your Home Screen. Open the shop there to turn them on.' : 'A notification when an order is packed, on its way and delivered.'}
          </Head>
        </div>
        {push.support === 'yes' && <Switch on={on} busy={busy} label={title} onClick={flip} />}
      </div>
      {push.support === 'needs-app' && <InstallButton className="btn btn--secondary mt-4 w-full sm:w-fit">Show me how to add it</InstallButton>}
      <Answer slow={slow} message={message} />
    </div>
  );
}

const LATER = 'glowoutgh_react_alerts_later';
const later = () => { try { return localStorage.getItem(LATER) === '1'; } catch { return false; } };

// New orders, messages and returns on an owner's phone. In Settings it is always there; on the overview
// (`offer`) only until it is on or the owner says "Not now".
export function ShopAlerts({ offer = false, className = '' }) {
  const { currentUser } = useStore();
  const push = usePush();
  const [closed, setClosed] = useState(later);
  const [test, setTest] = useState('');
  const on = push.alerts && push.user === currentUser?.id;
  const { busy, slow, message, flip } = useSwitch(on, { alerts: true }, currentUser);
  if (currentUser?.role !== 'Owner' || (offer && (on || closed || !['yes', 'needs-app'].includes(push.support)))) return null;

  const text = {
    no: 'This browser cannot show notifications. Open the shop in Chrome, Edge, Firefox or Safari.',
    blocked: blockedText(),
    'needs-app': 'An iPhone shows them only from the app on your Home Screen. Add the shop there, open it, sign in and turn them on.',
    yes: on ? 'New orders, messages and return requests show up here, also when the shop is closed. Signing out on this device turns them off.' : 'A notification for each new order, message and return request, also when the shop is closed. Each owner turns it on once per device.'
  }[push.support];
  async function tryIt() { setTest('Sending…'); const r = await sendTest(); setTest(r.ok ? 'Sent. It shows up in a few seconds.' : r.message); }

  return (
    <Card className={`p-5 sm:p-6 ${className}`}>
      <Head on={on} title={on ? `Shop alerts are on for this ${deviceName()}` : `Get new orders on this ${deviceName()}`}>{text}</Head>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {push.support === 'yes' && <Button variant={on ? 'outline' : 'gold'} disabled={busy} onClick={flip}>{busy ? 'One moment…' : on ? 'Turn off' : 'Turn on alerts'}</Button>}
        {on && <Button variant="outline" onClick={tryIt}>Send a test</Button>}
        {push.support === 'needs-app' && <InstallButton className="btn btn--secondary">Show me how to add it</InstallButton>}
        {offer && <Button variant="ghost" onClick={() => { try { localStorage.setItem(LATER, '1'); } catch {} setClosed(true); }}>Not now</Button>}
        {on && test && <p role="status" className="text-sm text-muted">{test}</p>}
      </div>
      <Answer slow={slow} message={message} />
    </Card>
  );
}
