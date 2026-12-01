/* ===== 30. CAMERA PANEL (LENS & FOCUS) + CAMERA PARAMETERS ===== */
const cameraPanel = document.getElementById('cameraPanel');

const cmState = {
  tab: 'lens',
  dials: []
};

const LENS_PRESETS = [
  { mm: 15, fov: 100 },
  { mm: 24, fov: 74 },
  { mm: 35, fov: 54 },
  { mm: 50, fov: 40 },
  { mm: 85, fov: 24 },
  { mm: 135, fov: 15 }
];

const IRIS_SHAPES = ['Circle', ...Array.from({ length: 14 }, (_, i) => `${i + 3} Sides`)];

function cmFovToMm(fov) {
  const rad = clamp(fov || 60, 10, 140) * DEG * 0.5;
  return Math.round(16.7 / Math.max(0.05, Math.tan(rad)));
}

function cmSyncKfBtn() {
  const btn = cameraPanel.querySelector('#cmKfBtn');
  if (!btn) return;
  const sel = getSelectedLayer();
  const onKf = sel && findKfIndex(sel, app.time) >= 0;
  btn.classList.toggle('kf-remove', Boolean(onKf));
  btn.classList.toggle('kf-add', Boolean(sel && !onKf));
}

function closeCameraPanel() {
  if (cameraPanel) cameraPanel.classList.remove('open');
  cmState.dials = [];
}

function cmMakeDial(dialEl, cfg) {
  dialEl.innerHTML =
    '<div class="mv-dial-label">' + cfg.label + '</div>' +
    '<div class="mv-dial-badge"></div>' +
    '<div class="mv-ticks"></div>' +
    '<div class="mv-dial-line"></div>';
  const badge = dialEl.querySelector('.mv-dial-badge');
  const ticks = dialEl.querySelector('.mv-ticks');

  function render() {
    const v = cfg.get();
    badge.textContent = cfg.fmt ? cfg.fmt(v) : String(Math.round(v));
    const w = dialEl.clientWidth || 280;
    const half = w / 2 / cfg.ppu + 2;
    const step = cfg.step || 1;
    const lo = Math.max(cfg.min, Math.floor((v - half) / step) * step);
    const hi = Math.min(cfg.max, Math.ceil((v + half) / step) * step);
    let html = '';
    for (let u = lo; u <= hi; u += step) {
      const x = w / 2 + (u - v) * cfg.ppu;
      const major = u % cfg.major === 0;
      const mid = !major && cfg.mid && u % cfg.mid === 0;
      const cls = major ? 'major' : (mid ? 'mid' : 'minor');
      const lbl = major ? '<span>' + (cfg.tick ? cfg.tick(u) : u) + '</span>' : '';
      html += '<div class="mv-tick ' + cls + '" style="left:' + x.toFixed(1) + 'px">' + lbl + '</div>';
    }
    ticks.innerHTML = html;
  }

  let drag = null;
  dialEl.addEventListener('pointerdown', e => {
    pushHistory();
    drag = { x: e.clientX, v: cfg.get() };
    dialEl.setPointerCapture(e.pointerId);
  });
  dialEl.addEventListener('pointermove', e => {
    if (!drag) return;
    const next = clamp(drag.v - (e.clientX - drag.x) / cfg.ppu, cfg.min, cfg.max);
    cfg.set(next);
  });
  const end = () => { if (drag) { drag = null; saveProjects(); } };
  dialEl.addEventListener('pointerup', end);
  dialEl.addEventListener('pointercancel', end);
  return { render };
}

function refreshCameraPanel() {
  if (!cameraPanel.classList.contains('open')) return;
  const sel = getSelectedLayer();
  if (!sel || sel.type !== 'cameraNull') { closeCameraPanel(); return; }
  cmState.dials.forEach(d => d.render());
  const mmEl = cameraPanel.querySelector('#cmLensMm');
  if (mmEl) mmEl.textContent = cmFovToMm(sel.fov ?? 60) + 'mm';
  cameraPanel.querySelectorAll('[data-cm-mm]').forEach(b => {
    const f = Number(b.dataset.cmFov);
    b.classList.toggle('active', Math.abs((sel.fov ?? 60) - f) <= 2);
  });
  cmSyncKfBtn();
}

