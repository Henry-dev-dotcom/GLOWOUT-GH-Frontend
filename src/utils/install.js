// Installing the shop as an app. Chrome, Edge and Samsung Internet let a page ask ("beforeinstallprompt");
// an iPhone does not, so buyers there are shown the steps instead.
const DONE = 'glowoutgh_react_app_installed';
const HIDDEN = 'glowoutgh_react_install_hidden';
const inBrowser = typeof window !== 'undefined';
const remembered = (key) => { try { return localStorage.getItem(key) === '1'; } catch { return false; } };
const remember = (key, on) => { try { if (on) localStorage.setItem(key, '1'); else localStorage.removeItem(key); } catch {} };

// which steps to show: 'inapp' is the small browser inside Instagram, Facebook, TikTok or Snapchat, which cannot install
export function deviceKind(ua = '', touchPoints = 0) {
  if (/Instagram|FBA[NV]|FB_IAB|musical_ly|Bytedance|TikTok|Snapchat|LinkedInApp|\bLine\//i.test(ua)) return 'inapp';
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) return /CriOS|FxiOS|EdgiOS|OPiOS|OPT\//.test(ua) ? 'iphone-other' : 'iphone';
  return /Android/.test(ua) ? 'android' : 'computer';
}

// notifications: 'yes', 'blocked' (the person said no before), 'needs-app' (an iPhone allows it only in the installed app) or 'no'
export function pushSupport({ kind, isApp, hasPush, permission }) {
  if (hasPush) return permission === 'denied' ? 'blocked' : 'yes';
  return kind.startsWith('iphone') && !isApp ? 'needs-app' : 'no';
}

let state = {
  kind: inBrowser ? deviceKind(navigator.userAgent, navigator.maxTouchPoints) : 'computer',
  isApp: inBrowser && (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true),
  offer: null, // the browser's own install question, once it is ready to be asked
  done: inBrowser && remembered(DONE),
  hidden: inBrowser && remembered(HIDDEN), // the buyer closed the card
  steps: false // the sheet with the steps is open
};
const listeners = new Set();
const set = (next) => { state = { ...state, ...next }; listeners.forEach((fn) => fn()); };
export const readInstall = () => state;
export const watchInstall = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

if (inBrowser) {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault(); // asked from our own button instead of a bar the browser picks the moment for
    remember(DONE, false); // it only asks when the app is not on the device
    set({ offer: event, done: false });
  });
  window.addEventListener('appinstalled', () => { remember(DONE, true); set({ offer: null, done: true, steps: false }); });
}

export const canInstall = (s) => !s.isApp && (Boolean(s.offer) || (s.kind !== 'computer' && !s.done));

export async function startInstall() {
  const { offer } = state;
  if (!offer) { set({ steps: true }); return; }
  set({ offer: null, steps: false }); // each question can be asked once; the browser sends a new one later
  try {
    await offer.prompt();
    if ((await offer.userChoice)?.outcome === 'dismissed') hideCard();
  } catch { set({ steps: true }); }
}
// whoever said no, or has read the steps, is not asked again; the button in the footer stays
export function hideCard() { remember(HIDDEN, true); set({ hidden: true, steps: false }); }
