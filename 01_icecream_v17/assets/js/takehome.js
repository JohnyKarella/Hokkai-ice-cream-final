/* =============================================================
   HOKKAI — Take home (index.html): the sliding row of pints,
   the melting tag line and the "View all flavours" scoop button.
   Every word, price and photo is written in index.html — this file
   only moves things.
   • The row slides on its own every few seconds while it is on screen,
     stops while you hover or touch it, and can be swiped or dragged.
   • The slide is drawn here, frame by frame, so it has the same soft pace on
     every browser (iPhone Safari's own "smooth" scroll snaps across in 0.2 s).
     Speed: GLIDE below — bigger = slower.
   • Clicking the tag line or the button throws a handful of sprinkles.
============================================================= */
(function () {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const GLIDE = 900;   // milliseconds to slide one pint along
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
    let coneX = 0, coneTilt = 0, lineW = 0, maxX = 0, shownX = -1;
    const cards = [...track.children];
    let step = 300, paused = false, visible = false, last = performance.now(), wait = 3600;

    function measure() {
      const c = cards[0], c2 = cards[1];
      step = c && c2 ? c2.offsetLeft - c.offsetLeft : (c ? c.offsetWidth : 300);
      maxX = Math.max(0, track.scrollWidth - track.clientWidth);
      lineW = bar ? bar.offsetWidth : 0;
      shownX = -1;
    }
    const max = () => maxX;
    // where each pint sits when it is lined up at the left edge of the row
    const posOf = (c) => Math.min(max(), Math.max(0, c.offsetLeft - cards[0].offsetLeft));
    function nearest(x) {
      let best = 0, bd = Infinity;
      cards.forEach((c, i) => { const d = Math.abs(posOf(c) - x); if (d < bd) { bd = d; best = i; } });
      return best;
    }
    const current = () => nearest(glide ? glide.to : track.scrollLeft);

    /* one soft slide. The row's own snapping is switched off while it moves (the two fight on iPhone)
       and comes back once the pint is exactly in place */
    let swipeFrom = 0, glide = null, touching = false, loose = false, movedAt = 0;
    const snapOff = () => { track.style.scrollSnapType = 'none'; };
    const snapOn = () => { track.style.scrollSnapType = ''; };
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    function slideTo(to) {
      const from = track.scrollLeft, d = Math.abs(to - from);
      snapOff(); loose = false;
      if (reduce || d < 1) { track.scrollLeft = to; glide = null; snapOn(); return; }
      glide = { from, to, t0: performance.now(), ms: GLIDE * Math.min(2.4, Math.max(0.55, Math.sqrt(d / Math.max(1, step)))) };
    }
    function runGlide(now) {
      const t = Math.min(1, Math.max(0, (now - glide.t0) / glide.ms));
      track.scrollLeft = glide.from + (glide.to - glide.from) * ease(t);
      if (t === 1) { glide = null; snapOn(); last = now; }
    }
    function go(dir) {
      const m = max();
      let i = current() + dir;
      let to;
      if (dir > 0 && (glide ? glide.to : track.scrollLeft) >= m - 4) to = 0;          // after the last pint, glide back to the first
      else if (i < 0) to = m;
      else to = posOf(cards[Math.min(i, cards.length - 1)]);
      slideTo(to);
      last = performance.now();
    }
    root.querySelector('[data-take-prev]')?.addEventListener('click', () => go(-1));
    root.querySelector('[data-take-next]')?.addEventListener('click', () => go(1));

    // pause while the visitor is looking at a pint
    // (a finger also sends pointerenter / pointerleave, so those two only count for a mouse)
    const go1 = () => { paused = false; last = performance.now(); };
    track.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') paused = true; });
    track.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') go1(); });
    track.addEventListener('focusin', () => (paused = true));
    track.addEventListener('focusout', go1);
    // a finger always wins: the slide stops where it is and the row follows the finger
    track.addEventListener('touchstart', () => { touching = loose = true; glide = null; swipeFrom = track.scrollLeft; }, { passive: true });
    const lift = (e) => { if (e.touches && e.touches.length) return; touching = false; last = movedAt = performance.now(); };
    window.addEventListener('touchend', lift, { passive: true });
    window.addEventListener('touchcancel', lift, { passive: true });
    // where a swipe comes to rest: the next pint in the direction of the finger (a tiny nudge goes back)
    function restPos() {
      const x = track.scrollLeft, d = x - swipeFrom, ps = cards.map(posOf);
      if (Math.abs(d) < 30) return posOf(cards[nearest(x)]);
      const at = d > 0 ? ps.find((p) => p >= x - step * 0.2) : ps.filter((p) => p <= x + step * 0.2).pop();
      return at === undefined ? (d > 0 ? max() : 0) : at;
    }
    // the row must not start sliding while a swipe is still rolling, or while the page itself is being scrolled
    track.addEventListener('scroll', () => { if (!glide) last = movedAt = performance.now(); }, { passive: true });
    window.addEventListener('scroll', () => { last = Math.max(last, performance.now() - wait + 1400); }, { passive: true });

    // drag with the mouse (touch already swipes natively)
    let down = null;
    track.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; if (glide) glide = null; snapOff(); down = { x: e.clientX, s: track.scrollLeft, moved: false }; });
    window.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - down.x;
      if (Math.abs(dx) > 4) { down.moved = true; track.classList.add('is-drag'); }
      track.scrollLeft = down.s - dx;
    });
    window.addEventListener('pointerup', () => {
      if (!down) return;
      const moved = down.moved; down = null; track.classList.remove('is-drag');
      slideTo(posOf(cards[current()]));
      if (moved) { track.addEventListener('click', (e) => e.preventDefault(), { once: true, capture: true }); }
    });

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
    let near = false;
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
        if (!near) { if (glide) { track.scrollLeft = glide.to; glide = null; snapOn(); } return; }   // nothing to do off screen
        if (glide) runGlide(now);
        else if (loose && !touching && now - movedAt > 90) slideTo(restPos());   // the swipe has rolled out: ease onto a pint
        const m = max(), x = track.scrollLeft;
        if (x !== shownX || Math.abs(coneTilt) > 0.05) {
          // the cone sits at the end of the filled line, and leans the way the pints are moving
          const p = m > 0 ? Math.max(0.08, Math.min(1, x / m)) : 1;
          if (bar) bar.style.transform = `scaleX(${p.toFixed(4)})`;
          if (cone) {
            const v = shownX < 0 ? 0 : x - coneX; coneX = x;
            coneTilt += (Math.max(-22, Math.min(22, v * 0.9)) - coneTilt) * 0.18;
            if (Math.abs(coneTilt) <= 0.05) coneTilt = 0;
            cone.style.transform = `translate3d(${(p * lineW).toFixed(1)}px, 0, 0) translateX(-50%) rotate(${coneTilt.toFixed(2)}deg)`;
          }
          shownX = x;
        }
        if (!reduce && visible && !paused && !down && !touching && !loose && !glide && now - last > wait) go(1);
      },
    };
  };
})();
