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
