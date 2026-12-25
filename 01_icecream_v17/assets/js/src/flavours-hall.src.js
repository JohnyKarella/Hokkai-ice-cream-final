/* =========================================================
   HOKKAI GELATO — the flavour hall (3D parlour) on flavours.html
   • Layout + controls: the angled counters, canopies and walk of the first HOKKAI hall:
     scroll to walk, the view turns to each counter, mini map, hover label, one click = details.
   • Look: the pink & mint parlour of the reference photo. The room was modelled and its light
     (window sun, lamps, soft shadows, colour bounce) ray-traced and baked in, so it looks real
     and still runs smoothly on phones. Baked files: assets/js/flavours-hall-data.js
   • All flavour content is read from the HTML block #hk-flavours in flavours.html.
   This is the SOURCE. The page loads the built file assets/js/flavours-hall.js (three.js inside,
   no internet needed). Rebuild:  npm i three@0.165 fflate esbuild  &&   (hall-logo.js = the sign)
     npx esbuild flavours-hall.src.js --bundle --minify --format=iife --outfile=../flavours-hall.js
   ========================================================= */
import * as THREE from 'three';
import { gunzipSync } from 'fflate';
import { LOGO_MASK, LOGO_ASPECT } from './hall-logo.js';
(async function () {
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- read flavours from the HTML ---------- */
function readItem(el, kind) {
  const q = (s) => el.querySelector(':scope > ' + s);
  const qa = (s) => [...el.querySelectorAll(':scope > ' + s)];
  const img = q('img');
  const sizes = qa('.hk-f-sizes > li').map((li) => ({ label: li.dataset.label || 'Regular', note: li.dataset.note || '', price: parseFloat(li.textContent.replace(/[^\d.]/g, '')) || 0 }));
  return {
    kind, id: el.dataset.id || Math.random().toString(36).slice(2),
    name: (q(kind === 'type' ? 'h4' : 'h3') || q('h3') || q('h4'))?.textContent.trim() || '',
    category: el.dataset.category || '', tag: el.dataset.tag || '',
    color: el.dataset.color || '#f4eddc', accent: el.dataset.accent || el.dataset.color || '#e6d7b9',
    topping: el.dataset.topping || '', softServe: el.hasAttribute('data-soft-serve'),
    image: img ? img.getAttribute('src') : '', alt: img ? img.getAttribute('alt') || '' : '',
    description: q('.hk-f-desc')?.textContent.trim() || '',
    notes: qa('.hk-f-notes > li').map((li) => li.textContent.trim()),
    sizes, pairs: q('.hk-f-pairs')?.textContent.trim() || '',
    types: kind === 'flavour' ? qa('[data-type]').map((t) => readItem(t, 'type')) : []
  };
}
const FLAVOURS = $$('#hk-flavours > [data-flavour]').map((el) => readItem(el, 'flavour'));
FLAVOURS.forEach((f) => {
  f.types.forEach((t) => { t.parent = f; t.category = f.category; t.tag = t.tag || f.tag; t.softServe = f.softServe; if (!t.sizes.length) t.sizes = f.sizes; });
  if (!f.sizes.length) f.sizes = f.types[0]?.sizes || [{ label: 'Regular', note: '', price: 0 }];
});
const fromPrice = (f) => Math.min(...(f.types.length ? f.types : [f]).map((x) => x.sizes[0]?.price || 0));

/* ---------- maths ---------- */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

/* ---------- DOM ---------- */
const section = $('.hk-hall');
// every word the hall shows is written on .hk-hall in flavours.html (data-sign-…, data-txt-…)
const T = (k, d = '') => (section.dataset[k] ?? d);
const pin = section.closest('.fhall');     // the tall scroll track around the pinned stage
const lockPage = (on) => { document.documentElement.classList.toggle('hk-lock', on); window.HokkaiScroll && window.HokkaiScroll.lock(on); };
const canvas = $('.hk-hall__canvas');
const introEl = $('[data-intro]'), panelEl = $('[data-panel]'), hintEl = $('[data-hint]'), tipEl = $('[data-tip]');
const listEl = $('[data-list]'), typesEl = $('[data-types]');
const mapEl = $('[data-map]'), mapDots = $('[data-map-dots]'), mapYou = $('[data-map-you]'), mapCount = $('[data-map-count]');
const progress = (p) => { window.HokkaiLoader && window.HokkaiLoader.set(p); };
const tick = () => new Promise((r) => requestAnimationFrame(() => r()));
const two = (n) => String(n).padStart(2, '0');
const HEAD = '"League Spartan", "DM Sans", sans-serif', SANS = '"DM Sans", system-ui, sans-serif';
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const LOW = window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 900;

/* ---------- renderer ---------- */
let renderer = null;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { section.classList.add('no-gl'); console.warn('3D is switched off in this browser: showing the still picture', e); }
const GL = !!renderer;
let DPR = Math.min(window.devicePixelRatio || 1, LOW ? 1.75 : 2);
if (GL) {
  renderer.setPixelRatio(DPR);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.52;
}
const ANISO = GL ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 1;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#f6dcd6');
const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 90);

/* ---------- layout (the old hall: counters left, right, left… turned 27° to the visitor) ---------- */
const N = FLAVOURS.length, GAP = 5.6, SX = 1.95, ROT = 27 * Math.PI / 180;
const CABINS = FLAVOURS.map((f, i) => ({ side: i % 2 ? 1 : -1, z: -(GAP / 2 + i * GAP) }));
const pickables = [];
function splitName(name) {
  const parts = name.split(' ');
  return parts.length > 1 ? [parts.slice(0, -1).join(' '), parts[parts.length - 1]] : ['', name];
}
function loadImg(src) {
  return new Promise((res) => {
    if (!src) return res(null);
    const im = new Image();
    im.onload = () => res(im); im.onerror = () => res(null); im.src = src;
  });
}
function loadScript(src) {
  return new Promise((res) => { const sc = document.createElement('script'); sc.src = src; sc.onload = res; sc.onerror = res; document.head.appendChild(sc); });
}
function webglSafe(img) {
  try { const c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d'); g.drawImage(img, 0, 0, 1, 1); g.getImageData(0, 0, 1, 1); return true; }
  catch { return false; }
}
function photoTexture(img) {
  const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO;
  const a = img.naturalWidth / img.naturalHeight, F = 1.5;     // frames are 3 : 2 — other shapes are cropped to fit
  if (a > F) { t.repeat.set(F / a, 1); t.offset.set((1 - F / a) / 2, 0); } else if (a < F) { t.repeat.set(1, a / F); t.offset.set(0, (1 - a / F) / 2); }
  t.needsUpdate = true; return t;
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; return t;
}
const ls = (g, v) => { try { g.letterSpacing = v; } catch { /* older browsers */ } };
const cap = (n) => n.charAt(0).toUpperCase() + n.slice(1).toLowerCase();      // titles: one capital, on the first letter
function plaqueTexture(f, i) {
  return canvasTex(1024, 390, (g, w, h) => {
    g.fillStyle = '#fffdf7'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(198,149,72,.75)'; g.lineWidth = 3; g.strokeRect(24, 24, w - 48, h - 48);
    g.textAlign = 'center'; g.fillStyle = '#64634c'; g.font = `700 32px ${SANS}`; ls(g, '7px');
    g.fillText(`N° ${two(i + 1)}  ·  ${f.category.toUpperCase()}`, w / 2, 94); ls(g, '0px');
    let size = 150; const fit = () => { g.font = `800 ${size}px ${HEAD}`; ls(g, '-4px'); return g.measureText(cap(f.name)).width; };
    while (fit() > w - 140 && size > 40) size -= 4;
    g.fillStyle = '#4f5026'; g.fillText(cap(f.name), w / 2, 232);
    g.fillStyle = '#2f3017'; g.font = `700 38px ${SANS}`; ls(g, '3px');
    g.fillText(f.types.length ? `${f.types.length} ${T('txtTypes').toUpperCase()}  ·  ${T('txtFrom').toUpperCase()} ₹${fromPrice(f)}` : `₹${f.sizes[0].price}  ·  ${(f.sizes[0].note || '').toUpperCase()}`, w / 2, 326); ls(g, '0px');
  });
}

/* ---------- the parlour: geometry + light baked from the 3D model (flavours-hall-data.js) ---------- */
const HD = {};                      // header, buffers, textures
const root = new THREE.Group(); scene.add(root);
const U = { max: { value: 1 }, refl: { value: null }, reflM: { value: new THREE.Matrix4() }, reflOn: { value: 0 } };
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function loadData() {
  await loadScript(T('data', 'assets/js/flavours-hall-data.js'));
  const D = window.HOKKAI_HALL; if (!D) throw new Error('hall data missing');
  const bin = gunzipSync(unb64(D.bin)); delete D.bin;
  HD.h = D.head; HD.buf = bin.buffer.byteLength === bin.length ? bin.buffer : bin.slice().buffer;
  U.max.value = D.head.max;
  const tex = async (k, o = {}) => {
    const im = await loadImg(D.img[k]); let src = im;
    if (o.small && im.naturalWidth > o.small) { src = document.createElement('canvas'); src.width = src.height = o.small; src.getContext('2d').drawImage(im, 0, 0, o.small, o.small); }
    const t = new THREE.Texture(src);
    t.colorSpace = o.lin ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = ANISO;
    if (!o.clamp) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.needsUpdate = true; return t;
  };
  const names = Object.keys(D.img);
  const out = await Promise.all(names.map((k) => tex(k, { lin: k.startsWith('lm-') || k.endsWith('-n'), clamp: k.startsWith('lm-') || k === 'garden', small: 0 })));
  HD.t = Object.fromEntries(names.map((k, i) => [k, out[i]]));
  HD.t.logo = new THREE.Texture(await loadImg(LOGO_MASK)); HD.t.logo.anisotropy = ANISO; HD.t.logo.needsUpdate = true;
  window.HOKKAI_HALL = null;
}
/* every material takes its light from the bake (a lightmap, or a light value per point);
   only the reflections are worked out live, from a picture of the parlour itself */
function baked(m, lm, extra) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uMax = U.max; if (lm) s.uniforms.uLM = { value: lm };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${lm ? 'attribute vec2 aLM; varying vec2 vLM;' : 'attribute vec4 aLight; varying vec3 vLight;'}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${lm ? 'vLM = aLM;' : 'vLight = aLight.rgb;'}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uMax; ${lm ? 'uniform sampler2D uLM; varying vec2 vLM;' : 'varying vec3 vLight;'}`)
      .replace('#include <lights_fragment_maps>', `
        vec3 bk = ${lm ? 'texture2D( uLM, vLM ).rgb' : 'vLight'}; bk = bk * bk * uMax;
        irradiance += bk * PI;
        #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
          float occ = mix( clamp( dot( bk, vec3( .333 ) ) * 2.4, .12, 1. ), 1., metalnessFactor * .7 );
          radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * occ;
          #ifdef USE_CLEARCOAT
            clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness ) * occ;
          #endif
        #endif`);
    if (extra) extra(s);
  };
  m.customProgramCacheKey = () => (lm ? 'lm' : 'vx') + (extra ? extra.key || 'x' : '');
  return m;
}
const S = (o) => new THREE.MeshStandardMaterial(o), PH = (o) => new THREE.MeshPhysicalMaterial(o);
const rep = (t, x, y = x) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; };
const matCache = {};
function floorFx(s) {
  Object.assign(s.uniforms, { uRefl: U.refl, uReflM: U.reflM, uReflOn: U.reflOn });
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uReflM; varying vec4 vRefl;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRefl = uReflM * modelMatrix * vec4( position, 1. );');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uRefl; uniform float uReflOn; varying vec4 vRefl;')
    .replace('#include <opaque_fragment>', `
      if ( uReflOn > .5 ) {
        vec2 ru = vRefl.xy / vRefl.w; vec3 rc = vec3( 0. );
        for ( int k = -2; k <= 2; k ++ ) rc += texture2D( uRefl, ru + vec2( 0., float( k ) * .006 ), 1.6 ).rgb * ( k == 0 ? .3 : ( abs( k ) == 1 ? .22 : .13 ) );
        float c = clamp( dot( normalize( vViewPosition ), normal ), 0., 1. );
        outgoingLight = totalDiffuse * ( 1. - .25 * pow( 1. - c, 3. ) ) + rc * ( .05 + .55 * pow( 1. - c, 3.6 ) );
      }
      #include <opaque_fragment>`);
}
floorFx.key = 'floor';
function material(name, g) {
  const lm = HD.t['lm-' + g], key = name + '|' + g; if (matCache[key]) return matCache[key];
  const t = HD.t, paint = { normalMap: rep(t['paint-n'], 1.2), normalScale: new THREE.Vector2(0.12, 0.12) };
  const mk = {
    floor: () => baked(S({ map: rep(t.floor, 1 / 1.68), roughness: 0.26 }), lm, floorFx),
    pink: () => baked(S({ color: '#f2a3ae', roughness: 0.8, ...paint }), lm),
    mint: () => baked(S({ color: '#abcfbd', roughness: 0.42, ...paint }), lm),
    white: () => baked(S({ color: '#fdf8f1', roughness: 0.4 }), lm),
    trim: () => baked(S({ color: '#fdf8f1', roughness: 0.4 })),
    ceil: () => baked(S({ color: '#fff7ec', roughness: 0.95 }), lm),
    tile: () => baked(S({ map: rep(t.tile, 1 / 0.92, 1 / 0.69), normalMap: rep(t['tile-n'], 1 / 0.92, 1 / 0.69), normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.16 }), lm),
    counter: () => baked(S({ color: '#f29fae', roughness: 0.36, ...paint }), lm),
    marble: () => baked(S({ map: rep(t.marble, 0.7), roughness: 0.14 }), lm),
    niche: () => baked(S({ color: '#fbe5e0', roughness: 0.85 }), lm),
    room: () => baked(S({ color: '#b4dad3', roughness: 0.8 }), lm),
    steel: () => baked(S({ color: '#d5d7d8', metalness: 1, roughness: 0.27 })),
    brass: () => baked(S({ color: '#cf9f4e', metalness: 1, roughness: 0.27 })),
    waffle: () => baked(S({ map: t.waffle, normalMap: t['waffle-n'], roughness: 0.72, side: THREE.DoubleSide })),
    beans: () => baked(S({ map: t.beans, roughness: 0.4 })), pearls: () => baked(S({ map: t.pearls, roughness: 0.4 })), nuts: () => baked(S({ map: t.nuts, roughness: 0.55 })),
    cup: () => baked(S({ color: '#93d6c3', roughness: 0.55 })), leaf: () => baked(S({ color: '#4d8a3b', roughness: 0.42, side: THREE.DoubleSide })),
    pot: () => baked(S({ color: '#fbf5ec', roughness: 0.35 })), petal: () => baked(S({ color: '#fffbee', roughness: 0.8, side: THREE.DoubleSide })), seat: () => baked(S({ color: '#f0a0b0', roughness: 0.6 })),
    gelato: () => baked(PH({ vertexColors: true, roughness: 0.46, clearcoat: 0.22, clearcoatRoughness: 0.45, normalMap: rep(t['gel-n'], 2, 2), normalScale: new THREE.Vector2(0.4, 0.4) }), null, softCream),
    tp_choc: () => baked(PH({ color: '#3b1d11', roughness: 0.35, clearcoat: 0.5 })), tp_straw: () => baked(PH({ color: '#cf1f33', roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.15 })), tp_nut: () => baked(S({ color: '#98a94c', roughness: 0.55 })),
    globe: () => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff1dc').multiplyScalar(1.9) }); m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vN; varying vec3 vV;').replace('#include <project_vertex>', '#include <project_vertex>\nvN = normalMatrix * normal; vV = -mvPosition.xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vN; varying vec3 vV;').replace('#include <opaque_fragment>', 'float gc = max( dot( normalize( vN ), normalize( vV ) ), 0. ); outgoingLight *= mix( vec3( .50, .44, .36 ), vec3( 1.05 ), pow( gc, .55 ) );\n#include <opaque_fragment>'); }; return m; },
    lamp: () => new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff6e6').multiplyScalar(3) }),
    garden: () => new THREE.MeshBasicMaterial({ map: t.garden, color: new THREE.Color('#ffffff').multiplyScalar(0.86) }),
    glass: glassMat,
  };
  const m = (mk[name] || mk.white)(); m.name = name; return (matCache[key] = m);
}
/* gelato lets a little light through, so its hollows glow with its own colour instead of going grey */
function softCream(s) { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * diffuseColor.rgb * .10;\n#include <opaque_fragment>'); }
softCream.key = 'cream';
function glassMat() {
  const m = S({ color: '#ffffff', roughness: 0.03, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.5, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
    float gf = pow( 1. - abs( dot( normalize( normal ), normalize( vViewPosition ) ) ), 4. );
    gl_FragColor = vec4( totalSpecular * ( .8 + gf ) + vec3( .012, .016, .015 ), .03 + gf * .22 );`); };
  return m;
}
/* ---------- buffers → meshes ---------- */
function geometryOf(c) {
  if (c.geo) return c.geo;
  const B = HD.buf, g = new THREE.BufferGeometry();
  const p = new Uint16Array(B, c.p[0], c.p[1]), n = p.length / 3, P = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] = p[i * 3 + k] / 65535 * c.ps[k] + c.pl[k];
  const u = new Uint16Array(B, c.u[0], c.u[1]), UV = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) UV[i * 2 + k] = u[i * 2 + k] / 65535 * c.us[k] + c.ul[k];
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(B, c.n[0], c.n[1]), 4, true));
  g.setAttribute('uv', new THREE.BufferAttribute(UV, 2));
  if (c.v) g.setAttribute('aLM', new THREE.BufferAttribute(new Uint16Array(B, c.v[0], c.v[1]), 2, true));
  if (c.l) g.setAttribute('aLight', new THREE.BufferAttribute(new Uint8Array(B, c.l[0], c.l[1]), 4, true));
  g.setIndex(new THREE.BufferAttribute(new (c.i32 ? Uint32Array : Uint16Array)(B, c.i[0], c.i[1]), 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  return (c.geo = g);
}
// share the buffers but use only the triangles whose slot (whole part of uv.x ÷ 2) passes the test
function slotGeo(g, test) {
  const uv = g.attributes.uv.array, ix = g.index.array, out = [];
  for (let i = 0; i < ix.length; i += 3) if (test(Math.floor(uv[ix[i] * 2] / 2 + 1e-3))) out.push(ix[i], ix[i + 1], ix[i + 2]);
  if (!out.length) return null;
  const n = new THREE.BufferGeometry(); for (const k in g.attributes) n.setAttribute(k, g.attributes[k]);
  n.setIndex(out); n.boundingSphere = g.boundingSphere; n.boundingBox = g.boundingBox; return n;
}
/* the other tubs in each case — real gelato colours, a different order at every counter */
const TUBS = [['#f7efdd', ''], ['#4b2a1c', 'chocolate'], ['#f0a7b4', 'strawberry'], ['#f6ead0', 'chocolate'], ['#c9d59a', 'pistachio'], ['#e2b078', ''], ['#f8f1e2', 'pistachio'], ['#d9566c', ''], ['#7a4a33', 'chocolate'], ['#f7dd86', '']];
function tubsFor(f, i) {
  const own = f.types.length ? f.types.map((t) => [t.color, { pista: 'pistachio', 'dark-chocolate': 'chocolate' }[t.id] || '']) : [[f.color, f.topping], [f.color, ''], [f.accent, f.topping]];
  const out = Array.from({ length: 10 }, (_, k) => TUBS[(k * 3 + i * 4 + 1) % 10]);
  const at = f.types.length ? [0, 1, 2, 3] : [2, 1, 3]; own.slice(0, 5).forEach((o, k) => { out[at[k] ?? 4] = o; });
  return out;
}
const kiosks = [];
function placeGroup(name, z, fi) {
  const g = new THREE.Group(); g.position.z = -z; root.add(g);
  const f = FLAVOURS[fi], tubs = f && (name === 'L' || name === 'R') ? tubsFor(f, fi) : null; let photoMat = null;
  for (const c of HD.h.chunks) {
    if (c.g !== name) continue;
    let geo = geometryOf(c); if (name === 'end') { geo = closedEnd(geo, c.m); if (!geo) continue; }
    const put = (gg, m, order = 0) => { if (!gg) return null; const q = new THREE.Mesh(gg, m); q.matrixAutoUpdate = false; q.renderOrder = order; g.add(q); return q; };
    if (c.m === 'photo') {
      for (let s = 0; s < 6; s++) {
        const sg = slotGeo(geo, (k) => k === s); if (!sg) continue;
        // slot 0 = this counter's own flavour; the others are wall pictures of the rest of the menu
        const it = tubs ? (s === 0 ? f : FLAVOURS[(fi + 2 + s) % N]) : (FLAVOURS[(name === 'front' ? [0, 2, 1][s % 3] : s + 2) % N]);
        const m = baked(S({ map: it.tex, roughness: 0.5, emissive: '#ffffff', emissiveMap: it.tex, emissiveIntensity: 0.1 }), HD.t['lm-' + name], fract);
        put(sg, m); if (tubs && s === 0) photoMat = m;
      }
    } else if (c.m === 'plaque') { const m = baked(S({ map: plaqueTexture(f, fi), roughness: 0.55 })); put(geo, m); }
    else if (c.m === 'gelato') {
      const n = geo.attributes.uv.count, col = new Uint8Array(n * 4), pal = tubs.map(([h]) => { const q = new THREE.Color(h); return [q.r, q.g, q.b]; }), uv = geo.attributes.uv.array;
      for (let i = 0; i < n; i++) { const p = pal[Math.min(9, Math.floor(uv[i * 2] / 2 + 0.002))]; for (let k = 0; k < 3; k++) col[i * 4 + k] = Math.round(p[k] * 255); col[i * 4 + 3] = 255; }
      const ng = new THREE.BufferGeometry(); for (const k in geo.attributes) ng.setAttribute(k, geo.attributes[k]);
      ng.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); ng.setIndex(geo.index); ng.boundingSphere = geo.boundingSphere;
      put(ng, material('gelato', name));
    } else if (c.m.startsWith('tp_')) {
      const want = { tp_choc: 'chocolate', tp_straw: 'strawberry', tp_nut: 'pistachio' }[c.m];
      put(slotGeo(geo, (k) => tubs[k] && tubs[k][1] === want), material(c.m, name));
    } else put(geo, material(c.m, name), c.m === 'glass' ? 5 : c.m === 'floor' ? -1 : 0).userData.floor = c.m === 'floor';
  }
  if (tubs) kiosks[fi] = { photoMat, h: 0, target: 0 };
  if (name === 'end') buildEndWall(g);
  g.updateMatrixWorld(true); return g;
}
function fract(s) { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `
  vec2 pu = vec2( mod( vMapUv.x + .002, 2. ) - .002, vMapUv.y ); vec4 ph = texture2D( map, pu ); diffuseColor *= ph;`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= ph.rgb;'); }
fract.key = 'photo';
/* ---------- the end of the hall: a closed, brightly lit wall with the HOKKAI gelato sign ----------
   The first model had an archway to a garden room here. Everything of that opening is left out,
   and one new wall (paint, tiles, rail, skirting, sign) is put in its place. */
const WALL_Z = -3.4;
function closedEnd(g, m) {
  const P = g.attributes.position.array, ix = g.index.array, out = [];
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3;
    const zMax = Math.max(P[a + 2], P[b + 2], P[c + 2]), zMin = Math.min(P[a + 2], P[b + 2], P[c + 2]);
    if (zMax < WALL_Z - 0.004) continue;                                            // the room behind the wall
    const x = Math.abs(P[a] + P[b] + P[c]) / 3, y = (P[a + 1] + P[b + 1] + P[c + 1]) / 3;
    if (zMax < -3.2 && x < 1.5 && y < 3.2) continue;                                // the arch and its frame
    if ((m === 'white' || m === 'trim') && zMax < -3.2 && x < 3.6 && y > 1.7 && y < 2.9) continue;   // the frames of the old pictures
    if ((m === 'pink' || m === 'tile') && zMax < -3.36) continue;                   // old paint and tiles of this wall
    if (m === 'photo' && zMax < -3.3) continue;                                     // the two pictures beside the arch
    if (m === 'floor' && zMin < WALL_Z - 0.01 && x < 1.5) continue;
    out.push(ix[i], ix[i + 1], ix[i + 2]);
  }
  if (!out.length) return null;
  const n = new THREE.BufferGeometry(); for (const k in g.attributes) n.setAttribute(k, g.attributes[k]);
  n.setIndex(out); n.boundingSphere = g.boundingSphere; n.boundingBox = g.boundingBox; return n;
}
const SIGN = { w: 3.1, h: 1.78, y: 2.52, r: 0.42 };
// how much light falls on the wall: even and bright, a glow around the sign and the two wall lamps, softer in the corners
function wallLight(x, y) {
  const dx = Math.max(0, Math.abs(x) - SIGN.w / 2), dy = Math.max(0, Math.abs(y - SIGN.y) - SIGN.h / 2), d = Math.hypot(dx, dy);
  const lamp = Math.hypot(Math.abs(x) - 2.2, y - 2.5), corner = smooth(0, 0.9, 4.2 - Math.abs(x)), top = smooth(0, 0.6, 4 - y);
  const l = (0.68 + 0.34 * Math.exp(-d * 2.6) + 0.3 * Math.exp(-lamp * lamp * 5)) * mix(0.74, 1, corner) * mix(0.84, 1, top) * mix(0.86, 1, smooth(0, 0.9, y));
  return [l, l * 0.972, l * 0.93];
}
function lit(geo, m, fn = wallLight) {
  const p = geo.attributes.position, n = p.count, L = new Uint8Array(n * 4), max = U.max.value;
  for (let i = 0; i < n; i++) { const c = fn(p.getX(i), p.getY(i), p.getZ(i)); for (let k = 0; k < 3; k++) L[i * 4 + k] = Math.min(255, Math.round(Math.sqrt(c[k] / max) * 255)); L[i * 4 + 3] = 255; }
  geo.setAttribute('aLight', new THREE.BufferAttribute(L, 4, true)); return new THREE.Mesh(geo, m);
}
function roundedRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}
function buildEndWall(g) {
  const t = HD.t, paint = { normalMap: rep(t['paint-n'], 1.2), normalScale: new THREE.Vector2(0.12, 0.12) };
  const add = (m, order = 0) => { m.updateMatrix(); m.matrixAutoUpdate = false; m.renderOrder = order; g.add(m); return m; };
  const flat = (w, h, y, z, sx, sy) => {                                     // a wall sheet, its texture measured in metres
    const q = new THREE.PlaneGeometry(w, h, sx, sy); q.translate(0, y, z); const p = q.attributes.position, uv = q.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getY(i)); return q;
  };
  add(lit(flat(8.4, 2.76, 2.62, WALL_Z, 84, 30), baked(S({ color: '#f2a3ae', roughness: 0.8, ...paint }))));
  add(lit(flat(8.38, 1.25, 0.625, -3.385, 60, 12), baked(S({ map: rep(t.tile, 1 / 0.92, 1 / 0.69), normalMap: rep(t['tile-n'], 1 / 0.92, 1 / 0.69), normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.16 }))));
  const mint = baked(S({ color: '#abcfbd', roughness: 0.42, ...paint }));
  [[0.112, 1.25, 0.072], [0.165, 0.0825, 0.062]].forEach(([h, y, d]) => { const b = new THREE.BoxGeometry(8.38, h, d, 60, 1, 1); b.translate(0, y, WALL_Z + d / 2); add(lit(b, mint)); });
  // the sign: a cream board with a gold edge, and the raised olive wordmark on it
  const bright = () => [1.02, 1.0, 0.96];
  const board = (w, h, r, d, z, m) => { const b = new THREE.ExtrudeGeometry(roundedRect(w, h, r), { depth: d, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 18 }); b.translate(0, SIGN.y, z); return add(lit(b, m, bright)); };
  board(SIGN.w, SIGN.h, SIGN.r, 0.03, WALL_Z + 0.012, material('brass', 'end'));
  board(SIGN.w - 0.07, SIGN.h - 0.07, SIGN.r - 0.035, 0.05, WALL_Z + 0.014, baked(S({ color: '#fffaf0', roughness: 0.5 })));
  const lw = 2.46, lh = lw / LOGO_ASPECT, front = WALL_Z + 0.077, layers = 9;
  const mask = t.logo, letter = (c) => new THREE.MeshBasicMaterial({ color: c, alphaMap: mask, transparent: true, depthWrite: false, toneMapped: false });
  const shade = letter('#5a4a2c'); shade.opacity = 0.2;
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(lw, lh), shade); sh.position.set(0.022, SIGN.y - 0.03, front + 0.001); add(sh, 1);
  const side = letter('#3b4015'), face = letter('#59612a');
  for (let i = 0; i < layers; i++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(lw, lh), i === layers - 1 ? face : side); q.position.set(0, SIGN.y, front + 0.003 + i * 0.005); add(q, 2 + i * 0.01); }
}
function buildParlour() {
  placeGroup('front', 0, 0);
  FLAVOURS.forEach((f, i) => placeGroup(i % 2 ? 'R' : 'L', GAP / 2 + i * GAP, i));
  placeGroup('end', N * GAP, 0);
  // invisible boxes for tapping a counter
  CABINS.forEach((c, i) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(2.9, 3.0, 1.75), new THREE.MeshBasicMaterial({ visible: false }));
    b.position.set(c.side * SX, 1.5, c.z); b.rotation.y = -c.side * ROT; b.translateZ(-0.25); b.userData = { fi: i }; b.updateMatrixWorld(); pickables.push(b);
  });
  // what steel, glass and marble reflect: the parlour itself, photographed from the middle of the first bay
  const off = new THREE.Vector3(0, -1.45, GAP * 1.0); root.position.copy(off); root.updateMatrixWorld(true);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(scene, 0, 0.05, 60).texture; pm.dispose();
  root.position.set(0, 0, 0); root.updateMatrixWorld(true);
}
/* ---------- polished floor: a soft mirror of the room (computers only) ---------- */
let rt = null; const vcam = new THREE.PerspectiveCamera(), floors = [], bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
function setupReflection() {
  if (LOW) return;
  rt = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  U.refl.value = rt.texture; U.reflOn.value = 1; root.traverse((o) => { if (o.userData.floor) floors.push(o); });
}
const vd = new THREE.Vector3(), vu = new THREE.Vector3();
function draw() {
  if (rt) {
    camera.updateMatrixWorld();
    vcam.position.copy(camera.position); vcam.position.y *= -1;
    vd.set(0, 0, -1).applyQuaternion(camera.quaternion); vd.y *= -1; vu.set(0, 1, 0).applyQuaternion(camera.quaternion); vu.y *= -1;
    vcam.up.copy(vu); vcam.lookAt(vd.add(vcam.position)); vcam.updateMatrixWorld();
    vcam.projectionMatrix.copy(camera.projectionMatrix); vcam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    U.reflM.value.copy(bias).multiply(vcam.projectionMatrix).multiply(vcam.matrixWorldInverse);
    floors.forEach((f) => { f.visible = false; });
    renderer.setRenderTarget(rt); renderer.render(scene, vcam); renderer.setRenderTarget(null);
    floors.forEach((f) => { f.visible = true; });
  }
  renderer.render(scene, camera);
}

/* ---------- the walk: one long, slow push into the store ---------- */
const state = { u: 0, tu: 0, mx: 0, my: 0, smx: 0, smy: 0, active: -1, intro: true, type: 0 };
let needsRender = true;
/* the page scroll walks the hall: stop 0 = the whole parlour seen from the entrance, stop i + 1 = counter i.
   Each stop eases in and out so the walk never jerks; the first stretch is longer (the zoom into the store). */
const SEG = N, W0 = 1.7, TOTAL = W0 + (SEG - 1);          // W0 = how much longer the opening zoom is
pin.style.setProperty('--steps', TOTAL.toFixed(2));
const stickTop = () => parseFloat(getComputedStyle(section).top) || 0;
function track() { const top = pin.getBoundingClientRect().top + window.scrollY - stickTop(); return [top, Math.max(1, pin.offsetHeight - section.offsetHeight)]; }
function uAt(p) {      // scroll 0…1 → 0…N (counter position), easing at every counter
  const d = clamp(p, 0, 1) * TOTAL; if (d < W0) { const t = d / W0; return mix(t, smooth(0, 1, t), 0.55); }
  const k = Math.min(SEG - 2, Math.floor(d - W0)), t = d - W0 - k; return SEG < 2 ? 1 : 1 + k + mix(t, smooth(0.08, 0.92, t), 0.8);
}
const pinned = () => { const r = pin.getBoundingClientRect(); return r.top <= stickTop() + 2 && r.bottom >= section.offsetHeight + stickTop() - 2; };
function fromScroll() { const [top, len] = track(); state.tu = uAt((window.scrollY - top) / len); document.body.classList.toggle('in-hall', pinned()); }
const scrollForStop = (s) => { const [top, len] = track(); return top + len * (s < 1 ? s * W0 : W0 + s - 1) / TOTAL; };
function scrollToStop(s, instant) {
  const y = scrollForStop(clamp(s, 0, SEG));
  if (window.HokkaiScroll) window.HokkaiScroll.to(y, instant); else window.scrollTo({ top: y, behavior: instant ? 'auto' : 'smooth' });
}
function goTo(i, instant) { scrollToStop(clamp(i, 0, N - 1) + 1, instant); }

/* camera marks: where you stand and what you look at, for the entrance and for every counter */
let marks = [];
function setMarks() {
  const a = camera.aspect, tall = a < 0.9, mid = a >= 0.9 && a < 1.45;
  const back = tall ? 3.75 : mid ? 3.45 : 3.15, drift = tall ? 0.55 : 0.42;
  marks = [{ p: new THREE.Vector3(tall ? 0.05 : -0.12, 1.66, tall ? 6.6 : 5.9), l: new THREE.Vector3(tall ? -0.1 : 0.1, tall ? 1.35 : 1.5, -6) }];
  CABINS.forEach((c) => {
    marks.push({ p: new THREE.Vector3(-c.side * drift, 1.68, c.z + back), l: new THREE.Vector3(c.side * (tall ? 1.85 : 1.55), tall ? 1.42 : 1.38, c.z) });
  });
}
const A = new THREE.Vector3(), B = new THREE.Vector3(), Fw = new THREE.Vector3();
function updateCamera(dt) {
  const ease = reduce ? 1 : 1 - Math.exp(-dt * 3.2);
  state.u += (state.tu - state.u) * ease; if (Math.abs(state.tu - state.u) < 0.0002) state.u = state.tu;
  const e2 = 1 - Math.exp(-dt * 2.2); state.smx += (state.mx - state.smx) * e2; state.smy += (state.my - state.smy) * e2;
  const k = clamp(Math.floor(state.u), 0, SEG - 1), t = clamp(state.u - k, 0, 1), m0 = marks[k], m1 = marks[Math.min(SEG, k + 1)];
  A.lerpVectors(m0.p, m1.p, t);
  // between counters you look down the hall for a moment, then turn to the next one
  const turnOut = k === 0 ? 1 - smooth(0.35, 0.95, t) : 1 - smooth(0.02, 0.5, t), turnIn = k === 0 ? smooth(0.42, 1, t) : smooth(0.46, 0.98, t);
  Fw.set(A.x * 0.5, 1.5, A.z - 7);
  const w0 = turnOut, sum = w0 + turnIn, rest = Math.max(0, 1 - sum), tot = sum + rest;
  const dir = (l, v) => v.copy(l).sub(A).normalize();
  B.set(0, 0, 0);
  const d0 = dir(m0.l, C1); if (k > 0 && d0.z > -0.35) { d0.z = -0.35; d0.normalize(); }
  B.addScaledVector(d0, w0 / tot).addScaledVector(dir(m1.l, C2), turnIn / tot).addScaledVector(dir(Fw, C3), rest / tot).normalize();
  // each counter fills the middle of the view: step slightly out into the aisle while passing it
  const pass = k > 0 ? Math.sin(Math.PI * t) : 0;
  if (k > 0) A.x += -CABINS[k - 1].side * 0.16 * pass;
  const bob = reduce ? 0 : Math.sin(A.z * 1.4) * 0.007;
  camera.position.set(A.x + state.smx * 0.05, A.y + bob, A.z);
  B.x += state.smx * 0.05; B.y -= state.smy * 0.025; B.add(camera.position); camera.lookAt(B);
  if (mapYou) { const mz = clamp((marks[0].p.z - A.z + 2.6) / (marks[0].p.z - CABINS[N - 1].z), 0, 1); mapYou.setAttribute('cx', (14 + mz * 172).toFixed(1)); mapYou.setAttribute('cy', (32 + A.x * 14).toFixed(1)); }
  const intro = state.u < 0.55, act = clamp(Math.floor(state.u + 0.62) - 1, 0, N - 1);
  if (intro !== state.intro || act !== state.active) { state.intro = intro; state.active = act; setActiveUI(act, intro); }
  return Math.abs(state.tu - state.u) > 0 || Math.abs(state.mx - state.smx) > 0.0006 || Math.abs(state.my - state.smy) > 0.0006;
}
const C1 = new THREE.Vector3(), C2 = new THREE.Vector3(), C3 = new THREE.Vector3();

/* ---------- pointing at a counter ---------- */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let hover = null;
function pickAt(cx, cy) {
  const r = canvas.getBoundingClientRect(); ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(pickables, false)[0]; return hit && hit.distance < 13 ? { ...hit.object.userData, cx: cx - r.left, cy: cy - r.top } : null;
}
function setHover(h) {
  if (h && tipEl) { tipEl.style.transform = `translate3d(${clamp(h.cx + 16, 0, section.clientWidth - tipEl.offsetWidth - 8).toFixed(0)}px, ${(h.cy + 18).toFixed(0)}px, 0)`; }
  if ((h ? h.fi : -1) === (hover ? hover.fi : -1)) return;
  hover = h; section.classList.toggle('is-hover', !!h); if (h && tipEl) tipEl.querySelector('b').textContent = FLAVOURS[h.fi].name;
  kiosks.forEach((k, i) => { k.target = h && i === h.fi ? 1 : 0; });
}
function updateFx(dt) {
  let moving = false;
  kiosks.forEach((k) => { const d = k.target - k.h; if (Math.abs(d) > 0.002) { k.h += d * (1 - Math.exp(-dt * 7)); k.photoMat.emissiveIntensity = 0.1 + k.h * 0.13; moving = true; } });
  return moving;
}

/* ---------- input ---------- */
let modalOpen = false, cartOpen = false;
const hallInView = () => pinned();
window.addEventListener('scroll', fromScroll, { passive: true });
window.addEventListener('resize', fromScroll);
fromScroll(); state.z = state.tz;
let down = null, pendingHover = null;
canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, sy: window.scrollY, moved: false, type: e.pointerType }; });
window.addEventListener('pointermove', (e) => {
  const r = section.getBoundingClientRect();
  if (e.pointerType === 'mouse') {
    state.mx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
    state.my = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1);
  }
  if (down) {
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (Math.hypot(dx, dy) > 8) down.moved = true;
    // mouse: drag sideways to walk (it moves the page scroll, so everything stays in step)
    if (down.moved && down.type === 'mouse' && Math.abs(dx) > Math.abs(dy)) {
      const [, len] = track();
      window.HokkaiScroll ? window.HokkaiScroll.to(down.sy - dx * (len / SEG) / 260, true) : window.scrollTo(0, down.sy - dx * 3);
    }
  } else if (e.pointerType === 'mouse' && e.target === canvas) pendingHover = [e.clientX, e.clientY];
});
window.addEventListener('pointerup', (e) => {
  if (down) {
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (!down.moved && e.target === canvas) { const h = pickAt(e.clientX, e.clientY); if (h) openModal(h.fi, h.fi === state.active ? state.type : 0); }
    // touch: a sideways swipe steps one counter (up / down swipes scroll the page as usual)
    else if (down.type !== 'mouse' && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) goTo(state.intro ? 0 : state.active + (dx < 0 ? 1 : -1));
  }
  down = null;
});
window.addEventListener('pointercancel', () => { down = null; });
canvas.addEventListener('pointerleave', () => { pendingHover = null; setHover(null); });
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { closeModal(); closeCart(); return; }
  if (modalOpen || cartOpen || !hallInView() || document.body.classList.contains('panel-open')) return;
  if (/input|textarea|select/i.test(document.activeElement.tagName)) return;
  const k = e.key.toLowerCase();
  if (k === 'arrowright' || k === 'd') { e.preventDefault(); goTo(state.intro ? 0 : state.active + 1); }
  else if (k === 'arrowleft' || k === 'a') { e.preventDefault(); if (state.intro || state.active === 0) scrollToStop(0); else goTo(state.active - 1); }
  else if (k === 'enter' && !state.intro && e.target === document.body) openModal(state.active, state.type);
});

/* ---------- UI: bottom flavour list ---------- */
$('[data-walk-in]').addEventListener('click', () => goTo(0));
$$('[data-prev]').forEach((b) => b.addEventListener('click', () => { if (state.intro || state.active === 0) scrollToStop(0); else goTo(state.active - 1); }));
$$('[data-next]').forEach((b) => b.addEventListener('click', () => goTo(state.intro ? 0 : state.active + 1)));
$('[data-p-open]').addEventListener('click', () => openModal(state.active, state.type));
setTimeout(() => hintEl.classList.add('is-hidden'), 15000);

function buildList() {
  listEl.innerHTML = FLAVOURS.map((f, i) => `
    <button class="hk-card" type="button" data-card="${i}">
      <img src="${f.src}" alt="" />
      <span><b>${f.name}</b><small>${f.types.length ? `${f.types.length} ${T('txtTypes')} · ${T('txtFrom')} ₹${fromPrice(f)}` : `₹${f.sizes[0].price}`}</small></span>
    </button>`).join('');
  $$('[data-card]', listEl).forEach((b) => b.addEventListener('click', () => {
    const i = +b.dataset.card;
    if (i === state.active && !state.intro && Math.abs(state.u - (i + 1)) < 0.12) openModal(i, state.type); else goTo(i);
  }));
}
function buildTypes(i) {
  const f = FLAVOURS[i];
  typesEl.innerHTML = f.types.map((t, k) => `
    <button class="hk-type" type="button" data-type-i="${k}">
      <img src="${t.src}" alt="" /><span><b>${t.name}</b><small>₹${t.sizes[0].price}</small></span>
    </button>`).join('');
  $$('[data-type-i]', typesEl).forEach((b) => b.addEventListener('click', () => { state.type = +b.dataset.typeI; openModal(i, state.type); }));
}
let panelT;
function setActiveUI(i, intro) {
  $$('[data-card]', listEl).forEach((b, k) => b.classList.toggle('is-active', !intro && k === i));
  const card = $(`[data-card="${i}"]`, listEl);
  if (card && !intro) listEl.scrollTo({ left: card.offsetLeft - listEl.clientWidth / 2 + card.clientWidth / 2, behavior: 'smooth' });
  introEl.classList.toggle('is-on', intro);
  mapCount.textContent = intro ? `${two(0)} / ${two(N)}` : `${two(i + 1)} / ${two(N)}`;
  [...mapDots.children].forEach((c, k) => c.classList.toggle('is-on', !intro && k === i));
  const f = FLAVOURS[i];
  const showTypes = !intro && f.types.length > 0;
  if (showTypes) { buildTypes(i); state.type = 0; }
  typesEl.classList.toggle('is-on', showTypes);
  setTimeout(resize, 60);
  clearTimeout(panelT);
  panelEl.classList.remove('is-on');
  if (intro) return;
  panelT = setTimeout(() => {
    panelEl.classList.toggle('is-right', CABINS[i].side < 0);   // the card sits across the aisle, never over the counter
    const [a, b] = splitName(f.name);
    $('[data-p-eyebrow]').textContent = `${two(i + 1)} / ${two(N)} · ${f.category} · ${f.tag}`;
    $('[data-p-name]').innerHTML = `${a ? a + ' ' : ''}<em>${b}</em>`;
    $('[data-p-desc]').textContent = f.description;
    $('[data-p-price]').textContent = f.types.length ? `${f.types.length} ${T('txtTypes')} · ${T('txtFrom')} ₹${fromPrice(f)}` : `₹${f.sizes[0].price} · ${f.sizes[0].label.toLowerCase()} ${f.sizes[0].note}`;
    $('[data-p-open]').textContent = f.types.length ? T('txtSeeTypes') : T('txtDetails');
    panelEl.classList.add('is-on');
  }, 450);
}

/* ---------- details popup ---------- */
const modal = $('[data-modal]');
const fmt = (n) => '₹' + Number(n).toLocaleString('en-IN');
const sel = { fi: 0, ti: 0, size: 0, qty: 1 };
const current = () => { const f = FLAVOURS[sel.fi]; return f.types.length ? f.types[sel.ti] : f; };
function fillModal(swap) {
  const f = FLAVOURS[sel.fi], it = current();
  const img = $('[data-m-img]');
  if (swap && img.getAttribute('src') !== it.src) { img.classList.add('is-swap'); setTimeout(() => { img.src = it.src; img.classList.remove('is-swap'); }, 280); }
  else img.src = it.src;
  img.alt = it.alt || it.name;
  $('[data-m-index]').textContent = two(sel.fi + 1);
  $('[data-m-eyebrow]').textContent = f.types.length ? `${f.name} · ${f.types.length} types` : `${f.category} · ${f.tag}`;
  const [a, b] = splitName(it.name);
  $('[data-m-name]').innerHTML = `${a ? a + ' ' : ''}<em>${b}</em>`;
  const tw = $('[data-m-types-wrap]');
  if (f.types.length) {
    tw.hidden = false;
    $('[data-m-types]').innerHTML = f.types.map((t, k) => `<button type="button" data-mt="${k}" class="${k === sel.ti ? 'is-on' : ''}"><img src="${t.src}" alt="" />${t.name}</button>`).join('');
    $$('[data-mt]').forEach((btn) => btn.addEventListener('click', () => { sel.ti = +btn.dataset.mt; sel.size = 0; state.type = sel.ti; fillModal(true); }));
  } else tw.hidden = true;
  $('[data-m-desc]').textContent = it.description;
  $('[data-m-notes]').innerHTML = it.notes.map((n) => `<li>${n}</li>`).join('');
  $('[data-m-sizes]').innerHTML = it.sizes.map((s, k) => `<button type="button" data-size="${k}" class="${k === sel.size ? 'is-on' : ''}"><b>${s.label}</b><small>${s.note}</small><em>${fmt(s.price)}</em></button>`).join('');
  $$('[data-size]').forEach((btn) => btn.addEventListener('click', () => { sel.size = +btn.dataset.size; fillModal(); }));
  $('[data-m-qty]').textContent = sel.qty;
  const tot = $('[data-m-total]'); if (tot) tot.textContent = fmt((it.sizes[sel.size]?.price || 0) * sel.qty);
  const pairs = it.pairs || f.pairs;
  $('[data-m-pairs]').innerHTML = pairs ? `${T('txtPairs')} <b>${pairs}</b>` : '';
}
function openModal(fi, ti = 0) {
  Object.assign(sel, { fi, ti: FLAVOURS[fi].types.length ? clamp(ti, 0, FLAVOURS[fi].types.length - 1) : 0, size: 0, qty: 1 });
  fillModal();
  if (Math.abs(state.u - (fi + 1)) > 0.12) goTo(fi);
  modal.classList.add('is-open'); modal.setAttribute('aria-hidden', 'false'); modalOpen = true; lockPage(true);
  setHover(null); hintEl.classList.add('is-hidden');
  setTimeout(() => $('.hk-modal__x').focus({ preventScroll: true }), 60);
}
function closeModal() { if (!modalOpen) return; modal.classList.remove('is-open'); modal.setAttribute('aria-hidden', 'true'); modalOpen = false; if (!cartOpen) lockPage(false); }
$$('[data-modal-close]').forEach((b) => b.addEventListener('click', closeModal));
$$('[data-qty]', modal).forEach((b) => b.addEventListener('click', () => { sel.qty = clamp(sel.qty + +b.dataset.qty, 1, 20); fillModal(); }));
// previous / next walks through every flavour and every type
const flat = []; FLAVOURS.forEach((f, fi) => (f.types.length ? f.types : [f]).forEach((t, ti) => flat.push([fi, ti])));
const stepModal = (d) => { const k = flat.findIndex(([a, b]) => a === sel.fi && b === sel.ti); const [fi, ti] = flat[(k + d + flat.length) % flat.length]; openModal(fi, ti); };
$('[data-m-prev]').addEventListener('click', () => stepModal(-1));
$('[data-m-next]').addEventListener('click', () => stepModal(1));
$('[data-m-add]').addEventListener('click', (e) => {
  const f = FLAVOURS[sel.fi], it = current(), s = it.sizes[sel.size];
  cart.add({ fi: sel.fi, fid: f.id, tid: f.types.length ? it.id : '', size: sel.size, qty: sel.qty });
  const btn = e.currentTarget; btn.classList.add('is-added'); btn.textContent = T('txtAdded');
  setTimeout(() => { btn.classList.remove('is-added'); btn.innerHTML = `${T('txtAdd')} · <span data-m-total></span>`; fillModal(); }, 1400);
  toast(`${it.name} ${T('txtAddedToast')} · ${sel.qty} × ${s.label}`);
});

/* ---------- cart (saved in this browser) ---------- */
const CART_KEY = 'hokkai-cart-v2';
const findItem = (x) => {
  const f = FLAVOURS.find((ff) => ff.id === x.fid); if (!f) return null;
  const it = x.tid ? f.types.find((t) => t.id === x.tid) : f; if (!it) return null;
  return { f, it, s: it.sizes[x.size] || it.sizes[0] };
};
const cart = {
  items: (() => { try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; } catch { return []; } })(),
  save() { try { localStorage.setItem(CART_KEY, JSON.stringify(this.items)); } catch { /* storage off */ } renderCart(); },
  add(x) {
    const key = `${x.fid}|${x.tid}|${x.size}`;
    const ex = this.items.find((y) => y.key === key);
    if (ex) ex.qty = Math.min(50, ex.qty + x.qty); else this.items.push({ key, fid: x.fid, tid: x.tid, size: x.size, qty: x.qty });
    this.save();
    const c = $('[data-cart-count]'); c.classList.remove('is-bump'); void c.offsetWidth; c.classList.add('is-bump');
  },
  set(key, qty) {
    const it = this.items.find((x) => x.key === key); if (!it) return;
    it.qty = qty; if (it.qty <= 0) this.items = this.items.filter((x) => x.key !== key);
    this.save();
  }
};
const cartEl = $('[data-cart]');
function renderCart() {
  cart.items = cart.items.filter((x) => findItem(x));
  const count = cart.items.reduce((s, x) => s + x.qty, 0);
  const cc = $('[data-cart-count]'); cc.textContent = count; cc.classList.toggle('is-on', count > 0);
  let total = 0;
  $('[data-cart-list]').innerHTML = cart.items.map((x) => {
    const { f, it, s } = findItem(x); const line = s.price * x.qty; total += line;
    return `<li class="hk-cart__item"><img src="${it.src || ''}" alt="" />
      <div><b>${it.name}</b><small>${it !== f ? f.name + ' · ' : ''}${s.label}${s.note ? ' · ' + s.note : ''}</small>
      <div class="hk-qty"><button type="button" data-ck="${x.key}" data-d="-1">−</button><span>${x.qty}</span><button type="button" data-ck="${x.key}" data-d="1">+</button></div></div>
      <div class="hk-cart__price">${fmt(line)}<button type="button" data-rm="${x.key}">${T('txtRemove')}</button></div></li>`;
  }).join('');
  $('[data-cart-total]').textContent = fmt(total);
  enqBtn.dataset.product = cart.items.map((x) => { const { f, it, s } = findItem(x); return `${x.qty} × ${it !== f ? f.name + ' – ' : ''}${it.name} (${s.label}${s.note ? ', ' + s.note : ''})`; }).join('; ') + (cart.items.length ? ` — total ${fmt(total)}` : '');
  cartEl.classList.toggle('is-empty', !cart.items.length);
  $$('[data-ck]').forEach((b) => b.addEventListener('click', () => { const it = cart.items.find((x) => x.key === b.dataset.ck); if (it) cart.set(it.key, it.qty + +b.dataset.d); }));
  $$('[data-rm]').forEach((b) => b.addEventListener('click', () => cart.set(b.dataset.rm, 0)));
}
function openCart() { closeModal(); cartEl.classList.add('is-open'); cartEl.setAttribute('aria-hidden', 'false'); cartOpen = true; lockPage(true); }
function closeCart() { if (!cartOpen) return; cartEl.classList.remove('is-open'); cartEl.setAttribute('aria-hidden', 'true'); cartOpen = false; if (!modalOpen) lockPage(false); }
// "Enquire to order" opens the site's enquiry pop-up with the cart written into the message (main.js reads data-product)
const enqBtn = $('[data-cart-enquire]');
enqBtn.addEventListener('click', () => closeCart());
$$('[data-cart-open]').forEach((b) => b.addEventListener('click', openCart));
$$('[data-cart-close]').forEach((b) => b.addEventListener('click', closeCart));
const toastEl = $('[data-toast]'); let toastT;
function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('is-on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('is-on'), 2400); }

/* ---------- resize + loop ---------- */
function resize() {
  const w = section.clientWidth, h = section.clientHeight; if (!w || !h) return;
  const a = w / h, dock = $('.hk-dock').offsetHeight;
  section.style.setProperty('--dock-h', dock + 24 + 'px');
  if (!GL) return;
  renderer.setPixelRatio(DPR); renderer.setSize(w, h, false);
  camera.aspect = a;
  camera.fov = a < 0.62 ? 68 : a < 0.9 ? 62 : a < 1.45 ? 56 : a > 2.3 ? 40 : 48;
  // the list (and on phones the card) covers the bottom: lift the picture so the counter stays clear of it
  const ui = w <= 900 && a < 1.2 ? dock + (state.intro ? introEl : panelEl).offsetHeight : dock * 0.8;
  camera.setViewOffset(w, h, 0, Math.round(clamp(ui * 0.42, 0, h * 0.2)), w, h);
  camera.updateProjectionMatrix();
  if (rt) { const k = Math.min(1, 900 / w) * 0.75; rt.setSize(Math.round(w * k), Math.round(h * k)); }
  setMarks(); needsRender = true;
}
// (phones send "resize" when the address bar slides away: the stage keeps its size then, so nothing is rebuilt)
const stageKey = () => section.clientWidth + 'x' + section.clientHeight + 'x' + window.devicePixelRatio;
let resizeT, stageSize = stageKey(); window.addEventListener('resize', () => {
  const s = stageKey(); if (s === stageSize) return; stageSize = s; clearTimeout(resizeT); resizeT = setTimeout(() => { resize(); fromScroll(); }, 120); });
let last = performance.now(), running = true, looping = false, slow = 0, seen = 0;
function loop(now) {
  if (!running || !built) { looping = false; return; }
  looping = true;
  const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now;
  if (pendingHover && !modalOpen) { setHover(pickAt(...pendingHover)); pendingHover = null; }
  const a = updateCamera(dt), b = updateFx(dt);
  if (a || b || needsRender) {
    if (GL) draw(); needsRender = false;
    // older devices: if frames keep coming late, draw a little coarser instead of stuttering
    if (raw < 0.4) { seen++; slow += raw > 0.03 ? 1 : 0; if (seen > 50) { if (slow > 28 && DPR > 0.9) { DPR = Math.max(0.85, DPR * 0.8); if (rt && DPR <= 1) { U.reflOn.value = 0; rt.dispose(); rt = null; } resize(); } seen = slow = 0; } }
  }
  requestAnimationFrame(loop);
}
new IntersectionObserver(([en]) => {
  if (en.isIntersecting && (!running || !looping)) { running = true; last = performance.now(); needsRender = true; if (!looping && built) requestAnimationFrame(loop); }
  if (!en.isIntersecting) running = false;
}, { rootMargin: '10% 0px' }).observe(section);
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); section.classList.add('no-gl'); });
canvas.addEventListener('webglcontextrestored', () => { section.classList.remove('no-gl'); needsRender = true; });

/* ---------- boot ---------- */
async function boot() {
  progress(0.05);
  mapDots.innerHTML = CABINS.map((c) => { const mz = (5.9 - c.z) / (5.9 - CABINS[N - 1].z); return `<circle cx="${(14 + mz * 172).toFixed(1)}" cy="${c.side > 0 ? 44 : 20}" r="3.2"></circle>`; }).join('');
  try {
    await Promise.race([Promise.all([document.fonts.load('800 60px "League Spartan"'), document.fonts.load('700 30px "DM Sans"')]), new Promise((r) => setTimeout(r, 2500))]);
  } catch { /* fonts optional */ }
  // the photos: your files; opened straight from the folder, the copies in flav-photos.js (3D can't read local files)
  const all = []; FLAVOURS.forEach((f) => { all.push(f); f.types.forEach((t) => all.push(t)); });
  all.forEach((it) => { it.src = it.image; });
  setMarks(); buildList(); renderCart(); state.active = -1; setActiveUI(0, true); state.active = 0; resize(); fromScroll(); state.u = state.tu;
  if (!GL) { built = true; requestAnimationFrame(loop); return; }
  const data = loadData();
  const loaded = await Promise.all(all.map((it) => loadImg(it.image)));
  const safe = loaded.map((im) => !!im && webglSafe(im));
  if (safe.some((x) => !x)) {
    await loadScript('assets/js/flav-photos.js'); const P = window.HOKKAI_PHOTOS || {};
    const alt = await Promise.all(all.map((it, k) => (!safe[k] && P[it.image] ? loadImg(P[it.image]) : null)));
    alt.forEach((im, k) => { if (im && webglSafe(im)) { loaded[k] = im; safe[k] = true; } });
  }
  all.forEach((it, k) => { it.tex = safe[k] ? photoTexture(loaded[k]) : canvasTex(300, 200, (g, w, h) => { g.fillStyle = it.color; g.fillRect(0, 0, w, h); }); });
  progress(0.4);
  await data; progress(0.7); await tick();
  buildParlour(); setupReflection(); progress(0.85); await tick();
  resize(); fromScroll(); state.u = state.tu; updateCamera(0.016);
  draw(); section.classList.add('is-ready'); progress(1);
  built = true; requestAnimationFrame(loop);
}

/* ---------- for the page (assets/js/flavours.js): menu links like flavours.html#pistachio ---------- */
let built = false, pendingShow;
function show(fi, ti = 0, fromLoad) {
  clearTimeout(pendingShow); closeModal(); closeCart();
  goTo(fi);
  // open its details once the walk has arrived (the scroll has settled)
  let last = -1, still = 0; const t0 = performance.now();
  const wait = () => {
    const y = Math.round(window.scrollY);
    still = y === last ? still + 1 : 0; last = y;
    if ((still >= 3 && performance.now() - t0 > 400) || performance.now() - t0 > 4000) openModal(fi, ti);
    else pendingShow = setTimeout(wait, 80);
  };
  pendingShow = setTimeout(wait, fromLoad ? 300 : 120);
}
window.HKHall = { flavours: FLAVOURS, goTo, show, open: openModal, openCart,
  find(slug) { // "pistachio" or "soft-serve--twist" → [flavour, type]
    const [a, b] = slug.split('--'); const fi = FLAVOURS.findIndex((f) => f.id === a);
    if (fi < 0) return null; const ti = b ? Math.max(0, FLAVOURS[fi].types.findIndex((t) => t.id === b)) : 0; return [fi, ti]; } };
document.dispatchEvent(new CustomEvent('hk:hall'));

// build the parlour straight away, behind the site loader; the loader lifts once it is ready
const done = () => document.dispatchEvent(new CustomEvent('hk:hall-built'));
boot().then(done, (err) => { console.error(err); section.classList.add('no-gl'); done(); });
})().catch((err) => { console.error(err); document.dispatchEvent(new CustomEvent('hk:hall-built')); });
