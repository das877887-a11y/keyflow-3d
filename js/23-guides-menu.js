/* ===== 23. MIDDLE BAR: GUIDES & ZOOM + PREVIEW QUALITY ===== */
const guidesMenu = document.getElementById('guidesMenu');
const qualityMenu = document.getElementById('qualityMenu');
const guidesOverlaySvg = document.getElementById('guidesOverlaySvg');
const gridBtnEl = document.getElementById('gridBtn');
const fullToggleBtnEl = document.getElementById('fullToggleBtn');

const guidesState = {
  zoom: 1,
  panX: 0,
  panY: 0,
  pinchZoom: false,
  grid: false,
  cells: 8,
  color: '#ffffff',
  thickness: 2.0,
  thirds: false,
  safeAreas: false,
  motionPath: true,
  opacity: 50,
  quality: 'full'
};

const QUALITY_OPTS = [
  { id: 'full', label: 'Full', badge: 'Full', scale: 1 },
  { id: 'half', label: 'Half', badge: '½', scale: 0.5 },
  { id: 'third', label: 'Third', badge: '⅓', scale: 1 / 3 },
  { id: 'quarter', label: 'Quarter', badge: '¼', scale: 0.25 },
  { id: 'auto', label: 'Auto', badge: 'Auto', scale: 1 }
];

function closeGuidesMenu() {
  if (guidesMenu) guidesMenu.classList.remove('open');
  if (gridBtnEl) gridBtnEl.classList.remove('menu-open');
}

function closeQualityMenu() {
  if (qualityMenu) qualityMenu.classList.remove('open');
}

function positionMidPopover(menuEl, anchorEl) {
  const bar = anchorEl.closest('.mid-bar');
  const edRect = editorScreen.getBoundingClientRect();
  const barRect = bar ? bar.getBoundingClientRect() : anchorEl.getBoundingClientRect();
  const aRect = anchorEl.getBoundingClientRect();
  menuEl.style.top = Math.round(barRect.bottom - edRect.top + 4) + 'px';
  if (menuEl === qualityMenu) {
    menuEl.style.left = Math.max(8, Math.round(aRect.left - edRect.left - 8)) + 'px';
  }
}

function applyViewportZoomTransform() {
  if (!canvasShell) return;
  if (guidesState.zoom === 1 && guidesState.panX === 0 && guidesState.panY === 0) {
    canvasShell.style.transform = '';
  } else {
    canvasShell.style.transform = `translate3d(${guidesState.panX.toFixed(1)}px, ${guidesState.panY.toFixed(1)}px, 0) scale(${guidesState.zoom.toFixed(3)})`;
  }
  updateGuidesBtnState();
}

function updateGuidesBtnState() {
  if (!gridBtnEl) return;
  const anyActive = guidesState.grid || guidesState.thirds || guidesState.safeAreas || guidesState.zoom !== 1;
  gridBtnEl.classList.toggle('active', anyActive);
}

function renderGuidesOverlay() {
  if (!guidesOverlaySvg) return;
  const w = canvasShell.clientWidth;
  const h = canvasShell.clientHeight;
  if (w <= 0 || h <= 0) { guidesOverlaySvg.innerHTML = ''; return; }

  const op = clamp(guidesState.opacity / 100, 0.05, 1).toFixed(2);
  const col = guidesState.color || '#ffffff';
  const sw = guidesState.thickness || 2;
  let html = '';

  if (guidesState.grid) {
    const n = clamp(guidesState.cells || 8, 2, 24);
    for (let i = 1; i < n; i++) {
      const x = ((w * i) / n).toFixed(1);
      html += `<line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke="${col}" stroke-width="${sw}" stroke-opacity="${op}"/>`;
    }
    const rows = Math.max(2, Math.round((h / Math.max(1, w)) * n));
    for (let j = 1; j < rows; j++) {
      const y = ((h * j) / rows).toFixed(1);
      html += `<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="${col}" stroke-width="${sw}" stroke-opacity="${op}"/>`;
    }
  }

  if (guidesState.thirds) {
    const tsw = Math.max(1, sw * 0.85);
    [1 / 3, 2 / 3].forEach(f => {
      const x = (w * f).toFixed(1);
      const y = (h * f).toFixed(1);
      html += `<line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke="${col}" stroke-width="${tsw}" stroke-opacity="${op}"/>`;
      html += `<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="${col}" stroke-width="${tsw}" stroke-opacity="${op}"/>`;
    });
  }

  if (guidesState.safeAreas) {
    const ssw = Math.max(1, sw * 0.75);
    // 90% Action Safe
    html += `<rect x="${(w * 0.05).toFixed(1)}" y="${(h * 0.05).toFixed(1)}" width="${(w * 0.9).toFixed(1)}" height="${(h * 0.9).toFixed(1)}" fill="none" stroke="${col}" stroke-width="${ssw}" stroke-opacity="${op}"/>`;
    // 80% Title Safe
    html += `<rect x="${(w * 0.1).toFixed(1)}" y="${(h * 0.1).toFixed(1)}" width="${(w * 0.8).toFixed(1)}" height="${(h * 0.8).toFixed(1)}" fill="none" stroke="${col}" stroke-width="${ssw}" stroke-dasharray="5 4" stroke-opacity="${op}"/>`;
  }

  guidesOverlaySvg.innerHTML = html;
  app.showGrid = guidesState.grid;
  updateGuidesBtnState();
  syncHierarchyAndTransforms();
}

