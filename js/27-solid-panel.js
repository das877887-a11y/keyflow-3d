/* ===== 27. SOLID COLOR PANEL (ADJUST + COLOR) ===== */
const solidPanel = document.getElementById('solidPanel');
const SL_PALETTE_KEY = 'keyflow_solid_palette_v1';

const slState = {
  tab: 'adjust',
  lockAspect: false,
  dials: [],
  hsv: { h: 240, s: 0.43, v: 0.18 },
  palette: (() => {
    try { return JSON.parse(localStorage.getItem(SL_PALETTE_KEY) || '["#22c55e","#0b0c0e"]'); }
    catch { return ['#22c55e', '#0b0c0e']; }
  })()
};

function slSavePalette() {
  try { localStorage.setItem(SL_PALETTE_KEY, JSON.stringify(slState.palette)); } catch {}
}

function slCompDims() {
  const p = app.project || {};
  return computeResolutionDims(p.ratioW || 16, p.ratioH || 9, p.resolution || '1080p');
}

function hexToHsv(hex) {
  let hStr = (hex || '#1A1A2E').replace('#', '');
  if (hStr.length === 3) hStr = hStr.split('').map(c => c + c).join('');
  const r = parseInt(hStr.slice(0, 2), 16) / 255 || 0;
  const g = parseInt(hStr.slice(2, 4), 16) / 255 || 0;
  const b = parseInt(hStr.slice(4, 6), 16) / 255 || 0;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max };
}

function hsvToHex(h, s, v) {
  const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; }
  else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; }
  else { r = c; b = x; }
  const toH = n => Math.round((n + m) * 255).toString(16).padStart(2, '0');
  return ('#' + toH(r) + toH(g) + toH(b)).toUpperCase();
}

function slSyncKfBtn() {
  const btn = solidPanel.querySelector('#slKfBtn');
  if (!btn) return;
  const sel = getSelectedLayer();
  const onKf = sel && findKfIndex(sel, app.time) >= 0;
  btn.classList.toggle('kf-remove', Boolean(onKf));
  btn.classList.toggle('kf-add', Boolean(sel && !onKf));
}

function closeSolidPanel() {
  if (solidPanel) solidPanel.classList.remove('open');
  slState.dials = [];
}

function slMakeDial(dialEl, cfg) {
  return createSmoothDial(dialEl, Object.assign({}, cfg, {
    clsPrefix: 'mv', major: 10, mid: 5, int: true,
    onDown: () => pushHistory(),
    onEnd: () => saveProjects()
  }));
}

function openSolidPanel() {
  const sel = getSelectedLayer();
  if (!sel || sel.type !== 'solid') { closeSolidPanel(); return; }
  const dims = slCompDims();
  if (!sel.solidW) sel.solidW = dims.w;
  if (!sel.solidH) sel.solidH = dims.h;
  if (!sel.color) sel.color = '#1A1A2E';

  solidPanel.classList.add('open');
  slState.dials = [];
  const isAdj = slState.tab === 'adjust';

  solidPanel.innerHTML = `
    <div class="mv-rail">
      <div class="mv-rail-top">
        <button class="mv-rail-btn" id="slCloseBtn" title="Close">
          <svg width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg>
        </button>
        ${isAdj ? `
          <div class="mv-rail-sep"></div>
          <button class="mv-rail-btn" id="slKfBtn" title="Toggle Keyframe">
            <svg width="22" height="22" viewBox="0 0 24 24"><polygon points="12 3 21 12 12 21 3 12"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/></svg>
          </button>
          <button class="mv-rail-btn" id="slEaseBtn" title="Easing Curve">
            <svg width="21" height="21" viewBox="0 0 24 24"><path d="M4 19V5M4 19h16"/><path d="M5 17c4 0 5-10 14-10"/></svg>
          </button>
        ` : ''}
      </div>
      ${isAdj ? `
        <button class="mv-rail-btn" id="slMoreBtn" title="More Options">
          <svg width="20" height="20" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="19" r="1.6" fill="currentColor"/></svg>
        </button>
      ` : '<div></div>'}
    </div>
    <div class="sl-main">
      <div class="mv-tabs">
        <button class="mv-tab ${isAdj ? 'active' : ''}" data-sl-tab="adjust">Adjust</button>
        <button class="mv-tab ${!isAdj ? 'active' : ''}" data-sl-tab="color">Color</button>
      </div>
      <div class="sl-body" id="slBody"></div>
    </div>
  `;

  solidPanel.querySelector('#slCloseBtn').onclick = () => { app.activeTool = null; renderEditor(); };
  if (isAdj) {
    solidPanel.querySelector('#slKfBtn').onclick = () => { if (typeof toggleKeyframeAtPlayhead === 'function') toggleKeyframeAtPlayhead(); slSyncKfBtn(); };
    solidPanel.querySelector('#slEaseBtn').onclick = () => { if (typeof openGraphEditor === 'function') openGraphEditor(); };
    const moreBtn = solidPanel.querySelector('#slMoreBtn');
    moreBtn.onclick = e => { if (typeof togglePropMoreMenu === 'function') togglePropMoreMenu(e, moreBtn); };
  }
  solidPanel.querySelectorAll('[data-sl-tab]').forEach(b => b.onclick = () => {
    slState.tab = b.dataset.slTab;
    openSolidPanel();
  });

  const body = solidPanel.querySelector('#slBody');
  if (isAdj) renderSolidAdjustTab(body, sel);
  else renderSolidColorTab(body, sel);
  slSyncKfBtn();
}