function openCameraPanel() {
  const sel = getSelectedLayer();
  if (!sel || sel.type !== 'cameraNull') { closeCameraPanel(); return; }
  cameraPanel.classList.add('open');
  cmState.dials = [];
  const isLens = cmState.tab === 'lens';

  cameraPanel.innerHTML = `
    <div class="mv-rail">
      <div class="mv-rail-top">
        <button class="mv-rail-btn" id="cmCloseBtn" title="Close">
          <svg width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg>
        </button>
        <div class="mv-rail-sep"></div>
        <button class="mv-rail-btn" id="cmKfBtn" title="Toggle Keyframe">
          <svg width="22" height="22" viewBox="0 0 24 24"><polygon points="12 3 21 12 12 21 3 12"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/></svg>
        </button>
        <button class="mv-rail-btn" id="cmEaseBtn" title="Easing Curve">
          <svg width="21" height="21" viewBox="0 0 24 24"><path d="M4 19V5M4 19h16"/><path d="M5 17c4 0 5-10 14-10"/></svg>
        </button>
      </div>
      <button class="mv-rail-btn" id="cmMoreBtn" title="More Options">
        <svg width="20" height="20" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="19" r="1.6" fill="currentColor"/></svg>
      </button>
    </div>
    <div class="cm-main">
      <div class="mv-tabs">
        <button class="mv-tab ${isLens ? 'active' : ''}" data-cm-tab="lens">Lens</button>
        <button class="mv-tab ${!isLens ? 'active' : ''}" data-cm-tab="focus">Focus</button>
      </div>
      <div class="cm-body" id="cmBody"></div>
    </div>
  `;

  cameraPanel.querySelector('#cmCloseBtn').onclick = () => { app.activeTool = null; renderEditor(); };
  cameraPanel.querySelector('#cmKfBtn').onclick = () => { if (typeof toggleKeyframeAtPlayhead === 'function') toggleKeyframeAtPlayhead(); cmSyncKfBtn(); };
  cameraPanel.querySelector('#cmEaseBtn').onclick = () => { if (typeof openGraphEditor === 'function') openGraphEditor(); };
  const moreBtn = cameraPanel.querySelector('#cmMoreBtn');
  moreBtn.onclick = e => { if (typeof togglePropMoreMenu === 'function') togglePropMoreMenu(e, moreBtn); };

  cameraPanel.querySelectorAll('[data-cm-tab]').forEach(b => b.onclick = () => {
    cmState.tab = b.dataset.cmTab;
    openCameraPanel();
  });

  const body = cameraPanel.querySelector('#cmBody');
  if (isLens) renderCameraLensTab(body, sel);
  else renderCameraFocusTab(body, sel);
  cmSyncKfBtn();
}

function renderCameraLensTab(body, sel) {
  const curFov = sel.fov ?? 60;
  body.innerHTML = `
    <div class="cm-lens-head">
      <span>Lens</span>
      <strong id="cmLensMm">${cmFovToMm(curFov)}mm</strong>
    </div>
    <div class="cm-presets">
      ${LENS_PRESETS.map(p => `<button class="cm-pre-btn ${Math.abs(curFov - p.fov) <= 2 ? 'active' : ''}" data-cm-mm="${p.mm}" data-cm-fov="${p.fov}">${p.mm}</button>`).join('')}
    </div>
    <div class="mv-row"><div class="mv-dial" id="cmDialAov"></div></div>
    <div class="mv-row"><div class="mv-dial" id="cmDialZoom"></div></div>
  `;

  body.querySelectorAll('[data-cm-mm]').forEach(btn => btn.onclick = () => {
    pushHistory();
    setProp('fov', Number(btn.dataset.cmFov), false);
    refreshCameraPanel();
  });

  cmState.dials.push(cmMakeDial(body.querySelector('#cmDialAov'), {
    label: 'Angle of View (°)', ppu: 4.5, major: 10, mid: 5, min: 10, max: 140,
    get: () => sel.fov ?? 60,
    set: v => { setProp('fov', Math.round(v), false); refreshCameraPanel(); },
    fmt: v => String(Math.round(v))
  }));

  cmState.dials.push(cmMakeDial(body.querySelector('#cmDialZoom'), {
    label: 'Zoom (%)', ppu: 4.5, major: 10, mid: 5, min: 10, max: 400,
    get: () => sel.camZoom ?? 100,
    set: v => {
      sel.camZoom = Math.round(v);
      syncHierarchyAndTransforms();
      refreshCameraPanel();
    },
    fmt: v => String(Math.round(v))
  }));

  requestAnimationFrame(refreshCameraPanel);
}

