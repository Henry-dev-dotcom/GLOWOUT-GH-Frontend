// The shop as an installed app. Run with: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { canInstall, deviceKind } from '../src/utils/install.js';

const file = (path) => fs.readFileSync(new URL(`../public${path}`, import.meta.url));

test('each phone gets the steps that work on it', () => {
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
  assert.equal(deviceKind(`${iphone} Version/26.0 Mobile/15E148 Safari/604.1`), 'iphone');
  assert.equal(deviceKind(`${iphone} CriOS/140.0 Mobile/15E148 Safari/604.1`), 'iphone-other');
  assert.equal(deviceKind(`${iphone} Mobile/15E148 Instagram 390.0`), 'inapp');
  assert.equal(deviceKind('Mozilla/5.0 (Linux; Android 14; SM-A155F) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/500.0]'), 'inapp');
  assert.equal(deviceKind('Mozilla/5.0 (Linux; Android 14; SM-A155F) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36'), 'android');
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/26.0 Safari/605.1.15';
  assert.equal(deviceKind(mac, 5), 'iphone'); // an iPad says it is a Mac
  assert.equal(deviceKind(mac, 0), 'computer');
});

test('the option is there only when installing is possible and not already done', () => {
  const s = { kind: 'android', isApp: false, offer: null, done: false };
  assert.equal(canInstall(s), true);
  assert.equal(canInstall({ ...s, isApp: true, offer: {} }), false);
  assert.equal(canInstall({ ...s, done: true }), false);
  assert.equal(canInstall({ ...s, kind: 'computer' }), false);
  assert.equal(canInstall({ ...s, kind: 'computer', offer: {} }), true);
});

test('the app details are complete: name, start page and real icons in the sizes they claim', () => {
  const m = JSON.parse(file('/manifest.webmanifest'));
  assert.ok(m.name && m.start_url === '/' && m.scope === '/' && m.display === 'standalone');
  for (const size of ['192x192', '512x512']) assert.ok(m.icons.some((i) => i.sizes === size && i.purpose === 'any'), size);
  for (const icon of m.icons) {
    const png = file(icon.src);
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icon.sizes, icon.src);
  }
});

test('the helper saves only the "not online" page, never prices, orders or answers from the API', async () => {
  const on = {}; const saved = [];
  const cache = { add: async (r) => saved.push(r.url), put: () => assert.fail('nothing else may be saved') };
  const self = { addEventListener: (name, fn) => { on[name] = fn; }, skipWaiting() {}, clients: { claim: async () => {} }, registration: {} };
  vm.runInNewContext(String(file('/sw.js')), { self, caches: { open: async () => cache, keys: async () => [], match: async () => 'offline page' }, Request: class { constructor(url) { this.url = url; } }, Response, fetch: async () => { throw new Error('no internet'); } });
  let work; on.install({ waitUntil: (p) => { work = p; } }); await work;
  assert.deepEqual(saved, ['/offline.html']);
  on.fetch({ request: { mode: 'cors', url: '/api/orders' }, respondWith: () => assert.fail('only page visits are handled') });
  let answer; on.fetch({ request: { mode: 'navigate' }, preloadResponse: Promise.resolve(undefined), respondWith: (p) => { answer = p; } });
  assert.equal(await answer, 'offline page');
});
