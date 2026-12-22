// Notifications in the shop. Run with: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { pushSupport } from '../src/utils/install.js';

test('each device is told the truth about notifications', () => {
  const s = { kind: 'android', isApp: false, hasPush: true, permission: 'default' };
  assert.equal(pushSupport(s), 'yes');
  assert.equal(pushSupport({ ...s, permission: 'denied' }), 'blocked');
  assert.equal(pushSupport({ ...s, kind: 'iphone', hasPush: false }), 'needs-app');
  assert.equal(pushSupport({ ...s, kind: 'iphone-other', hasPush: false }), 'needs-app');
  assert.equal(pushSupport({ ...s, kind: 'iphone', isApp: true }), 'yes');
  assert.equal(pushSupport({ ...s, kind: 'iphone', isApp: true, hasPush: false }), 'no'); // an iPhone too old for it
  assert.equal(pushSupport({ ...s, kind: 'inapp', hasPush: false }), 'no');
});

// the background file, run with a stand-in for the browser
function worker(windows = []) {
  const on = {}; const seen = { shown: [], opened: [], posted: [], sent: [] };
  const self = {
    addEventListener: (name, fn) => { on[name] = fn; }, location: { origin: 'https://shop.test' }, skipWaiting() {},
    clients: { matchAll: async () => windows, openWindow: async (url) => { seen.opened.push(url); } },
    registration: { showNotification: async (title, options) => { seen.shown.push({ title, ...options }); }, pushManager: { subscribe: async () => ({ toJSON: () => ({ endpoint: 'new' }) }) } }
  };
  vm.runInNewContext(fs.readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8'), { self, URL, fetch: async (url, init) => { seen.sent.push({ url, ...init }); }, caches: {} });
  const fire = async (name, event) => { let work; on[name]({ ...event, waitUntil: (p) => { work = p; } }); await work; };
  return { fire, seen };
}
const page = (url) => ({ url, focused: 0, news: [], focus() { this.focused++; }, postMessage(m) { this.news.push(m); } });

test('a message is always shown, and open pages load the news', async () => {
  const open = page('https://shop.test/admin/orders'); const { fire, seen } = worker([open]);
  await fire('push', { data: { json: () => ({ title: 'New order: GH₵250.00', body: '2 items', url: '/admin/orders', tag: 'new:1' }) } });
  assert.equal(seen.shown[0].title, 'New order: GH₵250.00'); assert.equal(seen.shown[0].tag, 'new:1'); assert.equal(seen.shown[0].data.url, '/admin/orders');
  assert.deepEqual(open.news, ['refresh']);
  await fire('push', { data: null }); // a phone counts a silent message against the shop
  assert.equal(seen.shown.length, 2);
  for (const icon of [seen.shown[0].icon, seen.shown[0].badge]) assert.ok(fs.existsSync(new URL(`../public${icon}`, import.meta.url)), icon);
});

test('a tap opens the order, only ever in the shop, and never takes over a page in use', async () => {
  const tap = (url) => ({ notification: { close() {}, data: { url } } });
  const checkout = page('https://shop.test/checkout'); const { fire, seen } = worker([checkout]);
  await fire('notificationclick', tap('/tracking?order=GH-1&t=abc'));
  assert.deepEqual(seen.opened, ['https://shop.test/tracking?order=GH-1&t=abc']); assert.equal(checkout.focused, 0);
  for (const bad of ['https://evil.test/x', '//evil.test/x', 'javascript:alert(1)']) { await fire('notificationclick', tap(bad)); assert.equal(seen.opened.at(-1), 'https://shop.test/', bad); }
  const orders = page('https://shop.test/admin/orders'); const second = worker([checkout, orders]);
  await second.fire('notificationclick', tap('/admin/orders'));
  assert.equal(orders.focused, 1); assert.equal(second.seen.opened.length, 0);
});

test('a new address for the device is passed on without the session', async () => {
  const { fire, seen } = worker();
  await fire('pushsubscriptionchange', { oldSubscription: { endpoint: 'old', options: {} } });
  assert.equal(seen.sent[0].url, '/api/push'); assert.equal(seen.sent[0].credentials, 'omit');
  assert.deepEqual(JSON.parse(seen.sent[0].body), { subscription: { endpoint: 'new' }, previous: 'old' });
});
