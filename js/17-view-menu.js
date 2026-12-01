/* ===== 17. 3D VIEW MENU + CUSTOM VIEW PANEL ===== */
const cvDefault = { yaw: 0.45, pitch: 0.25, dist: 10 };
const viewMenu = document.getElementById('viewMenu');
const cvPanel = document.getElementById('cvPanel');
const cvResetBtn = document.getElementById('cvReset');
const view3DBtn = document.getElementById('toggle3DViewBtn');
let cvPanelOpen = false;
app.viewMode = 'camera';
app.cvOrbit = Object.assign({}, cvDefault);
const cvDials = [];

function cvMode() { return app.free3DMode ? (app.viewMode || 'custom') : 'camera'; }

function cvMakeDial(el, cfg) {
  el.innerHTML = '<div class="cv-dial-label">' + cfg.label + '</div><div class="cv-dial-badge"></div><div class="cv-ticks"></div><div class="cv-dial-line"></div>';
  const badge = el.querySelector('.cv-dial-badge');
  const ticks = el.querySelector('.cv-ticks');
  function render() {
    const v = cfg.get();
    badge.textContent = cfg.fmt(v);
    const w = el.clientWidth || 300;
    const half = w / 2 / cfg.ppu + 2;
    let html = '';
    for (let u = Math.floor(v - half); u <= Math.ceil(v + half); u++) {
      const x = w / 2 + (u - v) * cfg.ppu;
      const major = u % cfg.major === 0;
      const lbl = major ? '<span>' + cfg.tick(u) + '</span>' : '';
      html += '<div class="cv-tick ' + (major ? 'major' : 'minor') + '" style="left:' + x.toFixed(1) + 'px">' + lbl + '</div>';
    }
    ticks.innerHTML = html;
  }
  let drag = null;
  el.addEventListener('pointerdown', e => { drag = { x: e.clientX, v: cfg.get() }; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => {
    if (!drag) return;
    let v = drag.v - (e.clientX - drag.x) / cfg.ppu;
    v = cfg.wrap ? ((v % 360) + 360) % 360 : clamp(v, cfg.min, cfg.max);
    cfg.set(v);
  });
  const end = () => { drag = null; };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  return { render };
}

function cvRefresh() {
  if (!cvPanel.classList.contains('open')) return;
  cvDials.forEach(d => d.render());
  const o = app.freeOrbit;
  const yd = ((o.yaw / DEG) % 360 + 360) % 360;
  const changed = Math.abs(yd - cvDefault.yaw / DEG) > 0.5 || Math.abs(o.pitch - cvDefault.pitch) > 0.01 || Math.abs(o.dist - cvDefault.dist) > 0.05;
  cvResetBtn.classList.toggle('show', changed);
}

function cvApply() { syncHierarchyAndTransforms(); cvRefresh(); }

cvDials.push(cvMakeDial(document.getElementById('cvDialH'), {
  label: 'Rotate horizontal', ppu: 3.6, major: 10, wrap: true,
  get: () => ((app.freeOrbit.yaw / DEG) % 360 + 360) % 360,
  set: d => { app.freeOrbit.yaw = d * DEG; cvApply(); },
  fmt: v => String(Math.round(v) % 360),
  tick: u => (((u % 360) + 360) % 360) + '°'
}));
cvDials.push(cvMakeDial(document.getElementById('cvDialV'), {
  label: 'Rotate vertical', ppu: 3.6, major: 10, min: -89, max: 89,
  get: () => app.freeOrbit.pitch / DEG,
  set: d => { app.freeOrbit.pitch = d * DEG; cvApply(); },
  fmt: v => Math.round(v) + '°',
  tick: u => u + '°'
}));
cvDials.push(cvMakeDial(document.getElementById('cvDialD'), {
  label: 'Distance', ppu: 3.6, major: 10, min: 50, max: 400,
  get: () => app.freeOrbit.dist / 6.25 * 100,
  set: p => { app.freeOrbit.dist = p / 100 * 6.25; cvApply(); },
  fmt: v => Math.round(v) + '%',
  tick: u => u + '%'
}));

function cvSyncUI() {
  const mode = cvMode();
  viewMenu.querySelectorAll('.vm-item').forEach(b => b.classList.toggle('active', b.dataset.view === mode));
  view3DBtn.classList.toggle('active', mode !== 'camera');
  const open = cvPanelOpen && mode === 'custom';
  cvPanel.classList.toggle('open', open);
  if (open) cvRefresh();
}

function setViewMode(mode) {
  if (cvMode() === 'custom') app.cvOrbit = Object.assign({}, app.freeOrbit);
  app.viewMode = mode;
  app.free3DMode = mode !== 'camera';
  cvPanelOpen = mode === 'custom';
  if (mode === 'custom') app.freeOrbit = Object.assign({}, app.cvOrbit);
  if (mode === 'top') app.freeOrbit = { yaw: 0, pitch: 89 * DEG, dist: app.freeOrbit.dist };
  if (mode === 'left') app.freeOrbit = { yaw: -Math.PI / 2, pitch: 0, dist: app.freeOrbit.dist };
  syncHierarchyAndTransforms();
  updateViewChip();
}

function updateViewChip() {
  const sel = getSelectedLayer();
  const mode = cvMode();
  if (mode !== 'camera') {
    const names = { custom: 'Custom View', top: 'Top', left: 'Left' };
    viewChip.innerHTML = '<strong>' + names[mode] + '</strong> · not the render';
  } else if (sel) {
    viewChip.innerHTML = '<strong>' + escapeHtml(sel.name) + '</strong> · ' + (sel.is3D ? '3D Mode' : '2D Mode');
  } else {
    viewChip.textContent = 'Camera View · ' + ((app.project && app.project.ratioLabel) || '16:9');
  }
  cvSyncUI();
}

view3DBtn.onclick = e => { e.stopPropagation(); viewMenu.classList.toggle('open'); cvSyncUI(); };
viewMenu.querySelectorAll('.vm-item').forEach(b => b.onclick = e => {
  e.stopPropagation();
  viewMenu.classList.remove('open');
  setViewMode(b.dataset.view);
});
document.addEventListener('click', e => { if (!viewMenu.contains(e.target)) viewMenu.classList.remove('open'); });
document.getElementById('cvClose').onclick = () => { cvPanelOpen = false; cvSyncUI(); };
cvResetBtn.onclick = () => { app.freeOrbit = Object.assign({}, cvDefault); cvApply(); };
