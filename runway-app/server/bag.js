// Styling bags, one per browser session, kept in memory and saved to data/bags.json.
import fs from 'node:fs';
import path from 'node:path';
import { findVariant } from './catalog.js';

const FILE = path.resolve(import.meta.dirname, '../data/bags.json');
const MAX_ENTRIES = 50, MAX_QTY = 20, MAX_SESSIONS = 10000;
const SHOP_HOST = 'nike-makknzjs.myshopify.com';

const bags = new Map();
try {
  for (const [sid, entries] of Object.entries(JSON.parse(fs.readFileSync(FILE, 'utf8')))) bags.set(sid, clean(entries));
} catch { /* no saved bags yet */ }

function clean(entries) {
  return (Array.isArray(entries) ? entries : [])
    .filter(e => e && Number.isSafeInteger(e.id) && Number.isInteger(e.quantity) && e.quantity >= 1 && e.quantity <= MAX_QTY && findVariant(e.id))
    .slice(0, MAX_ENTRIES)
    .map(e => ({ id: e.id, quantity: e.quantity }));
}

let saveT;
function save() {
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    const tmp = FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(Object.fromEntries(bags)));
    fs.renameSync(tmp, FILE); // atomic replace so a crash never leaves half a file
  }, 200);
}

export class BagError extends Error {}

const get = sid => bags.get(sid) || [];

export function view(sid) {
  const rows = get(sid).map(e => {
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

export function add(sid, items) {
  if (!Array.isArray(items) || !items.length || items.length > 10) throw new BagError('Please choose an available size.');
  for (const i of items) {
    const f = i && Number.isSafeInteger(i.id) ? findVariant(i.id) : null;
    if (!f || !f.v.a || !Number.isInteger(i.quantity) || i.quantity < 1 || i.quantity > MAX_QTY) throw new BagError('Please choose an available size.');
  }
  if (!bags.has(sid) && bags.size >= MAX_SESSIONS) throw new BagError('The styling bag is busy. Please try again later.');
  const entries = [...get(sid)];
  for (const { id, quantity } of items) {
    const e = entries.find(x => x.id === id);
    if (e) e.quantity = Math.min(MAX_QTY, e.quantity + quantity);
    else if (entries.length < MAX_ENTRIES) entries.push({ id, quantity });
  }
  bags.set(sid, entries);
  save();
  return view(sid);
}

export function remove(sid, id) {
  bags.set(sid, get(sid).filter(e => e.id !== id));
  save();
  return view(sid);
}

export function exportText(sid) {
  const parts = ['RUNWAY — STYLING SHORTLIST', 'Reference prices; no order or payment has been placed.', ''];
  for (const r of view(sid).entries) parts.push(`${r.name} · Size ${r.size} · Quantity ${r.quantity}\n${r.url}`);
  return parts.join('\n\n');
}