function renderSolidAdjustTab(body, sel) {
  const linkSvg = slState.lockAspect
    ? '<svg width="18" height="18" viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>'
    : '<svg width="18" height="18" viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/><line x1="2" y1="2" x2="22" y2="22"/></svg>';

  body.innerHTML = `
    <div class="sl-info-row">
      <div class="sl-info-left">
        <div class="sl-swatch-lg" style="background:${safeColor(sel.color, '#1A1A2E')}"></div>
        <div class="sl-info-txt">
          <strong>Layer Solid</strong>
          <small id="slDimsTxt">${Math.round(sel.solidW)} × ${Math.round(sel.solidH)} px</small>
        </div>
      </div>
      <button class="sl-lock-btn ${slState.lockAspect ? 'active' : ''}" id="slLockBtn" title="Lock Aspect Ratio">${linkSvg}</button>
    </div>
    <div class="mv-row"><div class="mv-dial" id="slDialW"></div></div>
    <div class="mv-row"><div class="mv-dial" id="slDialH"></div></div>
    <button class="sl-comp-btn" id="slCompBtn">
      <svg width="20" height="20" viewBox="0 0 24 24"><path d="M4 8V5h3M20 8V5h-3M4 16v3h3M20 16v3h-3"/><rect x="7" y="9" width="10" height="6" rx="1"/></svg>
      <div>
        <strong>Make Comp Size</strong>
        <small>Same size as the composition</small>
      </div>
    </button>
  `;

  const dimsTxt = body.querySelector('#slDimsTxt');
  const applyDims = () => {
    dimsTxt.textContent = `${Math.round(sel.solidW)} × ${Math.round(sel.solidH)} px`;
    buildLayerVisual(sel);
    syncHierarchyAndTransforms();
    slState.dials.forEach(d => d.render());
  };

  slState.dials.push(slMakeDial(body.querySelector('#slDialW'), {
    label: 'Width', ppu: 4.5, min: 16, max: 4096,
    get: () => sel.solidW,
    set: v => {
      const ratio = sel.solidH / Math.max(1, sel.solidW);
      sel.solidW = v;
      if (slState.lockAspect) sel.solidH = clamp(Math.round(v * ratio), 16, 4096);
      applyDims();
    }
  }));

  slState.dials.push(slMakeDial(body.querySelector('#slDialH'), {
    label: 'Height', ppu: 4.5, min: 16, max: 4096,
    get: () => sel.solidH,
    set: v => {
      const ratio = sel.solidW / Math.max(1, sel.solidH);
      sel.solidH = v;
      if (slState.lockAspect) sel.solidW = clamp(Math.round(v * ratio), 16, 4096);
      applyDims();
    }
  }));

  body.querySelector('#slLockBtn').onclick = () => {
    slState.lockAspect = !slState.lockAspect;
    openSolidPanel();
  };

  body.querySelector('#slCompBtn').onclick = () => {
    pushHistory();
    const d = slCompDims();
    sel.solidW = d.w;
    sel.solidH = d.h;
    sel.px = 0; sel.py = 0; sel.scale = 1;
    applyDims();
    saveProjects();
    showToast(`Set to ${d.w} × ${d.h} px`);
  };

  requestAnimationFrame(() => slState.dials.forEach(d => d.render()));
}

