/* =============================================================
   HOKKAI — Hero cone (the blooming gelato rose, a real video)
   Plays as a normal <video> with a see-through background and sizes itself
   to the free space of the hero on every screen.

   • Chrome, Edge, Firefox, Android: hero-rose.webm (the file itself is
     transparent) — works even when index.html is opened by double-click.
   • iPhone, iPad, Mac Safari: hero-rose.mp4 (picture on top, cut-out below);
     a tiny WebGL step joins the two on a canvas. Needs the site to be hosted or
     opened through Live Server; otherwise the moving picture (data-anim) plays instead.

   Smooth loop: the finished rose melts into the opening cone inside the film,
   so the repeat never jumps. The video pauses when off screen.

   Settings in index.html on <div class="hero__cone" ...>:
     data-speed  how fast it plays (1 = normal, 0.85 = a little slower)
     data-size   1 = fills the free space, 0.9 = a little smaller
============================================================= */
(function () {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Apple's own browser engine (every browser on iPhone and iPad, Safari on Mac) can't show transparent WebM
  const webkitOnly = /Apple/.test(navigator.vendor || '');

  /* where the rose cone sits inside the video picture (only change if the video changes) */
  const PIC = { aspect: 1160 / 1680, top: 0.006, bottom: 0.987, half: 0.485 };

  /* position inside the hero, not affected by scroll or entrance motion */
  function within(el, hero) {
    let x = 0, y = 0, n = el;
    while (n && n !== hero) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    return { x, y, w: el.offsetWidth, h: el.offsetHeight };
  }
  function textWidth(el) {
    const g = document.createRange(); g.selectNodeContents(el);
    return g.getBoundingClientRect().width;
  }

  /* the video's box: the cone fills the free space of the hero on every screen.
     Wide screens: right of the text, from the header down to the wave.
     Phones / upright tablets: between the header and the text. */
  function frameBox(hero, size) {
    const W = hero.clientWidth, H = hero.clientHeight;
    const hdr = document.getElementById('header'), copy = hero.querySelector('.hero__copy');
    const h1 = copy.querySelector('h1'), pill = copy.querySelector('.pilltag');
    const wave = parseFloat(getComputedStyle(hero).getPropertyValue('--wave-h')) || 60;
    const top = (hdr ? hdr.offsetTop + hdr.offsetHeight : 70) + 10;
    const t = within(h1, hero);
    const upright = W / H < 0.95;
    let cx, bottom, maxW;
    if (upright) {
      bottom = t.y - 6; cx = W / 2; maxW = W - 28;
      if (pill && pill.offsetHeight) bottom = within(pill, hero).y - 8;   // centred above the small tag
    } else {
      const left = Math.max(...[...copy.children].map((el) => within(el, hero).x + Math.min(el.offsetWidth, textWidth(el)))) + 20;
      const right = W - Math.max(18, W * 0.035);
      bottom = H - wave * 0.75;
      maxW = right - left; cx = (left + right) / 2;
    }
    const tall = PIC.bottom - PIC.top;
    let h = Math.max(120, bottom - top) / tall;
    h = Math.min(h, maxW / (2 * PIC.half) / PIC.aspect) * size;
    const w = h * PIC.aspect;
    const spare = Math.max(0, bottom - top - h * tall);
    return { x: cx - w / 2, y: top + spare * (upright ? 0.5 : 0.6) - PIC.top * h, w, h };
  }

  const VS = 'attribute vec2 p; varying vec2 v; void main(){ v = vec2(p.x*0.5+0.5, 0.5-p.y*0.5); gl_Position = vec4(p,0.0,1.0); }';
  const FS = `precision mediump float; varying vec2 v; uniform sampler2D t;
void main(){
  vec3 c = texture2D(t, vec2(v.x, v.y*0.5)).rgb;
  float a = clamp((texture2D(t, vec2(v.x, 0.5 + v.y*0.5)).r - 0.02) / 0.98, 0.0, 1.0);
  gl_FragColor = vec4(min(c, vec3(a)), a);
}`;

  class Cone {
    constructor(wrap) {
      this.wrap = wrap;
      this.hero = wrap.closest('.hero');
      this.media = wrap.parentElement;
      this.video = wrap.querySelector('video');
      this.canvas = wrap.querySelector('canvas');
      this.speed = parseFloat(wrap.dataset.speed) || 1;
      this.size = parseFloat(wrap.dataset.size) || 1;
      this.mx = 0; this.my = 0; this.tx = 0; this.ty = 0; this.visible = true;
      window.addEventListener('pointermove', (e) => { this.tx = e.clientX / window.innerWidth - 0.5; this.ty = e.clientY / window.innerHeight - 0.5; }, { passive: true });
      this.layout();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => this.layout());   // text size settles
      this.start();
    }

    /* nothing is going to play: show the finished rose */
    still() { if (this.video && this.video.dataset.still) this.video.poster = this.video.dataset.still; }

    /* a phone that won't play videos by itself (battery saver, Safari from a folder):
       the same film as a moving picture, which always plays */
    anim() {
      const v = this.video, src = v.dataset.anim;
      if (this.animOn) return; this.animOn = true;
      if (!src) { this.still(); return; }
      const im = new Image(); im.className = 'hero__anim'; im.alt = v.getAttribute('aria-label') || '';
      im.onload = () => { this.wrap.classList.remove('is-gl'); this.wrap.classList.add('is-anim'); this.wrap.appendChild(im); this.blocked = true; v.pause(); this.hero.classList.add('is-live'); };
      im.onerror = () => { this.wrap.classList.remove('is-gl'); this.still(); };
      im.src = src;
    }

    layout() {
      if (!this.hero.clientWidth) return;
      const b = frameBox(this.hero, this.size);
      Object.assign(this.wrap.style, { left: b.x.toFixed(1) + 'px', top: b.y.toFixed(1) + 'px', width: b.w.toFixed(1) + 'px', height: b.h.toFixed(1) + 'px' });
    }

    start() {
      const v = this.video;
      if (!v) return;
      if (reduce) { v.removeAttribute('autoplay'); this.still(); return; }        // reduced motion: the still stays
      const small = Math.min(window.innerWidth, window.innerHeight) < 700 || window.innerWidth <= 860;
      const pick = (a, b) => (small && v.dataset[b]) || v.dataset[a];
      v.muted = true; v.defaultMuted = true; v.playsInline = true; v.loop = true;
      v.setAttribute('muted', ''); v.setAttribute('playsinline', '');

      const webm = !webkitOnly && v.canPlayType('video/webm; codecs="vp9"') !== '';
      if (webm) {
        v.src = pick('webm', 'webmMobile');                            // plays right in the hero
      } else if (this.initGL()) {
        this.wrap.classList.add('is-gl');
        v.src = pick('mp4', 'mp4Mobile');
      } else {
        this.anim(); return;                                                  // no WebGL: the moving picture
      }
      v.addEventListener('playing', () => { v.playbackRate = this.speed; this.hero.classList.add('is-live'); });
      v.addEventListener('loadeddata', () => this.play());
      v.load();
      this.play();
      // ready but standing still after a moment: the browser is holding the video back
      setTimeout(() => { if (this.visible && !document.hidden && v.readyState >= 3 && v.currentTime < 0.05) this.anim(); }, 3000);
      // play only while the hero is on screen
      new IntersectionObserver((es) => es.forEach((e) => { this.visible = e.isIntersecting; this.visible ? this.play() : v.pause(); })).observe(this.hero);
      document.addEventListener('visibilitychange', () => (document.hidden ? v.pause() : this.visible && this.play()));
      // some phones block autoplay until the first touch
      const kick = () => { this.play(); };
      ['touchstart', 'pointerdown', 'scroll'].forEach((ev) => window.addEventListener(ev, kick, { once: true, passive: true }));
    }

    play() {
      const v = this.video;
      if (this.animOn || !this.visible || !v.paused && !v.ended) { v.playbackRate = this.speed; return; }
      const p = v.play();
      if (p && p.catch) p.catch((e) => { if (e && e.name === 'NotAllowedError') this.anim(); });
      v.playbackRate = this.speed;
    }

    /* Safari only: join the picture and its cut-out on a canvas */
    initGL() {
      const c = this.canvas;
      const gl = c && c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
      if (!gl) return false;
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
      const pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false;
      gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, val]) => gl.texParameteri(gl.TEXTURE_2D, k, val));
      gl.clearColor(0, 0, 0, 0);
      this.gl = gl;
      const v = this.video;
      v.addEventListener('loadedmetadata', () => { c.width = v.videoWidth; c.height = Math.round(v.videoHeight / 2); gl.viewport(0, 0, c.width, c.height); });
      if ('requestVideoFrameCallback' in v) {
        const onFrame = () => { this.draw(); v.requestVideoFrameCallback(onFrame); };
        v.requestVideoFrameCallback(onFrame);
        this.rvfc = true;
      }
      return true;
    }

    draw() {
      const gl = this.gl, v = this.video;
      if (!gl || this.blocked || v.readyState < 2 || !this.canvas.width) return;
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v);
      } catch (e) {                                   // opened from the folder: Safari blocks it → the moving picture
        this.blocked = true; this.anim();
        return;
      }
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.wrap.classList.add('is-drawn');
    }

    tick(now) {
      if (!this.visible) return;
      if (this.gl && !this.rvfc && this.video.currentTime !== this.lastT) { this.lastT = this.video.currentTime; this.draw(); }
      if (reduce) return;
      // a gentle float and a slight lean toward the pointer
      this.mx += (this.tx - this.mx) * 0.04; this.my += (this.ty - this.my) * 0.04;
      const y = Math.sin(now / 1000 * 0.9) * 0.008 * this.wrap.offsetHeight;
      this.wrap.style.transform = `translate3d(${(this.mx * 14).toFixed(2)}px, ${(y + this.my * 10).toFixed(2)}px, 0) rotate(${(this.mx * 2.2).toFixed(3)}deg)`;
    }
  }

  function HeroScenes(root) {
    const cones = [...root.querySelectorAll('[data-hero-cone]')].map((el) => new Cone(el));
    let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => cones.forEach((c) => c.layout()), 100); });
    return {
      tick(now) { cones.forEach((c) => c.tick(now)); },
      resize() { cones.forEach((c) => c.layout()); },
    };
  }
  window.HokkaiHero = HeroScenes;
})();
