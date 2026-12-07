// The runway engine: springs, ring/line placement, drag, wheel and the custom cursor.
// It writes styles straight to the DOM every frame, so React never re-renders at 60fps.
// It only marks the section with data-still / data-dragging (React owns className).

const RMq = matchMedia('(prefers-reduced-motion: reduce)');
export const RM = () => RMq.matches;
export const PHONE_MQ = '(max-width: 749px)';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const K = 95, C = 2 * Math.sqrt(K); // feel "balanced": critically damped
const CLASSIC = { phone: { ax: .3, ay: 22, sx: .32, sy: 22, sr: .76, ex: .55, d: 4 }, desk: { ax: .4, ay: 36, sx: .125, sy: 58, sr: .76, ex: .38, d: 5 } };
const MHEIGHT_VH = 109; // phone frame = 109% of the viewport height

export class Ring {
  constructor({ n, onRelease, onStep }) {
    this.n = n; this.N = n * Math.ceil(8 / n);
    this.onRelease = onRelease; this.onStep = onStep;
    this.target = 0; this.suppressUntil = 0;
  }

  wrap(x) { const N = this.N; return ((x % N) + N) % N; }
  rank(a, T = Math.round(this.target)) { const k = this.wrap(a - T); return this.mode === 'ring' && k > this.N / 2 ? k - this.N : k; }

  attach(section, stage) {
    this.section = section; this.stage = stage;
    this.cursor = stage.querySelector('[data-rw-cursor]');
    this.phoneMQ = matchMedia(PHONE_MQ);
    this.start = RM() ? 0 : 1.15;
    this.cur = this.target - this.start; this.vel = 0;
    this.bodies = [...stage.querySelectorAll('[data-rw-model]')].map((el, a) => ({ el, a, x: 0, v: 0, g: 0, goal: 0, trip: false, from: 0, w: 0, op: -1, blur: -1 }));
    this.bodies.forEach(b => { b.goal = this.wrap(b.a - this.target); b.x = b.g = b.goal + this.start; });
    this.still = false; this.mode = null; this.visible = false; this.revealed = false; this.dragging = false;
    this.cursorOn = false; this.wacc = 0; this.wheelLock = 0; this.vh = 0;

    const on = (el, ev, fn, o) => { el.addEventListener(ev, fn, o); this.offs.push(() => el.removeEventListener(ev, fn, o)); };
    this.offs = [];
    on(stage, 'pointerdown', this.onDown);
    on(stage, 'pointermove', this.onMove);
    on(stage, 'pointerup', this.onUp);
    on(stage, 'pointercancel', this.onUp);
    on(stage, 'pointerleave', this.onLeave);
    on(stage, 'wheel', this.onWheel, { passive: false });
    on(window, 'resize', this.onResize);
    on(document, 'visibilitychange', this.onVis);
    this.ro = new ResizeObserver(() => this.measure());
    this.ro.observe(stage);
    this.io = new IntersectionObserver(([en]) => { this.visible = en.isIntersecting; this.visible ? this.kick() : this.stop(); }, { threshold: 0 });
    this.io.observe(section);
    this.measure();
  }
  detach() {
    this.stop(); cancelAnimationFrame(this.craf); this.craf = 0;
    clearTimeout(this.resizeT);
    this.offs.forEach(f => f()); this.ro.disconnect(); this.io.disconnect();
  }
  reveal() { this.revealed = true; this.kick(); }

