/* ===== 33. ADJUSTMENT STACK, PARAMETERS, EFFECTS & BLENDING PANELS ===== */
const paramsPanel = document.getElementById('paramsPanel');
const effectsPanel = document.getElementById('effectsPanel');
const blendingPanel = document.getElementById('blendingPanel');

const FX_CATALOG = [
  { id: 'bright', name: 'Brightness & Contrast', sub: 'Exposure and punch',
    defaults: { brightness: 1.15, contrast: 1.1 }, reset: { brightness: 1, contrast: 1 },
    sliders: [
      { label: 'Bright', key: 'brightness', min: 0.2, max: 2.2, step: 0.05 },
      { label: 'Contrast', key: 'contrast', min: 0.2, max: 2.2, step: 0.05 }
    ] },
  { id: 'color', name: 'Saturation & Hue', sub: 'Vibrance and color shift',
    defaults: { saturation: 1.25, fxHue: 0 }, reset: { saturation: 1, fxHue: 0 },
    sliders: [
      { label: 'Saturate', key: 'saturation', min: 0, max: 2.5, step: 0.05 },
      { label: 'Hue', key: 'fxHue', min: -180, max: 180, step: 1, unit: '°' }
    ] },
  { id: 'blur', name: 'Gaussian Blur', sub: 'Soft focus blur',
    defaults: { fxBlur: 4 }, reset: { fxBlur: 0 },
    sliders: [{ label: 'Blur', key: 'fxBlur', min: 0, max: 24, step: 0.5, unit: 'px' }] },
  { id: 'rgb', name: 'RGB Split', sub: 'Chromatic aberration',
    defaults: { fxRgbSplit: 0.45 }, reset: { fxRgbSplit: 0 },
    sliders: [{ label: 'Amount', key: 'fxRgbSplit', min: 0, max: 2, step: 0.04 }] },
  { id: 'shake', name: 'Camera Shake', sub: 'Procedural motion jitter',
    defaults: { fxShake: 0.5 }, reset: { fxShake: 0 },
    sliders: [{ label: 'Shake', key: 'fxShake', min: 0, max: 2, step: 0.05 }] },
  { id: 'pixel', name: 'Pixelate', sub: 'Retro mosaic blocks',
    defaults: { fxPixelate: 0.35 }, reset: { fxPixelate: 0 },
    sliders: [{ label: 'Blocks', key: 'fxPixelate', min: 0, max: 1, step: 0.02 }] },
  { id: 'vignette', name: 'Vignette', sub: 'Darken frame edges',
    defaults: { fxVignette: 0.55 }, reset: { fxVignette: 0 },
    sliders: [{ label: 'Vignette', key: 'fxVignette', min: 0, max: 1, step: 0.03 }] }
];

const BLEND_GROUPS = [
  { id: 'normal', label: 'Normal', modes: [{ id: 'normal', label: 'Normal', css: 'normal' }] },
  { id: 'darken', label: 'Darken', modes: [
    { id: 'darken', label: 'Darken', css: 'darken' },
    { id: 'multiply', label: 'Multiply', css: 'multiply' },
    { id: 'colorBurn', label: 'Color Burn', css: 'color-burn' },
    { id: 'linearBurn', label: 'Linear Burn', css: 'multiply' }
  ] },
  { id: 'lighten', label: 'Lighten', modes: [
    { id: 'lighten', label: 'Lighten', css: 'lighten' },
    { id: 'screen', label: 'Screen', css: 'screen' },
    { id: 'colorDodge', label: 'Color Dodge', css: 'color-dodge' },
    { id: 'add', label: 'Add / Glow', css: 'lighten' }
  ] },
  { id: 'contrast', label: 'Contrast', modes: [
    { id: 'overlay', label: 'Overlay', css: 'overlay' },
    { id: 'softLight', label: 'Soft Light', css: 'soft-light' },
    { id: 'hardLight', label: 'Hard Light', css: 'hard-light' },
    { id: 'vividLight', label: 'Vivid Light', css: 'hard-light' }
  ] },
  { id: 'difference', label: 'Difference', modes: [
    { id: 'difference', label: 'Difference', css: 'difference' },
    { id: 'exclusion', label: 'Exclusion', css: 'exclusion' },
    { id: 'subtract', label: 'Subtract', css: 'difference' }
  ] },
  { id: 'color', label: 'Color', modes: [
    { id: 'hue', label: 'Hue', css: 'hue' },
    { id: 'saturation', label: 'Saturation', css: 'saturation' },
    { id: 'color', label: 'Color', css: 'color' },
    { id: 'luminosity', label: 'Luminosity', css: 'luminosity' }
  ] }
];

