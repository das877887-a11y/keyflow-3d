/* ===== 20. TOP-RIGHT LAYER MORE POPOVER ===== */
const layerMoreMenu = document.getElementById('layerMoreMenu');
const topLayerMoreBtn = document.getElementById('topLayerMoreBtn');

const LM_COLORS = [
  { id: null, hex: '#2563eb', auto: true },
  { id: '#ef4444', hex: '#ef4444' },
  { id: '#f97316', hex: '#f97316' },
  { id: '#ca8a04', hex: '#ca8a04' },
  { id: '#22c55e', hex: '#22c55e' },
  { id: '#477b8c', hex: '#477b8c' },
  { id: '#2563eb', hex: '#2563eb' },
  { id: '#6c63ff', hex: '#6c63ff' },
  { id: '#f43f5e', hex: '#f43f5e' },
  { id: '#6b7280', hex: '#6b7280' }
];

function closeLayerMoreMenu() {
  layerMoreMenu.classList.remove('open');
}

function lmFitOrFill(mode) {
  const sel = getSelectedLayer();
  if (!sel) return;
  const obj = objectMap.get(sel.id);
  if (!obj) { showToast('Not available for this layer'); return; }
  if (typeof applyAnchorOffset === 'function') applyAnchorOffset(obj, sel);

  const baseW = obj.userData.baseW || 1;
  const baseH = obj.userData.baseH || 1;
  const camLayer = app.project.layers.find(l => l.type === 'cameraNull' && l.visible !== false);
  const camZ = camLayer ? (camLayer.camDist ?? 7.5) : 7.5;
  const dist = Math.max(0.5, camZ - (sel.is3D ? sel.pz : 0));
  const visH = 2 * dist * Math.tan((mainCamera.fov * DEG) / 2);
  const visW = visH * mainCamera.aspect;

  const targetScale = mode === 'fill'
    ? Math.max(visW / baseW, visH / baseH)
    : Math.min(visW / baseW, visH / baseH);

  pushHistory();
  const sc = clamp(Number(targetScale.toFixed(3)), 0.1, 6);
  const ax = sel.ax ?? 50, ay = sel.ay ?? 50;
  const offX = ((ax - 50) / 100) * baseW * sc * (sel.flipX ? -1 : 1);
  const offY = ((50 - ay) / 100) * baseH * sc * (sel.flipY ? -1 : 1);
  setProp('scale', sc, true);
  setProp('px', Number(offX.toFixed(3)), true);
  setProp('py', Number(offY.toFixed(3)), true);
  showToast(mode === 'fill' ? 'Filled canvas' : 'Fit to canvas');
}

function lmShowMediaInfo() {
  const sel = getSelectedLayer();
  if (!sel) return;
  const dur = ((sel.end ?? (app.project.duration || 5)) - (sel.start || 0)).toFixed(2);
  const rows = [
    { label: 'Name', sub: sel.name, fn: () => {} },
    { label: 'Type', sub: sel.type.toUpperCase() + (sel.is3D ? ' · 3D' : ' · 2D'), fn: () => {} },
    { label: 'Timing', sub: `${(sel.start || 0).toFixed(2)}s → ${(sel.end ?? 5).toFixed(2)}s (${dur}s)`, fn: () => {} },
    { label: 'Transform', sub: `Scale ${Math.round((sel.scale ?? 1) * 100)}% · Rot ${Math.round(sel.rz || 0)}°`, fn: () => {} },
    { label: 'Keyframes', sub: String((sel.keyframes || []).length), fn: () => {} }
  ];
  if (sel.mediaAspect) {
    rows.splice(2, 0, { label: 'Aspect Ratio', sub: sel.mediaAspect.toFixed(2) + ' : 1', fn: () => {} });
  }
  openSheetModal('Media Info', rows);
}

