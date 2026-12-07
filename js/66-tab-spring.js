/* Luma spring tab pill: Liquid Glass dock feel for the sliding mint pill of the js/56 tab bars.
   js/56 writes the target into --x/--y/--w/--h and calls kfTabSpring.move(); this file moves the pill with a spring
   (stiffness 340, damping 26) and squashes/stretches it with speed. Reduced motion keeps the plain CSS slide. */
(function () {
  var K = 340, C = 26, S = new WeakMap(), live = new Set(), raf = 0, last = 0;
  var rm = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  var VARS = ['--px', '--py', '--pw', '--ph', '--sx', '--sy'];

  function paint(bar, s, sx, sy) {
    var st = bar.style;
    st.setProperty('--px', s.p.x.toFixed(2) + 'px');
    st.setProperty('--py', s.p.y.toFixed(2) + 'px');
    st.setProperty('--pw', Math.max(8, s.p.w).toFixed(2) + 'px');
    st.setProperty('--ph', Math.max(8, s.p.h).toFixed(2) + 'px');
    st.setProperty('--sx', (sx || 1).toFixed(3));
    st.setProperty('--sy', (sy || 1).toFixed(3));
  }
  function done(bar) {
    S.delete(bar); live.delete(bar);
    bar.classList.add('kf-pill-snap');
    bar.classList.remove('kf-spring');
    VARS.forEach(function (k) { bar.style.removeProperty(k); });
    void bar.offsetWidth;
    bar.classList.remove('kf-pill-snap');
  }
  function step(t) {
    var dt = Math.min(0.032, (t - (last || t)) / 1000); last = t;
    live.forEach(function (bar) {
      var s = S.get(bar);
      if (!s || !bar.isConnected) { S.delete(bar); live.delete(bar); return; }
      var rest = true;
      ['x', 'y', 'w', 'h'].forEach(function (k) {
        var v = s.v[k] + ((s.t[k] - s.p[k]) * K - s.v[k] * C) * dt;
        s.v[k] = v; s.p[k] += v * dt;
        if (Math.abs(s.t[k] - s.p[k]) > 0.08 || Math.abs(v) > 0.35) rest = false;
      });
      if (rest) { done(bar); return; }
      var gx = Math.min(Math.abs(s.v.x) * 0.00038, 0.28), gy = Math.min(Math.abs(s.v.y) * 0.00038, 0.28);
      paint(bar, s, (1 + gx) / Math.sqrt(1 + gy), (1 + gy) / Math.sqrt(1 + gx));
    });
    if (live.size) raf = requestAnimationFrame(step); else { raf = 0; last = 0; }
  }
  function move(bar, cur, prev) {
    if (rm && rm.matches) return;
    var s = S.get(bar);
    if (!prev) { if (s) done(bar); return; }
    if (!s) {
      s = { p: { x: prev.x, y: prev.y, w: prev.w, h: prev.h }, v: { x: 0, y: 0, w: 0, h: 0 }, t: null };
      S.set(bar, s);
    }
    s.t = { x: cur.x, y: cur.y, w: cur.w, h: cur.h };
    paint(bar, s, 1, 1);
    bar.classList.add('kf-spring');
    live.add(bar);
    if (!raf) { last = 0; raf = requestAnimationFrame(step); }
  }
  window.kfTabSpring = { move: move };
})();