const blState = { dials: [], openGroup: 'normal' };

/* ---------- 1. STACKED ADJUSTMENT LAYER & CLIPPING HELPERS ---------- */
function getActiveAdjustmentsAbove(layer) {
  if (!app.project || !layer || layer.type === 'adjustment') return [];
  const idx = app.project.layers.indexOf(layer);
  if (idx < 0) return [];
  return app.project.layers.slice(idx + 1).filter(l => {
    if (l.type !== 'adjustment' || l.visible === false) return false;
    return app.time >= (l.start || 0) - 0.001 && app.time <= (l.end ?? (app.project.duration || 5)) + 0.001;
  });
}

function getStackedAdjMods(layer) {
  const mods = { brightness: 1, contrast: 1, saturation: 1, rgbSplit: 0, vignette: 0, pixelate: 0 };
  const adjs = getActiveAdjustmentsAbove(layer);
  adjs.forEach(a => {
    const w = clamp((a.opacity ?? 1) * (a.blendStrength ?? 1), 0, 1);
    if (w <= 0.001) return;
    mods.brightness *= 1 + ((a.brightness ?? 1) - 1) * w;
    mods.contrast *= 1 + ((a.contrast ?? 1) - 1) * w;
    mods.saturation *= 1 + ((a.saturation ?? 1) - 1) * w;
    mods.rgbSplit += (a.fxRgbSplit || 0) * w;
    mods.vignette = Math.min(1, mods.vignette + (a.fxVignette || 0) * w);
    mods.pixelate = Math.min(1, mods.pixelate + (a.fxPixelate || 0) * w);
  });
  return mods;
}

function syncAdjustmentCanvasFilter() {
  if (!app.project) return;
  const activeAdjs = app.project.layers.filter(l =>
    l.type === 'adjustment' && l.visible !== false &&
    app.time >= (l.start || 0) - 0.001 && app.time <= (l.end ?? (app.project.duration || 5)) + 0.001
  );
  if (!activeAdjs.length) return;
  let blur = 0, hue = 0;
  activeAdjs.forEach(a => {
    const w = clamp((a.opacity ?? 1) * (a.blendStrength ?? 1), 0, 1);
    blur += (a.fxBlur || 0) * w;
    hue += (a.fxHue || 0) * w;
  });
  const extra = [];
  if (blur > 0.05) extra.push(`blur(${blur.toFixed(1)}px)`);
  if (Math.abs(hue) > 0.5) extra.push(`hue-rotate(${Math.round(hue)}deg)`);
  if (extra.length) {
    const base = renderer.domElement.style.filter || '';
    renderer.domElement.style.filter = (base ? base + ' ' : '') + extra.join(' ');
  }
}

// shortcut: clipping mask checks visibility/timing of the layer below; upgrade to WebGL stencil buffer for per-pixel alpha clipping
function isClippedLayerVisible(layer, inRange) {
  if (layer.visible === false || !inRange) return false;
  if (!layer.clippingMask || !app.project) return true;
  const idx = app.project.layers.indexOf(layer);
  if (idx <= 0) return false;
  const below = app.project.layers[idx - 1];
  if (!below || below.visible === false) return false;
  return app.time >= (below.start || 0) - 0.001 && app.time <= (below.end ?? (app.project.duration || 5)) + 0.001;
}

/* ---------- 2. PARAMETERS PANEL (+ ADD PARAMETER / QUICK FACE RIG) ---------- */
function closeParamsPanel() {
  if (paramsPanel) paramsPanel.classList.remove('open');
}

function refreshParamsPanel() {
  if (paramsPanel && paramsPanel.classList.contains('open')) openParamsPanel();
}

function applyCustomParamValue(sel, param, nextVal) {
  const prev = param.val || 0;
  const delta = (nextVal - prev) / 100;
  param.val = nextVal;
  if (param.deltas) {
    Object.keys(param.deltas).forEach(k => {
      sel[k] = Number(((sel[k] ?? (k === 'scale' || k === 'opacity' ? 1 : 0)) + param.deltas[k] * delta).toFixed(3));
    });
    if (app.autoKey && sel.keyframes && sel.keyframes.length > 0) upsertKeyframe(sel, app.time);
    syncHierarchyAndTransforms();
    saveProjects();
  }
}