function renderSolidColorTab(body, sel) {
  slState.hsv = hexToHsv(sel.color || '#1A1A2E');

  body.innerHTML = `
    <div class="sl-col-lbl">Color</div>
    <div class="sl-picker-grid">
      <div class="sl-sv-box" id="slSvBox">
        <div class="sl-sv-white"></div>
        <div class="sl-sv-black"></div>
        <div class="sl-sv-thumb" id="slSvThumb"></div>
      </div>
      <div class="sl-vbar sl-hue-bar" id="slHueBar">
        <div class="sl-vbar-thumb" id="slHueThumb"></div>
      </div>
      <div class="sl-vbar sl-alpha-bar" id="slAlphaBar">
        <div class="sl-alpha-fill" id="slAlphaFill"></div>
        <div class="sl-vbar-thumb" id="slAlphaThumb"></div>
      </div>
    </div>

    <div class="sl-hex-row">
      <div class="sl-hex-swatch" id="slHexSwatch"></div>
      <input class="sl-hex-inp" id="slHexInp" type="text" maxlength="7" value="${safeColor(sel.color, '#1A1A2E').toUpperCase()}">
      <div class="sl-alpha-txt" id="slAlphaTxt">${Math.round((sel.opacity ?? 1) * 100)}%</div>
      <button class="sl-drop-btn" id="slDropBtn" title="Pick Color">
        <svg width="18" height="18" viewBox="0 0 24 24"><path d="M19.5 4.5a2.1 2.1 0 0 0-3 0L13 8l-1.5-1.5-1.4 1.4L11.6 9.4 5 16v3h3l6.6-6.6 1.5 1.5 1.4-1.4L16 11l3.5-3.5a2.1 2.1 0 0 0 0-3z"/></svg>
        <input type="color" id="slNativePick" value="${safeColor(sel.color, '#1A1A2E')}">
      </button>
    </div>

    <div class="sl-pal-row" id="slPalRow"></div>
  `;

  const svBox = body.querySelector('#slSvBox');
  const svThumb = body.querySelector('#slSvThumb');
  const hueBar = body.querySelector('#slHueBar');
  const hueThumb = body.querySelector('#slHueThumb');
  const alphaBar = body.querySelector('#slAlphaBar');
  const alphaFill = body.querySelector('#slAlphaFill');
  const alphaThumb = body.querySelector('#slAlphaThumb');
  const hexSwatch = body.querySelector('#slHexSwatch');
  const hexInp = body.querySelector('#slHexInp');
  const alphaTxt = body.querySelector('#slAlphaTxt');
  const nativePick = body.querySelector('#slNativePick');

  function syncPickerUI(updateHexInput = true) {
    const { h, s, v } = slState.hsv;
    const pureHue = hsvToHex(h, 1, 1);
    const hex = hsvToHex(h, s, v);
    const op = sel.opacity ?? 1;

    svBox.style.background = pureHue;
    svThumb.style.left = (s * 100) + '%';
    svThumb.style.top = ((1 - v) * 100) + '%';
    hueThumb.style.top = ((h / 360) * 100) + '%';
    alphaFill.style.background = `linear-gradient(to bottom, ${hex}, transparent)`;
    alphaThumb.style.top = ((1 - op) * 100) + '%';

    hexSwatch.style.background = hex;
    hexSwatch.style.opacity = op;
    if (updateHexInput) hexInp.value = hex;
    nativePick.value = hex;
    alphaTxt.textContent = Math.round(op * 100) + '%';
  }

  function applyColor() {
    sel.color = hsvToHex(slState.hsv.h, slState.hsv.s, slState.hsv.v);
    syncHierarchyAndTransforms();
    syncPickerUI(true);
  }

  function bindDrag(el, onMove) {
    let down = false;
    const handle = e => {
      const r = el.getBoundingClientRect();
      onMove(clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1), clamp((e.clientY - r.top) / Math.max(1, r.height), 0, 1));
    };
    el.addEventListener('pointerdown', e => { down = true; pushHistory(); el.setPointerCapture(e.pointerId); handle(e); });
    el.addEventListener('pointermove', e => { if (down) handle(e); });
    const end = () => { if (down) { down = false; saveProjects(); } };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }

  bindDrag(svBox, (nx, ny) => { slState.hsv.s = nx; slState.hsv.v = 1 - ny; applyColor(); });
  bindDrag(hueBar, (_, ny) => { slState.hsv.h = ny * 359.9; applyColor(); });
  bindDrag(alphaBar, (_, ny) => {
    setProp('opacity', Number((1 - ny).toFixed(2)), false);
    syncPickerUI(false);
  });

  hexInp.addEventListener('input', () => {
    const val = hexInp.value.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(val)) {
      sel.color = val.toUpperCase();
      slState.hsv = hexToHsv(sel.color);
      syncHierarchyAndTransforms();
      syncPickerUI(false);
      saveProjects();
    }
  });

  nativePick.addEventListener('input', e => {
    sel.color = e.target.value.toUpperCase();
    slState.hsv = hexToHsv(sel.color);
    syncHierarchyAndTransforms();
    syncPickerUI(true);
    saveProjects();
  });

  nativePick.style.display = 'none';
  body.querySelector('#slDropBtn').onclick = () => {
    kfPickViewportColor(hex => {
      sel.color = hex;
      slState.hsv = hexToHsv(hex);
      syncHierarchyAndTransforms();
      syncPickerUI(true);
    }, () => { pushHistory(); }, () => { saveProjects(); });
  };

  function renderPalette() {
    const palRow = body.querySelector('#slPalRow');
    palRow.innerHTML = `
      <div class="sl-pal-lbl">Saved<br>Palette</div>
      <button class="sl-pal-add" id="slPalAddBtn" title="Save Color">+</button>
      ${slState.palette.map((c, i) => `<button class="sl-pal-dot" data-pal-idx="${i}" style="background:${c}"></button>`).join('')}
      <span class="sl-pal-hint">Long-press to delete</span>
    `;
    palRow.querySelector('#slPalAddBtn').onclick = () => {
      const hex = (sel.color || '#1A1A2E').toUpperCase();
      if (!slState.palette.includes(hex)) {
        slState.palette.unshift(hex);
        if (slState.palette.length > 12) slState.palette.pop();
        slSavePalette();
        renderPalette();
        showToast('Saved to palette');
      }
    };
    palRow.querySelectorAll('[data-pal-idx]').forEach(btn => {
      let t = 0, held = false;
      btn.addEventListener('pointerdown', () => {
        held = false;
        t = setTimeout(() => {
          held = true;
          slState.palette.splice(Number(btn.dataset.palIdx), 1);
          slSavePalette();
          renderPalette();
          if (navigator.vibrate) navigator.vibrate(15);
          showToast('Removed color');
        }, 500);
      });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => btn.addEventListener(ev, () => clearTimeout(t)));
      btn.addEventListener('contextmenu', e => e.preventDefault());
      btn.onclick = () => {
        if (held) { held = false; return; }
        pushHistory();
        sel.color = slState.palette[Number(btn.dataset.palIdx)];
        slState.hsv = hexToHsv(sel.color);
        syncHierarchyAndTransforms();
        syncPickerUI(true);
        saveProjects();
      };
    });
  }

  syncPickerUI(true);
  renderPalette();
}

