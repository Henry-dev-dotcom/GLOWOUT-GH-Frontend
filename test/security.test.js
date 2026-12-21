// Holes that were found and closed once: these fail if one opens again. Run with: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { isPaystackUrl, mailLink, soundOr, toCSV } from '../src/utils/helpers.js';

const root = new URL('../', import.meta.url);
const read = (file) => fs.readFileSync(new URL(file, root), 'utf8');

test('a reply goes only to the person who wrote, whatever their address says', () => {
  for (const email of ['ama@buyer.co?bcc=thief@evil.test&x=', 'ama@buyer.co?bcc=thief%40evil.test', 'ama@buyer.co&cc=thief@evil.test', 'a#@b.co']) {
    const link = new URL(mailLink(email, 'Re: hi & bye', 'Hi?\n&cc=x@y.z'));
    assert.deepEqual([...link.searchParams.keys()], ['subject', 'body'], email);
    assert.equal(decodeURIComponent(link.pathname), email);
  }
  assert.ok(mailLink('ama@buyer.co', 'Hi', '').startsWith('mailto:ama@buyer.co?subject=Hi'));
});

test('a buyer is only ever sent to Paystack to pay', () => {
  assert.ok(isPaystackUrl('https://checkout.paystack.com/abc123'));
  for (const url of ['http://checkout.paystack.com/a', 'https://paystack.com.evil.test/a', 'https://evilpaystack.com/a', 'https://checkout.paystack.com@evil.test/', 'javascript:alert(1)//paystack.com', '//evil.test', '', undefined]) assert.equal(isPaystackUrl(url), false, String(url));
});

test('damaged saved data falls back instead of stopping the shop', () => {
  assert.deepEqual(soundOr([null, { id: 1 }, undefined], []), [{ id: 1 }]);
  for (const bad of [null, {}, 'x', 5, true]) assert.deepEqual(soundOr(bad, []), []);
  for (const bad of [null, [], 'x', 5]) assert.deepEqual(soundOr(bad, { a: 1 }), { a: 1 });
  assert.equal(soundOr('x', null), null);
  assert.deepEqual(soundOr({ type: 'customer' }, null), { type: 'customer' });
});

test('a name cannot become a formula in a spreadsheet export', () => {
  assert.match(toCSV([{ name: '=HYPERLINK("http://evil.test")' }]), /"'=HYPERLINK/);
});

test('the hosting rules stay strict', () => {
  const { rewrites, headers } = JSON.parse(read('vercel.json'));
  const csp = headers.flatMap((h) => h.headers).find((h) => h.key === 'Content-Security-Policy').value;
  const scripts = csp.match(/script-src ([^;]+)/)[1];
  assert.doesNotMatch(scripts, /unsafe|\*|data:|blob:|https:(\s|$)/);
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /frame-ancestors 'self'/);
  // only photos are served from the shop's own address: another kind of file there would count as ours
  const photos = rewrites.filter((r) => r.destination.includes('r2.dev'));
  assert.equal(photos.length, 1);
  assert.equal(photos[0].source, '/photos/products/:file([\\w-]+\\.(?:jpg|png|webp|gif|avif))');
});

test('no page writes text as HTML or runs text as code', () => {
  const allowed = new Set(['src/components/AdminIcon.jsx']); // our own icon files, never text from people
  for (const file of fs.readdirSync(new URL('src', root), { recursive: true }).map((f) => `src/${f.replaceAll('\\', '/')}`)) {
    if (!/\.jsx?$/.test(file) || allowed.has(file)) continue;
    assert.doesNotMatch(read(file), /dangerouslySetInnerHTML|\.innerHTML\s*=|insertAdjacentHTML|document\.write|\beval\(|new Function\(/, file);
  }
});