function renderGuidesMenu() {
  const pct = Math.round(guidesState.zoom * 100);
  const gridDim = guidesState.grid ? '' : 'dim';

  guidesMenu.innerHTML = `
    <div class="gm-zoom-row">
      <div class="gm-zoom-grp">
        <svg width="17" height="17" viewBox="0 0 24 24" style="color:#9ba1ac"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.2" y2="16.2"/></svg>
        <button class="gm-step-btn" id="gmZoomOut">−</button>
        <div class="gm-zoom-val">${pct}%</div>
        <button class="gm-step-btn" id="gmZoomIn">+</button>
      </div>
      <button class="gm-fit-btn" id="gmZoomFit">Fit</button>
    </div>

    <div class="gm-row">
      <div class="gm-row-left">
        <svg width="17" height="17" viewBox="0 0 24 24"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>
        <div class="gm-txt"><strong>Pinch to zoom</strong><small>Zoom and pan with two fingers</small></div>
      </div>
      <button class="mini-switch ${guidesState.pinchZoom ? 'on' : ''}" id="gmPinchSw"></button>
    </div>

    <div class="gm-sep"></div>

    <div class="gm-row">
      <div class="gm-row-left">
        <svg width="17" height="17" viewBox="0 0 24 24"><path d="M4 9h16M4 15h16M9 4v16M15 4v16"/></svg>
        <div class="gm-txt"><strong>Grid</strong></div>
      </div>
      <button class="mini-switch ${guidesState.grid ? 'on' : ''}" id="gmGridSw"></button>
    </div>

    <div class="gm-sub-row ${gridDim}">
      <span>Cells</span>
      <div class="gm-zoom-grp">
        <button class="gm-step-btn" id="gmCellDec">−</button>
        <div class="gm-zoom-val" style="min-width:26px">${guidesState.cells}</div>
        <button class="gm-step-btn" id="gmCellInc">+</button>
      </div>
    </div>

    <div class="gm-sub-row ${gridDim}">
      <span>Color</span>
      <div class="gm-color-wrap">
        <label class="gm-color-box" style="background:${guidesState.color}">
          <input type="color" id="gmColorInp" value="${guidesState.color}">
        </label>
        <svg width="12" height="12" viewBox="0 0 24 24" style="color:#9ba1ac"><path d="M6 9l6 6 6-6"/></svg>
      </div>
    </div>

    <div class="gm-slider-row indent ${gridDim}">
      <span>Thickness</span>
      <input type="range" id="gmThickInp" min="0.5" max="5" step="0.5" value="${guidesState.thickness}">
      <span id="gmThickVal">${guidesState.thickness.toFixed(1)} dp</span>
    </div>

    <div class="gm-sep"></div>

    <div class="gm-row">
      <div class="gm-row-left">
        <svg width="17" height="17" viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M9.3 4v16M14.7 4v16M4 9.3h16M4 14.7h16"/></svg>
        <div class="gm-txt"><strong>Rule of thirds</strong></div>
      </div>
      <button class="mini-switch ${guidesState.thirds ? 'on' : ''}" id="gmThirdsSw"></button>
    </div>

    <div class="gm-row">
      <div class="gm-row-left">
        <svg width="17" height="17" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="1.5"/><rect x="7" y="8" width="10" height="8" rx="1"/></svg>
        <div class="gm-txt"><strong>Safe areas</strong><small>Title / Action safe</small></div>
      </div>
      <button class="mini-switch ${guidesState.safeAreas ? 'on' : ''}" id="gmSafeSw"></button>
    </div>

    <div class="gm-row">
      <div class="gm-row-left ${guidesState.motionPath ? 'on' : ''}">
        <svg width="17" height="17" viewBox="0 0 24 24"><circle cx="5" cy="18" r="2.2" fill="currentColor" stroke="none"/><circle cx="19" cy="6" r="2.2" fill="currentColor" stroke="none"/><path d="M6.5 16.5C10 13 11 11 17.5 7.5"/></svg>
        <div class="gm-txt"><strong>Motion path</strong><small>Position keyframes on the canvas</small></div>
      </div>
      <button class="mini-switch ${guidesState.motionPath ? 'on' : ''}" id="gmMotionSw"></button>
    </div>

    <div class="gm-slider-row">
      <span>Opacity</span>
      <input type="range" id="gmOpInp" min="10" max="100" step="5" value="${guidesState.opacity}">
      <span id="gmOpVal">${guidesState.opacity}%</span>
    </div>
  `;

  guidesMenu.querySelector('#gmZoomOut').onclick = () => {
    guidesState.zoom = clamp(Number((guidesState.zoom - 0.25).toFixed(2)), 0.25, 4);
    applyViewportZoomTransform(); renderGuidesMenu();
  };
  guidesMenu.querySelector('#gmZoomIn').onclick = () => {
    guidesState.zoom = clamp(Number((guidesState.zoom + 0.25).toFixed(2)), 0.25, 4);
    applyViewportZoomTransform(); renderGuidesMenu();
  };
  guidesMenu.querySelector('#gmZoomFit').onclick = () => {
    guidesState.zoom = 1; guidesState.panX = 0; guidesState.panY = 0;
    applyViewportZoomTransform(); renderGuidesMenu();
  };
  guidesMenu.querySelector('#gmPinchSw').onclick = () => {
    guidesState.pinchZoom = !guidesState.pinchZoom;
    renderGuidesMenu();
    showToast(guidesState.pinchZoom ? 'Pinch to zoom ON' : 'Pinch to zoom OFF');
  };
  guidesMenu.querySelector('#gmGridSw').onclick = () => {
    guidesState.grid = !guidesState.grid;
    renderGuidesOverlay(); renderGuidesMenu();
  };
  guidesMenu.querySelector('#gmCellDec').onclick = () => {
    guidesState.cells = clamp(guidesState.cells - 1, 2, 24);
    renderGuidesOverlay(); renderGuidesMenu();
  };
  guidesMenu.querySelector('#gmCellInc').onclick = () => {
    guidesState.cells = clamp(guidesState.cells + 1, 2, 24);
    renderGuidesOverlay(); renderGuidesMenu();
  };
  guidesMenu.querySelector('#gmColorInp').addEventListener('input', e => {
    guidesState.color = e.target.value;
    const box = guidesMenu.querySelector('.gm-color-box');
    if (box) box.style.background = guidesState.color;
    renderGuidesOverlay();
  });
  guidesMenu.querySelector('#gmThickInp').addEventListener('input', e => {
    guidesState.thickness = parseFloat(e.target.value);
    guidesMenu.querySelector('#gmThickVal').textContent = guidesState.thickness.toFixed(1) + ' dp';
    renderGuidesOverlay();
  });
  guidesMenu.querySelector('#gmThirdsSw').onclick = () => {
    guidesState.thirds = !guidesState.thirds;
    renderGuidesOverlay(); renderGuidesMenu();
  };
  guidesMenu.querySelector('#gmSafeSw').onclick = () => {
    guidesState.safeAreas = !guidesState.safeAreas;
    renderGuidesOverlay(); renderGuidesMenu();
  };
  guidesMenu.querySelector('#gmMotionSw').onclick = () => {
    guidesState.motionPath = !guidesState.motionPath;
    if (typeof updateMotionPathOverlay === 'function') updateMotionPathOverlay();
    renderGuidesMenu();
  };
  guidesMenu.querySelector('#gmOpInp').addEventListener('input', e => {
    guidesState.opacity = parseInt(e.target.value, 10);
    guidesMenu.querySelector('#gmOpVal').textContent = guidesState.opacity + '%';
    renderGuidesOverlay();
  });
}

