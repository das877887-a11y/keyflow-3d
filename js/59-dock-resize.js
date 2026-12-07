/* Luma docking: ONE shared resize path for the left panel (3D view) and the right panel (Move, Text, ...). Handles live on <body> and use their own listeners, so re-rendering, collapsing or switching a panel never kills them. Preview refit goes through js/58 (rAF + transform). */
(function () {
  const ed = document.getElementById('editorScreen');
  if (!ed) return;
  const mq = window.matchMedia ? window.matchMedia('(orientation: landscape)') : null;
  const RIGHT = ':is(.mv-panel,.ge-panel,.tx-panel,.sl-panel,.vc-panel,.cm-panel,.lt-panel,.sc3d-panel,.pr-panel,.fx-panel,.bl-panel,.mk-panel,.inspector-drawer).open';
  const SIDES = {
    l: { cls: 'dk-l', v: '--dock-l', min: 180, key: 'kf.dock.l', finders: [() => ed.classList.contains('ls-3d') ? ed.querySelector(':scope > .cv-panel') : null] },
    r: { cls: 'dk-r', v: '--dock-r', min: 240, key: 'kf.dock.r', finders: [() => ed.querySelector(RIGHT)] }
  };
  const find = k => { for (const f of SIDES[k].finders) { try { const el = f(); if (el) return el; } catch (e) {} } return null; };
  const hs = {};
  let drag = null, raf = 0, until = 0, placed = false, lastTap = { k: '', t: 0 };

  function setW(k, px) { ed.style.setProperty(SIDES[k].v, Math.round(px) + 'px'); ed.classList.add(SIDES[k].cls); }
  function reset(k) { ed.style.removeProperty(SIDES[k].v); ed.classList.remove(SIDES[k].cls); try { localStorage.removeItem(SIDES[k].key); } catch (e) {} kick(); }
  function maxFor(k) {
    const o = find(k === 'l' ? 'r' : 'l'), ow = o ? o.getBoundingClientRect().width : 0;
    return Math.max(SIDES[k].min, Math.min(ed.clientWidth * 0.6, ed.clientWidth - 84 - ow - 120 - 40)); /* rail + other panel + min preview + gaps */
  }
  function place() {
    const on = ed.classList.contains('active') && ed.classList.contains('ls-mode') && (!mq || mq.matches);
    ['l', 'r'].forEach(k => {
      const el = on ? find(k) : null, h = hs[k], r = el && el.getBoundingClientRect();
      if (!r || r.width < 20 || r.height < 20) { h.style.display = 'none'; return; }
      h.style.display = 'block';
      h.style.left = Math.round((k === 'l' ? r.right + 5 : r.left - 5) - 11) + 'px';
      h.style.top = Math.round(r.top) + 'px'; h.style.height = Math.round(r.height) + 'px';
    });
  }
  function frame(now) {
    raf = 0;
    if (drag) {
      if (drag.x != null) {
        const dx = drag.x - drag.x0;
        const w = Math.max(SIDES[drag.k].min, Math.min(drag.max, drag.w0 + (drag.k === 'l' ? dx : -dx)));
        setW(drag.k, w);
        hs[drag.k].style.left = Math.round(drag.hLeft0 + (drag.k === 'l' ? (w - drag.w0) : (drag.w0 - w))) + 'px';
      }
    } else if (!placed || now >= until - 20) { placed = true; place(); }
    if (drag || now < until) raf = requestAnimationFrame(frame);
  }
  function kick() { until = performance.now() + 360; placed = false; if (!raf) raf = requestAnimationFrame(frame); } /* 360ms covers the 220ms grid transition */

  function end() { /* idempotent: safe to call from every release path */
    if (!drag) return;
    const d = drag; drag = null;
    ed.classList.remove('dk-drag'); hs[d.k].classList.remove('on'); window._kfPanelDrag = Math.max(0, (window._kfPanelDrag || 1) - 1); window._kfDirty = true;
    try { hs[d.k].releasePointerCapture(d.id); } catch (e) {}
    const w = parseFloat(ed.style.getPropertyValue(SIDES[d.k].v));
    if (w > 0) { try { localStorage.setItem(SIDES[d.k].key, String(Math.round(w))); } catch (e) {} }
    kick();
  }

  ['l', 'r'].forEach(k => {
    const h = document.createElement('div');
    h.className = 'dk-handle'; h.dataset.side = k; hs[k] = h;
    document.body.appendChild(h);
    h.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      end(); /* heal any stale drag */
      const el = find(k); if (!el) return;
      const now = performance.now();
      if (lastTap.k === k && now - lastTap.t < 320) { lastTap.t = 0; reset(k); return; } /* double tap = default width */
      lastTap = { k: k, t: now };
      const r0 = el.getBoundingClientRect();
      drag = { k: k, id: e.pointerId, x0: e.clientX, x: null, w0: r0.width, max: Math.max(maxFor(k), r0.width), hLeft0: parseFloat(h.style.left) || 0 };
      try { h.setPointerCapture(e.pointerId); } catch (err) {}
      window._kfPanelDrag = (window._kfPanelDrag || 0) + 1;
      h.classList.add('on'); ed.classList.add('dk-drag'); kick();
    });
    h.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      e.preventDefault();
      if (e.pointerType === 'mouse' && !e.buttons) { end(); return; }
      drag.x = e.clientX; /* applied once per frame in frame() */
    }, { passive: false });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => h.addEventListener(t, end));
    h.addEventListener('contextmenu', e => e.preventDefault());
  });
  ['pointerup', 'pointercancel', 'blur'].forEach(t => window.addEventListener(t, end));
  document.addEventListener('visibilitychange', () => { if (document.hidden) end(); });

  /* restore saved widths */
  ['l', 'r'].forEach(k => { try { const w = parseFloat(localStorage.getItem(SIDES[k].key)); if (w >= SIDES[k].min) setW(k, w); } catch (e) {} });

  /* keep handles glued to the panels through open / collapse / switch / rotate */
  const PANEL_SEL = '.mv-panel,.ge-panel,.tx-panel,.sl-panel,.vc-panel,.cm-panel,.lt-panel,.sc3d-panel,.pr-panel,.fx-panel,.bl-panel,.mk-panel,.inspector-drawer,.cv-panel';
  new MutationObserver(ms => { if (ms.some(m => m.target === ed || (m.target.matches && m.target.matches(PANEL_SEL)))) kick(); }).observe(ed, { attributes: true, attributeFilter: ['class'], subtree: true });
  if (window.ResizeObserver) new ResizeObserver(kick).observe(ed);
  window.addEventListener('resize', kick);
  ed.addEventListener('transitionend', e => { if (e.target === ed) kick(); });
  if (mq) { if (mq.addEventListener) mq.addEventListener('change', kick); else mq.addListener(kick); }

  /* any panel can become a host: kfDock.register('l' | 'r', () => element or null) */
  window.kfDock = { register(k, fn) { if (SIDES[k] && typeof fn === 'function') { SIDES[k].finders.unshift(fn); kick(); } }, reset, place: kick };
  kick();
})();
