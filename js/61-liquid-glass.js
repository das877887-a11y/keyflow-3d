/* Luma Liquid Glass: real refraction (Snell's law) through an SVG displacement map used as backdrop-filter.
   Works in Chromium / Android WebView. Small surfaces only. Falls back to plain blur (data-glass="flat").
   API: window.kfGlass = { PRESETS, state, apply(name), set(key,val), scan(root), tabs(el), switchEl(el), slider(el,opts), studio(el), setFlat(bool) } */
(function () {
  'use strict';
  if (window.kfGlass) return;
  const NS = 'http://www.w3.org/2000/svg', LS = 'kf.glass', root = document.documentElement;
  const PRESETS = {
    obsidian: { ior: 2.4,  thick: 40, disp: 1.0,  frost: 2,  tint: 'rgba(18,18,24,.38)',    rim: 'rgba(255,255,255,.30)', spec: 'rgba(255,255,255,.65)', shadow: 'rgba(0,0,0,.5)',        bg: '#07070b', elev: '#14141b', text: '#f4f4f8', muted: '#9a9aa8', accent: '#e0314b', on: '#fff' },
    crystal:  { ior: 1.9,  thick: 28, disp: 0.55, frost: 1,  tint: 'rgba(255,255,255,.07)', rim: 'rgba(255,255,255,.45)', spec: 'rgba(255,255,255,.8)',  shadow: 'rgba(0,0,0,.35)',       bg: '#080c14', elev: '#121a28', text: '#f2f6ff', muted: '#8fa0bd', accent: '#7cc4ff', on: '#061018' },
    hydro:    { ior: 1.33, thick: 42, disp: 0.55, frost: 0,  tint: 'rgba(70,170,255,.10)',  rim: 'rgba(160,220,255,.5)',  spec: 'rgba(200,240,255,.8)',  shadow: 'rgba(0,20,40,.45)',     bg: '#06101a', elev: '#0f2030', text: '#eaf8ff', muted: '#84a8bd', accent: '#2ec5ff', on: '#04141c' },
    burgundy: { ior: 1.65, thick: 36, disp: 0.4,  frost: 3,  tint: 'rgba(130,20,45,.26)',   rim: 'rgba(255,170,190,.4)',  spec: 'rgba(255,200,210,.7)',  shadow: 'rgba(40,0,10,.5)',      bg: '#13060a', elev: '#241017', text: '#fff0f3', muted: '#c79aa6', accent: '#ff4d6d', on: '#fff' },
    frosted:  { ior: 1.48, thick: 28, disp: 0.32, frost: 10, tint: 'rgba(255,255,255,.13)', rim: 'rgba(255,255,255,.5)',  spec: 'rgba(255,255,255,.7)',  shadow: 'rgba(0,0,0,.3)',        bg: '#120a0d', elev: '#21151a', text: '#fff', muted: '#c4a9b0', accent: '#ffffff', on: '#1a0d11' },
    daylight: { ior: 1.65, thick: 32, disp: 0.48, frost: 4,  tint: 'rgba(255,255,255,.38)', rim: 'rgba(255,255,255,.95)', spec: 'rgba(255,255,255,1)',   shadow: 'rgba(40,50,80,.2)',     bg: '#eef0f5', elev: '#ffffff', text: '#14161c', muted: '#6b7080', accent: '#ff3b5c', on: '#fff' },
    ios:      { ior: 1.72, thick: 32, disp: 0.72, frost: 3,  tint: 'rgba(255,255,255,.10)', rim: 'rgba(255,255,255,.42)', spec: 'rgba(255,255,255,.78)', shadow: 'rgba(0,0,0,.3)',        bg: '#0a0c12', elev: '#161a24', text: '#f4f6fb', muted: '#9aa3b8', accent: '#0a84ff', on: '#fff' },
    feather:  { ior: 1.2,  thick: 16, disp: 0.1,  frost: 6,  tint: 'rgba(255,255,255,.10)', rim: 'rgba(255,255,255,.3)',  spec: 'rgba(255,255,255,.5)',  shadow: 'rgba(0,0,0,.25)',       bg: '#08100d', elev: '#122019', text: '#effaf5', muted: '#8fb3a3', accent: '#34d399', on: '#04150d' }
  };
  const state = { preset: 'ios', ior: 1.72, thick: 32, disp: 0.72, frost: 3 };
  const reg = new Map(); let svg, defs, uid = 0, queued = 0;

  function ensureSvg() {
    if (svg) return; svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none';
    defs = document.createElementNS(NS, 'defs'); svg.appendChild(defs); document.body.appendChild(svg);
  }

  /* displacement map for a rounded rect: convex bezel, Snell refraction. R,G = inward direction * strength */
  function makeMap(w, h, r, bz, ior, th) {
    w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h));
    r = Math.min(r, w / 2, h / 2); bz = Math.max(1, Math.min(bz, Math.min(w, h) / 2));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'), im = x.createImageData(w, h), D = im.data, n = w * h;
    const disp = new Float32Array(n), dx = new Float32Array(n), dy = new Float32Array(n), hw = w / 2, hh = h / 2;
    let mx = 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const px = i + .5 - hw, py = j + .5 - hh, qx = Math.abs(px) - (hw - r), qy = Math.abs(py) - (hh - r);
      const ox = Math.max(qx, 0), oy = Math.max(qy, 0), ol = Math.hypot(ox, oy);
      const d = -(ol + Math.min(Math.max(qx, qy), 0) - r);
      if (d <= 0 || d >= bz) continue;
      const t = 1 - d / bz, hg = Math.sqrt(Math.max(1e-6, 1 - t * t)), slope = Math.min(6, t / hg);
      const th1 = Math.atan(slope), th2 = Math.asin(Math.min(1, Math.sin(th1) / ior));
      const m = Math.min(th * (Math.tan(th1) - Math.tan(th2)) * 0.35, bz * 1.2);
      let nx, ny;
      if (qx > 0 && qy > 0) { nx = Math.sign(px) * ox / ol; ny = Math.sign(py) * oy / ol; }
      else if (qx > qy) { nx = Math.sign(px); ny = 0; } else { nx = 0; ny = Math.sign(py); }
      const k = j * w + i; disp[k] = m; dx[k] = -nx; dy[k] = -ny; if (m > mx) mx = m;
    }
    for (let k = 0; k < n; k++) {
      const v = mx ? disp[k] / mx : 0, o = k * 4;
      D[o] = 127.5 + 127.5 * dx[k] * v; D[o + 1] = 127.5 + 127.5 * dy[k] * v; D[o + 2] = 128; D[o + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    return { url: c.toDataURL(), scale: 2 * mx, w: w, h: h };
  }

  function sync(el) {
    const r = reg.get(el); if (!r) return;
    const w = el.offsetWidth, h = el.offsetHeight; if (w < 4 || h < 4) return;
    let rad = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0; rad = Math.min(rad, w / 2, h / 2);
    const mk = [w, h, rad, state.ior, state.thick].join();
    if (r.mk !== mk) { r.mk = mk; r.map = makeMap(w, h, rad, state.thick * 0.9, state.ior, state.thick); }
    const m = r.map, s = m.scale, d = state.disp * 0.22;
    if (!r.f) { r.f = document.createElementNS(NS, 'filter'); r.f.id = r.id; r.f.setAttribute('color-interpolation-filters', 'sRGB'); r.f.setAttribute('filterUnits', 'userSpaceOnUse'); defs.appendChild(r.f); }
    r.f.setAttribute('x', 0); r.f.setAttribute('y', 0); r.f.setAttribute('width', w); r.f.setAttribute('height', h);
    const disp = (sc, res) => '<feDisplacementMap in="SourceGraphic" in2="m" scale="' + sc.toFixed(2) + '" xChannelSelector="R" yChannelSelector="G" result="' + res + '"/>';
    const keep = (inp, mat, res) => '<feColorMatrix in="' + inp + '" type="matrix" values="' + mat + '" result="' + res + '"/>';
    r.f.innerHTML = '<feImage href="' + m.url + '" x="0" y="0" width="' + w + '" height="' + h + '" preserveAspectRatio="none" result="m"/>' +
      disp(s * (1 + d), 'dr') + disp(s, 'dg') + disp(s * (1 - d), 'db') +
      keep('dr', '1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0', 'r') + keep('dg', '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0', 'g') + keep('db', '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0', 'b') +
      '<feBlend in="r" in2="g" mode="screen" result="rg"/><feBlend in="rg" in2="b" mode="screen"/>';
    el.style.setProperty('--g-filter', 'url(#' + r.id + ')');
  }
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(es => es.forEach(e => sync(e.target))) : null;
  function attach(el) {
    if (reg.has(el)) return; ensureSvg(); reg.set(el, { id: 'kfg' + (++uid) }); if (ro) ro.observe(el); sync(el);
  }
  function prune() { reg.forEach((r, el) => { if (!el.isConnected) { if (r.f) r.f.remove(); if (ro) ro.unobserve(el); reg.delete(el); } }); }
  function scan(rt) { (rt || document).querySelectorAll('.glass').forEach(attach); }
  function refresh() { if (queued) return; queued = requestAnimationFrame(() => { queued = 0; reg.forEach((r, el) => sync(el)); }); }

  function save() { try { localStorage.setItem(LS, JSON.stringify(state)); } catch (e) {} }
  function setVars(p) {
    const s = root.style;
    s.setProperty('--g-tint', p.tint); s.setProperty('--g-rim', p.rim); s.setProperty('--g-spec', p.spec); s.setProperty('--g-shadow', p.shadow);
    s.setProperty('--g-accent', p.accent); s.setProperty('--g-on', p.on); s.setProperty('--g-text', p.text); s.setProperty('--g-muted', p.muted);
    s.setProperty('--g-bg', p.bg);
    s.setProperty('--g-frost', state.frost + 'px');
  }
  function apply(name, noSave) {
    const p = PRESETS[name]; if (!p) return;
    Object.assign(state, { preset: name, ior: p.ior, thick: p.thick, disp: p.disp, frost: p.frost });
    setVars(p); root.dataset.glassPreset = name; refresh(); if (!noSave) save();
    document.dispatchEvent(new CustomEvent('kfglass', { detail: { preset: name } }));
  }
  function set(k, v) {
    state[k] = v; if (k === 'frost') root.style.setProperty('--g-frost', v + 'px'); refresh(); save();
  }
  function setFlat(f) { if (f) root.dataset.glass = 'flat'; else delete root.dataset.glass; }

  /* spring tab bar: equal-width .g-tab children + a glass bubble that stretches with speed */
  function tabs(box, o) {
    if (box._kt) return; box._kt = 1; box.classList.add('glass', 'g-tabs', 'g-pill');
    const bub = document.createElement('div'); bub.className = 'glass g-pill g-bubble'; box.prepend(bub);
    const T = () => Array.prototype.slice.call(box.querySelectorAll('.g-tab'));
    let idx = (o && o.index) || 0, x = 0, v = 0, tx = 0, down = false, raf = 0, last = 0;
    function draw() {
      const s = 1 + Math.min(Math.abs(v) / 1500, .4), p = down ? 1.12 : 1;
      bub.style.transform = 'translateX(' + x.toFixed(1) + 'px) scale(' + (p * s).toFixed(3) + ',' + (p / Math.sqrt(s)).toFixed(3) + ')';
    }
    function step(t) {
      const dt = Math.min(.032, (t - (last || t)) / 1000); last = t;
      v += (-260 * (x - tx) - 22 * v) * dt; x += v * dt; draw();
      if (!down && Math.abs(x - tx) < .2 && Math.abs(v) < 5) { x = tx; v = 0; raf = 0; last = 0; draw(); return; }
      raf = requestAnimationFrame(step);
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(step); };
    function layout() {
      const t = T()[idx]; if (!t) return;
      bub.style.width = t.offsetWidth + 'px'; bub.style.height = t.offsetHeight + 'px'; bub.style.top = t.offsetTop + 'px';
      tx = t.offsetLeft - 4; if (!raf) x = tx; draw();
    }
    function mark() { T().forEach((t, i) => t.classList.toggle('on', i === idx)); }
    function select(i, quiet) { idx = Math.max(0, Math.min(T().length - 1, i)); mark(); const t = T()[idx]; tx = t.offsetLeft - 4; kick(); if (!quiet) box.dispatchEvent(new CustomEvent('gtab', { detail: { index: idx, el: t } })); }
    function moveTo(e) {
      const ts = T(), rc = box.getBoundingClientRect(), bw = bub.offsetWidth;
      tx = Math.max(ts[0].offsetLeft - 4, Math.min(ts[ts.length - 1].offsetLeft - 4, e.clientX - rc.left - bw / 2 - 4)); kick();
    }
    box.addEventListener('pointerdown', e => { down = true; try { box.setPointerCapture(e.pointerId); } catch (_) {} moveTo(e); });
    box.addEventListener('pointermove', e => { if (down) moveTo(e); });
    const up = () => { if (!down) return; down = false; let b = 0, bd = 1e9; T().forEach((t, i) => { const dd = Math.abs(t.offsetLeft - 4 - tx); if (dd < bd) { bd = dd; b = i; } }); select(b); };
    box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
    if (ro) ro.observe(box); window.addEventListener('resize', layout);
    mark(); layout(); setTimeout(layout, 60); box.select = select;
  }

  function switchEl(el) {
    if (el._ks) return; el._ks = 1; el.classList.add('g-switch'); el.setAttribute('role', 'switch');
    const th = document.createElement('i'); th.className = 'g-thumb glass g-pill'; el.appendChild(th);
    el.setAttribute('aria-checked', el.classList.contains('on'));
    el.addEventListener('click', () => { const on = el.classList.toggle('on'); el.setAttribute('aria-checked', on); el.dispatchEvent(new CustomEvent('gchange', { detail: { on: on } })); });
  }

  function slider(el, o) {
    if (el._ksl) return; el._ksl = 1; o = o || {}; el.classList.add('g-slider');
    const D = el.dataset, min = +(o.min != null ? o.min : D.min || 0), max = +(o.max != null ? o.max : D.max || 100), step = +(o.step || D.step || 1);
    let val = +(o.value != null ? o.value : D.value != null ? D.value : min);
    el.innerHTML = '<div class="g-track"><i class="g-fill"></i></div><b class="g-thumb glass g-pill"></b>';
    const fill = el.querySelector('.g-fill'), th = el.querySelector('.g-thumb');
    function show() { const p = (val - min) / (max - min); fill.style.width = (p * 100) + '%'; th.style.left = (p * 100) + '%'; }
    function fromEvt(e) {
      const rc = el.getBoundingClientRect(), p = Math.max(0, Math.min(1, (e.clientX - rc.left) / rc.width));
      let nv = min + p * (max - min); nv = Math.round(nv / step) * step; nv = +nv.toFixed(4); if (nv === val) return; val = nv; show();
      el.dispatchEvent(new CustomEvent('ginput', { detail: { value: val } })); if (o.onInput) o.onInput(val);
    }
    let d = false;
    el.addEventListener('pointerdown', e => { d = true; el.classList.add('drag'); try { el.setPointerCapture(e.pointerId); } catch (_) {} fromEvt(e); });
    el.addEventListener('pointermove', e => { if (d) fromEvt(e); });
    const end = () => { d = false; el.classList.remove('drag'); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    el.setValue = v => { val = v; show(); }; el.getValue = () => val; show();
  }

  /* ready-made Glass Studio panel: presets + dials. Mount it in a sheet: kfGlass.studio(containerEl) */
  function studio(box) {
    box.classList.add('glass', 'g-card');
    const rows = [['ior', 'Refractive index', 1, 2.4, .01, 2], ['thick', 'Glass thickness', 6, 60, 1, 0], ['disp', 'Chromatic dispersion', 0, 1, .01, 2], ['frost', 'Frost (blur)', 0, 14, .5, 1]];
    box.innerHTML = '<div class="g-chips"></div>' + rows.map(r => '<div class="g-row"><span>' + r[1] + '</span><span data-v="' + r[0] + '"></span></div><div class="g-slider" data-k="' + r[0] + '"></div>').join('');
    const chips = box.querySelector('.g-chips');
    Object.keys(PRESETS).forEach(n => { const b = document.createElement('button'); b.className = 'g-chip glass g-pill'; b.textContent = n; b.onclick = () => { apply(n); sync2(); }; chips.appendChild(b); });
    function sync2() {
      chips.querySelectorAll('.g-chip').forEach(b => b.classList.toggle('on', b.textContent === state.preset));
      rows.forEach(r => { box.querySelector('[data-v=' + r[0] + ']').textContent = (+state[r[0]]).toFixed(r[5]); const s = box.querySelector('[data-k=' + r[0] + ']'); if (s.setValue) s.setValue(state[r[0]]); });
    }
    rows.forEach(r => { const s = box.querySelector('[data-k=' + r[0] + ']'); slider(s, { min: r[2], max: r[3], step: r[4], value: state[r[0]], onInput: v => { set(r[0], v); box.querySelector('[data-v=' + r[0] + ']').textContent = v.toFixed(r[5]); } }); });
    document.addEventListener('kfglass', sync2); sync2(); scan(box);
  }

  /* if frames are slow right after load, drop to the flat blur fallback */
  function guard() {
    let n = 0, t0 = 0, sum = 0;
    (function f(t) { if (t0) { sum += t - t0; n++; } t0 = t; if (n < 90) return requestAnimationFrame(f); if (sum / n > 30) setFlat(true); })(performance.now());
  }

  function init() {
    try { const s = JSON.parse(localStorage.getItem(LS) || 'null'); if (s && PRESETS[s.preset]) { apply(s.preset, true); ['ior', 'thick', 'disp', 'frost'].forEach(k => { if (typeof s[k] === 'number') state[k] = s[k]; }); root.style.setProperty('--g-frost', state.frost + 'px'); } else apply(state.preset, true); } catch (e) { apply(state.preset, true); }
    ensureSvg(); scan();
    document.querySelectorAll('.g-tabs').forEach(b => tabs(b)); document.querySelectorAll('.g-switch').forEach(switchEl); document.querySelectorAll('.g-slider').forEach(s => slider(s));
    new MutationObserver(() => { requestAnimationFrame(() => { prune(); scan(); }); }).observe(document.body, { childList: true, subtree: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
    guard();
  }
  window.kfGlass = { PRESETS: PRESETS, state: state, apply: apply, set: set, scan: scan, tabs: tabs, switchEl: switchEl, slider: slider, studio: studio, setFlat: setFlat, refresh: refresh };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
