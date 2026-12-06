/* Luma: smooth landscape layout. Wraps resizeViewport: while the layout moves the preview is scaled with a CSS transform (no relayout, no setSize); one real setSize + render when it settles. */
(function () {
  if (typeof resizeViewport !== 'function' || typeof renderer === 'undefined' || typeof THREE === 'undefined') return;
  const orig = window.resizeViewport, V2 = new THREE.Vector2();
  let tmr = 0, scaled = false, curS = 1;
  function base() { /* viewport zoom/pan from js/23 */
    try { if (typeof guidesState !== 'undefined' && (guidesState.zoom !== 1 || guidesState.panX || guidesState.panY)) return 'translate3d(' + guidesState.panX.toFixed(1) + 'px, ' + guidesState.panY.toFixed(1) + 'px, 0) scale(' + guidesState.zoom.toFixed(3) + ') '; } catch (e) {}
    return '';
  }
  function target() {
    if (!app.project || !editorScreen.classList.contains('active')) return null;
    const aspect = (app.project.ratioW || 16) / (app.project.ratioH || 9);
    const aw = viewportStage.clientWidth - 20, ah = viewportStage.clientHeight - 30;
    if (aw <= 0 || ah <= 0) return null;
    let w = aw, h = w / aspect;
    if (h > ah) { h = ah; w = h * aspect; }
    return { w: Math.max(100, Math.floor(w)), aspect: aspect };
  }
  function commit() { /* real resize; refresh text textures, render once, clear dirty flag */
    clearTimeout(tmr); tmr = 0; scaled = false;
    canvasShell.style.transform = base().trim(); canvasShell.style.willChange = '';
    orig();
    if (app.project && typeof objectMap !== 'undefined') {
      (app.project.layers || []).forEach(l => {
        if (l.type !== 'text') return;
        const g = objectMap.get(l.id);
        if (g) g.traverse(ch => { const t = ch.material && ch.material.uniforms && ch.material.uniforms.uMap && ch.material.uniforms.uMap.value; if (t) t.needsUpdate = true; });
      });
    }
    try { renderer.render(scene, app.free3DMode ? orbitCamera : mainCamera); window._kfDirty = false; } catch (e) {}
  }
  function settle() { tmr = 0; if (scaled) commit(); }
  window.resizeViewport = function () {
    const t = target();
    if (!t) return orig.apply(this, arguments);
    const cw = parseFloat(canvasShell.style.width) || 0, ch = parseFloat(canvasShell.style.height) || 0;
    renderer.getSize(V2);
    const ok = cw > 0 && ch > 0 && Math.abs(V2.x - cw) < 1.5 && Math.abs(V2.y - ch) < 1.5 && Math.abs(cw / ch - t.aspect) < 0.02;
    const s = ok ? t.w / cw : 0;
    if (!ok || s < 0.6 || s > 1.6) return commit(); /* first open, ratio change, export resize, big jump */
    const one = Math.abs(s - 1) < 0.002;
    if (one && !scaled) return;
    curS = s; canvasShell.style.transform = (base() + (one ? '' : 'scale(' + s.toFixed(4) + ')')).trim();
    canvasShell.style.willChange = one ? '' : 'transform';
    scaled = !one;
    clearTimeout(tmr);
    if (scaled) tmr = setTimeout(settle, 140);
  };
  const _az = window.applyViewportZoomTransform; /* keep our scale when js/23 rewrites the transform */
  if (typeof _az === 'function') window.applyViewportZoomTransform = function () { const r = _az.apply(this, arguments); if (scaled) canvasShell.style.transform = (base() + 'scale(' + curS.toFixed(4) + ')').trim(); return r; };
  let pumpRaf = 0, pumpEnd = 0;
  function pumpTick(now) {
    pumpRaf = 0;
    window.resizeViewport();
    if (now < pumpEnd) pumpRaf = requestAnimationFrame(pumpTick);
  }
  function pumpLayout(ms) {
    pumpEnd = Math.max(pumpEnd, performance.now() + (ms || 260));
    if (!pumpRaf) pumpRaf = requestAnimationFrame(pumpTick);
  }
  if (window.ResizeObserver) new ResizeObserver(() => window.resizeViewport()).observe(viewportStage);
  if (typeof editorScreen !== 'undefined' && editorScreen) {
    editorScreen.addEventListener('transitionrun', () => pumpLayout(260));
    new MutationObserver(ms => { if (ms.some(m => m.target === editorScreen || (m.target.matches && m.target.matches('.mv-panel,.ge-panel,.tx-panel,.sl-panel,.vc-panel,.cm-panel,.lt-panel,.sc3d-panel,.pr-panel,.fx-panel,.bl-panel,.mk-panel,.inspector-drawer,.cv-panel')))) pumpLayout(240); }).observe(editorScreen, { attributes: true, attributeFilter: ['class'], subtree: true });
  }
  window.addEventListener('pointerup', () => { if (scaled) { clearTimeout(tmr); tmr = setTimeout(settle, 60); } });
})();