function renderCameraFocusTab(body, sel) {
  const targetLayer = sel.dofTargetLayerId && app.project
    ? app.project.layers.find(l => l.id === sel.dofTargetLayerId)
    : null;

  body.innerHTML = `
    <div class="cm-row">
      <div class="cm-row-lbl">Depth of Field</div>
      <button class="mini-switch ${sel.dofEnabled ? 'on' : ''}" id="cmDofSw"></button>
    </div>

    <div class="cm-row">
      <div class="cm-row-lbl">Focus on Layer</div>
      <button class="cm-pill-btn" id="cmFocusLayerBtn">${escapeHtml(targetLayer ? targetLayer.name : 'None')} ▾</button>
    </div>

    <div class="mv-row"><div class="mv-dial" id="cmDialFdist"></div></div>
    <div class="mv-row"><div class="mv-dial" id="cmDialAper"></div></div>

    <div class="cm-row">
      <div class="cm-row-lbl">Iris Shape</div>
      <button class="cm-pill-btn" id="cmIrisShapeBtn">${escapeHtml(sel.dofIrisShape || 'Circle')} ▾</button>
    </div>

    <div class="mv-row"><div class="mv-dial" id="cmDialIrisRot"></div></div>
    <div class="mv-row"><div class="mv-dial" id="cmDialBoost"></div></div>
    <div class="mv-row"><div class="mv-dial" id="cmDialThresh"></div></div>
  `;

  body.querySelector('#cmDofSw').onclick = () => {
    pushHistory();
    sel.dofEnabled = !sel.dofEnabled;
    syncHierarchyAndTransforms();
    saveProjects();
    openCameraPanel();
  };

  body.querySelector('#cmFocusLayerBtn').onclick = () => {
    const visuals = (app.project?.layers || []).filter(l => !['cameraNull', 'adjustment', 'audio'].includes(l.type));
    openSheetModal('Focus on Layer', [
      {
        label: 'None',
        sub: 'Manual focus distance',
        fn: () => {
          pushHistory();
          sel.dofTargetLayerId = null;
          syncHierarchyAndTransforms();
          saveProjects();
          openCameraPanel();
        }
      },
      ...visuals.map(l => ({
        label: l.name,
        sub: l.type.toUpperCase(),
        fn: () => {
          pushHistory();
          sel.dofTargetLayerId = l.id;
          sel.dofEnabled = true;
          syncHierarchyAndTransforms();
          saveProjects();
          openCameraPanel();
        }
      }))
    ]);
  };

  body.querySelector('#cmIrisShapeBtn').onclick = () => {
    openSheetModal('Iris Shape', IRIS_SHAPES.map(sh => ({
      label: sh,
      sub: (sel.dofIrisShape || 'Circle') === sh ? 'Active' : '',
      fn: () => {
        pushHistory();
        sel.dofIrisShape = sh;
        saveProjects();
        openCameraPanel();
      }
    })));
  };

  cmState.dials.push(cmMakeDial(body.querySelector('#cmDialFdist'), {
    label: 'Focus Distance (px)', ppu: 4.2, major: 10, mid: 5, min: 50, max: 5000,
    get: () => sel.dofFocusDist ?? 1404,
    set: v => { sel.dofFocusDist = Math.round(v); syncHierarchyAndTransforms(); refreshCameraPanel(); },
    fmt: v => String(Math.round(v))
  }));

  cmState.dials.push(cmMakeDial(body.querySelector('#cmDialAper'), {
    label: 'Aperture (px)', ppu: 4.5, major: 10, mid: 5, min: 0, max: 200,
    get: () => sel.dofAperture ?? 40,
    set: v => { sel.dofAperture = Math.round(v); syncHierarchyAndTransforms(); refreshCameraPanel(); },
    fmt: v => String(Math.round(v))
  }));

  cmState.dials.push(cmMakeDial(body.querySelector('#cmDialIrisRot'), {
    label: 'Iris Rotation (°)', ppu: 4.5, major: 10, mid: 5, min: 0, max: 360,
    get: () => sel.dofIrisRot ?? 0,
    set: v => { sel.dofIrisRot = Math.round(v); refreshCameraPanel(); },
    fmt: v => String(Math.round(v)),
    tick: u => u + '°'
  }));

  cmState.dials.push(cmMakeDial(body.querySelector('#cmDialBoost'), {
    label: 'Highlight Boost (%)', ppu: 4.5, major: 10, mid: 5, min: 0, max: 100,
    get: () => sel.dofBoost ?? 0,
    set: v => { sel.dofBoost = Math.round(v); syncHierarchyAndTransforms(); refreshCameraPanel(); },
    fmt: v => String(Math.round(v))
  }));

  cmState.dials.push(cmMakeDial(body.querySelector('#cmDialThresh'), {
    label: 'Highlight Threshold', ppu: 4.5, major: 10, mid: 5, min: 0, max: 100,
    get: () => sel.dofThreshold ?? 50,
    set: v => { sel.dofThreshold = Math.round(v); refreshCameraPanel(); },
    fmt: v => String(Math.round(v))
  }));

  requestAnimationFrame(refreshCameraPanel);
}

