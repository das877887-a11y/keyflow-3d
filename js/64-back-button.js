/* 64 back button: Back closes the top panel, then returns to Home. Photo Studio keeps its own handler. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), open = el => !!el && el.classList.contains('open');
  const guard = () => { try { history.pushState({ kf: 1 }, ''); } catch (e) {} };
  function back() {
    if (open($('w3dEnvSheet'))) { if (window.kfW3DEnv) kfW3DEnv.closeImportSheet(); return true; }
    if (open($('packsScreen'))) { if (window.kfPacks) kfPacks.close(); return true; }
    if (open($('exportScreen'))) { const b = $('xpBack'); if (b) b.click(); return true; }
    if (open($('studio3dScreen'))) { closeStudio3D(); return true; }
    if (open($('sheetModal'))) { $('sheetModal').classList.remove('open'); return true; }
    if (open($('inspectorDrawer'))) { app.activeTool = null; renderInspectorDrawer(); return true; }
    if (open($('captionsPanel'))) { if (window.kfCap) kfCap.close(); app.activeTool = null; if (typeof renderEditor === 'function') renderEditor(); return true; }
    if ($('editorScreen').classList.contains('active')) { $('backWorkbenchBtn').click(); return true; }
    return false;
  }
  let ps = false;
  window.addEventListener('popstate', () => { ps = open($('psScreen')); }, true);
  window.addEventListener('popstate', () => { if (!ps && back()) guard(); });
  guard();
  const A = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.App;
  if (A && A.addListener) A.addListener('backButton', () => { if (open($('psScreen'))) return history.back(); if (!back()) A.exitApp(); });
})();