  /* ---------- measure ---------- */
  headerH() {
    let h = 0;
    document.querySelectorAll('.shopify-section-group-header-group, #shopify-section-header, #shopify-section-announcement-bar').forEach(el => {
      if (!el.contains(this.section) && el.getClientRects().length) h += el.offsetHeight;
    });
    return h;
  }
  measure = () => {
    const phone = this.phoneMQ.matches, mode = phone ? 'classic' : 'ring';
    this.phone = phone;
    let frameH;
    if (phone) {
      // ignore URL-bar resizes: only re-latch on width change or a big height jump
      if (!this.vh || innerWidth !== this.vw || Math.abs(innerHeight - this.vh) >= 160) { this.vw = innerWidth; this.vh = innerHeight; }
      frameH = this.vh * clamp(MHEIGHT_VH, 50, 120) / 100;
    } else frameH = Math.max(380, innerHeight - this.headerH());
    this.section.style.setProperty('--rw-frame-h', Math.round(frameH) + 'px');
    const r = this.stage.getBoundingClientRect();
    this.W = r.width; this.H = r.height;
    const ring = mode === 'ring', c = phone ? CLASSIC.phone : CLASSIC.desk;
    this.fs = ring ? 1.08 : 1;
    this.section.style.setProperty('--rw-fs', this.fs);
    const modelH = ring ? Math.max(200, Math.round((this.H - 34 - 18) / 1.08)) : Math.max(200, Math.round(this.H - (phone ? 24 : 36) - 18));
    this.stage.style.setProperty('--rw-model-h', modelH + 'px');
    const hx = ring ? .5 * this.W : c.ax * this.W, hy = ring ? 34 : c.ay;
    this.stage.style.setProperty('--rw-hx', hx + 'px');
    this.stage.style.setProperty('--rw-hy', hy + 'px');
    this.section.style.setProperty('--rw-ax', (this.W ? hx / this.W * 100 : 40).toFixed(2) + '%');
    this.bodies.forEach(b => { b.w = b.el.offsetWidth; });
    this.unit = ring ? Math.max(phone ? 90 : 120, .3 * this.W) : Math.max(90, this.W * c.sx * 1.6);
    if (this.mode && mode !== this.mode) {
      this.cur = this.target; this.vel = 0;
      this.bodies.forEach(b => { b.goal = this.wrap(b.a - this.target); b.x = b.g = b.goal; b.v = 0; b.trip = false; });
    }
    this.mode = mode;
    this.render();
    this.kick();
  };
  onResize = () => { clearTimeout(this.resizeT); this.resizeT = setTimeout(this.measure, 120); };
  onVis = () => { document.hidden ? this.stop() : this.kick(); };

  /* ---------- placement ---------- */
  put(b, x, bottom, scale, op, blur, z) {
    const hw = b.w * scale / 2;
    if (x + hw < -4 || x - hw > this.W + 4) op = 0;
    const s = b.el.style;
    s.transform = `translate3d(${x.toFixed(2)}px,${(-bottom).toFixed(2)}px,0) translateX(-50%) scale(${scale.toFixed(4)})`;
    op = Math.round(op * 1000) / 1000;
    if (op !== b.op) { b.op = op; s.opacity = op; s.visibility = op < .01 ? 'hidden' : ''; s.pointerEvents = op < .5 ? 'none' : ''; }
    s.zIndex = z;
    blur = Math.round(blur * 10) / 10;
    if (blur !== b.blur) { b.blur = blur; s.filter = blur > .05 ? `blur(${blur}px)` : ''; }
  }
  render() { if (this.W) (this.mode === 'ring' ? this.renderRing() : this.renderClassic()); }
  renderRing() {
    const { W, H, N, fs, phone } = this, T = 2 * Math.PI, step = T / N;
    const cx = .5 * W, R = (phone ? .72 : .62) * W, P = (phone ? 1.9 : 1.65) * W, floor = H - 34, hor = .36 * H;
    for (const b of this.bodies) {
      let phi = (((b.a - this.cur) * step) % T + T) % T;
      if (phi > Math.PI) phi -= T;
      const cos = Math.cos(phi), z = R * (1 - cos), persp = P / (P + z), sl = Math.abs(phi) / step;
      const scale = persp * (1 + (fs - 1) * clamp(1 - sl, 0, 1));
      const blur = sl <= 1 ? 1.8 * sl : Math.min(1.8 + (sl - 1) * 2, 6.5);
      let op = clamp((cos + .55) / .3, 0, 1);
      if (this.still && sl < .02) op = 0; // the identical hero takes the front place
      this.put(b, cx + R * Math.sin(phi) * persp, H - (hor + (floor - hor) * persp), scale, op, blur, Math.round(scale * 1000));
    }
  }
  renderClassic() {
    const c = this.phone ? CLASSIC.phone : CLASSIC.desk, W = this.W;
    for (const b of this.bodies) {
      let k = b.x, e = -1;
      if (b.trip) {
        const u = clamp(Math.abs(b.x - b.from) / (Math.abs(b.goal - b.from) || 1), 0, 1);
        if (b.goal > b.from) { if (u < .5) e = 2 * u * 1.4; else k = b.goal + 2 * (1 - u); }
        else { if (u < .5) k = b.from + 2 * u; else e = 2 * (1 - u) * 1.4; }
      } else if (k < 0) e = Math.min(-k, 1.4);
      if (e >= 0) this.put(b, W * (c.ax - c.ex * e), c.ay - 22 * e, 1 + .14 * e, Math.max(0, 1 - 1.05 * e), 4 * Math.min(e, 1), 1100);
      else {
        let op = k <= c.d - 1 ? 1 - .13 * k : Math.max(0, .61 * (c.d - k));
        if (this.still && Math.abs(k) < .02) op = 0;
        this.put(b, W * (c.ax + c.sx * k), c.ay + c.sy * k, Math.pow(c.sr, k), op, Math.min(.9 * k, 3.2), 1000 - Math.round(10 * k));
      }
    }
  }

