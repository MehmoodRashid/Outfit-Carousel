import { useState } from 'react';
import { useBag, money } from './bag.jsx';
import { Link } from './router.jsx';

const pad = n => String(n).padStart(2, '0');

function PageHead({ kicker, title, sub }) {
  return (
    <header className="pg__head">
      {kicker && <p className="pg__kicker">{kicker}</p>}
      <h1 className="pg__title">{title}</h1>
      {sub && <p className="pg__sub">{sub}</p>}
    </header>
  );
}

/* ---------------- Shop: every piece ---------------- */
function ProductCard({ it, seenIn }) {
  const { add } = useBag();
  const [size, setSize] = useState(null);
  const [state, setState] = useState('idle'); // idle | loading | added | error
  const variant = it.variants.find(v => v.a && v.o[0] === size);
  const onAdd = async () => {
    if (!variant) return;
    setState('loading');
    try { await add([{ id: variant.id, quantity: 1 }]); setState('added'); setTimeout(() => setState('idle'), 2000); }
    catch { setState('error'); }
  };
  return (
    <article className="pg-card">
      <a className="pg-card__media" href={it.url} target="_blank" rel="noopener noreferrer" tabIndex={-1} aria-hidden="true">
        <img src={it.image} alt="" loading="lazy" decoding="async" width="400" height={it.imgH} />
      </a>
      <p className="pg-card__vendor">{it.vendor}</p>
      <h2 className="pg-card__name">{it.name}</h2>
      <p className="pg-card__price">{money(it.price)}</p>
      <fieldset className="rw__opt">
        <legend className="rw__opt-name">{it.legend}</legend>
        <div className="rw__values">
          {it.sizes.map(v => (
            <label key={v} className={`rw__pill${it.variants.some(x => x.a && x.o[0] === v) ? '' : ' is-unavailable'}`}>
              <input type="radio" name={`shop-${it.id}`} value={v} checked={size === v} onChange={() => { setSize(v); setState('idle'); }} />
              <span className="rw__pill-label">{v}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <button type="button" className="rw__confirm pg-card__add" disabled={!variant || state === 'loading'} onClick={onAdd}>
        {state === 'added' ? 'Added to bag' : state === 'loading' ? 'Adding…' : variant ? 'Add to bag' : 'Choose a size'}
        <span className="rw__sr"> — {it.name}</span>
      </button>
      <p className="pg-card__msg" role="status">{state === 'error' ? 'Couldn’t add to bag. Please try again.' : ''}</p>
      {seenIn.length > 0 && (
        <p className="pg-card__seen">Seen in {seenIn.map((l, k) => (
          <span key={l.i}>{k > 0 && ', '}<Link to={`/?look=${l.i + 1}`}>Look {pad(l.i + 1)}</Link></span>
        ))}</p>
      )}
    </article>
  );
}

export function Shop({ catalog }) {
  return (
    <div className="rw pg">
      <PageHead kicker={`${catalog.items.length} pieces`} title="Shop" sub="Every piece from the runway, in one place. Choose a size to save it to your styling bag." />
      <div className="pg-grid">
        {catalog.items.map(it => (
          <ProductCard key={it.id} it={it}
            seenIn={catalog.looks.map((l, i) => ({ ...l, i })).filter(l => l.pieces.some(p => p.product === it.id))} />
        ))}
      </div>
    </div>
  );
}

/* ---------------- Collections: the six looks ---------------- */
export function Collections({ catalog }) {
  const byId = Object.fromEntries(catalog.items.map(i => [i.id, i]));
  return (
    <div className="rw pg">
      <PageHead kicker={`${catalog.looks.length} looks`} title="Collections" sub="Six looks, styled head to toe. Open one on the runway to see every piece." />
      <div className="pg-looks">
        {catalog.looks.map((look, i) => {
          const was = look.pieces.reduce((s, p) => s + byId[p.product].price, 0);
          return (
            <article key={look.key} className="pg-look">
              <Link to={`/?look=${i + 1}`} className="pg-look__media" tabIndex={-1} aria-hidden="true">
                <img src={look.image} alt="" loading="lazy" decoding="async" width="640" height="1138" />
              </Link>
              <div className="pg-look__body">
                <p className="pg__kicker">Look {pad(i + 1)}</p>
                <h2 className="pg-look__name">{look.name}</h2>
                <p className="pg-look__desc">{look.description}</p>
                <ul className="pg-look__pieces">
                  {look.pieces.map(p => <li key={p.product}>{byId[p.product].name}<span>{money(byId[p.product].price)}</span></li>)}
                </ul>
                <p className="pg-look__price"><s>{money(was)}</s> <strong>{money(Math.round(was * 90) / 100)}</strong> <span>bundle</span></p>
                <Link to={`/?look=${i + 1}`} className="rw__cta pg-look__cta">Try this look</Link>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- Blog ---------------- */
const POSTS = [
  {
    date: '12 November 2026', tag: 'Styling', title: 'Wide denim, three ways', look: 2,
    excerpt: 'The relaxed jean has carried the whole runway this season. Here is how three of our looks treat it.',
    body: [
      'Wide denim is forgiving, but it asks for a decision up top. Keep the top fitted and the jean turns sharp; go oversized and the whole look relaxes.',
      'In Gallery Opening the answer is a clean white tee, tucked loosely so the waistband still shows. Studio Day keeps it to black and white, so the denim does the talking. The City Edit swaps the tee for a charcoal crew knit, a softer option for colder days.',
      'Finish with a simple low-top. Anything chunky starts to fight the volume of the leg.',
    ],
  },
  {
    date: '28 October 2026', tag: 'Knitwear', title: 'Why a crew knit is the hardest-working piece you own', look: 1,
    excerpt: 'One knit, three outfits: dressed down with denim, layered over a tee, or worn on its own.',
    body: [
      'A crew-neck knit sits right between a sweatshirt and a jumper. It is smart enough for an evening and easy enough for the weekend.',
      'Wear it alone over wide jeans for The City Edit, or let a white tee show at the hem like the burgundy layer in Studio Day. Olive, charcoal, burgundy and grey all go with denim in any wash.',
    ],
  },
  {
    date: '9 October 2026', tag: 'Behind the runway', title: 'How we built the runway', look: 4,
    excerpt: 'A turning ring of six models, spring physics and a bag that lives in your browser.',
    body: [
      'Every figure on the runway is a cut-out placed on a 3D ring. A small spring engine eases each one into place, while the figures at the back blur and shrink toward the horizon.',
      'Tap a model to open the look, then tap a numbered pin to jump to that piece. Sizes are never guessed: "Add full look" waits until you have chosen a size for every piece.',
    ],
  },
];

export function Blog() {
  return (
    <div className="rw pg pg--narrow">
      <PageHead kicker="Journal" title="Blog" sub="Styling notes and stories from the runway." />
      <div className="pg-posts">
        {POSTS.map(p => (
          <article key={p.title} className="pg-post">
            <p className="pg__kicker"><time>{p.date}</time> · {p.tag}</p>
            <h2 className="pg-post__title">{p.title}</h2>
            <p className="pg-post__excerpt">{p.excerpt}</p>
            <details className="pg-post__more">
              <summary>Read more</summary>
              {p.body.map((t, k) => <p key={k}>{t}</p>)}
              <Link to={`/?look=${p.look}`} className="pg-link">See Look {pad(p.look)} on the runway →</Link>
            </details>
          </article>
        ))}
      </div>
    </div>
  );
}

/* ---------------- About ---------------- */
export function About({ catalog }) {
  return (
    <div className="rw pg pg--narrow">
      <PageHead kicker="Our story" title="About us" sub="Runway is a lookbook you can walk through, not just scroll past." />
      <div className="pg-prose">
        <p>We started with a simple idea: outfits make more sense on a person than on a grid. So instead of a page of thumbnails, every look stands on a runway at full height, and you can turn the ring to meet the next one.</p>
        <p>Each look is styled head to toe. Tap a pin to find the exact piece, choose your size, and save it, or save the full look in one go. Your styling bag stays in your browser, ready when you come back.</p>
        <p>This site is a non-commercial demo. No orders or payments are taken here, and each piece links to the original demo store.</p>
      </div>
      <dl className="pg-stats">
        <div><dt>Looks</dt><dd>{catalog.looks.length}</dd></div>
        <div><dt>Pieces</dt><dd>{catalog.items.length}</dd></div>
        <div><dt>Bundle saving</dt><dd>10%</dd></div>
      </dl>
      <Link to="/collections" className="rw__cta pg-about__cta">Browse the collections</Link>
    </div>
  );
}

/* ---------------- Contact ---------------- */
const TOPICS = ['General question', 'Styling help', 'Press', 'Partnerships'];

export function Contact() {
  const [form, setForm] = useState({ name: '', email: '', topic: TOPICS[0], message: '' });
  const [status, setStatus] = useState({ state: 'idle', text: '' });
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));
  const submit = async e => {
    e.preventDefault();
    setStatus({ state: 'loading', text: '' });
    try {
      const res = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Something went wrong. Please try again.');
      setStatus({ state: 'sent', text: 'Thanks, your message has been sent.' });
      setForm(f => ({ ...f, message: '' }));
    } catch (err) {
      setStatus({ state: 'error', text: err.message });
    }
  };
  return (
    <div className="rw pg pg--narrow">
      <PageHead kicker="Get in touch" title="Contact us" sub="Questions about a look, sizing or press? Send us a note." />
      <form className="pg-form" onSubmit={submit}>
        <label>Name<input required maxLength={100} autoComplete="name" value={form.name} onChange={set('name')} /></label>
        <label>Email<input required type="email" maxLength={200} autoComplete="email" value={form.email} onChange={set('email')} /></label>
        <label>Topic
          <select value={form.topic} onChange={set('topic')}>{TOPICS.map(t => <option key={t}>{t}</option>)}</select>
        </label>
        <label>Message<textarea required minLength={10} maxLength={2000} rows={6} value={form.message} onChange={set('message')} /></label>
        <button type="submit" className="rw__cta" disabled={status.state === 'loading'}>{status.state === 'loading' ? 'Sending…' : 'Send message'}</button>
        <p className={`pg-form__status${status.state === 'error' ? ' is-error' : ''}`} role="status" aria-live="polite">{status.text}</p>
      </form>
    </div>
  );
}

export function NotFound() {
  return (
    <div className="rw pg pg--narrow">
      <PageHead title="Page not found" sub="That page isn’t on the runway." />
      <Link to="/" className="rw__cta pg-about__cta">Back to the runway</Link>
    </div>
  );
}
