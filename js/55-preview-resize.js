/* Luma: drag the green line (.mid-handle) to resize preview vs timeline. Pointer events + capture. */
(function () {
  const ed = document.getElementById('editorScreen');
  const stage = document.getElementById('viewportStage');
  const h = ed && ed.querySelector('.mid-handle');
  const tl = ed && ed.querySelector('.timeline-area');
  if (!ed || !stage || !h || !tl) return;
  const mq = window.matchMedia ? window.matchMedia('(orientation: landscape)') : null;
  const orient = () => (mq && mq.matches ? 'landscape' : 'portrait');
  const KEY = o => 'kf.previewRatio.' + o;
  const MIN = 0.25, MAX = 0.75, TL_MIN = 96, PX_MIN = 136; /* 136px keeps the letterboxed frame >= 100px tall */
  let drag = null, raf = 0, rfr = 0;

  function load(o) { try { const v = parseFloat(localStorage.getItem(KEY(o))); return v > 0 ? v : null; } catch (e) { return null; } }
  function save(o, v) { try { localStorage.setItem(KEY(o), v.toFixed(4)); } catch (e) {} }
  function others() { /* px used by everything except preview + timeline (measured on the default layout) */
    const had = ed.classList.contains('kf-ph');
    if (had) ed.classList.remove('kf-ph');
    const o = ed.clientHeight - stage.getBoundingClientRect().height - tl.getBoundingClientRect().height;
    if (had) ed.classList.add('kf-ph');
    mo.takeRecords();
    return o;
  }
  function clampPx(px, H, oth) {
    const lo = Math.max(H * MIN, PX_MIN);
    const d3 = ed.classList.contains('ls-3d'); /* 3D panel: preview may use the full height above the strip */
    const max = Math.max(lo, Math.min(d3 ? H : H * MAX, H - oth - (d3 ? 64 : TL_MIN)));
    return Math.round(Math.max(lo, Math.min(max, px)));
  }
  function fitCanvas() {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      try {
        if (typeof resizeViewport === 'function') resizeViewport();
        window._kfDirty = true;
      } catch (e) {}
    });
  }
  function apply(px) {
    if (ed.classList.contains('ls-3d')) { ed.style.setProperty('--p3d-h', px + 'px'); ed.style.setProperty('--p3d-tl', 'minmax(64px,1fr)'); fitCanvas(); return; } /* 3D: never touch --preview-h */
    ed.style.setProperty('--preview-h', px + 'px');
    if (!ed.classList.contains('kf-ph')) { ed.classList.add('kf-ph'); mo.takeRecords(); }
    fitCanvas();
  }
  function refresh() {
    rfr = 0;
    if (drag || !ed.classList.contains('active') || !ed.clientHeight || ed.classList.contains('ls-3d')) return;
    const r = load(orient());
    if (r == null) { if (ed.classList.contains('kf-ph')) { ed.classList.remove('kf-ph'); ed.style.removeProperty('--preview-h'); mo.takeRecords(); fitCanvas(); } return; }
    const H = ed.clientHeight;
    apply(clampPx(r * H, H, others()));
  }
  const queue = () => { if (!rfr) rfr = requestAnimationFrame(refresh); };
  const sig = (s, ign) => String(s || '').split(/\s+/).filter(c => c && c !== ign).sort().join(' ');
  const mo = new MutationObserver(ms => { const ign = mq && mq.matches ? 'panel-open' : ''; if (ms.some(m => sig(m.oldValue, ign) !== sig(m.target.className, ign))) queue(); });
  mo.observe(ed, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });
  window.addEventListener('resize', queue);
  if (mq) { if (mq.addEventListener) mq.addEventListener('change', queue); else mq.addListener(queue); }

  h.style.touchAction = 'none';
  h.addEventListener('pointerdown', e => {
    if (drag) end(); /* heal a stuck drag */
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    drag = { id: e.pointerId, y: e.clientY, start: stage.getBoundingClientRect().height, H: ed.clientHeight, oth: others(), o: orient(), last: null };
    try { h.setPointerCapture(e.pointerId); } catch (err) {}
    h.classList.add('is-dragging');
    window._kfPanelDrag = (window._kfPanelDrag || 0) + 1;
  });
  h.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    e.preventDefault();
    drag.last = clampPx(drag.start + (e.clientY - drag.y), drag.H, drag.oth);
    apply(drag.last);
  }, { passive: false });
  function end(e) {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    const d = drag; drag = null;
    h.classList.remove('is-dragging');
    window._kfPanelDrag = Math.max(0, (window._kfPanelDrag || 1) - 1);
    window._kfDirty = true;
    try { h.releasePointerCapture(d.id); } catch (err) {}
    if (d.last != null && !ed.classList.contains('ls-3d')) save(d.o, d.last / d.H);
  }
  h.addEventListener('pointerup', end);
  h.addEventListener('pointercancel', end);
  window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end); window.addEventListener('blur', () => end());
  h.addEventListener('lostpointercapture', end);
  h.addEventListener('contextmenu', e => e.preventDefault());
  queue();
})();