function openParamsPanel() {
  const sel = getSelectedLayer();
  if (!sel) { closeParamsPanel(); return; }
  sel.customParams = sel.customParams || [];
  paramsPanel.classList.add('open');

  paramsPanel.innerHTML = `
    <div class="mv-rail">
      <div class="mv-rail-top">
        <button class="mv-rail-btn" id="prCloseBtn" title="Close">
          <svg width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg>
        </button>
      </div>
      <div></div>
    </div>
    <div class="pr-main">
      <div class="pr-body">
        <div class="pr-title">Parameters</div>
        <div class="pr-desc">Parameters are sliders that have saved shapes of this layer and of the layers inside it.</div>

        ${sel.customParams.length ? `
          <div class="pr-list">
            ${sel.customParams.map((p, i) => `
              <div class="pr-item">
                <div class="pr-item-top">
                  <strong>${escapeHtml(p.name)}</strong>
                  <div class="pr-item-right">
                    <span id="prVal${i}">${Math.round(p.val || 0)}%</span>
                    <button class="pr-del" data-pr-del="${i}" title="Remove">✕</button>
                  </div>
                </div>
                <input type="range" class="pr-range" data-pr-idx="${i}" min="0" max="100" step="1" value="${Math.round(p.val || 0)}">
              </div>
            `).join('')}
          </div>
        ` : ''}

        <div class="pr-actions">
          <button class="pr-btn" id="prAddBtn"><span>+</span> Add parameter</button>
          <button class="pr-btn" id="prFaceBtn">
            <svg width="16" height="16" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r="1" fill="currentColor"/><circle cx="15" cy="10" r="1" fill="currentColor"/><path d="M8.5 14.8c1 1.3 2.2 1.9 3.5 1.9s2.5-.6 3.5-1.9"/></svg>
            Quick face rig
          </button>
        </div>
      </div>
    </div>
  `;

  paramsPanel.querySelector('#prCloseBtn').onclick = () => { app.activeTool = null; renderEditor(); };

  paramsPanel.querySelectorAll('[data-pr-idx]').forEach(inp => {
    const i = Number(inp.dataset.prIdx);
    inp.addEventListener('pointerdown', () => pushHistory());
    inp.addEventListener('input', () => {
      const v = parseInt(inp.value, 10);
      const vEl = paramsPanel.querySelector('#prVal' + i);
      if (vEl) vEl.textContent = v + '%';
      applyCustomParamValue(sel, sel.customParams[i], v);
    });
  });

  paramsPanel.querySelectorAll('[data-pr-del]').forEach(btn => btn.onclick = () => {
    pushHistory();
    sel.customParams.splice(Number(btn.dataset.prDel), 1);
    saveProjects(); openParamsPanel();
  });

  paramsPanel.querySelector('#prAddBtn').onclick = () => {
    const name = window.prompt('Parameter name:', 'Parameter ' + (sel.customParams.length + 1));
    if (name === null) return;
    pushHistory();
    sel.customParams.push({
      id: 'p-' + Date.now(),
      name: (name.trim() || ('Parameter ' + (sel.customParams.length + 1))).slice(0, 20),
      val: 0,
      deltas: { py: 0.45, rz: 12, scale: 0.12 }
    });
    saveProjects(); openParamsPanel();
    showToast('Parameter added');
  };

  paramsPanel.querySelector('#prFaceBtn').onclick = () => {
    pushHistory();
    const rig = [
      { id: 'rig-turn', name: 'Head Turn', val: 0, deltas: { ry: 28, px: 0.25 } },
      { id: 'rig-tilt', name: 'Head Tilt', val: 0, deltas: { rz: 18, rx: 14 } },
      { id: 'rig-blink', name: 'Blink', val: 0, deltas: { opacity: -0.35, scale: -0.06 } },
      { id: 'rig-smile', name: 'Smile / Lift', val: 0, deltas: { py: 0.22, scale: 0.08 } }
    ];
    rig.forEach(r => {
      if (!sel.customParams.some(x => x.id === r.id)) sel.customParams.push(r);
    });
    saveProjects(); openParamsPanel();
    showToast('Quick face rig added');
  };
}

/* ---------- 3. EFFECTS PANEL (EMPTY STATE + ADD EFFECT STACK) ---------- */
function closeEffectsPanel() {
  if (effectsPanel) effectsPanel.classList.remove('open');
}

