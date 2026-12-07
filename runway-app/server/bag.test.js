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
  const sid = 'test-' + Math.random();
  assert.equal(bag.add(sid, [{ id: 57015167090993, quantity: 1 }]).count, 1);
  const v = bag.add(sid, [{ id: 57015167090993, quantity: 19 }, { id: 56835911582001, quantity: 1 }]);
  assert.equal(v.entries[0].quantity, 20);
  assert.equal(v.entries[0].size, '42');
  assert.equal(v.subtotal, 149 * 20 + 199);
  assert.throws(() => bag.add(sid, [{ id: 123, quantity: 1 }]), bag.BagError);
  assert.throws(() => bag.add(sid, [{ id: 56835911582001, quantity: 0 }]), bag.BagError);
  assert.equal(bag.remove(sid, 57015167090993).count, 1);
  assert.match(bag.exportText(sid), /^RUNWAY — STYLING SHORTLIST\n\n.*\n\n\n\nTshirt · Size S · Quantity 1\nhttps:\/\/nike-makknzjs/);
  bag.remove(sid, 56835911582001);
});
