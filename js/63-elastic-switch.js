/* 63 elastic switch: press = knob stretches, release = spring bounce. Animation only, no colors/theme touched. */
(function () {
  'use strict';
  if (!Element.prototype.animate) return;
  var SEL = '.mini-switch,.mk-switch';
  var CFG = { stretch: 1.5, k: 260, d: 12, squash: 0.35, smear: 6 };
  var reduce = false;
  try { reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  var st = document.createElement('style');
  st.textContent = ':not(#_):not(#_) .mini-switch::after,:not(#_):not(#_) .mk-switch::after{transition:none}';
  document.head.appendChild(st);
  var cur = null;
  function geo(el) {
    var kb = parseFloat(getComputedStyle(el, '::after').width) || 18;
    return { kb: kb, range: Math.max(el.offsetWidth - 4 - kb, 1) };
  }
  function frame(g, p, w, pv) {
    var ww = w + Math.min(Math.abs(pv) * CFG.smear, g.kb * 0.6);
    var ratio = Math.max(ww / g.kb - 1, 0);
    var h = Math.max(g.kb * (1 - ratio * CFG.squash), g.kb * 0.45);
    var tx = p * g.range - p * (ww - g.kb);
    var ty = (g.kb - h) / 2;
    return { transform: 'translate(' + tx.toFixed(2) + 'px,' + ty.toFixed(2) + 'px)',
             width: ww.toFixed(2) + 'px', height: h.toFixed(2) + 'px', borderRadius: (h / 2).toFixed(2) + 'px' };
  }
  function press(el, wasOn) {
    var g = geo(el), p = wasOn ? 1 : 0;
    el.animate([frame(g, p, g.kb, 0), frame(g, p, g.kb * CFG.stretch, 0)],
      { duration: 140, easing: 'cubic-bezier(.2,.9,.3,1.1)', fill: 'forwards', pseudoElement: '::after' });
  }
  function release(el, fromOn, toOn, w0) {
    var g = geo(el), p = fromOn ? 1 : 0, pt = toOn ? 1 : 0, pv = 0;
    var w = w0 || g.kb * CFG.stretch, wv = 0, wt = g.kb;
    var k = CFG.k, d = CFG.d, kw = k * 1.3, dw = d * 1.1, dt = 1 / 240, frames = [], calm = 0;
    frames.push(frame(g, p, w, pv));
    for (var i = 1; i < 288; i++) {
      pv += (-k * (p - pt) - d * pv) * dt; p += pv * dt;
      wv += (-kw * (w - wt) - dw * wv) * dt; w += wv * dt;
      if (i % 4 === 0) frames.push(frame(g, p, w, pv));
      var still = Math.abs(pv) < 0.01 && Math.abs(p - pt) < 0.0005 && Math.abs(wv) < 0.5 && Math.abs(w - wt) < 0.05;
      calm = still ? calm + 1 : 0;
      if (calm > 8) break;
    }
    frames.push(frame(g, pt, g.kb, 0));
    var anim = el.animate(frames, { duration: Math.max(frames.length * (1000 / 60), 120), easing: 'linear', pseudoElement: '::after' });
    anim.onfinish = anim.oncancel = function () { try { anim.cancel(); } catch (e) {} };
  }
  function clearPress(el) {
    (document.getAnimations ? document.getAnimations() : []).forEach(function (a) {
      if (a.effect && a.effect.target === el && a.effect.pseudoElement === '::after') { try { a.cancel(); } catch (e) {} }
    });
  }
  function finish() {
    if (!cur) return;
    var c = cur; cur = null;
    var el = c.el;
    if (!el.isConnected && c.id) el = document.getElementById(c.id) || el;
    if (!el.isConnected) return;
    clearPress(el);
    release(el, c.wasOn, el.classList.contains('on'), c.w0);
  }
  document.addEventListener('pointerdown', function (e) {
    if (reduce) return;
    var el = e.target.closest && e.target.closest(SEL);
    if (!el || el.disabled) return;
    cur = { el: el, id: el.id, wasOn: el.classList.contains('on'), w0: 0 };
    try { press(el, cur.wasOn); } catch (err) { cur = null; }
  }, true);
  function up(e) {
    if (!cur) return;
    var c = cur;
    try { c.w0 = parseFloat(getComputedStyle(c.el, '::after').width) || 0; } catch (err) {}
    var r = c.el.getBoundingClientRect(), m = 26;
    var inside = e.type !== 'pointercancel' && e.clientX > r.left - m && e.clientX < r.right + m && e.clientY > r.top - m && e.clientY < r.bottom + m;
    setTimeout(function () { if (cur === c) finish(); }, inside ? 320 : 0);
  }
  document.addEventListener('pointerup', up, true);
  document.addEventListener('pointercancel', up, true);
  document.addEventListener('click', function () { if (cur) { var c = cur; setTimeout(function () { if (cur === c) finish(); }, 0); } }, false);
})();