function openEffectsPanel() {
  const sel = getSelectedLayer();
  if (!sel) { closeEffectsPanel(); return; }
  sel.effectsList = sel.effectsList || [];
  effectsPanel.classList.add('open');

  const isEmpty = sel.effectsList.length === 0;
  effectsPanel.innerHTML = `
    <div class="mv-rail">
      <div class="mv-rail-top">
        <button class="mv-rail-btn" id="fxCloseBtn" title="Close">
          <svg width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg>
        </button>
      </div>
      <div></div>
    </div>
    <div class="fx-main">
      <div class="fx-body ${isEmpty ? 'empty' : ''}">
        ${isEmpty ? `
          <div class="fx-empty-txt">No effects.<br>Tap + to add.</div>
        ` : `
          <div class="fx-stack" id="fxStack"></div>
        `}
        <button class="fx-add-btn" id="fxAddBtn">+ Add Effect</button>
      </div>
    </div>
  `;

  effectsPanel.querySelector('#fxCloseBtn').onclick = () => { app.activeTool = null; renderEditor(); };

  if (!isEmpty) {
    const stack = effectsPanel.querySelector('#fxStack');
    sel.effectsList.forEach((fxId, idx) => {
      const def = FX_CATALOG.find(x => x.id === fxId);
      if (!def) return;
      const card = document.createElement('div');
      card.className = 'fx-card';
      card.innerHTML = `
        <div class="fx-card-head">
          <strong>${escapeHtml(def.name)}</strong>
          <button class="pr-del" data-fx-del="${idx}" title="Remove">✕</button>
        </div>
      `;
      def.sliders.forEach(s => {
        const cur = sel[s.key] ?? def.defaults[s.key] ?? 0;
        card.appendChild(makeCustomSlider(s.label, cur, s.min, s.max, s.step, v => {
          sel[s.key] = v;
          syncHierarchyAndTransforms();
          saveProjects();
        }, s.unit || ''));
      });
      card.querySelector('[data-fx-del]').onclick = () => {
        pushHistory();
        Object.assign(sel, def.reset);
        sel.effectsList.splice(idx, 1);
        syncHierarchyAndTransforms(); saveProjects(); openEffectsPanel();
      };
      stack.appendChild(card);
    });
  }

  effectsPanel.querySelector('#fxAddBtn').onclick = () => {
    openSheetModal('Add Effect', FX_CATALOG.map(def => ({
      label: def.name,
      sub: sel.effectsList.includes(def.id) ? 'Added' : def.sub,
      fn: () => {
        if (sel.effectsList.includes(def.id)) { showToast(def.name + ' already added'); return; }
        pushHistory();
        sel.effectsList.push(def.id);
        Object.assign(sel, def.defaults);
        syncHierarchyAndTransforms(); saveProjects(); openEffectsPanel();
        showToast('Added ' + def.name);
      }
    })));
  };
}

/* ---------- 4. BLENDING PANEL (DIALS + CLIPPING MASK + ACCORDIONS) ---------- */
function blSyncKfBtn() {
  const btn = blendingPanel && blendingPanel.querySelector('#blKfBtn');
  if (!btn) return;
  const sel = getSelectedLayer();
  const onKf = sel && findKfIndex(sel, app.time) >= 0;
  btn.classList.toggle('kf-remove', Boolean(onKf));
  btn.classList.toggle('kf-add', Boolean(sel && !onKf));
}

function closeBlendingPanel() {
  if (blendingPanel) blendingPanel.classList.remove('open');
  blState.dials = [];
}

function refreshBlendingPanel() {
  if (!blendingPanel || !blendingPanel.classList.contains('open')) return;
  blState.dials.forEach(d => d.render());
  blSyncKfBtn();
}

