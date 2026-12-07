import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useBag, money } from './bag.jsx';
import { RM } from './ring.js';
import { Plus, Check, Spin, Close, CtaArrow } from './icons.jsx';

const SID = 'template--28035983671601__the_runway_wdM8BG';
const MSG_CHOOSE = 'Pick a size for: [items]';
const MSG_ERROR = 'Couldn’t add to bag. Please try again.';
const MSG_SOLDOUT = 'Sold out';
const SHEET_VARS = ['--rw-panel', '--rw-text', '--rw-muted', '--rw-line', '--rw-accent', '--rw-on-accent', '--rw-btn-bg', '--rw-btn-fg', '--rw-btn-radius', '--rw-pill-radius', '--rw-bar-r', '--rw-thumb-radius', '--rw-pt-size', '--rw-price', '--rw-opt', '--rw-ease', '--rw-ease-sheet', '--rw-ease-spring'];

// Scroll a product row into view: across on phones, within the list on desktop, else the window.
export function revealCard(card) {
  const list = card?.closest('.rw__items');
  if (!list) return;
  const behavior = RM() ? 'auto' : 'smooth';
  if (list.scrollWidth > list.clientWidth + 1) list.scrollBy({ left: card.getBoundingClientRect().left - list.getBoundingClientRect().left - 20, behavior });
  else if (list.scrollHeight > list.clientHeight + 1) list.scrollTo({ top: card.offsetTop - list.offsetTop - 12, behavior });
  else { const r = card.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight - 140) scrollBy({ top: r.top - .3 * innerHeight, behavior }); }
}

