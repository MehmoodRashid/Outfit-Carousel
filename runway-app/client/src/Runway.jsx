import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Ring, RM, PHONE_MQ } from './ring.js';
import { Panel, revealCard } from './Panel.jsx';
import { ArrowLeft, ArrowRight, Play, Pause, Close } from './icons.jsx';

const SPEED = 5000;
const mod = (x, m) => ((x % m) + m) % m;
const useMedia = q => useSyncExternalStore(
  cb => { const m = matchMedia(q); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); },
  () => matchMedia(q).matches,
);

function ModelImg({ look, eager = true, decoded = false, sizes = '(min-width: 1800px) 540px, (min-width: 750px) 420px, 320px' }) {
  const onLoad = e => {
    const img = e.currentTarget;
    img.decode().then(() => img.classList.add('is-decoded'), () => { if (img.naturalWidth) img.classList.add('is-decoded'); });
  };
  return (
    <img src={look.image} srcSet={`${look.image} 640w, ${look.image1080} 1080w`} sizes={sizes}
         loading={eager ? 'eager' : 'lazy'} decoding="async" width="1100" height="1956" draggable="false"
         data-model-image alt={look.name} className={decoded ? 'is-decoded' : undefined} onLoad={decoded ? undefined : onLoad} />
  );
}

// Lowest opaque row of each cut-out, so the soles sit on the floor line. A tainted canvas keeps 0.
function useFeet(looks) {
  const [feet, setFeet] = useState({});
  useEffect(() => {
    looks.forEach((look, i) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const w = 48, h = Math.max(1, Math.round(img.naturalHeight * w / img.naturalWidth));
          const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
          const cx = cv.getContext('2d', { willReadFrequently: true });
          cx.drawImage(img, 0, 0, w, h);
          const px = cx.getImageData(0, 0, w, h).data;
          for (let y = h - 1; y >= 0; y--) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 40) {
            setFeet(f => ({ ...f, [i]: Math.min(.4, Math.max(0, (h - 1 - y) / h)).toFixed(4) }));
            return;
          }
        } catch { /* cross-origin pixels unreadable */ }
      };
      img.src = look.image;
    });
  }, [looks]);
  return feet;
}

