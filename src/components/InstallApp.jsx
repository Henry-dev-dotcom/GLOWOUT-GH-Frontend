import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Ellipsis, EllipsisVertical, Share, SquarePlus, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { canInstall, hideCard, readInstall, startInstall, watchInstall } from '../utils/install';
import { Button } from './Common';
import { Sheet } from './Sheet';

const useInstall = () => useSyncExternalStore(watchInstall, readInstall, readInstall);

// "Install the app": asks the browser where it can, shows the steps where it cannot, and is not there at
// all inside the installed app or on a computer whose browser cannot install.
export function InstallButton({ className = '', children = 'Install the app', onClick }) {
  const install = useInstall();
  if (!canInstall(install)) return null;
  return <button type="button" className={className} onClick={() => { onClick?.(); startInstall(); }}>{children}</button>;
}

const Key = ({ icon: Icon, children }) => <strong className="install-key"><Icon size={18} strokeWidth={2} aria-hidden="true" />{children}</strong>;
const ADD = <>Scroll down and tap <Key icon={SquarePlus}>Add to Home Screen</Key></>;
const STEPS = {
  iphone: [<>In Safari, tap <Key icon={Share}>Share</Key>. If you do not see it, tap <Key icon={Ellipsis}>More</Key> first.</>, ADD, <>Tap <strong>Add</strong>. The shop is now on your Home Screen.</>],
  'iphone-other': [<>Tap <Key icon={Share}>Share</Key> next to the address.</>, ADD, <>Tap <strong>Add</strong>. The shop is now on your Home Screen.</>],
  android: [<>Tap <Key icon={EllipsisVertical}>Menu</Key> in your browser.</>, <>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>. If neither is there, open the shop in Chrome.</>, <>Tap <strong>Install</strong>. The shop is now with your other apps.</>],
  inapp: [<>Tap <Key icon={Ellipsis}>More</Key> in the corner of this screen.</>, <>Choose <strong>Open in browser</strong>, or paste the link below into Chrome or Safari.</>, <>Tap <strong>Install the app</strong> at the bottom of the page.</>]
};

function CopyLink() {
  const [text, setText] = useState('Copy the shop\'s link');
  const link = window.location.origin;
  const copy = () => (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(() => setText('Copied'), () => setText(link));
  return <Button variant="ghost" className="w-full justify-center" onClick={copy}>{text}</Button>;
}

// pages where someone is paying or signing in: nothing is put in their way there
const QUIET = ['home', 'cart', 'checkout', 'payment-status', 'order-confirmation', 'login', 'register', 'forgot-password', 'reset-password', 'verify-email'];

// The steps, and on a phone a small card from the second page on. Closing the card keeps it away for good.
export function InstallHost({ view }) {
  const install = useInstall();
  const { settings } = useStore();
  const name = settings.storeName || 'GlowOut gh';
  const pages = useRef(0);
  const [settled, setSettled] = useState(false);
  useEffect(() => { pages.current += 1; if (pages.current > 1) setSettled(true); }, [view]);

  // on Android only when one tap is enough; the steps there are for people who asked
  const card = settled && canInstall(install) && !install.hidden && !install.steps && !QUIET.includes(view)
    && ((install.kind === 'android' && install.offer) || install.kind.startsWith('iphone'));
  const steps = STEPS[install.kind] || STEPS.android;

  return (
    <>
      {card && (
        <aside className="install-card" aria-label={`Install the ${name} app`}>
          <img src="/icons/icon-192.png" alt="" width="44" height="44" />
          <p className="install-card__text"><strong>Get the app</strong><span>Free, no app store</span></p>
          <button type="button" className="press install-card__go" onClick={startInstall}>Install</button>
          <button type="button" className="press install-card__close" aria-label="Close and do not show again" onClick={hideCard}><X size={18} aria-hidden="true" /></button>
        </aside>
      )}
      <Sheet open={install.steps} onClose={hideCard} title={`Install ${name}`} labelledBy="install-sheet-title" layerClassName="sheet-layer--top"
        footer={install.kind === 'inapp' ? <CopyLink /> : <Button className="w-full justify-center" onClick={install.offer ? startInstall : hideCard}>{install.offer ? 'Install now' : 'Got it'}</Button>}>
        <p className="leading-7 text-muted">{install.kind === 'inapp' ? 'This page is open inside another app, and that app cannot install the shop. Open it in your own browser first.' : 'Open the shop from your Home Screen like any other app. It is free and stays up to date by itself.'}</p>
        <ol className="install-steps">{steps.map((step, i) => <li key={i}><span>{step}</span></li>)}</ol>
      </Sheet>
    </>
  );
}
