/* Luma: one shared .is-active ring (mint ring + glow). Mirrors state classes; one rail tool at a time. */
(function () {
  const ed = document.getElementById('editorScreen');
  if (!ed) return;
  const $ = id => document.getElementById(id);
  const TABS = '.mv-tab,.ge-tab,.sc3d-tab,.vc-tab,.mk-tab';
  const label = b => (b.textContent || '').replace(/\u265B/g, '').trim();
  const open = id => { const m = $(id); return !!(m && m.classList.contains('open')); };
  const mark = (el, v) => { if (el && el.classList.contains('is-active') !== !!v) el.classList.toggle('is-active', !!v); };
  let raf = 0;
  function sync() {
    raf = 0;
    const items = [...ed.querySelectorAll('#bottomDock .dock-item')];
    let act = null;
    if (open('d3Menu')) act = items.find(b => label(b) === '3D');
    else if (open('shapeBar')) act = items.find(b => label(b) === 'Shape');
    if (!act) act = items.find(b => b.classList.contains('active'));
    items.forEach(b => mark(b, b === act));
    const full = $('fullToggleBtn'), mk = $('markerBtn'), ly = $('layersToggleBtn'), pl = $('playPauseBtn');
    if (full) mark(full, full.classList.contains('active') || open('qualityMenu'));
    if (mk) mark(mk, mk.classList.contains('has-marker'));
    if (ly) mark(ly, ly.classList.contains('menu-open') || open('layersMenu'));
    if (pl) mark(pl, pl.classList.contains('playing'));
    const kf = $('txKfBtn'), ez = $('txEaseBtn');
    if (kf) mark(kf, kf.classList.contains('active') || kf.classList.contains('kf-remove'));
    if (ez) mark(ez, open('graphPanel'));
    document.querySelectorAll(TABS).forEach(t => mark(t, t.classList.contains('active')));
  }
  const queue = () => { if (!raf) raf = requestAnimationFrame(sync); };
  const mo = new MutationObserver(queue);
  mo.observe(ed, { attributes: true, attributeFilter: ['class'], subtree: true });
  ['bottomDock', 'inspectorDrawer', 'movePanel', 'graphPanel', 'textPanel', 'solidPanel', 'vectorPanel', 'cameraPanel',
    'lightPanel', 'scene3dPanel', 'paramsPanel', 'effectsPanel', 'blendingPanel', 'maskPanel'].forEach(id => {
    const el = $(id); if (el) mo.observe(el, { childList: true, subtree: true });
  });
  queue();
})();