function kfPickViewportColor(onPick, onStart, onDone) {
  if (typeof renderer === 'undefined' || !canvasShell) return;
  renderer.render(scene, app.free3DMode ? orbitCamera : mainCamera);
  const src = renderer.domElement;
  const c = document.createElement('canvas');
  c.width = src.width || 1; c.height = src.height || 1;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(src, 0, 0);

  const ov = document.createElement('div');
  ov.style.cssText = 'position:absolute;inset:0;z-index:99;touch-action:none;cursor:crosshair';
  const ring = document.createElement('div');
  ring.style.cssText = 'position:absolute;width:44px;height:44px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 1.5px #000,0 4px 12px rgba(0,0,0,.45);transform:translate(-50%,-125%);pointer-events:none;display:none';
  ov.appendChild(ring);
  canvasShell.appendChild(ov);
  showToast('Tap or drag on preview to pick color');

  let started = false;
  const sample = e => {
    const r = ov.getBoundingClientRect();
    const nx = clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1);
    const ny = clamp((e.clientY - r.top) / Math.max(1, r.height), 0, 1);
    const px = Math.min(c.width - 1, Math.floor(nx * c.width));
    const py = Math.min(c.height - 1, Math.floor(ny * c.height));
    const d = ctx.getImageData(px, py, 1, 1).data;
    const hex = ('#' + [d[0], d[1], d[2]].map(v => v.toString(16).padStart(2, '0')).join('')).toUpperCase();
    ring.style.display = 'block';
    ring.style.left = (nx * 100) + '%';
    ring.style.top = (ny * 100) + '%';
    ring.style.background = hex;
    if (!started) { started = true; if (onStart) onStart(); }
    onPick(hex);
  };
  ov.addEventListener('pointerdown', e => { e.stopPropagation(); ov.setPointerCapture(e.pointerId); sample(e); });
  ov.addEventListener('pointermove', e => { if (started) { e.stopPropagation(); sample(e); } });
  const finish = e => { e.stopPropagation(); ov.remove(); if (started && onDone) onDone(); };
  ov.addEventListener('pointerup', finish);
  ov.addEventListener('pointercancel', finish);
}
