/* 43 - app lifecycle: WebGL context loss, pause when hidden, debounced save */
(function () {
  'use strict';
  const toast = m => { if (typeof showToast === 'function') showToast(m); };

  /* 1) WebGL context lost / restored (main viewport + 3D studio) */
  function guardCanvas(cv, name) {
    if (!cv || cv._kfGuard) return;
    cv._kfGuard = true;
    cv.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      toast('Graphics paused - restoring...');
    }, false);
    cv.addEventListener('webglcontextrestored', () => {
      try { if (typeof evaluateAll === 'function') evaluateAll(); } catch (err) { console.warn(err); }
      try { if (name === 'main') renderer.render(scene, app.free3DMode ? orbitCamera : mainCamera); } catch (err) { console.warn(err); }
      toast('Graphics restored');
    }, false);
  }
  try { guardCanvas(renderer.domElement, 'main'); } catch (e) {}
  window.kfGuardCanvas = guardCanvas;

  /* 3) pause plain playback + flush save when app goes to background */
  function onHide() {
    flushSaveProjects();
    try {
      const ex = document.getElementById('exportScreen');
      const busy = (ex && ex.classList.contains('open')) ||
        (window.kfPR && (kfPR.state === 'rendering' || kfPR.state === 'finishing'));
      if (app.playing && !busy && typeof playPauseBtn !== 'undefined') playPauseBtn.onclick();
      else if (!busy && typeof stopAllMediaPlayback === 'function') stopAllMediaPlayback();
    } catch (e) { console.warn(e); }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) onHide(); });
  window.addEventListener('pagehide', onHide);
})();