  /* ---------- loop ---------- */
  stepRing(dt) {
    if (RM()) { this.cur = this.target; this.vel = 0; return false; }
    const h = dt / 3;
    for (let i = 0; i < 3; i++) { const acc = -K * (this.cur - this.target) - C * this.vel; this.vel += acc * h; this.cur += this.vel * h; }
    if (Math.abs(this.cur - this.target) <= .0005 && Math.abs(this.vel) <= .0005) { this.cur = this.target; this.vel = 0; return false; }
    return true;
  }
  stepClassic(dt) {
    let moving = false; const h = dt / 3;
    for (const b of this.bodies) {
      const goal = this.wrap(b.a - this.target);
      if (Math.abs(goal - b.goal) > this.N / 2) { b.trip = true; b.from = b.x; }
      b.goal = goal;
      if (RM()) { b.x = b.g = goal; b.v = 0; b.trip = false; continue; }
      const tau = this.dragging ? .016 : b.trip ? .1 : .03 + .04 * Math.min(goal, 4);
      b.g += (goal - b.g) * (1 - Math.exp(-dt / tau));
      for (let i = 0; i < 3; i++) { const acc = -K * (b.x - b.g) - C * b.v; b.v += acc * h; b.x += b.v * h; }
      if (b.trip && Math.abs(b.x - goal) < .02) b.trip = false;
      if (Math.abs(b.x - goal) > .0006 || Math.abs(b.v) > .0006) moving = true;
      else { b.x = b.g = goal; b.v = 0; b.trip = false; }
    }
    return moving;
  }
  kick = () => {
    if (this.raf || !this.visible || !this.revealed || document.hidden || !this.section) return;
    this.last = 0;
    this.raf = requestAnimationFrame(this.tick);
  };
  tick = t => {
    this.raf = 0;
    const dt = this.last ? Math.min(.034, (t - this.last) / 1000) : 1 / 60;
    this.last = t;
    const moving = (this.mode === 'ring' ? this.stepRing(dt) : this.stepClassic(dt)) || this.dragging;
    this.setStill(!moving);
    this.render();
    if (moving && this.visible && !document.hidden) this.raf = requestAnimationFrame(this.tick);
  };
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }
  setStill(v) { if (this.still !== v) { this.still = v; this.section.toggleAttribute('data-still', v); } }
  setTarget(T) { this.target = T; if (this.section) { this.setStill(false); this.kick(); } }

  /* ---------- drag ---------- */
  onDown = e => {
    if ((e.pointerType === 'mouse' && e.button !== 0) || this.section.classList.contains('rw--zoom')) return;
    this.ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, t: this.target, s: [{ x: e.clientX, time: e.timeStamp }], drag: false, dx: 0 };
  };
  onMove = e => {
    if (this.cursor && e.pointerType === 'mouse') this.moveCursor(e);
    const p = this.ptr;
    if (!p || e.pointerId !== p.id) return;
    if (e.pointerType === 'mouse' && !(e.buttons & 1)) return this.onUp(e);
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.dx = dx;
    p.s.push({ x: e.clientX, time: e.timeStamp }); if (p.s.length > 6) p.s.shift();
    if (!p.drag) {
      if (Math.abs(dx) > 8 && Math.abs(dx) > 1.2 * Math.abs(dy)) {
        p.drag = true; this.dragging = true; this.section.toggleAttribute('data-dragging', true);
        try { this.stage.setPointerCapture(p.id); } catch { /* pointer already gone */ }
      } else { if (Math.abs(dy) > 10) this.ptr = null; return; }
    }
    this.setTarget(p.t - dx / this.unit);
  };
  onUp = e => {
    const p = this.ptr;
    if (!p || e.pointerId !== p.id) return;
    this.ptr = null;
    if (!p.drag) return;
    this.dragging = false; this.section.toggleAttribute('data-dragging', false);
    this.suppressUntil = performance.now() + 60;
    const f = p.s[0], l = p.s[p.s.length - 1], vx = l.time > f.time ? (l.x - f.x) / (l.time - f.time) : 0;
    const sign = -1, from = Math.round(p.t);
    let i;
    if (this.phone) i = Math.abs(p.dx) > 30 || Math.abs(vx) > .3 ? from + sign * (p.dx > 0 ? 1 : -1) : from;
    else {
      i = Math.round(this.target + sign * vx * 160 / this.unit);
      if (i === from && Math.abs(vx) > .3) i = from + sign * Math.sign(vx);
      i = clamp(i, from - 2, from + 2);
    }
    this.setTarget(i);
    this.onRelease(i);
  };
  onWheel = e => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    if (performance.now() < this.wheelLock) return;
    this.wacc += e.deltaX;
    if (Math.abs(this.wacc) > 45) { this.onStep(this.wacc > 0 ? 1 : -1); this.wacc = 0; this.wheelLock = performance.now() + 520; }
  };

  /* ---------- custom cursor ---------- */
  moveCursor(e) {
    const r = this.stage.getBoundingClientRect(), cl = this.cursor.classList;
    this.ctx = e.clientX - r.left; this.cty = e.clientY - r.top;
    if (!this.cursorOn) { this.cx = this.ctx; this.cy = this.cty; this.cursorOn = true; cl.add('is-on'); }
    const t = e.target instanceof Element ? e.target : null;
    cl.toggle('is-view', !this.dragging && !!t?.closest('.rw__hero.is-on .rw__zoom'));
    cl.toggle('is-link', !this.dragging && !!t?.closest('.rw__pin, .rw__hit'));
    if (!this.craf) this.craf = requestAnimationFrame(this.cursorStep);
  }
  cursorStep = () => {
    const k = RM() ? 1 : .18;
    this.cx += (this.ctx - this.cx) * k; this.cy += (this.cty - this.cy) * k;
    this.cursor.style.transform = `translate3d(${this.cx}px,${this.cy}px,0)`;
    this.craf = Math.hypot(this.ctx - this.cx, this.cty - this.cy) >= .2 ? requestAnimationFrame(this.cursorStep) : 0;
  };
  onLeave = e => {
    if (e.pointerType !== 'mouse' || !this.cursor) return;
    this.cursorOn = false;
    this.cursor.classList.remove('is-on', 'is-link', 'is-view');
  };
}
