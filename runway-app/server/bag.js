// Styling bag logic. The bag lives in the shopper's own cookie (works on stateless
// hosts like Vercel), so every read is re-validated against the catalog.
import { findVariant } from './catalog.js';

const MAX_ENTRIES = 50, MAX_QTY = 20;
const SHOP_HOST = 'nike-makknzjs.myshopify.com';

export class BagError extends Error {}

// cookie value <-> [{id, quantity}]
export function decode(value) {
  try {
    const raw = JSON.parse(Buffer.from(value || '', 'base64url').toString('utf8'));
    return (Array.isArray(raw) ? raw : [])
      .filter(e => Array.isArray(e) && Number.isSafeInteger(e[0]) && Number.isInteger(e[1]) && e[1] >= 1 && e[1] <= MAX_QTY && findVariant(e[0]))
      .slice(0, MAX_ENTRIES)
      .map(([id, quantity]) => ({ id, quantity }));
  } catch { return []; }
}
export const encode = entries => Buffer.from(JSON.stringify(entries.map(e => [e.id, e.quantity]))).toString('base64url');

export function view(entries) {
  const rows = entries.map(e => {
    const { it, v } = findVariant(e.id);
    if (new URL(it.url).hostname !== SHOP_HOST) throw new Error('Unexpected product link.');
    return { id: e.id, quantity: e.quantity, name: it.name, size: v.o.join(' / '), price: it.price, image: it.image, url: it.url };
  });
  return {
    entries: rows,
    count: rows.reduce((s, r) => s + r.quantity, 0),
    subtotal: rows.reduce((s, r) => s + r.price * r.quantity, 0),
  };
}

export function add(entries, items) {
  if (!Array.isArray(items) || !items.length || items.length > 10) throw new BagError('Please choose an available size.');
  for (const i of items) {
    const f = i && Number.isSafeInteger(i.id) ? findVariant(i.id) : null;
    if (!f || !f.v.a || !Number.isInteger(i.quantity) || i.quantity < 1 || i.quantity > MAX_QTY) throw new BagError('Please choose an available size.');
  }
  const next = entries.map(e => ({ ...e }));
  for (const { id, quantity } of items) {
    const e = next.find(x => x.id === id);
    if (e) e.quantity = Math.min(MAX_QTY, e.quantity + quantity);
    else if (next.length < MAX_ENTRIES) next.push({ id, quantity });
  }
  return next;
}

export const remove = (entries, id) => entries.filter(e => e.id !== id);

export function exportText(entries) {
  const parts = ['RUNWAY — STYLING SHORTLIST', 'Reference prices; no order or payment has been placed.', ''];
  for (const r of view(entries).entries) parts.push(`${r.name} · Size ${r.size} · Quantity ${r.quantity}\n${r.url}`);
  return parts.join('\n\n');
}