export function Runway({ catalog, initialLook = 0 }) {
  const { looks, items } = catalog;
  const byId = useMemo(() => Object.fromEntries(items.map(i => [i.id, i])), [items]);
  const n = looks.length;
  const sectionRef = useRef(null), stageRef = useRef(null), lbRef = useRef(null), lbStageRef = useRef(null), wrapRef = useRef(null);
  const phone = useMedia(PHONE_MQ);
  const fine = useMedia('(hover: hover) and (pointer: fine)');

  const [pos, setPos] = useState(initialLook); // continuous ring position; the look is pos mod n
  const index = mod(pos, n);
  const [ring] = useState(() => {
    const r = new Ring({
      n,
      onRelease: T => setPos(T),
      onStep: d => { const T = Math.round(r.target) + d; r.setTarget(T); setPos(T); },
    });
    r.target = initialLook;
    return r;
  });
  const N = ring.N;
  const moveTo = T => { ring.setTarget(T); setPos(T); };
  const next = () => moveTo(Math.round(ring.target) + 1);
  const prev = () => moveTo(Math.round(ring.target) - 1);
  const go = i => { let d = mod(i - index, n); if (d > n / 2) d -= n; moveTo(Math.round(ring.target) + d); };

  const [revealed, setRevealed] = useState(RM);
  const [playing, setPlaying] = useState(() => !RM());
  const [cycle, setCycle] = useState(0);
  const [hot, setHot] = useState(null);
  const [zoom, setZoom] = useState({ open: false, look: null });
  const [live, setLive] = useState('');
  const [sweep, setSweep] = useState(0);
  const engaged = useRef(false), panelHover = useRef(false), zoomOpen = useRef(false), zoomAt = useRef(''), fromRect = useRef(null), zoomT = useRef(0);
  const feet = useFeet(looks);

  useLayoutEffect(() => { ring.attach(sectionRef.current, stageRef.current); return () => ring.detach(); }, [ring]);

  // intro reveal once the section is well into view
  useEffect(() => {
    if (revealed) { ring.reveal(); return; }
    const io = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) return;
      io.disconnect();
      requestAnimationFrame(() => requestAnimationFrame(() => setRevealed(true)));
    }, { threshold: 0, rootMargin: '0px 0px -22% 0px' });
    io.observe(sectionRef.current);
    return () => io.disconnect();
  }, [revealed, ring]);

  // a real look change: close the popup, replay the sweep, announce
  const shown = useRef(index);
  useEffect(() => {
    if (shown.current === index) return; // first render (and StrictMode re-runs) stay silent
    shown.current = index;
    closeZoom();
    setHot(null);
    setLive(`Look ${index + 1}: ${looks[index].name}`);
    if (!RM()) setSweep(s => s + 1);
  }, [index]); // eslint-disable-line react-hooks/exhaustive-deps

  // autoplay: each look gets a full 5 s; blocked cycles just restart the bar
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => {
      if (ring.visible && !ring.dragging && !document.hidden && !panelHover.current && !zoomOpen.current && !engaged.current) next();
      else setCycle(c => c + 1);
    }, SPEED);
    return () => clearTimeout(t);
  }, [playing, pos, cycle]); // eslint-disable-line react-hooks/exhaustive-deps

  const engage = () => { engaged.current = true; setPlaying(false); };
  const setPanelHover = v => { panelHover.current = v; if (!v) setCycle(c => c + 1); };
  const pinHot = (k, scroll) => {
    setHot(k);
    if (scroll) requestAnimationFrame(() => revealCard(sectionRef.current.querySelector(`[data-rw-panel="${index}"] [data-rw-card="${k}"]`)));
  };

  /* ---------- View look popup (FLIP from the runway spot) ---------- */
  const sizeZoom = () => {
    const wrap = wrapRef.current; if (!wrap) return;
    const r = lbStageRef.current.getBoundingClientRect(), h = Math.max(160, Math.min(r.height, r.width / .5625));
    wrap.style.setProperty('--rw-model-h', h + 'px');
    wrap.querySelectorAll('img').forEach(img => { img.sizes = Math.round(h * .5625) + 'px'; });
  };
  const openZoom = () => {
    if (zoomOpen.current) return;
    engage(); setHot(null); clearTimeout(zoomT.current);
    const sec = sectionRef.current;
    const fig = sec.hasAttribute('data-still')
      ? sec.querySelector('.rw__hero.is-on .rw__figure')
      : sec.querySelector(`[data-rw-model][data-index="${ring.wrap(Math.round(ring.target))}"] .rw__figure`);
    fromRect.current = fig.getBoundingClientRect();
    zoomOpen.current = true;
    setZoom({ open: true, look: index });
  };
  useLayoutEffect(() => {
    if (!zoom.open) return;
    const wrap = wrapRef.current;
    sizeZoom();
    zoomAt.current = '';
    if (!RM()) {
      const a = fromRect.current, b = wrap.querySelector('.rw__figure').getBoundingClientRect();
      zoomAt.current = `translate3d(${a.left - b.left}px,${a.bottom - b.bottom}px,0) scale(${a.height / b.height})`;
      wrap.style.transformOrigin = '0 100%';
      wrap.style.transition = 'none';
      wrap.style.transform = zoomAt.current;
      void wrap.offsetWidth;
      wrap.style.transition = '';
      wrap.style.transform = '';
    }
    lbRef.current.querySelector('.rw__lb-close').focus({ preventScroll: true });
    addEventListener('resize', sizeZoom);
    return () => removeEventListener('resize', sizeZoom);
  }, [zoom.open]); // eslint-disable-line react-hooks/exhaustive-deps
  function closeZoom() {
    if (!zoomOpen.current) return;
    zoomOpen.current = false;
    if (wrapRef.current && zoomAt.current) wrapRef.current.style.transform = zoomAt.current; // shrink back to her spot
    const hadFocus = lbRef.current.contains(document.activeElement);
    setZoom(z => ({ ...z, open: false }));
    setHot(null);
    zoomT.current = setTimeout(() => setZoom(z => (z.open ? z : { open: false, look: null })), 950);
    if (hadFocus) stageRef.current.focus({ preventScroll: true });
  }

  /* ---------- events ---------- */
  const rankOf = a => { const k = mod(a - pos, N); return !phone && k > N / 2 ? k - N : k; };
  const onBodyClick = a => {
    const k = ring.rank(a);
    if (k === 0) openZoom();
    else if (Math.abs(k) < 6) moveTo(Math.round(ring.target) + k);
  };
  const onStageKey = e => {
    if (e.target !== stageRef.current) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
  };
  const suppressAfterDrag = e => { if (performance.now() < ring.suppressUntil) { e.stopPropagation(); e.preventDefault(); } };

  const cls = ['rw rw--add-icon rw--popup rw--list has-dividers has-border rw--js', revealed && 'is-revealed', playing && 'is-playing', zoom.open && 'rw--zoom', fine && 'rw--cursor'];
  const zl = zoom.look != null ? looks[zoom.look] : null;

  return (
    <section ref={sectionRef} id="Runway-template--28035983671601__the_runway_wdM8BG" className={cls.filter(Boolean).join(' ')}
             onKeyDown={e => { if (e.key === 'Escape') closeZoom(); }}>
      <div className="rw__sticky"><div className="rw__grid">
        <div className="rw__left">
          <div className="rw__head">
            <div className="rw__intro">
              <h2 className="rw__title">Try the Look.</h2>
              <p className="rw__sub">Six looks, styled head to toe. Tap a pin to see the piece.</p>
            </div>
            <span className="rw__sr" aria-live="polite" aria-atomic="true">{live}</span>
          </div>

          <div className="rw__stage" ref={stageRef} tabIndex={0} role="region" aria-roledescription="carousel"
               aria-label="Try the Look. — use arrow keys or swipe to change look" onKeyDown={onStageKey} onClickCapture={suppressAfterDrag}>
            <div className="rw__actors">
              {Array.from({ length: N }, (_, a) => {
                const look = looks[a % n], k = rankOf(a), on = k !== 0 && Math.abs(k) <= (phone ? 3 : 2);
                return (
                  <div key={a} className="rw__model" data-rw-model data-index={a} aria-hidden={on ? undefined : 'true'}>
                    <span className="rw__shadow" />
                    <div className="rw__figure" style={{ '--rw-ar': 0.5625 }}>
                      <div className="rw__art" style={{ '--rw-foot': feet[a % n] || 0 }}>
                        <ModelImg look={look} eager={a < n} />
                        <button type="button" className="rw__hit" aria-label={`Look ${(a % n) + 1}: ${look.name}`} tabIndex={on ? 0 : -1} onClick={() => onBodyClick(a)} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="rw__heroes">
              {looks.map((look, i) => (
                <div key={look.key} className={`rw__hero${i === index ? ' is-on' : ''}`} data-index={i} aria-hidden={i !== index}>
                  <div className="rw__morph">
                    <span className="rw__shadow" />
                    <div className="rw__figure" style={{ '--rw-ar': 0.5625 }}>
                      <div className="rw__art" style={{ '--rw-foot': feet[i] || 0 }}>
                        <ModelImg look={look} />
                        <button type="button" className="rw__zoom" aria-label={`View look: ${look.name}`} tabIndex={i === index ? 0 : -1} onClick={openZoom} />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <span key={sweep} className={`rw__sweep${sweep ? ' is-sweep' : ''}`} />
            {fine && (
              <span className="rw__cursor" data-rw-cursor>
                <span className="rw__cursor-in"><span className="rw__cursor-label rw__cursor-drag">Drag</span><span className="rw__cursor-label rw__cursor-view">View</span></span>
              </span>
            )}
            <span className="rw__walk" style={{ '--rw-progress': ((index + 1) / n).toFixed(3) }}><span className="rw__walk-line" /></span>
          </div>

          <div className="rw__controls">
            <button type="button" className="rw__icon" data-rw-prev aria-label="Previous look" onClick={prev}><ArrowLeft /></button>
            <div className="rw__ticks">
              {looks.map((look, i) => (
                <button key={look.key} type="button" className={`rw__tick${i < index ? ' is-past' : ''}${i === index && playing ? ' is-run' : ''}`}
                        aria-current={i === index} aria-label={`Look ${i + 1}: ${look.name}`} onClick={() => go(i)}>
                  <span className="rw__tick-bar" key={i === index ? `${pos}-${cycle}` : 'idle'} />
                  <span className="rw__tick-label">{String(i + 1).padStart(2, '0')}<span className="rw__tick-name">{'  '}{look.name}</span></span>
                </button>
              ))}
            </div>
            <button type="button" className="rw__icon rw__auto" aria-pressed={playing} aria-label="Autoplay"
                    onClick={() => { if (!playing) engaged.current = false; setPlaying(p => !p); }}><Play /><Pause /></button>
            <button type="button" className="rw__icon" data-rw-next aria-label="Next look" onClick={next}><ArrowRight /></button>
          </div>

          <div className="rw__lb" ref={lbRef} role="region" aria-label="View look" aria-hidden={!zoom.open}
               onClick={e => { if (!e.target.closest('.rw__lb-model, .rw__lb-top')) closeZoom(); }}>
            <div className="rw__lb-stage" ref={lbStageRef}>
              {zl && (
                <div className="rw__lb-model" ref={wrapRef} style={{ '--rw-foot': feet[zoom.look] || 0 }}>
                  <span className="rw__shadow" />
                  <div className="rw__figure" style={{ '--rw-ar': 0.5625 }}>
                    <div className="rw__art">
                      <ModelImg look={zl} decoded />
                      <div className="rw__pins">
                        {zl.pieces.map((p, i) => {
                          const k = i + 1, name = byId[p.product].name;
                          return (
                            <button key={k} type="button" className={`rw__pin${hot === k ? ' is-hot' : ''}`} data-tip={name}
                                    style={{ left: `${p.pin[0]}%`, top: `${p.pin[1]}%`, '--pi': k }} aria-label={`${k}: ${name}`}
                                    onClick={() => { engage(); pinHot(k, true); }}>
                              <span className="rw__pin-dot">{k}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div className="rw__lb-top">
              <p className="rw__lb-cap">
                <span className="rw__lb-kicker">{zl ? `Look ${String(zoom.look + 1).padStart(2, '0')}` : ''}</span>
                <span className="rw__lb-name">{zl?.name}</span>
              </p>
              <button type="button" className="rw__lb-close" aria-label="Close" onClick={closeZoom}><Close /></button>
            </div>
            <p className="rw__lb-hint">Tap a dot to shop the piece</p>
          </div>
        </div>

        <Panel looks={looks} byId={byId} index={index} phone={phone} hot={hot} setHot={setHot}
               engage={engage} setPanelHover={setPanelHover} sectionRef={sectionRef} />
      </div></div>
    </section>
  );
}