function renderCameraParamsDrawer(drawer, sel) {
  sel.camParams = sel.camParams || [];
  const desc = document.createElement('div');
  desc.className = 'cm-param-desc';
  desc.textContent = 'Parameters are sliders that move saved shapes of this layer and of the layers inside it.';
  drawer.appendChild(desc);

  sel.camParams.forEach((cp, idx) => {
    const row = makeCustomSlider(cp.name, cp.value, -100, 100, 1, v => {
      cp.value = v;
      if (cp.targetProp) setProp(cp.targetProp, cp.base + (v / 100) * cp.range, false);
      saveProjects();
    });
    drawer.appendChild(row);
  });

  const actions = document.createElement('div');
  actions.className = 'cm-param-actions';
  actions.innerHTML = `
    <button class="cm-param-btn" id="cmAddParamBtn">+ Add parameter</button>
    <button class="cm-param-btn" id="cmFaceRigBtn">
      <svg width="15" height="15" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r="1" fill="currentColor"/><circle cx="15" cy="10" r="1" fill="currentColor"/><path d="M9 15c1.5 1.5 4.5 1.5 6 0"/></svg>
      <span>Quick face rig</span>
    </button>
  `;

  actions.querySelector('#cmAddParamBtn').onclick = () => {
    openSheetModal('Add Camera Parameter', [
      { label: 'Dolly Zoom', sub: 'Link slider to Zoom (%)', fn: () => {
        pushHistory();
        sel.camParams.push({ name: 'Dolly', value: 0, targetProp: 'camZoom', base: sel.camZoom ?? 100, range: 120 });
        saveProjects(); renderInspectorDrawer();
      }},
      { label: 'Pan X', sub: 'Link slider to Position X', fn: () => {
        pushHistory();
        sel.camParams.push({ name: 'Pan X', value: 0, targetProp: 'px', base: sel.px || 0, range: 4 });
        saveProjects(); renderInspectorDrawer();
      }},
      { label: 'Tilt Y', sub: 'Link slider to Rotation X', fn: () => {
        pushHistory();
        sel.camParams.push({ name: 'Tilt Y', value: 0, targetProp: 'rx', base: sel.rx || 0, range: 35 });
        saveProjects(); renderInspectorDrawer();
      }}
    ]);
  };

  actions.querySelector('#cmFaceRigBtn').onclick = () => {
    pushHistory();
    sel.camParams = [
      { name: 'Head Turn X', value: 0, targetProp: 'ry', base: sel.ry || 0, range: 30 },
      { name: 'Head Nod Y', value: 0, targetProp: 'rx', base: sel.rx || 0, range: 25 },
      { name: 'Close-Up', value: 0, targetProp: 'camZoom', base: sel.camZoom ?? 100, range: 80 }
    ];
    saveProjects();
    renderInspectorDrawer();
    showToast('Quick face rig sliders added');
  };

  drawer.appendChild(actions);
}
