/* Luma press feedback: one shared helper for every tappable on Home + the project sheet (look: .kf-press in css/ui-kit.css) */
(function () {
  var SCOPE = '#homeScreen,#sheetModal';
  var SEL = 'button,[role="button"],label.kf-green-btn,.proj-card,.kf-press';
  var SLOP = 8, cur = null;
  var rm = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;

  function pick(t) {
    var el = t && t.closest ? t.closest(SEL) : null;
    if (!el || el.disabled || el.hasAttribute('data-kf-nopress')) return null;
    return (el.classList.contains('kf-press') || el.closest(SCOPE)) ? el : null;
  }
  var AC = null;
  function sndOn() { try { return localStorage.getItem('kf_tap_snd') !== '0'; } catch (e) { return true; } }
  function actx() {
    try {
      if (!AC) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; AC = new C(); }
      if (AC.state === 'suspended') { var pr = AC.resume(); if (pr && pr.catch) pr.catch(function () {}); }
    } catch (e) { return null; }
    return AC;
  }
  function tock() {
    if (!sndOn()) return;
    var a = actx(); if (!a) return;
    try {
      var t = a.currentTime, k = 1 + (Math.random() * 0.12 - 0.06);
      var o = a.createOscillator(), g = a.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(220 * k, t);
      o.frequency.exponentialRampToValueAtTime(150 * k, t + 0.06);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.08, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      o.connect(g); g.connect(a.destination);
      o.onended = function () { try { o.disconnect(); g.disconnect(); } catch (e) {} };
      o.start(t); o.stop(t + 0.1);
    } catch (e) {}
  }
  function ripple(el, e) {
    if (rm && rm.matches) return;
    if (el.querySelector(':scope > .k-rip:not([data-kf65])')) return;
    var r = el.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2, s = document.createElement('span');
    s.className = 'k-rip'; s.setAttribute('data-kf65', '');
    s.style.cssText = 'width:' + d + 'px;height:' + d + 'px;left:' + (e.clientX - r.left - d / 2) + 'px;top:' + (e.clientY - r.top - d / 2) + 'px';
    var k = el._kr || (el._kr = { n: 0, p: el.style.position, o: el.style.overflow });
    k.n++;
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.style.overflow = 'hidden';
    el.appendChild(s);
    setTimeout(function () {
      s.remove();
      if (--k.n <= 0) { el.style.position = k.p; el.style.overflow = k.o; if (el._kr === k) el._kr = null; }
    }, 700);
  }
  function haptic() {
    try {
      var H = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.Haptics;
      if (H && H.impact) { H.impact({ style: 'LIGHT' }); return; }
    } catch (e) {}
    if (navigator.vibrate) { try { navigator.vibrate(8); } catch (e) {} }
  }
  function finish(up) {
    var c = cur; if (!c) return; cur = null;
    if (c.hap) { clearTimeout(c.hap); if (up) haptic(); }
    if (up) tock();
    c.el.classList.remove('is-pressed');
    if (c.a) {
      var from = getComputedStyle(c.el).scale;
      c.el.animate([{ scale: from }, { scale: '1' }], { duration: 220, easing: 'cubic-bezier(.34,1.56,.64,1)' });
      c.a.cancel();
    }
  }
  document.addEventListener('pointerdown', function (e) {
    if (!e.isPrimary || (e.button && e.button !== 0)) return;
    if (cur) finish(false);
    var el = pick(e.target); if (!el) return;
    if (sndOn()) actx();
    if (el.classList.contains('proj-card')) ripple(el, e);
    el.classList.add('kf-press', 'is-pressed');
    var c = cur = { el: el, x: e.clientX, y: e.clientY, id: e.pointerId, a: null, hap: 0 };
    c.hap = setTimeout(function () { c.hap = 0; haptic(); }, 40);
    if (el.animate && !(rm && rm.matches)) {
      c.a = el.animate([{ scale: getComputedStyle(el).scale }, { scale: '0.96' }], { duration: 90, easing: 'ease-out', fill: 'forwards' });
    }
  }, { capture: true, passive: true });
  document.addEventListener('pointermove', function (e) {
    if (cur && e.pointerId === cur.id && Math.hypot(e.clientX - cur.x, e.clientY - cur.y) > SLOP) finish(false);
  }, { capture: true, passive: true });
  document.addEventListener('pointerup', function (e) { if (cur && e.pointerId === cur.id) finish(true); }, true);
  document.addEventListener('pointercancel', function () { finish(false); }, true);
  window.addEventListener('blur', function () { finish(false); });
  window.kfPress = { owns: function (t) { return !!pick(t); } };
})();