function openBlendingPanel() {
  const sel = getSelectedLayer();
  if (!sel) { closeBlendingPanel(); return; }
  if (sel.blendStrength === undefined) sel.blendStrength = 1;
  const curMode = sel.blendMode || 'normal';
  const activeGrp = BLEND_GROUPS.find(g => g.modes.some(m => m.id === curMode)) || BLEND_GROUPS[0];
  if (!blState.openGroup) blState.openGroup = activeGrp.id;

  blState.dials = [];
  blendingPanel.classList.add('open');

  blendingPanel.innerHTML = `
    <div class="mv-rail">
      <div class="mv-rail-top">
        <button class="mv-rail-btn" id="blCloseBtn" title="Close">
          <svg width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg>
        </button>
        <div class="mv-rail-sep"></div>
        <button class="mv-rail-btn" id="blKfBtn" title="Toggle Keyframe">
          <svg width="22" height="22" viewBox="0 0 24 24"><polygon points="12 3 21 12 12 21 3 12"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/></svg>
        </button>
        <button class="mv-rail-btn" id="blEaseBtn" title="Easing Curve">
          <svg width="21" height="21" viewBox="0 0 24 24"><path d="M4 19V5M4 19h16"/><path d="M5 17c4 0 5-10 14-10"/></svg>
        </button>
      </div>
      <button class="mv-rail-btn" id="blMoreBtn" title="More Options">
        <svg width="20" height="20" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="19" r="1.6" fill="currentColor"/></svg>
      </button>
    </div>
    <div class="bl-main">
      <div class="bl-body">
        <div class="mv-row"><div class="mv-dial" id="blDialOp"></div></div>
        <div class="mv-row"><div class="mv-dial" id="blDialStr"></div></div>

        <div class="bl-clip-card">
          <div class="bl-clip-txt">
            <strong>Clipping Mask</strong>
            <small>Show only where the layer below has pixels</small>
          </div>
          <button class="mini-switch ${sel.clippingMask ? 'on' : ''}" id="blClipSw"></button>
        </div>

        <div class="bl-groups">
          ${BLEND_GROUPS.map(g => {
            const isOpen = blState.openGroup === g.id;
            const hasActive = g.modes.some(m => m.id === curMode);
            return `
              <div class="bl-grp ${isOpen ? 'open' : ''}">
                <button class="bl-grp-head ${hasActive ? 'active' : ''}" data-bl-grp="${g.id}">
                  <span>${g.label}</span>
                  <svg width="16" height="16" viewBox="0 0 24 24"><path d="${isOpen ? 'M18 15l-6-6-6 6' : 'M6 9l6 6 6-6'}"/></svg>
                </button>
                ${isOpen ? `
                  <div class="bl-tiles">
                    ${g.modes.map(m => `
                      <button class="bl-tile ${curMode === m.id ? 'active' : ''}" data-bl-mode="${m.id}">
                        <div class="bl-thumb"><span class="bl-thumb-ov" style="mix-blend-mode:${m.css}"></span></div>
                        <small>${m.label}</small>
                      </button>
                    `).join('')}
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </div>
  `;

  blendingPanel.querySelector('#blCloseBtn').onclick = () => { app.activeTool = null; renderEditor(); };
  blendingPanel.querySelector('#blKfBtn').onclick = () => { toggleKeyframeAtPlayhead(); blSyncKfBtn(); };
  blendingPanel.querySelector('#blEaseBtn').onclick = () => { if (typeof openGraphEditor === 'function') openGraphEditor(); };
  const moreBtn = blendingPanel.querySelector('#blMoreBtn');
  moreBtn.onclick = e => { if (typeof togglePropMoreMenu === 'function') togglePropMoreMenu(e, moreBtn); };

  blendingPanel.querySelector('#blClipSw').onclick = () => {
    pushHistory();
    sel.clippingMask = !sel.clippingMask;
    syncHierarchyAndTransforms(); saveProjects(); openBlendingPanel();
  };

  blendingPanel.querySelectorAll('[data-bl-grp]').forEach(b => b.onclick = () => {
    blState.openGroup = blState.openGroup === b.dataset.blGrp ? '' : b.dataset.blGrp;
    openBlendingPanel();
  });

  blendingPanel.querySelectorAll('[data-bl-mode]').forEach(b => b.onclick = () => {
    pushHistory();
    sel.blendMode = b.dataset.blMode;
    syncHierarchyAndTransforms(); saveProjects(); openBlendingPanel();
  });

  if (typeof ltMakeDial === 'function') {
    blState.dials.push(ltMakeDial(blendingPanel.querySelector('#blDialOp'), {
      label: 'Opacity', ppu: 4.6, min: 0, max: 100,
      get: () => (sel.opacity ?? 1) * 100,
      set: v => { setProp('opacity', v / 100, false); refreshBlendingPanel(); }
    }));
    blState.dials.push(ltMakeDial(blendingPanel.querySelector('#blDialStr'), {
      label: 'Blend Strength', ppu: 4.6, min: 0, max: 100,
      get: () => (sel.blendStrength ?? 1) * 100,
      set: v => { setProp('blendStrength', v / 100, false); refreshBlendingPanel(); }
    }));
  }

  requestAnimationFrame(refreshBlendingPanel);
}
