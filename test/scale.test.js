// The styles leave the build in rem, so one size on <html> scales the whole page. Run with: npm test
import assert from 'node:assert/strict';
import test from 'node:test';
import { toEm, toRem } from '../postcss-scale.js';

test('sizes scale with the page', () => {
  assert.equal(toRem('16px'), '1rem');
  assert.equal(toRem('0 -12px 40px rgba(35, 25, 15, 0.14)'), '0 -0.75rem 2.5rem rgba(35, 25, 15, 0.14)');
  assert.equal(toRem('clamp(38px, 3.24vw + 25.4px, 72px)'), 'clamp(2.375rem, 3.24vw + 1.5875rem, 4.5rem)');
});

test('hairlines, addresses, names and PX stay as written', () => {
  for (const same of ['1px solid var(--line)', '2px', 'max(100%, 9.33PX + 0.4167vw)', 'var(--gap-16px)', "url(\"data:image/svg+xml,%3Csvg width='12px'%3E\")", '"16px"']) assert.equal(toRem(same), same);
});

test('screen widths follow the reader\'s own text size', () => {
  assert.equal(toEm('(min-width: 640px) and (max-width: 1023px)'), '(min-width: 40em) and (max-width: 63.9375em)');
  assert.equal(toEm('(prefers-reduced-motion: reduce)'), '(prefers-reduced-motion: reduce)');
});
