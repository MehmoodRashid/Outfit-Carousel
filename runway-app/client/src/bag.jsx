import { createContext, useContext, useEffect, useRef, useState } from 'react';

const money = n => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
export { money };

async function call(url, opts) {
  const res = await fetch(url, opts);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || 'Couldn’t add to bag. Please try again.');
  return body;
}

const BagCtx = createContext(null);
export const useBag = () => useContext(BagCtx);

export function BagProvider({ children }) {
  const [bag, setBag] = useState({ entries: [], count: 0, subtotal: 0 });
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState({ text: '', on: false });
  const toastT = useRef(0);

  useEffect(() => { call('/api/bag').then(setBag).catch(() => {}); }, []);

  const say = text => {
    setToast({ text, on: true });
    clearTimeout(toastT.current);
    toastT.current = setTimeout(() => setToast(t => ({ ...t, on: false })), 2500);
  };
  const add = async items => {
    const next = await call('/api/bag', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items }) });
    setBag(next);
    say(items.length > 1 ? 'Look saved to your styling bag' : 'Piece saved to your styling bag');
  };
  const remove = async id => setBag(await call(`/api/bag/${id}`, { method: 'DELETE' }));
  const show = async () => { try { setBag(await call('/api/bag')); } catch { /* show what we have */ } setOpen(true); };

  return (
    <BagCtx.Provider value={{ bag, add, remove, show }}>
      {children}
      <BagDialog open={open} onClose={() => setOpen(false)} bag={bag} remove={remove} />
      <div id="bag-status" role="status" aria-live="polite" className={toast.on ? 'is-on' : ''}>{toast.text}</div>
    </BagCtx.Provider>
  );
}

function BagDialog({ open, onClose, bag, remove }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  const onClick = e => {
    if (e.target !== ref.current) return;
    const r = ref.current.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onClose();
  };
  return (
    <dialog id="bag-dialog" ref={ref} onClose={onClose} onClick={onClick} aria-labelledby="bag-title">
      <div className="bag-heading">
        <h2 id="bag-title">Your styling bag</h2>
        <button type="button" id="close-bag" aria-label="Close styling bag" onClick={onClose}>×</button>
      </div>
      <p className="bag-note">A local outfit shortlist. No payment or order is collected here. Open a piece on the original demo to continue.</p>
      <div id="bag-items">
        {bag.entries.length ? bag.entries.map(e => (
          <div className="bag-row" key={e.id}>
            <img src={e.image} alt={e.name} width="60" height="80" />
            <div>
              <h3>{e.name}</h3>
              <p>Size {e.size} · Quantity {e.quantity} · {money(e.price * e.quantity)}</p>
              <a href={e.url} target="_blank" rel="noopener noreferrer">View original piece ↗</a>
            </div>
            <button type="button" className="bag-remove" aria-label={`Remove ${e.name}`} onClick={() => remove(e.id)}>×</button>
          </div>
        )) : <p className="bag-note">Your styling bag is empty. Choose a size beside a piece to save it.</p>}
      </div>
      <p id="bag-total">{bag.entries.length ? `Reference subtotal ${money(bag.subtotal)}` : ''}</p>
      <a id="export-bag" role="button" href="/api/bag/export" download="runway-outfit-shortlist.txt"
         aria-disabled={!bag.entries.length} onClick={e => { if (!bag.entries.length) e.preventDefault(); }}>
        Download outfit shortlist
      </a>
    </dialog>
  );
}
