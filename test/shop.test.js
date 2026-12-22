// The shop's list of products. Run with: npm test
import assert from 'node:assert/strict';
import test from 'node:test';
import { isSoldOut, soldOutLast } from '../src/utils/helpers.js';

test('sold-out products come last, and the chosen order stays otherwise', () => {
  const p = (id, stock, available = true) => ({ id, stock, available });
  const list = [p('a', 0), p('b', 3), p('c', '0'), p('d', 1), p('e', 9, false), p('f', undefined), p('g', '12')];
  assert.deepEqual(soldOutLast(list).map((x) => x.id), ['b', 'd', 'g', 'a', 'c', 'e', 'f']);
  assert.equal(list[0].id, 'a'); // the list it was given is left alone
  assert.deepEqual([p('x', 1), p('x', 0), p('x', -1), p('x', 5, false)].map(isSoldOut), [false, true, true, true]);
});