export function Panel({ looks, byId, index, phone, hot, setHot, engage, setPanelHover, sectionRef }) {
  const { add } = useBag();
  const [cards, setCards] = useState({}); // "look-n" -> { sel, touched, open, loading, added }
  const [msgs, setMsgs] = useState({});
  const [ctaLoading, setCtaLoading] = useState(-1);
  const focusKey = useRef(null);
  const rootRef = useRef(null);

  const key = (li, n) => `${li}-${n}`;
  const card = (li, n) => cards[key(li, n)] || {};
  const product = (li, n) => byId[looks[li].pieces[n - 1].product];
  // shortcut: one option per product (true for all eight); make `sel` an array if multi-option products arrive
  const selOf = (li, n) => card(li, n).sel ?? product(li, n).sizes[0];
  const variantOf = (li, n) => product(li, n).variants.find(v => v.a && v.o[0] === selOf(li, n));
  const patch = (keys, obj) => setCards(c => { const x = { ...c }; keys.forEach(k => { x[k] = { ...x[k], ...obj }; }); return x; });
  const setMsg = (li, t) => setMsgs(m => ({ ...m, [li]: t }));
  const rowEl = (li, n) => rootRef.current?.querySelector(`[data-rw-panel="${li}"] [data-rw-card="${n}"]`);

  const openPick = (li, n, focus = true) => {
    setCards(c => {
      const x = { ...c };
      if (phone) for (const k in x) if (x[k].open) x[k] = { ...x[k], open: false }; // one sheet at a time
      x[key(li, n)] = { ...x[key(li, n)], open: true };
      return x;
    });
    if (focus) focusKey.current = key(li, n);
  };
  const closePick = (li, n, refocus) => {
    patch([key(li, n)], { open: false });
    if (refocus) requestAnimationFrame(() => rowEl(li, n)?.querySelector('[data-rw-add]')?.focus({ preventScroll: true }));
  };

  // focus the checked size once a picker has rendered; reveal its row on desktop
  useEffect(() => {
    const k = focusKey.current;
    if (!k) return;
    focusKey.current = null;
    const id = `Picker-${SID}-look_${looks[+k.split('-')[0]].key}-${k.split('-')[1]}`;
    document.getElementById(id)?.querySelector('input:checked')?.focus({ preventScroll: true });
    if (!phone) revealCard(rowEl(...k.split('-')));
  });

  // a look change closes the phone sheet; leaving phone width keeps pickers open inline
  useEffect(() => {
    if (phone) setCards(c => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, { ...v, open: false }])));
  }, [index]); // eslint-disable-line react-hooks/exhaustive-deps

  async function addPieces(li, ns) {
    const keys = ns.map(n => key(li, n));
    patch(keys, { loading: true });
    try {
      await add(ns.map(n => ({ id: variantOf(li, n).id, quantity: 1 })));
      patch(keys, { loading: false, added: true, open: false });
      if (phone && !RM() && navigator.vibrate) navigator.vibrate(12);
    } catch {
      patch(keys, { loading: false });
      setMsg(li, MSG_ERROR);
    }
  }
  const complete = li => looks[li].pieces.length >= 2 && looks[li].pieces.every((_, i) => card(li, i + 1).added);

  async function confirm(li, n) {
    patch([key(li, n)], { touched: true });
    const c = card(li, n);
    if (!variantOf(li, n) || c.added || c.loading) return;
    setMsg(li, '');
    await addPieces(li, [n]);
  }
  async function addAll(li) {
    if (complete(li) || ctaLoading === li) return;
    setMsg(li, '');
    const ns = looks[li].pieces.map((_, i) => i + 1).filter(n => !card(li, n).added);
    // sizes are never guessed: the pre-checked size only counts once the shopper touched it
    const ready = ns.filter(n => card(li, n).touched && variantOf(li, n));
    const pending = ns.filter(n => !ready.includes(n));
    if (ready.length) { setCtaLoading(li); await addPieces(li, ready); setCtaLoading(-1); }
    if (pending.length) {
      (phone ? pending.slice(0, 1) : pending).forEach((n, k) => { if (!card(li, n).open) openPick(li, n, k === 0); });
      requestAnimationFrame(() => revealCard(rowEl(li, pending[0])));
      setMsg(li, MSG_CHOOSE.replace('[items]', pending.map(n => product(li, n).name).join(', ')));
    }
  }

  const onKeyDown = e => {
    if (e.key !== 'Escape' || !phone) return;
    const open = Object.entries(cards).find(([, v]) => v.open);
    if (!open) return;
    e.stopPropagation();
    const [li, n] = open[0].split('-').map(Number);
    closePick(li, n, true);
  };
  const engageOn = e => { if (e.target.closest('button, a, input, select, label')) engage(); };

  return (
    <div className="rw__panel has-rule" ref={rootRef} onClickCapture={engageOn} onChange={engage} onKeyDown={onKeyDown}
         onPointerEnter={e => e.pointerType === 'mouse' && setPanelHover(true)}
         onPointerLeave={e => e.pointerType === 'mouse' && setPanelHover(false)}>
      <div className="rw__panel-inner">
        <div className="rw__panel-head">
          <h3 className="rw__panel-title">In this look</h3>
          <span className={`rw__label${index ? ' is-swap' : ''}`} key={index} data-rw-pieces>{looks[index].pieces.length} pieces</span>
        </div>
        {looks.map((look, li) => (
          <div key={look.key} className={`rw__look-panel${li === index ? ' is-in' : ''}${complete(li) ? ' is-complete' : ''}`} data-rw-panel={li} hidden={li !== index}>
            <div className="rw__mhead"><span className="rw__mhead-title">{look.name}</span><span className="rw__label">{look.pieces.length} pieces</span></div>
            <ul className="rw__items" role="list">
              {look.pieces.map((piece, i) => {
                const n = i + 1, it = byId[piece.product], c = card(li, n);
                const pickerId = `Picker-${SID}-look_${look.key}-${n}`;
                const picker = c.open && (
                  <Picker id={pickerId} name={`Opt-${SID}-look_${look.key}-${n}-1`} it={it} sel={selOf(li, n)} available={!!variantOf(li, n)}
                          onSel={v => patch([key(li, n)], { sel: v, touched: true })}
                          onConfirm={() => confirm(li, n)} onClose={() => closePick(li, n, true)} />
                );
                return (
                  <li key={n} data-rw-card={n} style={{ '--i': n }} data-title={it.name}
                      className={['rw__item', hot === n && li === index && 'is-hot', c.open && 'is-picking', c.loading && 'is-loading', c.added && 'is-added'].filter(Boolean).join(' ')}
                      onPointerEnter={e => e.pointerType === 'mouse' && setHot(n)}
                      onPointerLeave={e => e.pointerType === 'mouse' && setHot(null)}>
                    {piece.tag && <span className="rw__tag"><span className="rw__tag-text">{piece.tag}</span></span>}
                    <a className="rw__media" href={it.url} target="_blank" rel="noopener noreferrer" tabIndex={-1} aria-hidden="true">
                      <img src={it.image} loading="lazy" decoding="async" alt="" width="400" height={it.imgH} />
                      <span className="rw__num">{n}</span>
                    </a>
                    <div className="rw__info">
                      <span className="rw__type">{it.vendor}</span>
                      <a className="rw__name" href={it.url} target="_blank" rel="noopener noreferrer">{it.name}</a>
                      <span className="rw__price"><span>{money(it.price)}</span></span>
                    </div>
                    <button type="button" className="rw__add" aria-controls={pickerId}
                            aria-expanded={c.added ? undefined : !!c.open}
                            aria-label={c.added ? `Added to bag: ${it.name}` : `Add to bag: ${it.name}`}
                            onClick={() => { if (c.added || c.loading) return; c.open ? closePick(li, n) : openPick(li, n); }}>
                      <Plus /><Check /><Spin size={18} sw={1.5} />
                    </button>
                    {picker && (phone ? <Sheet sectionRef={sectionRef} onClose={() => closePick(li, n, true)}>{picker}</Sheet> : picker)}
                  </li>
                );
              })}
            </ul>
            <div className="rw__bundle has-rule">
              <p className="rw__msg" role="status" aria-live="polite">{msgs[li] || ''}</p>
              <Bundle look={look} byId={byId} />
              <button type="button" className={`rw__cta${ctaLoading === li ? ' is-loading' : ''}`} onClick={() => addAll(li)}>
                <span className="rw__cta-add">Add full look to bag</span>
                <span className="rw__cta-m">Add full look — {money(bundlePrice(look, byId).now)}</span>
                <span className="rw__cta-done">Full look in your bag</span>
                <CtaArrow /><Spin size={16} sw={1.8} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// display-only bundle discount; the bag charges each piece at full price
const bundlePrice = (look, byId) => {
  const was = look.pieces.reduce((s, p) => s + byId[p.product].price, 0);
  return { was, now: Math.round(was * 90) / 100 };
};
function Bundle({ look, byId }) {
  const { was, now } = bundlePrice(look, byId);
  return (
    <div className="rw__bundle-row">
      <div className="rw__bundle-copy">
        <span className="rw__bundle-title">Complete the look</span>
        <span className="rw__bundle-note">Bundle all {look.pieces.length} and save 10%</span>
      </div>
      <div className="rw__bundle-price"><s>{money(was)}</s><strong>{money(now)}</strong></div>
    </div>
  );
}

function Picker({ id, name, it, sel, available, onSel, onConfirm, onClose }) {
  return (
    <div className="rw__picker" id={id}>
      <div className="rw__picker-head">
        <img src={it.image} loading="lazy" decoding="async" alt="" width="160" height={Math.round(it.imgH * .4)} />
        <div className="rw__picker-meta"><span className="rw__picker-title">{it.name}</span><span className="rw__picker-price">{money(it.price)}</span></div>
        <button type="button" className="rw__picker-close" aria-label="Close" onClick={onClose}><Close /></button>
      </div>
      <fieldset className="rw__opt">
        <legend className="rw__opt-name">{it.legend}</legend>
        <div className="rw__values">
          {it.sizes.map(v => {
            const ok = it.variants.some(x => x.a && x.o[0] === v);
            return (
              <label key={v} className={`rw__pill${ok ? '' : ' is-unavailable'}`}>
                <input type="radio" name={name} value={v} checked={sel === v} onChange={() => onSel(v)} />
                <span className="rw__pill-label">{v}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <button type="button" className="rw__confirm" disabled={!available} onClick={onConfirm}>
        <span>{available ? 'Add to bag' : MSG_SOLDOUT}</span><span className="rw__sr"> — {it.name}</span>
      </button>
    </div>
  );
}

// Phone size sheet, portalled to <body> so theme transforms can't trap position:fixed.
function Sheet({ children, onClose, sectionRef }) {
  const [vars, setVars] = useState({});
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const cs = getComputedStyle(sectionRef.current);
    setVars(Object.fromEntries([...SHEET_VARS.map(v => [v, cs.getPropertyValue(v)]), ['fontFamily', cs.fontFamily], ['color', cs.color]]));
    const r = requestAnimationFrame(() => setOpen(true));
    return () => cancelAnimationFrame(r);
  }, [sectionRef]);
  return createPortal(
    <div className={`rw-sheet-host${open ? ' is-open' : ''}`} style={vars}>
      <button type="button" className="rw__pick-scrim" tabIndex={-1} aria-hidden="true" onClick={onClose} />
      {children}
    </div>,
    document.body,
  );
}
