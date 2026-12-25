/* =============================================================
   HOKKAI — the enquiry highlight (index.html, .ask)
   Plays the little chats one after the other and lights up the
   matching button and photo. Every word is written in index.html.
   It only runs while it is on screen; a tap on the chat opens the
   enquiry with that choice already made.
============================================================= */
(function () {
  const box = document.querySelector('[data-ask]');
  if (!box) return;
  const threads = [...box.querySelectorAll('.ask__thread')], picks = [...box.querySelectorAll('.ask__pick')], photos = [...box.querySelectorAll('.ask__photo')];
  const secs = parseFloat(box.dataset.seconds) || 7;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let at = 0, timer = 0, hold = false;
  box.style.setProperty('--ask-s', secs + 's');
  function show(i) {
    at = (i + threads.length) % threads.length;
    threads.forEach((t, k) => t.classList.toggle('is-on', k === at));
    photos.forEach((p) => p.classList.toggle('is-on', p.dataset.for === threads[at].dataset.for));
    picks.forEach((p) => {
      p.classList.remove('is-on');
      if (p.dataset.interest === threads[at].dataset.for) { void p.offsetWidth; p.classList.add('is-on'); }
    });
  }
  const next = () => { clearTimeout(timer); timer = setTimeout(() => { if (!hold) show(at + 1); next(); }, secs * 1000); };
  picks.forEach((p) => {
    const peek = () => { const i = threads.findIndex((t) => t.dataset.for === p.dataset.interest); hold = true; if (i >= 0 && i !== at) show(i); };
    p.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') peek(); });
    p.addEventListener('pointerleave', () => { hold = false; });
  });
  box.querySelector('.ask__scene').addEventListener('click', () => { const p = picks.find((x) => x.classList.contains('is-on')); if (p) p.click(); });
  if (reduce) { box.classList.add('is-still'); return; }
  new IntersectionObserver(([e]) => {
    box.classList.toggle('is-live', e.isIntersecting);
    if (e.isIntersecting) { show(at); next(); } else clearTimeout(timer);
  }, { threshold: 0.3 }).observe(box.querySelector('.ask__chat'));
})();
