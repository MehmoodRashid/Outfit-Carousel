import test from 'node:test';
import assert from 'node:assert/strict';
import { looks, items } from './catalog.js';
import * as bag from './bag.js';

test('every look bundles to $547.00, $492.30 after 10%', () => {
  for (const l of looks) {
    const sum = l.pieces.reduce((s, p) => s + items.find(i => i.id === p.product).price, 0);
    assert.equal(sum, 547);
    assert.equal(Math.round(sum * 90) / 100, 492.3);
  }
});

test('bag adds, merges, caps quantity and rejects unknown variants', () => {
  let e = bag.add([], [{ id: 57015167090993, quantity: 1 }]);
  e = bag.add(e, [{ id: 57015167090993, quantity: 19 }, { id: 56835911582001, quantity: 1 }]);
  const v = bag.view(e);
  assert.equal(v.entries[0].quantity, 20);
  assert.equal(v.entries[0].size, '42');
  assert.equal(v.subtotal, 149 * 20 + 199);
  assert.throws(() => bag.add(e, [{ id: 123, quantity: 1 }]), bag.BagError);
  assert.throws(() => bag.add(e, [{ id: 56835911582001, quantity: 0 }]), bag.BagError);
  e = bag.remove(e, 57015167090993);
  assert.equal(bag.view(e).count, 1);
  assert.match(bag.exportText(e), /^RUNWAY — STYLING SHORTLIST\n\n.*\n\n\n\nTshirt · Size S · Quantity 1\nhttps:\/\/nike-makknzjs/);
});

test('cookie round-trips and drops tampered entries', () => {
  const e = [{ id: 57015167090993, quantity: 2 }];
  assert.deepEqual(bag.decode(bag.encode(e)), e);
  const forged = Buffer.from(JSON.stringify([[57015167090993, 99], [123, 1], 'x', [56835911582001, 1]])).toString('base64url');
  assert.deepEqual(bag.decode(forged), [{ id: 56835911582001, quantity: 1 }]);
  assert.deepEqual(bag.decode('not-base64-json'), []);
  // 50 full entries still fit comfortably in one cookie (< 4 KB)
  const many = Array.from({ length: 50 }, () => ({ id: 57015167090993, quantity: 20 }));
  assert.ok(bag.encode(many).length < 2000);
});