/* Two-finger pinch-zoom & pan on viewportStage */
const vpPointers = new Map();
let pinchBase = null;
viewportStage.addEventListener('pointerdown', e => {
  if (!guidesState.pinchZoom) return;
  vpPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (vpPointers.size === 2) {
    const pts = Array.from(vpPointers.values());
    pinchBase = {
      dist: Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)),
      cx: (pts[0].x + pts[1].x) * 0.5,
      cy: (pts[0].y + pts[1].y) * 0.5,
      zoom: guidesState.zoom,
      panX: guidesState.panX,
      panY: guidesState.panY
    };
  }
}, true);
viewportStage.addEventListener('pointermove', e => {
  if (!guidesState.pinchZoom || !vpPointers.has(e.pointerId)) return;
  vpPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (vpPointers.size === 2 && pinchBase) {
    const pts = Array.from(vpPointers.values());
    const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
    const cx = (pts[0].x + pts[1].x) * 0.5;
    const cy = (pts[0].y + pts[1].y) * 0.5;
    guidesState.zoom = clamp(pinchBase.zoom * (dist / pinchBase.dist), 0.25, 4);
    guidesState.panX = pinchBase.panX + (cx - pinchBase.cx);
    guidesState.panY = pinchBase.panY + (cy - pinchBase.cy);
    applyViewportZoomTransform();
    if (guidesMenu.classList.contains('open')) renderGuidesMenu();
  }
}, true);
const clearVpPointer = e => {
  vpPointers.delete(e.pointerId);
  if (vpPointers.size < 2) pinchBase = null;
};
viewportStage.addEventListener('pointerup', clearVpPointer, true);
viewportStage.addEventListener('pointercancel', clearVpPointer, true);

