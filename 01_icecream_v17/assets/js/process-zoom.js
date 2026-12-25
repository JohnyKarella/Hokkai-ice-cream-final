/* =============================================================
   HOKKAI — The process: the film you scroll
   • Opening: the film starts in a small window in the middle with
     stills of the steps floating around it; scroll and it grows to
     fill the screen while the stills fly out.
   • Scrolling plays the film: down = forwards, up = backwards.
     One softened playhead moves everything, so it starts and stops
     gently with a mouse wheel, a trackpad or a finger.
   • The words change in the middle of each cross-fade of the film
     (see "cuts" below); the words themselves are in index.html.
============================================================= */
(function () {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const ease = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = window.matchMedia('(hover: none)').matches;
  const pad = (n) => String(n).padStart(2, '0');
  const pad3 = (n) => String(n).padStart(3, '0');

  // dir = folder of the frames (dir + "_m" = the upright crop for phones and tablets)
  // cuts = frame where each step begins: pasture, milking, dairy, churn, scoop, bowl
  const FILMS = {
    ice: { dir: 'assets/video-frames/process', count: 477, from: 0, to: 476, cuts: [0, 82, 176, 244, 328, 406] },
  };
  const GLIDE = 0.2;   // seconds the film takes to catch up with the scroll: bigger = softer
  const FLOATS = [
    { x: -0.31, y: -0.25, w: 0.19, m: 2.6 }, { x: 0.3, y: -0.27, w: 0.16, m: 3.2 },
    { x: -0.34, y: 0.22, w: 0.16, m: 3.0 }, { x: 0.32, y: 0.24, w: 0.2, m: 2.4 },
    { x: -0.37, y: -0.02, w: 0.08, m: 3.8 }, { x: 0.375, y: -0.04, w: 0.08, m: 3.5 },
  ];
  const FLOATS_P = [
    { x: -0.27, y: -0.25, w: 0.3, m: 2.6 }, { x: 0.28, y: -0.26, w: 0.27, m: 3.2 },
    { x: -0.4, y: 0.0, w: 0.15, m: 3.0 }, { x: 0.4, y: -0.01, w: 0.15, m: 2.4 },
    { x: -0.02, y: -0.3, w: 0.14, m: 3.8 }, { x: 0.02, y: 0.12, w: 0.0001, m: 3.5 },
  ];

  /* frames load coarse-to-fine, so the film is watchable early */
  class Frames {
    constructor(dir, count, onProgress) {
      this.dir = dir; this.count = count; this.imgs = new Array(count); this.ok = new Uint8Array(count);
      this.done = 0; this.onProgress = onProgress; this.started = false;
    }
    start() {
      if (this.started) return; this.started = true;
      // wait until the page itself has loaded and the browser is idle — the first screen comes first
      const go = () => this.pump0();
      const idle = (fn) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 1200 }) : setTimeout(fn, 300));
      if (document.readyState === 'complete') idle(go); else window.addEventListener('load', () => idle(go), { once: true });
    }
    pump0() {
      const order = [], seen = new Uint8Array(this.count);
      [24, 12, 6, 3, 2, 1].forEach((st) => { for (let i = 0; i < this.count; i += st) if (!seen[i]) { seen[i] = 1; order.push(i); } });
      let next = 0;
      const pump = () => {
        if (next >= order.length) return;
        const i = order[next++], im = new Image();
        im.decoding = 'async';
        const done = () => { this.ok[i] = 1; this.imgs[i] = im; this.done++; this.onProgress && this.onProgress(this.done / this.count); pump(); };
        // decode off the main thread before the frame is ever drawn — no stutter while scrolling
        // (phones: only the frames around the playhead are decoded, in warm(); all 477 at once would fill the memory)
        im.onload = () => (!touch && im.decode ? im.decode().then(done, done) : done());
        im.onerror = () => { this.done++; pump(); };
        im.src = `${this.dir}/f${pad3(i + 1)}.webp`;
      };
      for (let k = 0; k < 6; k++) pump();
    }
    // keep a few ready-to-paint frames around the playhead, so drawing never waits for a decode
    warm(f, dir) {
      if (!window.createImageBitmap) return;
      const c = clamp(Math.round(f), 0, this.count - 1);
      this.bmp = this.bmp || new Map();
      const lo = c - (dir < 0 ? 14 : 4), hi = c + (dir < 0 ? 4 : 14);
      this.bmp.forEach((b, i) => { if (i < lo - 3 || i > hi + 3) { b && b.close && b.close(); this.bmp.delete(i); } });
      let started = 0;
      for (let d = 0; d <= 14 && started < 2; d++) {
        for (const i of [c + d * dir, c - d * dir]) {
          if (i < Math.max(0, lo) || i > Math.min(this.count - 1, hi) || !this.ok[i] || this.bmp.has(i)) continue;
          this.bmp.set(i, null); started++;
          const im = this.imgs[i];
          const drop = () => { if (this.bmp.get(i) === null) this.bmp.delete(i); };
          (im.decode ? im.decode() : Promise.resolve()).then(() => createImageBitmap(im))
            .then((b) => { if (this.bmp.get(i) === null) this.bmp.set(i, b); else b.close(); }, drop);
        }
      }
    }
    cool() { if (this.bmp) { this.bmp.forEach((b) => b && b.close && b.close()); this.bmp.clear(); } }
    near(i) {
      i = clamp(Math.round(i), 0, this.count - 1);
      if (this.ok[i]) return (this.bmp && this.bmp.get(i)) || this.imgs[i];
      for (let d = 1; d < this.count; d++) {
        if (i - d >= 0 && this.ok[i - d]) return this.imgs[i - d];
        if (i + d < this.count && this.ok[i + d]) return this.imgs[i + d];
      }
      return null;
    }
  }

  class ProcFilm {
    constructor(sec) {
      // the words of each step are written in the HTML, on the step buttons (.pz__steps):
      // button text = title, data-line = sentence, data-stat / data-stat2 = the big figure
      const items = [...sec.querySelectorAll('[data-pz-go]')].map((b) => ({
        name: (b.querySelector('span b') || b).textContent.trim(),
        line: b.dataset.line || '', stat: [b.dataset.stat || '', b.dataset.stat2 || ''],
      }));
      this.sec = sec; this.items = items; this.N = items.length;
      this.key = sec.dataset.pz; this.F = FILMS[this.key];
      this.span = this.F.to - this.F.from;
      this.stage = sec.querySelector('.pz__stage');
      this.win = sec.querySelector('.pz__win');
      this.canvas = sec.querySelector('.pz__canvas');
      this.ctx = this.canvas.getContext('2d');
      this.floats = [...sec.querySelectorAll('.pz__float')];
      this.intro = sec.querySelector('.pz__intro');
      this.card = sec.querySelector('.pz__card');
      this.ring = sec.querySelector('.pz__ring');
      this.bar = sec.querySelector('.pz__bar');
      this.loadEl = sec.querySelector('.pz__load');
      this.dots = [...sec.querySelectorAll('[data-pz-go]')];
      this.q = (c) => sec.querySelector(c);
      this.dots.forEach((b) => b.addEventListener('click', () => this.jumpTo(this.F.cuts[+b.dataset.pzGo] + 2)));
      this.sets = {};
      this.f = this.F.from;            // the playhead (in frames)
      this.soft = 0;                   // how much the rim is softened (follows scroll speed)
      this.lastY = window.scrollY;
      this.ys = null; this.vy = 0;     // the softened scroll position and its speed
      this.idx = -1; this.active = false; this.near = false;
      this.lastT = performance.now();
      new IntersectionObserver((es) => es.forEach((e) => {
        this.near = e.isIntersecting;
        if (e.isIntersecting) { this.layout(); this.frames.start(); }
      }), { rootMargin: '100% 0px 100% 0px' }).observe(sec);
      new IntersectionObserver((es) => es.forEach((e) => { this.active = e.isIntersecting; if (e.isIntersecting) this.snap(); else this.frames.cool(); }),
        { rootMargin: '10% 0px 10% 0px' }).observe(sec);
      this.layout();
      // anything above that changes height (photos, fonts) moves this section: measure again
      if ('ResizeObserver' in window) new ResizeObserver(() => { if (this.near) this.layout(); }).observe(document.body);
    }

    layout() {
      const vw = this.stage.clientWidth || window.innerWidth, vh = this.stage.clientHeight || window.innerHeight;
      this.vw = vw; this.vh = vh;
      // phones: how much of the stage lies behind the browser's address bar (see --tb in style.css)
      this.tb = parseFloat(getComputedStyle(this.stage).paddingBottom) || 0;
      this.mobile = vw <= 860;
      this.portrait = vh > vw;
      this.top = this.sec.getBoundingClientRect().top + window.scrollY;
      this.len = Math.max(1, this.sec.offsetHeight - vh);
      this.introPx = vh * 0.9;
      // full screen: the film runs edge to edge, right up behind the logo and the menu bar
      const fx = 0, fy = 0, fw = vw, fh = vh;
      Object.assign(this, { fx, fy, fw, fh });
      const st = this.sec.style;
      st.setProperty('--fx', fx + 'px'); st.setProperty('--fy', fy + 'px');
      st.setProperty('--fw', fw + 'px'); st.setProperty('--fh', fh + 'px');
      // sharp enough for the film, never bigger than it needs (keeps 4K screens and phones fast)
      const dpr = Math.min(window.devicePixelRatio || 1, 2, 1920 / Math.max(fw, fh));
      const cw = Math.round(fw * dpr), ch = Math.round(fh * dpr);
      if (this.canvas.width !== cw || this.canvas.height !== ch) { this.canvas.width = cw; this.canvas.height = ch; this.drawn = ''; }
      // the small 16:9 opening window in the middle, and how far it grows to fill the screen
      // (upright screens: a 3:4 window; phones on their side: words left, window right)
      this.side = !this.portrait && vh <= 520;
      this.w0 = this.portrait ? Math.min(vw * 0.5, (vh - this.tb) * 0.26 * 0.75) : Math.min(vw * (this.side ? 0.42 : 0.3), (vh - this.tb) * (this.side ? 0.56 : 0.42) * 16 / 9);
      this.h0 = this.portrait ? this.w0 * 4 / 3 : this.w0 * 9 / 16;
      this.ox = this.side ? vw * 0.23 : 0; this.oy = this.side ? 22 : this.portrait && vh - this.tb < 720 ? -26 : 0;
      this.oy -= this.tb / 2;
      this.cover = Math.max(vw / this.w0, vh / this.h0);
      this.floats.forEach((f, k) => {
        const F = (this.portrait ? FLOATS_P : FLOATS)[k], w = F.w * vw;
        f.style.width = w + 'px';
        f.style.height = (this.portrait ? w * 1.25 : w * 0.75) + 'px';
      });
      // narrow frames use the upright crop of the film
      const dir = `${this.F.dir}${vh > vw * 1.05 ? '_m' : ''}`;
      if (!this.sets[dir]) {
        this.sets[dir] = new Frames(dir, this.F.count, (p) => {
          if (this.frames !== this.sets[dir]) return;
          this.loadEl.lastElementChild.textContent = Math.min(100, Math.round((p / 0.25) * 100)) + '%';
          if (p >= 0.25) this.loadEl.classList.add('is-done');
        });
      }
      if (this.frames !== this.sets[dir]) { this.frames && this.frames.cool(); this.frames = this.sets[dir]; this.drawn = ''; if (this.near) this.frames.start(); }
      if (!this.drawn && this.active) this.paint();     // a resize never shows an empty frame
    }

    snap() { this.layout(); this.lastY = this.ys = window.scrollY; this.vy = 0; }

    filmLen() { return Math.max(1, this.len - this.introPx * 0.7); }

    jumpTo(f) {
      const p = (clamp(f, this.F.from, this.F.to) - this.F.from) / this.span;
      const y = this.top + this.introPx * 0.6 + p * this.filmLen() + 2;
      window.HokkaiScroll ? window.HokkaiScroll.to(y) : window.scrollTo(0, y);
    }

    setStep(i) {
      const it = this.items[i];
      this.q('.js-pz-num').textContent = pad(i + 1);
      this.q('.js-pz-title').textContent = it.name;
      this.q('.js-pz-line').textContent = it.line;
      this.q('.js-pz-stat').textContent = it.stat[0];
      this.q('.js-pz-stat2').textContent = it.stat[1];
      this.card.classList.remove('is-swap'); void this.card.offsetWidth; this.card.classList.add('is-swap');
      this.dots.forEach((d, k) => { d.classList.toggle('is-on', k === i); d.setAttribute('aria-current', k === i ? 'step' : 'false'); d.classList.toggle('is-past', k < i); });
    }

    drawFrame(f, alpha, zoom = this.zoom || 1) {
      const a = Math.floor(f), frac = f - a;
      const A = this.frames.near(a), B = frac > 0.04 ? this.frames.near(Math.min(a + 1, this.F.to)) : null;
      if (!A) return false;
      const c = this.ctx, W = this.canvas.width, H = this.canvas.height;
      const iw = A.naturalWidth || A.width, ih = A.naturalHeight || A.height;
      // fills the window it is seen through, so the whole scene shows even while it is small
      const R = this.rect || { x: 0, y: 0, w: this.vw, h: this.vh }, k = W / this.vw;
      const s = Math.max(R.w * k / iw, R.h * k / ih) * zoom;
      const w = iw * s, h = ih * s, x = (R.x + R.w / 2) * k - w / 2, y = (R.y + R.h / 2) * k - h / 2;
      c.globalAlpha = alpha; c.drawImage(A, x, y, w, h);
      if (B && B !== A) { c.globalAlpha = alpha * frac; c.drawImage(B, x, y, w, h); }
      c.globalAlpha = 1;
      return true;
    }

    paint() {
      const tag = this.f.toFixed(2) + '|' + this.frames.done + '|' + (this.zoom || 1).toFixed(3) + '|' + (this.rect ? this.rect.w.toFixed(1) : '');
      if (tag === this.drawn) return;
      this.drawn = tag;
      const c = this.ctx;
      c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
      if (!this.drawFrame(this.f, 1)) this.drawn = '';
    }

    tick(now) {
      const dts = Math.min(0.1, (now - this.lastT) / 1000);
      const dt = dts * 60;
      this.lastT = now;
      if (!this.active || this.sec.closest('[hidden]') || !this.vw) return;

      const y = window.scrollY;
      const dy = y - this.lastY; this.lastY = y;
      // one critically damped spring carries the scroll into the film: it eases in, eases out,
      // never overshoots, and gives the same feel at 60, 90 or 120 Hz
      if (this.ys == null || reduce) { this.ys = y; this.vy = 0; }
      const om = 2 / GLIDE, k0 = om * dts, dec = 1 / (1 + k0 + 0.48 * k0 * k0 + 0.235 * k0 * k0 * k0);
      const gap = this.ys - y, tmp = (this.vy + om * gap) * dts;
      this.vy = (this.vy - om * tmp) * dec;
      this.ys = y + (gap + tmp) * dec;
      if (Math.abs(this.ys - y) < 0.3 && Math.abs(this.vy) < 4) { this.ys = y; this.vy = 0; }
      const rel = this.ys - this.top;
      const e = ease(rel / this.introPx);                 // 0 → 1 through the opening

      // down = forwards, up = backwards, at one even speed for the whole film
      this.f = this.F.from + this.span * clamp((rel - this.introPx * 0.6) / this.filmLen());
      this.dir = this.vy < -1 ? -1 : this.vy > 1 ? 1 : (this.dir || 1);
      this.frames.warm(this.f, this.dir);

      // a pale glow breathes in at the edges while you scroll
      const target = clamp(Math.abs(dy) / 22);
      this.soft += (target - this.soft) * Math.min(1, (target > this.soft ? 0.12 : 0.05) * dt);
      this.ring.style.opacity = this.soft.toFixed(3);

      // the opening: small centre window → its frame; stills fly past
      if (e < 1) {
        const S = 1 + (this.cover - 1) * e;
        const w = Math.min(this.vw, this.w0 * S), h = Math.min(this.vh, this.h0 * S);
        const x = clamp((this.vw - w) / 2 + this.ox * (1 - e), 0, this.vw - w), t = clamp((this.vh - h) / 2 + this.oy * (1 - e), 0, this.vh - h);
        this.rect = { x, y: t, w, h };
        this.win.style.clipPath = `inset(${t.toFixed(1)}px ${(this.vw - w - x).toFixed(1)}px ${(this.vh - h - t).toFixed(1)}px ${x.toFixed(1)}px round ${(26 * (1 - e)).toFixed(1)}px)`;
      } else { this.rect = null; if (this.win.style.clipPath !== 'none') this.win.style.clipPath = 'none'; }
      this.zoom = 1.06 - 0.06 * e;
      this.floats.forEach((fl, k) => {
        const F = (this.portrait ? FLOATS_P : FLOATS)[k], m = 1 + F.m * e;
        fl.style.transform = `translate(-50%,-50%) translate3d(${(F.x * this.vw * m).toFixed(1)}px,${(F.y * (this.vh - this.tb) * m - this.tb / 2 * (1 - e)).toFixed(1)}px,0) scale(${m.toFixed(3)})`;
        fl.style.opacity = (1 - smooth(0.4, 0.8, e)).toFixed(3);
      });
      const io = 1 - smooth(0.04, 0.4, e);
      this.intro.style.opacity = io.toFixed(3);
      this.intro.style.transform = `translateY(${(-40 * e).toFixed(1)}px)`;
      this.intro.style.visibility = io < 0.01 ? 'hidden' : '';
      const co = smooth(0.75, 1, e);
      this.card.style.opacity = co.toFixed(3);
      this.card.style.visibility = co < 0.01 ? 'hidden' : '';
      if (this.open !== e) { this.open = e; this.sec.style.setProperty('--open', e.toFixed(3)); }

      this.paint();
      const c = this.F.cuts;
      let i = 0; while (i + 1 < c.length && this.f >= c[i + 1]) i++;
      if (i !== this.idx) { this.idx = i; this.setStep(i); }
      this.bar.style.transform = `scaleX(${((this.f - this.F.from) / this.span).toFixed(4)})`;
    }
  }

  window.HokkaiProcZoom = ProcFilm;
})();
