/* Luma landscape editor: toggles .ls-mode on #editorScreen, saves on rotate */
(function () {
  const ed = document.getElementById('editorScreen');
  if (!ed || !window.matchMedia) return;
  const mq = window.matchMedia('(orientation: landscape)');
  const fit = () => [0, 120, 350, 700].forEach(t => setTimeout(() => {
    try { if (typeof resizeViewport === 'function') resizeViewport(); } catch (e) {}
  }, t));
  function apply() { ed.classList.toggle('ls-mode', mq.matches); }
  function onChange() {
    try { if (typeof flushSaveProjects === 'function') flushSaveProjects(); if (typeof saveProjectsNow === 'function') saveProjectsNow(); } catch (e) { console.warn(e); }
    apply(); try { if (typeof applyPreviewQuality === 'function') { applyPreviewQuality(); window._kfDirty = true; } } catch (e) {} fit();
  }
  if (mq.addEventListener) mq.addEventListener('change', onChange); else mq.addListener(onChange);
  new MutationObserver(() => fit()).observe(ed, { attributes: true, attributeFilter: ['class'] });
  apply();
})();