/* Preview Quality */
function applyPreviewQuality(forceFull = false) {
  const baseDpr = Math.min(window.devicePixelRatio || 1, 2);
  let mult = 1;
  if (!forceFull) {
    if (guidesState.quality === 'auto') {
      mult = app.playing ? 0.5 : 1;
    } else {
      const opt = QUALITY_OPTS.find(q => q.id === guidesState.quality);
      mult = opt ? opt.scale : 1;
    }
  }
  renderer.setPixelRatio(Math.max(0.25, baseDpr * mult));
  const w = canvasShell.clientWidth, h = canvasShell.clientHeight;
  if (w > 0 && h > 0) renderer.setSize(w, h, false);

  const cur = QUALITY_OPTS.find(q => q.id === guidesState.quality) || QUALITY_OPTS[0];
  if (fullToggleBtnEl) {
    fullToggleBtnEl.textContent = cur.badge;
    fullToggleBtnEl.classList.toggle('active', guidesState.quality !== 'full');
  }
}

function renderQualityMenu() {
  qualityMenu.innerHTML = QUALITY_OPTS.map(q => `
    <button class="qm-item ${guidesState.quality === q.id ? 'active' : ''}" data-qm-id="${q.id}">${q.label}</button>
  `).join('');
  qualityMenu.querySelectorAll('[data-qm-id]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation();
      guidesState.quality = btn.dataset.qmId;
      applyPreviewQuality(false);
      closeQualityMenu();
    };
  });
}

if (gridBtnEl) {
  gridBtnEl.onclick = e => {
    e.stopPropagation();
    closeQualityMenu();
    if (typeof closeLayersMenu === 'function') closeLayersMenu();
    if (guidesMenu.classList.contains('open')) {
      closeGuidesMenu();
    } else {
      renderGuidesMenu();
      positionMidPopover(guidesMenu, gridBtnEl);
      guidesMenu.classList.add('open');
      gridBtnEl.classList.add('menu-open');
    }
  };
}

if (fullToggleBtnEl) {
  fullToggleBtnEl.onclick = e => {
    e.stopPropagation();
    closeGuidesMenu();
    if (typeof closeLayersMenu === 'function') closeLayersMenu();
    if (qualityMenu.classList.contains('open')) {
      closeQualityMenu();
    } else {
      renderQualityMenu();
      positionMidPopover(qualityMenu, fullToggleBtnEl);
      qualityMenu.classList.add('open');
    }
  };
}

document.addEventListener('click', e => {
  if (guidesMenu && guidesMenu.classList.contains('open') && !guidesMenu.contains(e.target) && !(gridBtnEl && gridBtnEl.contains(e.target))) {
    closeGuidesMenu();
  }
  if (qualityMenu && qualityMenu.classList.contains('open') && !qualityMenu.contains(e.target) && !(fullToggleBtnEl && fullToggleBtnEl.contains(e.target))) {
    closeQualityMenu();
  }
});

window.addEventListener('resize', () => {
  if (guidesState.grid || guidesState.thirds || guidesState.safeAreas) renderGuidesOverlay();
});
