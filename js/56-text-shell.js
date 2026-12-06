/* Luma Text panel: slides the mint tab indicator (panel re-renders on every tab tap, so we replay from the old spot) */
(function () {
  const host = document.getElementById('editorScreen') || document.body;
  if (!host) return;
  const BAR_SEL = '.tx-tabs,.mv-tabs,.mk-tabs,.vc-tabs,.sc3d-tabs,.ge-tabs';
  const TAB_SEL = '.tx-tab.active,.mv-tab.active,.mk-tab.active,.vc-tab.active,.sc3d-tab.active,.ge-tab.active';
  const PANEL_SEL = '.tx-panel,.mv-panel,.mk-panel,.vc-panel,.sc3d-panel,.ge-panel';
  const mem = new Map();
  const seen = new WeakSet();
  let raf = 0;

  function keyFor(bar) {
    const p = bar.closest(PANEL_SEL);
    if (!p) return bar.className;
    return (p.id || p.className.split(' ')[0]) + (p.dataset && p.dataset.mode ? ':' + p.dataset.mode : '');
  }

  function placeBar(bar, animate) {
    if (!bar || !bar.isConnected) return;
    const on = bar.querySelector(TAB_SEL);
    if (!on) { bar.style.setProperty('--pill-op', '0'); return; }
    const bw = bar.clientWidth;
    const x = on.offsetLeft;
    const w = on.offsetWidth;
    if (bw < 24 || w < 12) return;

    const key = keyFor(bar);
    const prev = mem.get(key);
    const cur = { x, w, bw };
    const shouldSlide = animate && prev && Math.abs(prev.bw - bw) < 2 &&
      (Math.abs(prev.x - x) > 0.5 || Math.abs(prev.w - w) > 0.5);

    bar.classList.add('kf-pill-ready');
    if (shouldSlide) {
      bar.classList.add('kf-pill-snap');
      bar.style.setProperty('--x', prev.x + 'px');
      bar.style.setProperty('--w', prev.w + 'px');
      bar.style.setProperty('--pill-op', '1');
      void bar.offsetWidth;
      bar.classList.remove('kf-pill-snap');
      bar.style.setProperty('--x', x + 'px');
      bar.style.setProperty('--w', w + 'px');
    } else {
      bar.classList.add('kf-pill-snap');
      bar.style.setProperty('--x', x + 'px');
      bar.style.setProperty('--w', w + 'px');
      bar.style.setProperty('--pill-op', '1');
      void bar.offsetWidth;
      bar.classList.remove('kf-pill-snap');
    }
    mem.set(key, cur);
  }

  const ro = window.ResizeObserver ? new ResizeObserver(entries => {
    entries.forEach(e => placeBar(e.target, false));
  }) : null;

  function scan(animate) {
    host.querySelectorAll(BAR_SEL).forEach(bar => {
      if (ro && !seen.has(bar)) { seen.add(bar); ro.observe(bar); }
      placeBar(bar, animate);
    });
  }

  function queue(animate) {
    if (raf) return;
    raf = requestAnimationFrame(() => { raf = 0; scan(animate); });
  }

  new MutationObserver(() => queue(true)).observe(host, {
    childList: true, subtree: true, attributes: true, attributeFilter: ['class']
  });
  host.addEventListener('transitionend', () => scan(false), true);
  host.addEventListener('animationend', () => scan(false), true);
  window.addEventListener('resize', () => scan(false));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => scan(false));
  scan(false);
})();
