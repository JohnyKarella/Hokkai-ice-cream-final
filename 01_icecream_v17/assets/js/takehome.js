/* =============================================================
   HOKKAI — Take home (index.html): the sliding row of pints,
   the melting tag line and the "View all flavours" scoop button.
   Every word, price and photo is written in index.html — this file
   only moves things.
   • The row slides on its own every few seconds while it is on screen,
     stops while you hover or touch it, and can be swiped or dragged.
   • The row moves with its own motion (not the browser's sideways scrolling), so it feels the same
     in Safari, Chrome, Edge, Firefox, Samsung Internet … Speed: SOFT below — smaller = slower.
     The pints go round in a circle, so there is no rewind after the last one.
   • Clicking the tag line or the button throws a handful of sprinkles.
============================================================= */
(function () {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SOFT = 5.5;   // how briskly a pint slides into place: smaller = slower and softer
  const COLORS = ['#eba99c', '#c9d19e', '#4a2e22', '#e3b04b', '#fffdf7', '#4f5026', '#f3cdc4'];

  /* sprinkles from a point on screen */
  function sprinkles(x, y, n = 22) {
    if (reduce) return;
    for (let i = 0; i < n; i++) {
      const s = document.createElement('i');
      s.className = 'sprinkle';
      s.style.cssText = `left:${x}px;top:${y}px;background:${COLORS[i % COLORS.length]}`;
      document.body.appendChild(s);
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.3;
      const d = 60 + Math.random() * 110;
      const dx = Math.cos(a) * d, dy = Math.sin(a) * d;
      const r = (Math.random() - 0.5) * 720;
      s.animate([
        { transform: 'translate(-50%,-50%) rotate(0deg) scale(1)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${r / 2}deg) scale(1)`, opacity: 1, offset: 0.55 },
        { transform: `translate(calc(-50% + ${dx * 1.15}px), calc(-50% + ${dy + 90}px)) rotate(${r}deg) scale(.6)`, opacity: 0 },
      ], { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => s.remove();
    }
  }

  window.HokkaiTakeHome = function (root) {
    const noop = { tick() {}, measure() {} };
    if (!root) return noop;
    const track = root.querySelector('[data-take-track]');
    const bar = root.querySelector('[data-take-bar]');
    const cone = root.querySelector('[data-take-cone]');   // the little cone riding the drag line
    const cards = [...track.children], n = cards.length;
    let paused = false, visible = false, near = false, last = performance.now(), wait = 3600;

    /* ---------- the row's own motion: the same on every phone, computer and browser ----------
       The row is moved with a transform, not with the browser's sideways scrolling (each browser snaps
       and coasts in its own way). x = how far the row has travelled; one spring carries it to `goal`,
       keeping the speed of the finger, so there is a single unbroken movement.
       The pints go round in a circle: after the last one comes the first, with no rewind. */
    let x = 0, v = 0, goal = 0, soft = SOFT, moving = false, grab = null, block = -1e4;
    let step = 0, total = 0, pad = 0, viewW = 0, lineW = 0, loop = true, lastT = 0, dirty = true, tilt = 0;
    const places = new Array(n).fill(0);
    track.classList.add('is-live');

    function measure() {
      const cs = getComputedStyle(track), w = parseFloat(getComputedStyle(cards[0]).width) || cards[0].offsetWidth;
      const s = w + (parseFloat(cs.columnGap) || 0), vw = track.parentElement.clientWidth;
      if (!vw) return;
      if (s !== step || vw !== viewW) {
        const i = step ? Math.round(goal / step) : 0;
        step = s; viewW = vw; pad = parseFloat(cs.paddingLeft) || 0; total = step * n;
        loop = total >= viewW + step + pad;            // a few pints on a very wide screen: a plain row, no circle
        x = goal = loop ? i * step : clampX(i * step); v = 0; moving = false;
        places.fill(NaN);                              // every pint is put in its place again
      }
      lineW = bar ? bar.offsetWidth : 0;
      dirty = true;
    }
    const maxX = () => Math.max(0, total - (viewW - pad * 2));
    function clampX(p) { return Math.min(maxX(), Math.max(0, p)); }
    function send(to, s) { goal = loop ? to : clampX(to); soft = s; moving = true; if (reduce) { x = goal; v = 0; } }
    function go(dir) {
      const i = Math.round((moving ? goal : x) / step) + dir;
      if (!loop && dir > 0 && goal >= maxX() - 2) send(0, SOFT);
      else if (!loop && i < 0) send(maxX(), SOFT);
      else send(i * step, SOFT);
      last = performance.now();
    }
    function draw() {
      const still = !moving && !grab;
      if (still && loop && (x < 0 || x >= total)) { x -= Math.floor(x / total) * total; goal = x; }     // keep the numbers small
      cards.forEach((c, i) => {
        // a pint that has left on one side is put back in line on the other, out of sight
        const k = loop ? -Math.floor((i * step - x + step + pad) / total) : 0;
        if (places[i] !== k) { places[i] = k; c.style.left = k ? k * total + 'px' : ''; }
      });
      const dpr = window.devicePixelRatio || 1;
      track.style.transform = `translate3d(${(still ? -Math.round(x * dpr) / dpr : -x).toFixed(3)}px,0,0)`;
      // the line under the pints: the cone sits at its end and leans the way they move
      const end = loop ? (n - 1) * step : maxX(), r = loop ? ((x % total) + total) % total : x;
      const q = end <= 0 ? 1 : r <= end ? r / end : 1 - (r - end) / (total - end);
      const pr = Math.max(0.08, Math.min(1, q));
      if (bar) bar.style.transform = `scaleX(${pr.toFixed(4)})`;
      if (cone) cone.style.transform = `translate3d(${(pr * lineW).toFixed(1)}px,0,0) translateX(-50%) rotate(${tilt.toFixed(2)}deg)`;
    }
    root.querySelector('[data-take-prev]')?.addEventListener('click', () => go(-1));
    root.querySelector('[data-take-next]')?.addEventListener('click', () => go(1));

    // pause while the visitor is looking at a pint (mouse) or has reached it with the keyboard
    const resume = () => { paused = false; last = performance.now(); };
    track.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') paused = true; });
    track.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') resume(); });
    track.addEventListener('focusin', (e) => {
      let key = true; try { key = e.target.matches(':focus-visible'); } catch (_) { /* older browsers */ }
      if (!key || grab) return;
      paused = true;
      const i = cards.indexOf(e.target.closest('.tcard')), here = Math.round(goal / step);
      let d = i - (((here % n) + n) % n);
      if (loop) { if (d > n / 2) d -= n; else if (d < -n / 2) d += n; }
      send((here + d) * step, SOFT);
    });
    track.addEventListener('focusout', resume);
    // browsers scroll a focused pint into view by themselves: the row does that, so undo theirs
    [root, track.parentElement].forEach((el) => el.addEventListener('scroll', () => { if (el.scrollLeft) el.scrollLeft = 0; }));

    /* a finger, pen or mouse drags the row. Up and down stays the page's own scroll (touch-action: pan-y) */
    track.addEventListener('pointerdown', (e) => {
      if (grab || !e.isPrimary || e.button) return;
      grab = { id: e.pointerId, x0: e.clientX, y0: e.clientY, from: x, on: false, pts: [], was: moving };
      if (e.pointerType !== 'mouse') { moving = false; v = 0; }      // a finger stops the row where it is
    });
    window.addEventListener('pointermove', (e) => {
      if (!grab || e.pointerId !== grab.id) return;
      const dx = e.clientX - grab.x0, dy = e.clientY - grab.y0;
      if (!grab.on) {
        if (Math.abs(dx) < 6 || Math.abs(dx) <= Math.abs(dy)) return;
        grab.on = true; grab.x0 = e.clientX; grab.from = x; moving = false; v = 0;       // starts from here: no jump
        track.classList.add('is-drag');
        try { track.setPointerCapture(e.pointerId); } catch (_) { /* fine without */ }
        return;
      }
      let to = grab.from - dx;
      if (!loop) { const c = clampX(to); to = c + (to - c) * 0.3; }  // soft ends on a plain row
      x = to; dirty = true;
      const t = performance.now();
      grab.pts.push([t, x]);
      while (grab.pts.length > 2 && t - grab.pts[0][0] > 90) grab.pts.shift();
    }, { passive: true });
    function drop(e) {
      if (!grab || e.pointerId !== grab.id) return;
      const g = grab; grab = null; last = performance.now();
      track.classList.remove('is-drag');
      if (!g.on) { if (e.pointerType !== 'mouse') send(Math.round((g.was ? goal : x) / step) * step, SOFT); return; }
      block = last;                                                  // the click that ends a drag is not a click
      const a = g.pts[0], b = g.pts[g.pts.length - 1];
      v = a && b[0] - a[0] > 8 && last - b[0] < 80 ? (b[1] - a[1]) / (b[0] - a[0]) * 1000 : 0;    // px per second
      v = Math.max(-3500, Math.min(3500, v));
      const start = Math.round(g.from / step), moved = x - g.from;
      let i = Math.round((x + v * 0.22) / step);                     // where the throw would carry it
      if (i === start && Math.abs(moved) > step * 0.12 && v * moved >= 0) i += Math.sign(moved);       // a short swipe still turns one pint
      send(i * step, SOFT * 1.35);
    }
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', drop);
    track.addEventListener('click', (e) => { if (performance.now() - block < 350) { e.preventDefault(); e.stopPropagation(); } block = -1e4; }, true);
    track.addEventListener('dragstart', (e) => e.preventDefault());

    // trackpads and Shift + wheel: a sideways swipe moves the row, up / down keeps scrolling the page
    let wheelT = 0;
    track.addEventListener('wheel', (e) => {
      if (e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault(); e.stopPropagation();
      const d = e.deltaX * (e.deltaMode === 1 ? 36 : e.deltaMode === 2 ? viewW : 1);
      moving = false; v = 0; x = loop ? x + d : clampX(x + d); goal = x; dirty = true; last = performance.now();
      clearTimeout(wheelT); wheelT = setTimeout(() => { if (!grab) send(Math.round(x / step) * step, SOFT); }, 110);
    }, { passive: false });
    // the row does not set off by itself while the page is being scrolled
    window.addEventListener('scroll', () => { last = Math.max(last, performance.now() - wait + 1200); }, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(measure).observe(track.parentElement);

    // tilt a card toward the pointer
    cards.forEach((c) => {
      c.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse' || reduce) return;
        const r = c.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        c.style.setProperty('--rx', (-y * 6).toFixed(2) + 'deg');
        c.style.setProperty('--ry', (x * 8).toFixed(2) + 'deg');
      });
      c.addEventListener('pointerleave', () => { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); });
    });

    // cards rise in one after another; the tag line pours its highlight
    new IntersectionObserver((es) => es.forEach((e) => {
      visible = e.isIntersecting;
      if (e.isIntersecting) root.classList.add('is-in');
    }), { threshold: 0.2 }).observe(root);
    cards.forEach((c, i) => c.style.setProperty('--d', (i * 0.08).toFixed(2) + 's'));

    // the photos arrive before the row does, so none of them pops in half-way through a swipe
    new IntersectionObserver((es) => es.forEach((e) => {
      near = e.isIntersecting;
      if (near) { measure(); cards.forEach((c) => { const im = c.querySelector('img'); if (im && im.loading === 'lazy') im.loading = 'eager'; }); }
    }), { rootMargin: '80% 0px' }).observe(root);

    const line = root.querySelector('[data-scoopline]');
    if (line) {
      new IntersectionObserver((es, o) => es.forEach((e) => { if (e.isIntersecting) { line.classList.add('is-in'); o.disconnect(); } }), { threshold: 0.6 }).observe(line);
      line.addEventListener('click', (e) => {
        line.classList.remove('is-wobble'); void line.offsetWidth; line.classList.add('is-wobble');
        sprinkles(e.clientX, e.clientY, 16);
      });
    }

    const btn = root.querySelector('[data-scoop-btn]');
    if (btn) {
      btn.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        e.preventDefault();
        const r = btn.getBoundingClientRect();
        btn.classList.add('is-pop');
        sprinkles(r.left + r.width / 2, r.top + 6, 26);
        setTimeout(() => { window.location.href = btn.getAttribute('href'); }, reduce ? 0 : 520);
      });
    }

    /* ---------- pint pop-up: clicking a pint opens its details right here ---------- */
    const pop = document.querySelector('[data-pint]');
    if (pop) {
      const q = (k) => pop.querySelector(k);
      let at = 0, qty = 1;
      const lock = (on) => { document.documentElement.classList.toggle('hk-lock', on); window.HokkaiScroll && window.HokkaiScroll.lock && window.HokkaiScroll.lock(on); };
      function fill() {
        const c = cards[at];
        const img = c.querySelector('.tcard__media img');
        const name = c.querySelector('h3').textContent.trim();
        q('[data-pint-img]').src = img.getAttribute('src'); q('[data-pint-img]').alt = img.alt;
        q('[data-pint-name]').textContent = name;
        q('[data-pint-note]').textContent = c.querySelector('.tcard__note')?.textContent.trim() || '';
        q('[data-pint-desc]').textContent = c.querySelector('.tcard__desc')?.textContent.trim() || '';
        q('[data-pint-notes]').innerHTML = [...c.querySelectorAll('.tcard__notes li')].map((li) => `<li>${li.innerHTML}</li>`).join('');
        q('[data-pint-price]').innerHTML = c.querySelector('.price')?.innerHTML || '';
        q('[data-pint-count]').textContent = qty;
        const base = c.querySelector('.tcard__btn')?.dataset.product || name;
        q('[data-pint-order]').dataset.product = qty > 1 ? `${base} × ${qty}` : base;
        q('[data-pint-link]').href = c.querySelector('.tcard__link').getAttribute('href');
        pop.style.setProperty('--tint', getComputedStyle(c).getPropertyValue('--tint'));
      }
      function open(i) { at = (i + cards.length) % cards.length; qty = 1; fill(); pop.classList.add('is-open'); pop.setAttribute('aria-hidden', 'false'); lock(true); paused = true; setTimeout(() => q('.pint__x').focus({ preventScroll: true }), 60); }
      function close() { if (!pop.classList.contains('is-open')) return; pop.classList.remove('is-open'); pop.setAttribute('aria-hidden', 'true'); lock(false); paused = false; last = performance.now(); }
      cards.forEach((c, i) => c.querySelector('.tcard__link')?.addEventListener('click', (e) => {
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        e.preventDefault(); open(i);
      }));
      pop.querySelectorAll('[data-pint-close]').forEach((b) => b.addEventListener('click', close));
      pop.querySelectorAll('[data-pint-qty]').forEach((b) => b.addEventListener('click', () => { qty = Math.min(20, Math.max(1, qty + +b.dataset.pintQty)); fill(); }));
      pop.querySelectorAll('[data-pint-step]').forEach((b) => b.addEventListener('click', () => { at = (at + +b.dataset.pintStep + cards.length) % cards.length; qty = 1; pop.classList.add('is-swap'); setTimeout(() => { fill(); pop.classList.remove('is-swap'); }, 220); }));
      q('[data-pint-order]').addEventListener('click', () => close());
      window.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    }

    measure();
    return {
      measure,
      tick(now) {
        const dt = Math.min(0.034, Math.max(0, (now - lastT) / 1000)); lastT = now;      // a late frame never makes the row leap
        if (!step) return;
        if (!near) { if (moving) { x = goal; v = 0; moving = false; dirty = true; } return; }     // nothing to do off screen
        const x0 = x;
        if (moving) {
          // a critically damped spring, solved exactly: no overshoot, the same at 30, 60 or 120 frames a second
          const d = x - goal, c = v + soft * d, k = Math.exp(-soft * dt);
          x = goal + (d + c * dt) * k; v = (v - soft * c * dt) * k;
          if (Math.abs(x - goal) < 0.15 && Math.abs(v) < 4) { x = goal; v = 0; moving = false; last = now; }
          dirty = true;
        }
        if (dt > 0) {
          const lean = Math.max(-22, Math.min(22, (x - x0) / dt * 0.016));
          tilt += (lean - tilt) * (1 - Math.exp(-dt * 11));
          if (Math.abs(tilt) > 0.05) dirty = true; else tilt = 0;
        }
        if (dirty) { dirty = false; draw(); }
        if (!reduce && visible && !paused && !grab && !moving && now - last > wait) go(1);
      },
    };
  };
})();