function renderLayerMoreMenu() {
  const sel = getSelectedLayer();
  if (!sel) { closeLayerMoreMenu(); return; }
  const curCol = sel.labelColor || null;

  layerMoreMenu.innerHTML = `
    <div class="lm-colors-wrap">
      <div class="lm-colors-lbl">Label color</div>
      <div class="lm-swatches">
        ${LM_COLORS.map((c, idx) => `
          <button class="lm-swatch ${curCol === c.id ? 'active' : ''}" data-lm-col="${idx}" style="background:${c.hex}" title="${c.auto ? 'Auto' : c.hex}">
            ${c.auto ? 'A' : ''}
          </button>
        `).join('')}
      </div>
    </div>
    <div class="lm-actions">
      <button class="lm-item" data-lm-act="rename">
        <svg width="20" height="20" viewBox="0 0 24 24"><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>
        <span>Rename Layer</span>
      </button>
      <button class="lm-item" data-lm-act="fill">
        <svg width="20" height="20" viewBox="0 0 24 24"><path d="M4 8V5h3M20 8V5h-3M4 16v3h3M20 16v3h-3"/><rect x="8" y="8" width="8" height="8" rx="1" stroke-dasharray="2 2"/></svg>
        <span>Fill Canvas</span>
      </button>
      <button class="lm-item" data-lm-act="fit">
        <svg width="20" height="20" viewBox="0 0 24 24"><path d="M4 8V5h3M20 8V5h-3M4 16v3h3M20 16v3h-3"/><rect x="7" y="9" width="10" height="6" rx="1"/></svg>
        <span>Fit to Canvas</span>
      </button>
      <button class="lm-item ${sel.flipX ? 'active' : ''}" data-lm-act="flipX">
        <svg width="20" height="20" viewBox="0 0 24 24"><path d="M7 9h10l-3-3M17 15H7l3 3"/></svg>
        <span>Flip Horizontal</span>
      </button>
      <button class="lm-item ${sel.flipY ? 'active' : ''}" data-lm-act="flipY">
        <svg width="20" height="20" viewBox="0 0 24 24"><path d="M9 17V7L6 10M15 7v10l3-3"/></svg>
        <span>Flip Vertical</span>
      </button>
      <button class="lm-item" data-lm-act="info">
        <svg width="20" height="20" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><line x1="12" y1="11" x2="12" y2="16"/><circle cx="12" cy="8" r="1" fill="currentColor" stroke="none"/></svg>
        <span>Media Info</span>
      </button>
    </div>
  `;

  layerMoreMenu.querySelectorAll('[data-lm-col]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation();
      const c = LM_COLORS[Number(btn.dataset.lmCol)];
      pushHistory();
      sel.labelColor = c.id;
      saveProjects();
      renderTimeline();
      renderLayerMoreMenu();
    };
  });

  layerMoreMenu.querySelectorAll('[data-lm-act]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation();
      const act = btn.dataset.lmAct;
      closeLayerMoreMenu();
      if (act === 'rename') { if (typeof renameSelectedLayer === 'function') renameSelectedLayer(); }
      else if (act === 'fill') lmFitOrFill('fill');
      else if (act === 'fit') lmFitOrFill('fit');
      else if (act === 'flipX') {
        pushHistory();
        sel.flipX = !sel.flipX;
        syncHierarchyAndTransforms(); saveProjects();
        showToast(sel.flipX ? 'Flipped horizontally' : 'Horizontal flip reset');
      } else if (act === 'flipY') {
        pushHistory();
        sel.flipY = !sel.flipY;
        syncHierarchyAndTransforms(); saveProjects();
        showToast(sel.flipY ? 'Flipped vertically' : 'Vertical flip reset');
      } else if (act === 'info') {
        lmShowMediaInfo();
      }
    };
  });
}

topLayerMoreBtn.onclick = e => {
  e.stopPropagation();
  if (typeof closeParentMenu === 'function') closeParentMenu();
  if (layerMoreMenu.classList.contains('open')) {
    closeLayerMoreMenu();
  } else {
    renderLayerMoreMenu();
    layerMoreMenu.classList.add('open');
  }
};

document.addEventListener('click', e => {
  if (!layerMoreMenu.contains(e.target) && !topLayerMoreBtn.contains(e.target)) {
    closeLayerMoreMenu();
  }
});
