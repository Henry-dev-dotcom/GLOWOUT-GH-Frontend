// Notifications on this phone or computer. The server keeps what a device asked for; this file asks the browser's
// permission, tells the server, and remembers here what is on, so the pages can show it.
import { pushApi } from '../services/pushApi.js';
import { pushSupport, readInstall } from './install.js';

const KEY = 'glowoutgh_react_push';
const DAY = 86400e3;
const NOTHING = { endpoint: '', key: '', at: 0, user: null, updates: false, alerts: false, orders: [], stock: [] };
const inBrowser = typeof window !== 'undefined';

const hasPush = () => inBrowser && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const load = () => { try { return { ...NOTHING, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return NOTHING; } };

function look() {
  const { kind, isApp } = readInstall();
  const permission = hasPush() ? Notification.permission : 'default';
  const saved = inBrowser ? load() : NOTHING;
  // turned off in the phone's own settings: nothing arrives, whatever was asked for here
  return { ...(permission === 'granted' ? saved : { ...saved, updates: false, alerts: false, orders: [], stock: [] }), support: pushSupport({ kind, isApp, hasPush: hasPush(), permission }) };
}
let state = look();
const listeners = new Set();
const refresh = () => { state = look(); listeners.forEach((fn) => fn()); };
export const readPush = () => state;
export const watchPush = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
function save(next) {
  try {
    const all = { ...load(), ...next };
    if (all.endpoint) localStorage.setItem(KEY, JSON.stringify(all)); else localStorage.removeItem(KEY);
  } catch {}
  refresh();
}
if (hasPush()) document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); }); // back from the phone's settings

const toText = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const toBytes = (text) => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));

// This device's address at its push service, made if there is none yet. A new browser can need half a minute for
// its first one; after a minute the person gets the button back.
const device = () => Promise.race([findDevice(), new Promise((_, stop) => { setTimeout(() => stop(new Error('slow')), 60e3); })]);
async function findDevice() {
  const registration = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  const { key } = await pushApi.key();
  let sub = await registration.pushManager.getSubscription();
  const madeFor = sub && (sub.options?.applicationServerKey ? toText(sub.options.applicationServerKey) : load().key);
  if (sub && madeFor !== key) { await sub.unsubscribe(); sub = null; } // the shop has a new key: messages to the old address are refused
  sub ||= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(key) });
  const { endpoint } = load();
  return { key, subscription: sub.toJSON(), ...(endpoint && endpoint !== sub.endpoint ? { previous: endpoint } : {}) };
}

const problem = (error, text) => ({ ok: false, message: error?.status ? error.message : `${text} Check your connection and try again.` });

// `what` is { updates: true } or { alerts: true } for the signed-in account, { orderNumber, email, token } for one order,
// or { productId } for a sold-out product
export async function turnOn(what, user) {
  try {
    // asked before anything else: an iPhone only listens to a question that comes straight from a tap
    const answer = await Notification.requestPermission();
    refresh();
    if (answer !== 'granted') return { ok: false, message: answer === 'denied' ? '' : 'Choose "Allow" when your browser asks.' };
    const { key, ...mine } = await device();
    const { stock = [] } = await pushApi.on({ ...mine, ...what });
    const old = load(); const same = user && old.user === user.id;
    save({
      endpoint: mine.subscription.endpoint, key, at: Date.now(), stock,
      ...(what.productId ? {} : what.orderNumber ? { orders: [what.orderNumber, ...old.orders.filter((o) => o !== what.orderNumber)].slice(0, 20) }
        : { user: user.id, updates: Boolean(what.updates || (same && old.updates)), alerts: Boolean(what.alerts || (same && old.alerts)) })
    });
    return { ok: true };
  } catch (error) { return problem(error, 'Notifications were not turned on.'); }
}

export async function turnOff(what) {
  const old = load();
  try {
    await pushApi.off({ endpoint: old.endpoint, ...what });
    const next = { ...old, ...(what.updates ? { updates: false } : {}), ...(what.alerts ? { alerts: false } : {}), orders: old.orders.filter((o) => o !== what.orderNumber), stock: old.stock.filter((p) => p !== what.productId) };
    const nothingLeft = !next.updates && !next.alerts && !next.orders.length && !next.stock.length;
    if (nothingLeft) navigator.serviceWorker.getRegistration().then((r) => r?.pushManager.getSubscription()).then((s) => s?.unsubscribe()).catch(() => {});
    save(nothingLeft ? NOTHING : next);
    return { ok: true };
  } catch (error) { return problem(error, 'Notifications are still on.'); }
}

// Once a day, and after each sign-in (`now`): tells the server this device is still there, under its present address,
// and learns which products it still waits for (a wait ends when its message is sent).
export async function keepOn(user, now = false) {
  const old = load();
  if (!old.endpoint || state.support !== 'yes' || Notification.permission !== 'granted') return;
  try {
    // someone else signs in here: what the last person asked for ends
    if (user && old.user && old.user !== user.id) { await pushApi.off({ endpoint: old.endpoint, updates: true, alerts: true }); signedOut(); now = true; }
    if (!now && Date.now() - old.at < DAY) return;
    const { updates, alerts, user: owner } = load();
    const { key, ...mine } = await device();
    const { on, stock = [] } = await pushApi.on({ ...mine, ...(user && owner === user.id ? { updates, alerts } : {}) });
    save(on ? { endpoint: mine.subscription.endpoint, key, at: Date.now(), stock } : NOTHING);
  } catch {} // tried again on the next visit
}
export const signedOut = () => { if (load().endpoint) save({ user: null, updates: false, alerts: false }); };

export async function sendTest() {
  try { await pushApi.test(load().endpoint); return { ok: true }; } catch (error) { return problem(error, 'The test was not sent.'); }
}
