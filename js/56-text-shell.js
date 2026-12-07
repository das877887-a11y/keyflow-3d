/* Luma shared panel tab bar: auto 1-row / 2-row wrap + 4-axis sliding mint pill (Text, Move, Speed, Volume, Mask, Vector, 3D Scene, Graph) */
(function () {
  const host = document.getElementById('editorScreen') || document.body;
  if (!host) return;
  const BAR_SEL = '.tx-tabs,.mv-tabs,.mk-tabs,.vc-tabs,.sc3d-tabs,.ge-tabs';
  const TAB_ALL = '.tx-tab,.mv-tab,.mk-tab,.vc-tab,.sc3d-tab,.ge-tab';
  const TAB_ON = '.tx-tab.active,.mv-tab.active,.mk-tab.active,.vc-tab.active,.sc3d-tab.active,.ge-tab.active';
  const PANEL_SEL = '.tx-panel,.mv-panel,.mk-panel,.vc-panel,.sc3d-panel,.ge-panel,.sl-panel,.cm-panel,.lt-panel,.pr-panel,.fx-panel,.bl-panel,.cv-panel,.inspector-drawer';
  const BODY_SEL = '.tx-main,.tx-body,.tx-fl-body,.tx-fp-main,.tx-ap-main,.mv-main,.mv-body,.sl-main,.sl-body,.vc-main,.vc-body,.cm-main,.cm-body,.lt-main,.lt-body,.sc3d-main,.sc3d-body,.pr-main,.pr-body,.fx-main,.fx-body,.bl-main,.bl-body,.mk-body,.mk-pad-wrap,.mk-feather-wrap,.ps-tab-body,.s3d-body,.cv-body,.p3d-body';
  const seenPanels = new WeakSet();
  let dialRaf = 0;
  function resetScroll(root) {
    if (!root) return;
    if (root.scrollLeft) root.scrollLeft = 0;
    root.querySelectorAll(BODY_SEL).forEach(el => { if (el.scrollLeft) el.scrollLeft = 0; });
  }
  function refreshDials() {
    if (dialRaf) return;
    dialRaf = requestAnimationFrame(() => {
      dialRaf = 0;
      ['refreshMovePanel', 'refreshSpeedPanel', 'refreshAudioPanel', 'refreshFlowDials', 'refreshRangeDials', 'refreshBlendingPanel'].forEach(fn => {
        try { if (typeof window[fn] === 'function') window[fn](); } catch (e) {}
      });
    });
  }
  const panelRo = window.ResizeObserver ? new ResizeObserver(entries => {
    entries.forEach(e => resetScroll(e.target));
    refreshDials();
  }) : null;
  const mem = new Map();
  const seen = new WeakSet();
  const range = document.createRange();
  let raf = 0;

  function keyFor(bar) {
    const p = bar.closest(PANEL_SEL);
    if (!p) return bar.className;
    return (p.id || p.className.split(' ')[0]) + (p.dataset && p.dataset.mode ? ':' + p.dataset.mode : '');
  }

  function naturalWidth(tab) {
    let w = 0;
    try {
      range.selectNodeContents(tab);
      w = range.getBoundingClientRect().width;
    } catch (e) {}
    if (!w) w = tab.scrollWidth;
    return Math.ceil(w) + 22;
  }

  function placePill(bar, animate) {
    if (!bar || !bar.isConnected) return;
    const on = bar.querySelector(TAB_ON);
    if (!on) { bar.style.setProperty('--pill-op', '0'); return; }
    const bw = bar.clientWidth;
    const x = on.offsetLeft, y = on.offsetTop, w = on.offsetWidth, h = on.offsetHeight;
    if (bw < 24 || w < 12 || h < 12) return;

    const key = keyFor(bar);
    const prev = mem.get(key);
    const twoRow = bar.classList.contains('kf-tabs-2row');
    const cur = { x, y, w, h, bw, twoRow };
    const moved = prev && (Math.abs(prev.x - x) > 0.5 || Math.abs(prev.y - y) > 0.5 || Math.abs(prev.w - w) > 0.5 || Math.abs(prev.h - h) > 0.5);
    const shouldSlide = animate && moved && Math.abs(prev.bw - bw) < 2;

    bar.classList.add('kf-pill-ready');
    if (shouldSlide) {
      bar.classList.add('kf-pill-snap');
      bar.style.setProperty('--x', prev.x + 'px');
      bar.style.setProperty('--y', prev.y + 'px');
      bar.style.setProperty('--w', prev.w + 'px');
      bar.style.setProperty('--h', prev.h + 'px');
      bar.style.setProperty('--pill-op', '1');
      void bar.offsetWidth;
      bar.classList.remove('kf-pill-snap');
      bar.style.setProperty('--x', x + 'px');
      bar.style.setProperty('--y', y + 'px');
      bar.style.setProperty('--w', w + 'px');
      bar.style.setProperty('--h', h + 'px');
    } else {
      bar.classList.add('kf-pill-snap');
      bar.style.setProperty('--x', x + 'px');
      bar.style.setProperty('--y', y + 'px');
      bar.style.setProperty('--w', w + 'px');
      bar.style.setProperty('--h', h + 'px');
      bar.style.setProperty('--pill-op', '1');
      void bar.offsetWidth;
      bar.classList.remove('kf-pill-snap');
    }
    mem.set(key, cur);
    if (window.kfTabSpring) kfTabSpring.move(bar, cur, shouldSlide ? prev : null);
  }

  function setMode(bar, twoRow, cols, animateHeight) {
    const was = bar.classList.contains('kf-tabs-2row');
    const nextCols = String(cols);
    if (was === twoRow && (!twoRow || bar.style.getPropertyValue('--tab-cols') === nextCols)) return false;

    if (bar._cancelAnim) bar._cancelAnim();
    const oldH = animateHeight ? bar.getBoundingClientRect().height : 0;

    bar.classList.remove('kf-tabs-anim');
    bar.style.height = '';
    bar.classList.toggle('kf-tabs-2row', twoRow);
    if (twoRow) bar.style.setProperty('--tab-cols', nextCols);
    else bar.style.removeProperty('--tab-cols');

    if (animateHeight && oldH > 0) {
      const newH = bar.getBoundingClientRect().height;
      if (newH > 0 && Math.abs(newH - oldH) > 1) {
        bar.style.height = oldH + 'px';
        void bar.offsetHeight;
        bar.classList.add('kf-tabs-anim');
        bar.style.height = newH + 'px';
        const onEnd = e => { if (e.target === bar && e.propertyName === 'height') finish(); };
        const finish = () => {
          clearTimeout(t);
          bar.removeEventListener('transitionend', onEnd);
          bar._cancelAnim = null;
          bar.classList.remove('kf-tabs-anim');
          bar.style.height = '';
          placePill(bar, false);
        };
        bar._cancelAnim = finish;
        bar.addEventListener('transitionend', onEnd);
        const t = setTimeout(finish, 240);
      }
    }
    return true;
  }

  function updateBar(bar, animatePill, animateHeight) {
    if (!bar || !bar.isConnected) return;
    const bw = bar.clientWidth;
    if (bw < 24) return;
    const tabs = Array.from(bar.querySelectorAll(TAB_ALL));
    if (!tabs.length) return;

    const doneBtn = bar.querySelector('.mk-done-btn');
    const extraW = doneBtn ? (doneBtn.offsetWidth || 34) + 6 : 0;
    const totalW = tabs.reduce((sum, t) => sum + naturalWidth(t), 0) + Math.max(0, tabs.length - 1) * 2 + 8 + extraW;
    const isTwo = bar.classList.contains('kf-tabs-2row');
    const wantTwo = tabs.length >= 2 && totalW > (isTwo ? bw - 8 : bw);
    const cols = tabs.length === 2 ? 1 : 2;

    const changed = setMode(bar, wantTwo, cols, animateHeight);
    placePill(bar, animatePill || changed);
    mo.takeRecords();
  }

  const ro = window.ResizeObserver ? new ResizeObserver(entries => {
    entries.forEach(e => updateBar(e.target, false, true));
  }) : null;

  function scan(animatePill, animateHeight) {
    host.querySelectorAll(PANEL_SEL).forEach(p => {
      if (panelRo && !seenPanels.has(p)) { seenPanels.add(p); panelRo.observe(p); }
      if (p.classList.contains('open')) resetScroll(p);
    });
    host.querySelectorAll(BAR_SEL).forEach(bar => {
      const isNew = !seen.has(bar);
      if (isNew) {
        seen.add(bar);
        if (ro) ro.observe(bar);
      }
      updateBar(bar, animatePill, !isNew && animateHeight);
    });
  }

  function queue(animatePill, animateHeight) {
    if (raf) return;
    raf = requestAnimationFrame(() => { raf = 0; scan(animatePill, animateHeight); });
  }

  const mo = new MutationObserver(() => queue(true, false));
  mo.observe(host, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });

  host.addEventListener('transitionend', e => {
    if (e.target && e.target.matches && e.target.matches(PANEL_SEL)) scan(false, true);
  }, true);
  host.addEventListener('animationend', () => scan(false, true), true);
  window.addEventListener('resize', () => scan(false, true));
  window.addEventListener('orientationchange', () => setTimeout(() => scan(false, true), 120));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => scan(false, true));
  scan(false, false);
})();
