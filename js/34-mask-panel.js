/* ============================================================================
   34. MASK PANEL — Multi-Mask Pills, 7 Blend Modes, Trackpad, Feather & Roto
   ============================================================================ */
(function () {
  const STYLE_ID = 'maskPanelStyles';
  let st = document.getElementById(STYLE_ID);
  if (!st) {
    st = document.createElement('style');
    st.id = STYLE_ID;
    document.head.appendChild(st);
  }
  st.textContent = `
    .mk-panel {
      position: fixed; left: 0; right: 0; bottom: 0; z-index: 62;
      background: #0a0c0f; border-top: 1px solid rgba(255,255,255,0.08);
      display: none; flex-direction: column; user-select: none; -webkit-user-select: none;
      padding-bottom: env(safe-area-inset-bottom, 0px);
      box-shadow: 0 -10px 28px rgba(0,0,0,0.55);
    }
    .mk-panel.open { display: flex; }
    .mk-tabs {
      display: flex; align-items: center; height: 40px;
      border-bottom: 1px solid rgba(255,255,255,0.07); padding: 0 6px;
    }
    .mk-done-btn {
      width: 38px; height: 34px; border: none; background: transparent;
      color: #7EE8C4; display: flex; align-items: center; justify-content: center;
      border-radius: 8px; flex-shrink: 0; cursor: pointer;
    }
    .mk-done-btn:active { background: rgba(126,232,196,0.14); }
    .mk-tab {
      flex: 1; height: 40px; border: none; background: transparent;
      color: rgba(255,255,255,0.58); font-size: 13px; font-weight: 600;
      position: relative; cursor: pointer;
    }
    .mk-tab.active { color: #7EE8C4; }
    .mk-tab.active::after {
      content: ''; position: absolute; left: 20%; right: 20%; bottom: 0;
      height: 2px; background: #7EE8C4; border-radius: 2px;
    }
    .mk-body { display: flex; flex-direction: column; min-height: 158px; max-height: 40vh; overflow-y: auto; }
    .mk-pad-wrap { padding: 12px 12px 14px; display: flex; flex-direction: column; gap: 11px; }
    .mk-muted { color: rgba(255,255,255,0.48); font-size: 12.5px; }

    /* Mask pills row */
    .mk-pills-row {
      display: flex; align-items: center; gap: 8px; overflow-x: auto;
      scrollbar-width: none; padding-bottom: 1px;
    }
    .mk-pills-row::-webkit-scrollbar { display: none; }
    .mk-pill {
      height: 30px; padding: 0 11px; border-radius: 9px; flex-shrink: 0;
      border: 1px solid rgba(255,255,255,0.12); background: #14181f; color: #e5e7eb;
      font-size: 12.5px; font-weight: 600; display: inline-flex; align-items: center; gap: 6px;
      cursor: pointer;
    }
    .mk-pill.active { background: #7EE8C4; border-color: #7EE8C4; color: #05130a; }
    .mk-pill:active { transform: scale(0.97); }

    /* Add shape buttons */
    .mk-add-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    .mk-add-btn {
      height: 36px; border-radius: 9px; border: 1px solid rgba(255,255,255,0.1);
      background: #14181f; color: #e5e7eb; font-size: 12.5px; font-weight: 600;
      display: flex; align-items: center; justify-content: center; gap: 6px; cursor: pointer;
    }
    .mk-add-btn:active { background: #1d242e; transform: scale(0.98); }

    /* Masks bottom properties bar */
    .mk-props-bar {
      display: flex; align-items: center; gap: 10px; padding-top: 2px; position: relative;
    }
    .mk-mode-trigger {
      height: 32px; padding: 0 8px 0 4px; border: none; background: transparent;
      color: rgba(255,255,255,0.55); font-size: 12.5px; font-weight: 600;
      display: inline-flex; align-items: center; gap: 6px; cursor: pointer; flex-shrink: 0;
    }
    .mk-mode-trigger b { color: #7EE8C4; font-weight: 700; }
    .mk-inv-wrap {
      flex: 1; display: flex; align-items: center; justify-content: space-between;
      gap: 10px; padding: 0 4px; min-width: 0;
    }
    .mk-inv-lbl { font-size: 12.5px; font-weight: 600; color: rgba(255,255,255,0.68); }
    .mk-switch {
      width: 42px; height: 24px; border-radius: 999px; border: none; padding: 2px;
      background: #2b313c; position: relative; cursor: pointer; flex-shrink: 0;
      transition: background 0.16s ease;
    }
    .mk-switch::after {
      content: ''; position: absolute; left: 2px; top: 2px; width: 20px; height: 20px;
      border-radius: 50%; background: #e5e7eb; transition: transform 0.16s ease;
    }
    .mk-switch.on { background: #7EE8C4; }
    .mk-switch.on::after { transform: translateX(18px); background: #ffffff; }
    .mk-sq-btn {
      width: 34px; height: 32px; border-radius: 9px; flex-shrink: 0;
      border: 1px solid rgba(255,255,255,0.09); background: #14181f; color: #d1d5db;
      display: flex; align-items: center; justify-content: center; cursor: pointer;
    }
    .mk-sq-btn:active { background: #1f2630; }
    .mk-sq-btn.danger {
      color: #f87171; background: rgba(248,113,113,0.1); border-color: rgba(248,113,113,0.22);
    }

    /* Mode dropdown menu */
    .mk-mode-pop {
      position: fixed; left: 14px; bottom: 58px; z-index: 80;
      width: 146px; background: #11151b; border: 1px solid rgba(255,255,255,0.11);
      border-radius: 12px; padding: 6px 4px;
      box-shadow: 0 14px 36px rgba(0,0,0,0.72); display: none; flex-direction: column; gap: 2px;
    }
    .mk-mode-pop.open { display: flex; }
    .mk-mode-opt {
      height: 36px; padding: 0 14px; border: none; border-radius: 8px;
      background: transparent; color: #e5e7eb; text-align: left;
      font-size: 13.5px; font-weight: 500; cursor: pointer;
    }
    .mk-mode-opt:active { background: rgba(255,255,255,0.07); }
    .mk-mode-opt.active { color: #7EE8C4; font-weight: 700; }

    .mk-icon-btn {
      width: 28px; height: 28px; border-radius: 8px; border: none;
      background: transparent; color: rgba(255,255,255,0.72);
      display: flex; align-items: center; justify-content: center; cursor: pointer;
    }
    .mk-icon-btn:active { background: rgba(255,255,255,0.08); }
    .mk-icon-btn.on { color: #7EE8C4; }

    /* Draw tab */
    .mk-draw-shell { display: flex; min-height: 222px; }
    .mk-left-rail {
      width: 40px; flex-shrink: 0; border-right: 1px solid rgba(255,255,255,0.07);
      display: flex; flex-direction: column; align-items: center; gap: 14px;
      padding: 12px 0;
    }
    .mk-kf-btn {
      width: 28px; height: 28px; border: none; background: transparent;
      color: rgba(255,255,255,0.52); display: flex; align-items: center; justify-content: center; cursor: pointer;
    }
    .mk-kf-btn.on { color: #7EE8C4; }
    .mk-draw-main { flex: 1; display: flex; flex-direction: column; min-width: 0; position: relative; }
    .mk-draw-top {
      display: flex; align-items: center; justify-content: space-between;
      padding: 7px 10px 5px; gap: 8px;
    }
    .mk-seg {
      display: inline-flex; background: #151920; border: 1px solid rgba(255,255,255,0.08);
      border-radius: 9px; padding: 2px; gap: 2px;
    }
    .mk-seg-btn {
      height: 27px; padding: 0 11px; border: none; border-radius: 7px;
      background: transparent; color: rgba(255,255,255,0.72);
      font-size: 12px; font-weight: 600; display: flex; align-items: center; gap: 5px; cursor: pointer;
    }
    .mk-seg-btn.active { background: #7EE8C4; color: #05130a; }
    .mk-pad {
      flex: 1; min-height: 122px; position: relative; margin: 0 8px;
      border-radius: 10px; background: radial-gradient(circle at center, rgba(255,255,255,0.025), transparent 72%);
      touch-action: none; display: flex; flex-direction: column; justify-content: space-between; padding: 6px 10px;
    }
    .mk-readout { font-size: 12px; font-weight: 700; color: #e5e7eb; line-height: 1.35; pointer-events: none; }
    .mk-readout-sub { font-size: 11px; font-weight: 500; color: rgba(255,255,255,0.45); }
    .mk-pad-center {
      position: absolute; left: 50%; top: 52%; transform: translate(-50%, -50%);
      font-size: 12px; color: rgba(255,255,255,0.3); pointer-events: none;
    }
    .mk-pad-foot {
      display: flex; justify-content: space-between; font-size: 11px;
      color: rgba(255,255,255,0.42); pointer-events: none;
    }
    .mk-pad-foot b { color: rgba(255,255,255,0.85); font-weight: 600; }
    .mk-draw-bot {
      display: flex; align-items: center; justify-content: space-between;
      padding: 6px 10px 9px; gap: 8px;
    }
    .mk-stepper {
      display: inline-flex; align-items: center; gap: 3px;
      background: #14181f; border: 1px solid rgba(255,255,255,0.08);
      border-radius: 9px; padding: 2px 4px;
    }
    .mk-step-btn {
      width: 24px; height: 24px; border: none; background: transparent;
      color: #cbd5e1; font-size: 14px; font-weight: 700; cursor: pointer;
    }
    .mk-step-lbl { min-width: 30px; text-align: center; font-size: 11.5px; font-weight: 700; color: #e5e7eb; }
    .mk-mode-row { display: flex; flex: 1; gap: 5px; justify-content: flex-end; }
    .mk-mode-btn {
      flex: 1; max-width: 82px; height: 29px; border-radius: 9px;
      border: 1px solid rgba(255,255,255,0.08); background: #14181f;
      color: rgba(255,255,255,0.72); font-size: 12px; font-weight: 600; cursor: pointer;
    }
    .mk-mode-btn.active { background: #7EE8C4; border-color: #7EE8C4; color: #05130a; }

    .mk-pop {
      position: absolute; right: 10px; top: 38px; z-index: 75;
      background: #151a22; border: 1px solid rgba(255,255,255,0.12);
      border-radius: 11px; padding: 4px; min-width: 158px;
      box-shadow: 0 12px 26px rgba(0,0,0,0.65); display: none; flex-direction: column;
    }
    .mk-pop.open { display: flex; }
    .mk-pop button {
      border: none; background: transparent; color: #e5e7eb; text-align: left;
      padding: 8px 10px; border-radius: 8px; font-size: 12.5px; font-weight: 500; cursor: pointer;
    }
    .mk-pop button:active { background: rgba(255,255,255,0.08); }
    .mk-pop button.danger { color: #f87171; }

    /* Feather ruler rows */
    .mk-feather-shell { display: flex; }
    .mk-feather-rail {
      width: 38px; flex-shrink: 0; border-right: 1px solid rgba(255,255,255,0.07);
      display: flex; flex-direction: column; align-items: center;
      padding-top: 34px; gap: 38px;
    }
    .mk-feather-wrap { flex: 1; min-width: 0; padding: 8px 12px 12px; display: flex; flex-direction: column; gap: 8px; }
    .mk-f-head { font-size: 12px; font-weight: 600; color: rgba(255,255,255,0.56); }
    .mk-ruler-col { min-width: 0; }
    .mk-ruler-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 3px; }
    .mk-ruler-lbl { font-size: 12.5px; font-weight: 600; color: #e5e7eb; }
    .mk-ruler-lbl.active { color: #7EE8C4; }
    .mk-val-pill {
      border: none; background: #7EE8C4; color: #05130a; font-size: 11.5px; font-weight: 700;
      padding: 2px 9px; border-radius: 7px; cursor: pointer;
    }
    .mk-ruler-track {
      position: relative; height: 28px; border-radius: 6px; background: #0f1319;
      border: 1px solid rgba(255,255,255,0.05); overflow: hidden; touch-action: none;
    }
    .mk-ruler-canvas { width: 100%; height: 100%; display: block; }
    .mk-ruler-needle {
      position: absolute; left: 50%; top: 0; bottom: 0; width: 2px;
      transform: translateX(-50%); background: #7EE8C4; pointer-events: none;
    }

    /* Viewport overlay & hint pill */
    #maskOverlaySvg {
      position: absolute; inset: 0; width: 100%; height: 100%;
      pointer-events: none; z-index: 17; overflow: visible;
    }
    #maskVpHint {
      position: absolute; left: 50%; top: 10px; transform: translateX(-50%);
      z-index: 18; background: rgba(12,15,20,0.84); border: 1px solid rgba(255,255,255,0.12);
      color: rgba(255,255,255,0.88); font-size: 11.5px; font-weight: 600;
      padding: 5px 12px; border-radius: 999px; white-space: nowrap;
      pointer-events: none; display: none; backdrop-filter: blur(8px);
    }
    #maskVpHint.visible { display: block; }
  `;

  const MASK_MODES = [
    { id: 'none', label: 'None' },
    { id: 'add', label: 'Add' },
    { id: 'subtract', label: 'Subtract' },
    { id: 'intersect', label: 'Intersect' },
    { id: 'lighten', label: 'Lighten' },
    { id: 'darken', label: 'Darken' },
    { id: 'difference', label: 'Difference' }
  ];

  const mkState = {
    open: false,
    tab: 'masks',       // 'masks' | 'draw' | 'feather' | 'roto'
    tool: 'select',     // 'select' | 'pen'
    activeMaskId: null,
    selPt: -1,
    selHandle: null,    // null | 'in' | 'out'
    showGuides: true,
    cursorX: 960,
    cursorY: 540,
    cursorReady: false,
    menuOpen: false,
    modeMenuOpen: false,
    activeFeatherKey: '',
    rotoMode: 'add',
    rotoSize: 48
  };

  // GPU texture cache per layerId
  const mkCache = new Map();
  let mkPanel = null;
  let mkModePop = null;
  let mkSvg = null;
  let mkHint = null;
  let mkNextId = 1;

  function mkCompDims() {
    const p = app.project;
    if (!p) return { w: 1920, h: 1080 };
    if (typeof computeResolutionDims === 'function') {
      return computeResolutionDims(p.ratioW || 16, p.ratioH || 9, p.resolution || '1080p');
    }
    return { w: p.width || 1920, h: p.height || 1080 };
  }

  function mkEnsureDOM() {
    const host = document.getElementById('editorScreen') || document.body;
    if (!mkPanel) {
      mkPanel = document.createElement('div');
      mkPanel.id = 'maskPanel';
      mkPanel.className = 'mk-panel';
      host.appendChild(mkPanel);
    }
    if (!mkModePop) {
      mkModePop = document.createElement('div');
      mkModePop.id = 'mkModePop';
      mkModePop.className = 'mk-mode-pop';
      host.appendChild(mkModePop);
    }
    const shell = document.getElementById('canvasShell');
    if (shell && !mkSvg) {
      mkSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      mkSvg.id = 'maskOverlaySvg';
      shell.appendChild(mkSvg);
    }
    if (shell && !mkHint) {
      mkHint = document.createElement('div');
      mkHint.id = 'maskVpHint';
      shell.appendChild(mkHint);
    }
  }

  function mkEnsureLayerMasks(layer) {
    if (!layer) return [];
    if (!Array.isArray(layer.masks)) layer.masks = [];
    return layer.masks;
  }

  function mkActiveMask(layer) {
    const list = mkEnsureLayerMasks(layer);
    if (!list.length) { mkState.activeMaskId = null; return null; }
    let m = list.find(x => x.id === mkState.activeMaskId);
    if (!m) { m = list[0]; mkState.activeMaskId = m.id; }
    return m;
  }

  function mkModeLabel(mode) {
    const f = MASK_MODES.find(x => x.id === (mode || 'add'));
    return f ? f.label : 'Add';
  }

  function mkKindIcon(kind) {
    if (kind === 'ellipse') {
      return '<svg width="13" height="13" viewBox="0 0 24 24"><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="2.1"/></svg>';
    }
    if (kind === 'pen') {
      return '<svg width="13" height="13" viewBox="0 0 24 24"><path d="M12 19l7-7 3 3-7 7-3-3zM18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" fill="none" stroke="currentColor" stroke-width="1.9"/></svg>';
    }
    return '<svg width="13" height="13" viewBox="0 0 24 24"><rect x="4" y="6" width="16" height="12" rx="1.5" fill="none" stroke="currentColor" stroke-width="2.1"/></svg>';
  }

  function mkMakeRectPoints(w, h) {
    const x0 = Math.round(w * 0.15), x1 = Math.round(w * 0.85);
    const y0 = Math.round(h * 0.15), y1 = Math.round(h * 0.85);
    return [
      { x: x0, y: y0, inX: x0, inY: y0, outX: x0, outY: y0, mode: 'corner' },
      { x: x1, y: y0, inX: x1, inY: y0, outX: x1, outY: y0, mode: 'corner' },
      { x: x1, y: y1, inX: x1, inY: y1, outX: x1, outY: y1, mode: 'corner' },
      { x: x0, y: y1, inX: x0, inY: y1, outX: x0, outY: y1, mode: 'corner' }
    ];
  }

  function mkMakeEllipsePoints(w, h) {
    const cx = w * 0.5, cy = h * 0.5, rx = w * 0.35, ry = h * 0.35;
    const k = 0.55228475;
    const kx = rx * k, ky = ry * k;
    return [
      { x: cx, y: cy - ry, inX: cx - kx, inY: cy - ry, outX: cx + kx, outY: cy - ry, mode: 'smooth' },
      { x: cx + rx, y: cy, inX: cx + rx, inY: cy - ky, outX: cx + rx, outY: cy + ky, mode: 'smooth' },
      { x: cx, y: cy + ry, inX: cx + kx, inY: cy + ry, outX: cx - kx, outY: cy + ry, mode: 'smooth' },
      { x: cx - rx, y: cy, inX: cx - rx, inY: cy + ky, outX: cx - rx, outY: cy - ky, mode: 'smooth' }
    ];
  }

  function mkNextName(list) {
    let n = list.length + 1;
    const used = new Set(list.map(m => m.name));
    while (used.has('Mask ' + n)) n++;
    return 'Mask ' + n;
  }

  function mkCreateMask(kind) {
    const sel = getSelectedLayer();
    if (!sel) return;
    const list = mkEnsureLayerMasks(sel);
    const { w, h } = mkCompDims();
    pushHistory();
    const pts = kind === 'rect' ? mkMakeRectPoints(w, h) : (kind === 'ellipse' ? mkMakeEllipsePoints(w, h) : []);
    const mask = {
      id: 'mk-' + Date.now().toString(36) + '-' + (mkNextId++),
      name: mkNextName(list),
      kind: kind,
      mode: 'add',
      invert: false,
      enabled: true,
      closed: kind !== 'pen',
      feather: 0,
      expansion: 0,
      opacity: 100,
      points: pts,
      kf: []
    };
    list.push(mask);
    mkState.activeMaskId = mask.id;
    mkState.modeMenuOpen = false;
    mkState.menuOpen = false;
    if (list.length === 1 || kind === 'pen') {
      mkState.tab = 'draw';
      mkState.tool = kind === 'pen' ? 'pen' : 'select';
    }
    mkState.selPt = pts.length ? pts.length - 1 : -1;
    mkState.selHandle = null;
    if (pts.length) {
      mkState.cursorX = pts[pts.length - 1].x;
      mkState.cursorY = pts[pts.length - 1].y;
    } else {
      mkState.cursorX = Math.round(w * 0.5);
      mkState.cursorY = Math.round(h * 0.5);
    }
    mkState.cursorReady = true;
    saveProjects();
    syncHierarchyAndTransforms();
    renderMaskPanel();
    updateMaskOverlay();
  }

  function mkDuplicateActiveMask() {
    const sel = getSelectedLayer();
    if (!sel) return;
    const list = mkEnsureLayerMasks(sel);
    const mask = mkActiveMask(sel);
    if (!mask) return;
    pushHistory();
    const copy = JSON.parse(JSON.stringify(mask));
    copy.id = 'mk-' + Date.now().toString(36) + '-' + (mkNextId++);
    copy.name = mkNextName(list);
    list.push(copy);
    mkState.activeMaskId = copy.id;
    mkState.selPt = copy.points && copy.points.length ? copy.points.length - 1 : -1;
    mkState.selHandle = null;
    mkState.modeMenuOpen = false;
    saveProjects();
    syncHierarchyAndTransforms();
    renderMaskPanel();
    updateMaskOverlay();
    showToast('Duplicated ' + mask.name);
  }

  // ---------- Keyframe evaluation ----------
  function mkEvalMask(mask, t) {
    const kfs = mask.kf;
    if (!kfs || !kfs.length) return mask;
    if (kfs.length === 1 || t <= kfs[0].time) {
      const k = kfs[0];
      return Object.assign({}, mask, {
        feather: k.feather ?? mask.feather,
        expansion: k.expansion ?? mask.expansion,
        opacity: k.opacity ?? mask.opacity,
        points: k.points || mask.points
      });
    }
    const last = kfs[kfs.length - 1];
    if (t >= last.time) {
      return Object.assign({}, mask, {
        feather: last.feather ?? mask.feather,
        expansion: last.expansion ?? mask.expansion,
        opacity: last.opacity ?? mask.opacity,
        points: last.points || mask.points
      });
    }
    let a = kfs[0], b = last;
    for (let i = 0; i < kfs.length - 1; i++) {
      if (t >= kfs[i].time && t <= kfs[i + 1].time) { a = kfs[i]; b = kfs[i + 1]; break; }
    }
    const u0 = Math.max(0, Math.min(1, (t - a.time) / Math.max(0.0001, b.time - a.time)));
    const u = ((a.interp || a.bezier) && typeof evalSegmentEase === 'function') ? evalSegmentEase(a, u0) : u0;
    const lerp = (v0, v1) => v0 + (v1 - v0) * u;
    let pts = a.points || mask.points;
    if (a.points && b.points && a.points.length === b.points.length) {
      pts = a.points.map((p0, i) => {
        const p1 = b.points[i];
        return {
          x: lerp(p0.x, p1.x), y: lerp(p0.y, p1.y),
          inX: lerp(p0.inX ?? p0.x, p1.inX ?? p1.x),
          inY: lerp(p0.inY ?? p0.y, p1.inY ?? p1.y),
          outX: lerp(p0.outX ?? p0.x, p1.outX ?? p1.x),
          outY: lerp(p0.outY ?? p0.y, p1.outY ?? p1.y),
          mode: p0.mode || 'corner'
        };
      });
    }
    return Object.assign({}, mask, {
      feather: lerp(a.feather ?? 0, b.feather ?? 0),
      expansion: lerp(a.expansion ?? 0, b.expansion ?? 0),
      opacity: lerp(a.opacity ?? 100, b.opacity ?? 100),
      points: pts
    });
  }

  function mkHasKfAt(mask, t) {
    return Boolean(mask && mask.kf && mask.kf.some(k => Math.abs(k.time - t) < 0.04));
  }

  function mkToggleKf(mask) {
    if (!mask) return;
    if (!Array.isArray(mask.kf)) mask.kf = [];
    const t = Number((app.time || 0).toFixed(3));
    const idx = mask.kf.findIndex(k => Math.abs(k.time - t) < 0.04);
    pushHistory();
    if (idx >= 0) {
      mask.kf.splice(idx, 1);
      showToast('Mask keyframe removed');
    } else {
      mask.kf.push({
        time: t,
        feather: mask.feather || 0,
        expansion: mask.expansion || 0,
        opacity: mask.opacity ?? 100,
        points: JSON.parse(JSON.stringify(mask.points || []))
      });
      mask.kf.sort((a, b) => a.time - b.time);
      showToast('Mask keyframe added');
    }
    saveProjects();
    renderMaskPanel();
  }

  function mkTouchKfIfKeyframed(mask) {
    if (!mask || !mask.kf || !mask.kf.length) return;
    const t = Number((app.time || 0).toFixed(3));
    const snap = {
      time: t,
      feather: mask.feather || 0,
      expansion: mask.expansion || 0,
      opacity: mask.opacity ?? 100,
      points: JSON.parse(JSON.stringify(mask.points || []))
    };
    const idx = mask.kf.findIndex(k => Math.abs(k.time - t) < 0.04);
    if (idx >= 0) { const prev = mask.kf[idx]; mask.kf[idx] = Object.assign({}, prev, snap, { time: prev.time }); }
    else { mask.kf.push(snap); mask.kf.sort((a, b) => a.time - b.time); }
  }

  // keyframed masks: load the value at the playhead into the editable mask so overlay/rulers/new keyframes match what is rendered
  function mkSyncStaticFromKf(m, t) {
    if (!m || !Array.isArray(m.kf) || !m.kf.length) return;
    const e = mkEvalMask(m, t);
    m.feather = e.feather; m.expansion = e.expansion; m.opacity = e.opacity;
    const src = e.points || [];
    if (Array.isArray(m.points) && m.points.length === src.length) src.forEach((p, i) => Object.assign(m.points[i], p));
    else m.points = JSON.parse(JSON.stringify(src));
  }

  // ---------- GPU Mask Rasterizer (All 7 Modes Exact Pixel Compositing) ----------
  function mkTraceBezier(ctx, pts, closed, sx, sy) {
    if (!pts || pts.length < 2) return false;
    ctx.beginPath();
    ctx.moveTo(pts[0].x * sx, pts[0].y * sy);
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1], p1 = pts[i];
      ctx.bezierCurveTo(
        (p0.outX ?? p0.x) * sx, (p0.outY ?? p0.y) * sy,
        (p1.inX ?? p1.x) * sx, (p1.inY ?? p1.y) * sy,
        p1.x * sx, p1.y * sy
      );
    }
    if (closed && pts.length >= 3) {
      const p0 = pts[pts.length - 1], p1 = pts[0];
      ctx.bezierCurveTo(
        (p0.outX ?? p0.x) * sx, (p0.outY ?? p0.y) * sy,
        (p1.inX ?? p1.x) * sx, (p1.inY ?? p1.y) * sy,
        p1.x * sx, p1.y * sy
      );
      ctx.closePath();
    }
    return true;
  }

  function mkHashMasks(evalList, w, h) {
    let s = w + 'x' + h + '|';
    for (let i = 0; i < evalList.length; i++) {
      const m = evalList[i];
      s += (m.mode || 'add') + (m.invert ? 1 : 0) + (m.closed !== false ? 1 : 0) +
           ':' + Math.round((m.feather || 0) * 10) +
           ':' + Math.round((m.expansion || 0) * 10) +
           ':' + Math.round((m.opacity ?? 100) * 10) + ':';
      const pts = m.points || [];
      for (let j = 0; j < pts.length; j++) {
        const p = pts[j];
        s += Math.round(p.x) + ',' + Math.round(p.y) + ',' +
             Math.round(p.inX ?? p.x) + ',' + Math.round(p.inY ?? p.y) + ',' +
             Math.round(p.outX ?? p.x) + ',' + Math.round(p.outY ?? p.y) + ';';
      }
      if (m.rotoStrokes && m.rotoStrokes.length) {
        s += 'r' + m.rotoStrokes.length + ':' + m.rotoStrokes[m.rotoStrokes.length - 1].pts.length + ';';
      }
    }
    return s;
  }

  function mkGetOrCreateEntry(layerId, cw, ch) {
    let e = mkCache.get(layerId);
    if (e && e.canvas.width === cw && e.canvas.height === ch) return e;
    if (e && e.tex && e.tex.dispose) e.tex.dispose();
    const makeC = (willRead) => {
      const c = document.createElement('canvas');
      c.width = cw; c.height = ch;
      return { c, ctx: c.getContext('2d', willRead ? { willReadFrequently: true } : undefined) };
    };
    const main = makeC(false), tmp = makeC(true), raw = makeC(false);
    const tex = new THREE.CanvasTexture(main.c);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    e = {
      canvas: main.c, ctx: main.ctx,
      tmp: tmp.c, tmpCtx: tmp.ctx,
      raw: raw.c, rawCtx: raw.ctx,
      acc: new Float32Array(cw * ch),
      outImg: main.ctx.createImageData(cw, ch),
      tex, hash: ''
    };
    mkCache.set(layerId, e);
    return e;
  }

  function mkPruneOrphans() {
    if (!app.project || !mkCache.size) return;
    const alive = new Set(app.project.layers.map(l => l.id));
    mkCache.forEach((entry, id) => {
      if (!alive.has(id)) {
        if (entry.tex && entry.tex.dispose) entry.tex.dispose();
        mkCache.delete(id);
      }
    });
  }

  function disposeAllMaskTextures() {
    mkCache.forEach(entry => { if (entry.tex && entry.tex.dispose) entry.tex.dispose(); });
    mkCache.clear();
  }
  window.disposeAllMaskTextures = disposeAllMaskTextures;

  function syncLayerMaskUniforms(layer, mat) {
    if (!mat || !mat.uniforms || !('uHasMaskTex' in mat.uniforms)) return;
    mkPruneOrphans();
    const list = (layer.masks || []).filter(m =>
      m && m.enabled !== false && (m.mode || 'add') !== 'none' &&
      ((m.points && m.points.length >= 3) || (m.rotoStrokes && m.rotoStrokes.length))
    );
    if (!list.length) {
      mat.uniforms.uHasMaskTex.value = 0;
      mat.uniforms.uMaskTex.value = null;
      if (mkCache.has(layer.id)) {
        const e = mkCache.get(layer.id);
        if (e.tex && e.tex.dispose) e.tex.dispose();
        mkCache.delete(layer.id);
      }
      if (mkState.open && app.selectedId === layer.id) updateMaskOverlay();
      return;
    }

    const { w, h } = mkCompDims();
    const cw = 384;
    const ch = Math.max(64, Math.min(384, Math.round(cw * (h / Math.max(1, w)))));
    const sx = cw / Math.max(1, w), sy = ch / Math.max(1, h);
    const t = app.time || 0;
    list.forEach(m => mkSyncStaticFromKf(m, t));
    const evalList = list.map(m => mkEvalMask(m, t));
    const hash = mkHashMasks(evalList, cw, ch);
    const entry = mkGetOrCreateEntry(layer.id, cw, ch);

    if (entry.hash !== hash) {
      entry.hash = hash;
      const rctx = entry.rawCtx, tctx = entry.tmpCtx, ctx = entry.ctx;
      const acc = entry.acc;
      const totalPx = cw * ch;
      const firstMode = evalList[0].mode || 'add';
      const startFull = firstMode === 'subtract' || firstMode === 'intersect' || firstMode === 'darken';
      acc.fill(startFull ? 1 : 0);

      for (let i = 0; i < evalList.length; i++) {
        const m = evalList[i];
        const mode = m.mode || 'add';
        const op = Math.max(0, Math.min(1, (m.opacity ?? 100) / 100));
        const exp = Number(m.expansion || 0);
        const feather = Math.max(0, Number(m.feather || 0));

        // 1. Rasterize raw shape + expansion + roto
        rctx.setTransform(1, 0, 0, 1, 0, 0);
        rctx.globalCompositeOperation = 'source-over';
        rctx.globalAlpha = 1;
        rctx.clearRect(0, 0, cw, ch);

        if (m.points && m.points.length >= 3) {
          rctx.fillStyle = '#ffffff';
          rctx.strokeStyle = '#ffffff';
          rctx.lineJoin = 'round';
          rctx.lineCap = 'round';
          mkTraceBezier(rctx, m.points, m.closed !== false, sx, sy);
          rctx.fill();
          if (exp > 0.2) {
            rctx.lineWidth = exp * 2 * sx;
            rctx.stroke();
          } else if (exp < -0.2) {
            rctx.globalCompositeOperation = 'destination-out';
            rctx.lineWidth = Math.abs(exp) * 2 * sx;
            rctx.stroke();
            rctx.globalCompositeOperation = 'source-over';
          }
        }
        if (m.rotoStrokes && m.rotoStrokes.length) {
          rctx.lineCap = 'round';
          rctx.lineJoin = 'round';
          m.rotoStrokes.forEach(st => {
            if (!st.pts || !st.pts.length) return;
            rctx.globalCompositeOperation = st.mode === 'erase' ? 'destination-out' : 'source-over';
            rctx.strokeStyle = '#ffffff';
            rctx.fillStyle = '#ffffff';
            rctx.lineWidth = Math.max(2, (st.size || 48) * sx);
            rctx.beginPath();
            rctx.moveTo(st.pts[0].x * sx, st.pts[0].y * sy);
            for (let k = 1; k < st.pts.length; k++) rctx.lineTo(st.pts[k].x * sx, st.pts[k].y * sy);
            if (st.pts.length === 1) {
              rctx.arc(st.pts[0].x * sx, st.pts[0].y * sy, rctx.lineWidth * 0.5, 0, Math.PI * 2);
              rctx.fill();
            } else {
              rctx.stroke();
            }
          });
          rctx.globalCompositeOperation = 'source-over';
        }

        // 2. Apply feather blur
        tctx.setTransform(1, 0, 0, 1, 0, 0);
        tctx.globalCompositeOperation = 'source-over';
        tctx.globalAlpha = 1;
        tctx.clearRect(0, 0, cw, ch);
        const blurPx = Math.min(72, feather * sx * 0.35);
        tctx.filter = blurPx > 0.25 ? ('blur(' + blurPx.toFixed(1) + 'px)') : 'none';
        tctx.drawImage(entry.raw, 0, 0);
        tctx.filter = 'none';

        // 3. Exact per-pixel blend into accumulator
        const data = tctx.getImageData(0, 0, cw, ch).data;
        const inv = Boolean(m.invert);
        for (let p = 0; p < totalPx; p++) {
          let v = data[(p << 2) + 3] / 255;
          if (inv) v = 1 - v;
          const a = acc[p];
          if (mode === 'add') {
            const nv = a + v * op;
            acc[p] = nv > 1 ? 1 : nv;
          } else if (mode === 'subtract') {
            const nv = a - v * op;
            acc[p] = nv < 0 ? 0 : nv;
          } else if (mode === 'intersect') {
            const inter = a < v ? a : v;
            acc[p] = a + (inter - a) * op;
          } else if (mode === 'lighten') {
            const vo = v * op;
            acc[p] = a > vo ? a : vo;
          } else if (mode === 'darken') {
            const dk = a < v ? a : v;
            acc[p] = a + (dk - a) * op;
          } else if (mode === 'difference') {
            acc[p] = Math.abs(a - v * op);
          }
        }
      }

      const out = entry.outImg.data;
      for (let p = 0; p < totalPx; p++) {
        const b = (acc[p] * 255 + 0.5) | 0;
        const q = p << 2;
        out[q] = b; out[q + 1] = b; out[q + 2] = b; out[q + 3] = 255;
      }
      ctx.putImageData(entry.outImg, 0, 0);
      entry.tex.needsUpdate = true;
    }

    mat.uniforms.uMaskTex.value = entry.tex;
    mat.uniforms.uHasMaskTex.value = 1;
    if (mkState.open && app.selectedId === layer.id) updateMaskOverlay();
  }
  window.syncLayerMaskUniforms = syncLayerMaskUniforms;

  // ---------- Layer-aware Screen <-> Mask Coordinate Mapping ----------
  function mkGetLayerMesh(layer) {
    if (!layer || typeof objectMap === 'undefined') return null;
    const obj = objectMap.get(layer.id);
    if (!obj) return null;
    let mesh = null;
    obj.traverse(c => { if (!mesh && c.isMesh && c.geometry && c.geometry.parameters && c.geometry.parameters.width) mesh = c; });
    return mesh;
  }

  function mkActiveCamera() {
    if (typeof app !== 'undefined' && app.free3DMode && typeof orbitCamera !== 'undefined') return orbitCamera;
    if (typeof mainCamera !== 'undefined') return mainCamera;
    return null;
  }

  function mkToScreen(mx, my, layer) {
    const shell = document.getElementById('canvasShell');
    const sw = (shell && shell.clientWidth) || 1;
    const sh = (shell && shell.clientHeight) || 1;
    const { w, h } = mkCompDims();
    const mesh = mkGetLayerMesh(layer);
    const cam = mkActiveCamera();
    if (mesh && cam && typeof THREE !== 'undefined') {
      const pw = mesh.geometry.parameters.width;
      const ph = mesh.geometry.parameters.height;
      mesh.updateWorldMatrix(true, false);
      const v = new THREE.Vector3((mx / Math.max(1, w) - 0.5) * pw, (0.5 - my / Math.max(1, h)) * ph, 0);
      mesh.localToWorld(v);
      v.project(cam);
      if (Number.isFinite(v.x) && Number.isFinite(v.y)) {
        return [(v.x * 0.5 + 0.5) * sw, (-v.y * 0.5 + 0.5) * sh];
      }
    }
    return [(mx / Math.max(1, w)) * sw, (my / Math.max(1, h)) * sh];
  }

  function mkScreenToMask(sx, sy, layer) {
    const shell = document.getElementById('canvasShell');
    const sw = (shell && shell.clientWidth) || 1;
    const sh = (shell && shell.clientHeight) || 1;
    const { w, h } = mkCompDims();
    const mesh = mkGetLayerMesh(layer);
    const cam = mkActiveCamera();
    if (mesh && cam && typeof THREE !== 'undefined') {
      const pw = mesh.geometry.parameters.width;
      const ph = mesh.geometry.parameters.height;
      mesh.updateWorldMatrix(true, false);
      const ndc = new THREE.Vector2((sx / sw) * 2 - 1, -(sy / sh) * 2 + 1);
      const rc = new THREE.Raycaster();
      rc.setFromCamera(ndc, cam);
      const n = new THREE.Vector3(0, 0, 1).applyQuaternion(mesh.getWorldQuaternion(new THREE.Quaternion())).normalize();
      const p0 = mesh.getWorldPosition(new THREE.Vector3());
      const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, p0);
      const hit = new THREE.Vector3();
      if (rc.ray.intersectPlane(plane, hit)) {
        mesh.worldToLocal(hit);
        const mx = (hit.x / pw + 0.5) * w;
        const my = (0.5 - hit.y / ph) * h;
        if (Number.isFinite(mx) && Number.isFinite(my)) {
          return [Math.max(-w * 0.5, Math.min(w * 1.5, mx)), Math.max(-h * 0.5, Math.min(h * 1.5, my))];
        }
      }
    }
    return [(sx / sw) * w, (sy / sh) * h];
  }

  function mkPathSvgD(mask, sel) {
    const pts = mask.points || [];
    if (pts.length < 2) return '';
    const s0 = mkToScreen(pts[0].x, pts[0].y, sel);
    let d = `M ${s0[0].toFixed(1)} ${s0[1].toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1], p1 = pts[i];
      const c1 = mkToScreen(p0.outX ?? p0.x, p0.outY ?? p0.y, sel);
      const c2 = mkToScreen(p1.inX ?? p1.x, p1.inY ?? p1.y, sel);
      const ep = mkToScreen(p1.x, p1.y, sel);
      d += ` C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)}, ${c2[0].toFixed(1)} ${c2[1].toFixed(1)}, ${ep[0].toFixed(1)} ${ep[1].toFixed(1)}`;
    }
    if (mask.closed !== false && pts.length >= 3) {
      const p0 = pts[pts.length - 1], p1 = pts[0];
      const c1 = mkToScreen(p0.outX ?? p0.x, p0.outY ?? p0.y, sel);
      const c2 = mkToScreen(p1.inX ?? p1.x, p1.inY ?? p1.y, sel);
      const ep = mkToScreen(p1.x, p1.y, sel);
      d += ` C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)}, ${c2[0].toFixed(1)} ${c2[1].toFixed(1)}, ${ep[0].toFixed(1)} ${ep[1].toFixed(1)} Z`;
    }
    return d;
  }

  // ---------- Viewport SVG Overlay ----------
  function updateMaskOverlay() {
    mkEnsureDOM();
    if (!mkSvg || !mkHint) return;
    const sel = getSelectedLayer();
    const list = sel ? mkEnsureLayerMasks(sel) : [];
    const mask = sel ? mkActiveMask(sel) : null;
    const showOverlay = Boolean(
      mkState.open && sel && mask && app.activeTool === 'mask' && !app.free3DMode &&
      mkState.tab !== 'roto'
    );
    const bbox = document.getElementById('bboxOverlay');
    if (bbox) bbox.style.visibility = showOverlay ? 'hidden' : '';

    if (!showOverlay || !mkState.showGuides) {
      mkSvg.innerHTML = '';
      mkHint.classList.remove('visible');
      return;
    }

    if (mkState.tab === 'draw' || mkState.tab === 'masks') {
      mkHint.textContent = (mkState.tab === 'draw' && mkState.tool === 'pen')
        ? 'Finger: tap = corner · drag = curve · tap line = add point'
        : 'Finger: drag points and handles · tap line = add point';
      mkHint.classList.add('visible');
    } else {
      mkHint.classList.remove('visible');
    }

    let html = '';

    // Inactive mask outlines (muted slate-blue)
    list.forEach(m => {
      if (!m || m.id === mask.id || m.enabled === false) return;
      const d = mkPathSvgD(m, sel);
      if (d) html += `<path d="${d}" fill="none" stroke="rgba(148,163,184,0.48)" stroke-width="1.3"/>`;
    });

    // Active mask outline (bright green)
    const activeD = mkPathSvgD(mask, sel);
    if (activeD) {
      html += `<path d="${activeD}" fill="none" stroke="#7EE8C4" stroke-width="1.8" stroke-opacity="0.96"/>`;
    }

    const pts = mask.points || [];

    // Selected point Bezier handles
    const sp = pts[mkState.selPt];
    if (sp && (mkState.tab === 'draw' || mkState.tab === 'masks')) {
      const ps = mkToScreen(sp.x, sp.y, sel);
      const hi = mkToScreen(sp.inX ?? sp.x, sp.inY ?? sp.y, sel);
      const ho = mkToScreen(sp.outX ?? sp.x, sp.outY ?? sp.y, sel);
      if (Math.hypot(hi[0] - ps[0], hi[1] - ps[1]) > 2) {
        const active = mkState.selHandle === 'in';
        html += `<line x1="${ps[0].toFixed(1)}" y1="${ps[1].toFixed(1)}" x2="${hi[0].toFixed(1)}" y2="${hi[1].toFixed(1)}" stroke="#38bdf8" stroke-width="1.3"/>`;
        html += `<circle cx="${hi[0].toFixed(1)}" cy="${hi[1].toFixed(1)}" r="${active ? 6 : 4.5}" fill="${active ? '#38bdf8' : '#0b0f14'}" stroke="#38bdf8" stroke-width="1.8"/>`;
      }
      if (Math.hypot(ho[0] - ps[0], ho[1] - ps[1]) > 2) {
        const active = mkState.selHandle === 'out';
        html += `<line x1="${ps[0].toFixed(1)}" y1="${ps[1].toFixed(1)}" x2="${ho[0].toFixed(1)}" y2="${ho[1].toFixed(1)}" stroke="#38bdf8" stroke-width="1.3"/>`;
        html += `<circle cx="${ho[0].toFixed(1)}" cy="${ho[1].toFixed(1)}" r="${active ? 6 : 4.5}" fill="${active ? '#38bdf8' : '#0b0f14'}" stroke="#38bdf8" stroke-width="1.8"/>`;
      }
    }

    // Vertices
    const isEllipse = mask.kind === 'ellipse';
    pts.forEach((p, idx) => {
      const s = mkToScreen(p.x, p.y, sel);
      const isSel = idx === mkState.selPt;
      if (isSel) {
        html += `<circle cx="${s[0].toFixed(1)}" cy="${s[1].toFixed(1)}" r="8.5" fill="rgba(56,189,248,0.22)" stroke="#7dd3fc" stroke-width="1.8"/>`;
      }
      if (isEllipse || p.mode === 'smooth') {
        html += `<circle cx="${s[0].toFixed(1)}" cy="${s[1].toFixed(1)}" r="4.4" fill="${isSel ? '#38bdf8' : '#ffffff'}" stroke="#090c10" stroke-width="1.4"/>`;
      } else {
        html += `<rect x="${(s[0] - 4.2).toFixed(1)}" y="${(s[1] - 4.2).toFixed(1)}" width="8.4" height="8.4" rx="1.4" fill="${isSel ? '#7dd3fc' : '#ffffff'}" stroke="#090c10" stroke-width="1.4"/>`;
      }
    });

    // Crosshair & Point label
    if (mkState.cursorReady && (mkState.tab === 'draw' || mkState.tab === 'masks')) {
      const cs = mkToScreen(mkState.cursorX, mkState.cursorY, sel);
      if (mkState.tab === 'draw') {
        html += `<g transform="translate(${cs[0].toFixed(1)},${cs[1].toFixed(1)})">`;
        html += `<line x1="-13" y1="0" x2="13" y2="0" stroke="#7dd3fc" stroke-width="1.3" stroke-opacity="0.9"/>`;
        html += `<line x1="0" y1="-13" x2="0" y2="13" stroke="#7dd3fc" stroke-width="1.3" stroke-opacity="0.9"/>`;
        html += `<circle cx="0" cy="0" r="5.5" fill="none" stroke="#7dd3fc" stroke-width="1.5"/>`;
        html += `</g>`;
      }
      let tag = '';
      if (mkState.selHandle === 'in') tag = 'In handle';
      else if (mkState.selHandle === 'out') tag = 'Out handle';
      else if (mkState.selPt >= 0 && pts[mkState.selPt]) tag = 'Point ' + (mkState.selPt + 1);
      if (tag) {
        const lx = cs[0] + 10, ly = cs[1] + 20;
        html += `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" fill="#7dd3fc" font-size="11" font-weight="700" paint-order="stroke" stroke="#06080b" stroke-width="3">${tag}</text>`;
      }
    }

    mkSvg.innerHTML = html;
  }
  window.updateMaskOverlay = updateMaskOverlay;

  // ---------- Bezier Helpers ----------
  function mkSetPointMode(pt, mode, pts, idx) {
    pt.mode = mode;
    if (mode === 'corner') {
      pt.inX = pt.x; pt.inY = pt.y; pt.outX = pt.x; pt.outY = pt.y;
    } else if (mode === 'smooth') {
      const n = pts.length;
      if (n >= 2) {
        const prev = pts[(idx - 1 + n) % n];
        const next = pts[(idx + 1) % n];
        const dx = (next.x - prev.x) * 0.22;
        const dy = (next.y - prev.y) * 0.22;
        if (Math.hypot(dx, dy) > 4) {
          pt.inX = pt.x - dx; pt.inY = pt.y - dy;
          pt.outX = pt.x + dx; pt.outY = pt.y + dy;
        } else {
          pt.inX = pt.x - 70; pt.inY = pt.y;
          pt.outX = pt.x + 70; pt.outY = pt.y;
        }
      }
    } else if (mode === 'free') {
      if (Math.hypot((pt.inX ?? pt.x) - pt.x, (pt.inY ?? pt.y) - pt.y) < 4) {
        pt.inX = pt.x - 65; pt.inY = pt.y;
      }
      if (Math.hypot((pt.outX ?? pt.x) - pt.x, (pt.outY ?? pt.y) - pt.y) < 4) {
        pt.outX = pt.x + 65; pt.outY = pt.y;
      }
    }
  }

  function mkMovePoint(pt, nx, ny) {
    const dx = nx - pt.x, dy = ny - pt.y;
    pt.x = nx; pt.y = ny;
    pt.inX = (pt.inX ?? pt.x) + dx;
    pt.inY = (pt.inY ?? pt.y) + dy;
    pt.outX = (pt.outX ?? pt.x) + dx;
    pt.outY = (pt.outY ?? pt.y) + dy;
  }

  function mkMoveHandle(pt, which, hx, hy) {
    if (which === 'in') {
      pt.inX = hx; pt.inY = hy;
      if (pt.mode === 'smooth') {
        pt.outX = pt.x - (hx - pt.x);
        pt.outY = pt.y - (hy - pt.y);
      }
    } else {
      pt.outX = hx; pt.outY = hy;
      if (pt.mode === 'smooth') {
        pt.inX = pt.x - (hx - pt.x);
        pt.inY = pt.y - (hy - pt.y);
      }
    }
  }

  function mkDistToSeg(px, py, ax, ay, bx, by) {
    const abx = bx - ax, aby = by - ay;
    const len2 = abx * abx + aby * aby || 1;
    const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / len2));
    return { dist: Math.hypot(px - (ax + abx * t), py - (ay + aby * t)), t };
  }

  function mkFindNearestSegment(sx, sy, mask, sel) {
    const pts = mask.points || [];
    if (pts.length < 2) return null;
    const count = mask.closed !== false ? pts.length : pts.length - 1;
    let best = null;
    for (let i = 0; i < count; i++) {
      const p0 = pts[i], p1 = pts[(i + 1) % pts.length];
      const a = mkToScreen(p0.x, p0.y, sel), b = mkToScreen(p1.x, p1.y, sel);
      const r = mkDistToSeg(sx, sy, a[0], a[1], b[0], b[1]);
      if (r.dist < 18 && (!best || r.dist < best.dist)) best = { idx: i, t: r.t, dist: r.dist };
    }
    return best;
  }

  function mkCommitChange(mask) {
    mkTouchKfIfKeyframed(mask);
    syncHierarchyAndTransforms();
    updateMaskOverlay();
    mkUpdateReadout();
  }

  // ---------- Direct Viewport Touch Handler ----------
  function mkHandleViewportDown(e) {
    const sel = getSelectedLayer();
    if (!sel || app.activeTool !== 'mask' || app.free3DMode) return false;

    if (mkState.tab === 'roto' && sel.type === 'video') {
      const shell = document.getElementById('canvasShell');
      const rect = shell.getBoundingClientRect();
      let mask = mkActiveMask(sel);
      if (!mask) {
        const list = mkEnsureLayerMasks(sel);
        mask = {
          id: 'mk-roto-' + Date.now().toString(36),
          name: 'Roto Mask', kind: 'pen',
          mode: 'add', invert: false, enabled: true, closed: true,
          feather: 14, expansion: 0, opacity: 100, points: [], rotoStrokes: [], kf: []
        };
        list.push(mask);
        mkState.activeMaskId = mask.id;
      }
      if (!Array.isArray(mask.rotoStrokes)) mask.rotoStrokes = [];
      pushHistory();
      const p0 = mkScreenToMask(e.clientX - rect.left, e.clientY - rect.top, sel);
      const stroke = { mode: mkState.rotoMode, size: mkState.rotoSize, pts: [{ x: p0[0], y: p0[1] }] };
      mask.rotoStrokes.push(stroke);
      syncHierarchyAndTransforms();
      const onMove = ev => {
        const p = mkScreenToMask(ev.clientX - rect.left, ev.clientY - rect.top, sel);
        stroke.pts.push({ x: p[0], y: p[1] });
        syncHierarchyAndTransforms();
      };
      const onUp = () => {
        shell.removeEventListener('pointermove', onMove);
        shell.removeEventListener('pointerup', onUp);
        shell.removeEventListener('pointercancel', onUp);
        saveProjects();
      };
      shell.addEventListener('pointermove', onMove);
      shell.addEventListener('pointerup', onUp);
      shell.addEventListener('pointercancel', onUp);
      return true;
    }

    if (mkState.tab !== 'draw' && mkState.tab !== 'masks') return false;
    const mask = mkActiveMask(sel);
    if (!mask) return false;
    const shell = document.getElementById('canvasShell');
    const rect = shell.getBoundingClientRect();
    const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
    const pts = mask.points || [];

    // 1. Check Bezier handles of currently selected point
    const sp = pts[mkState.selPt];
    if (sp) {
      for (const which of ['in', 'out']) {
        const hx = which === 'in' ? (sp.inX ?? sp.x) : (sp.outX ?? sp.x);
        const hy = which === 'in' ? (sp.inY ?? sp.y) : (sp.outY ?? sp.y);
        const hs = mkToScreen(hx, hy, sel);
        const ps = mkToScreen(sp.x, sp.y, sel);
        if (Math.hypot(hs[0] - ps[0], hs[1] - ps[1]) > 2 && Math.hypot(sx - hs[0], sy - hs[1]) < 24) {
          pushHistory();
          mkState.selHandle = which;
          mkState.cursorX = hx; mkState.cursorY = hy; mkState.cursorReady = true;
          updateMaskOverlay();
          const onMove = ev => {
            const p = mkScreenToMask(ev.clientX - rect.left, ev.clientY - rect.top, sel);
            mkMoveHandle(sp, which, p[0], p[1]);
            mkState.cursorX = p[0]; mkState.cursorY = p[1];
            mkCommitChange(mask);
          };
          const onUp = () => {
            shell.removeEventListener('pointermove', onMove);
            shell.removeEventListener('pointerup', onUp);
            shell.removeEventListener('pointercancel', onUp);
            saveProjects();
          };
          shell.addEventListener('pointermove', onMove);
          shell.addEventListener('pointerup', onUp);
          shell.addEventListener('pointercancel', onUp);
          return true;
        }
      }
    }

    // 2. Existing vertex hit
    for (let i = 0; i < pts.length; i++) {
      const ps = mkToScreen(pts[i].x, pts[i].y, sel);
      if (Math.hypot(sx - ps[0], sy - ps[1]) < 24) {
        if (mkState.tab === 'draw' && mkState.tool === 'pen' && i === 0 && pts.length >= 3 && !mask.closed) {
          pushHistory();
          mask.closed = true;
          mkCommitChange(mask);
          saveProjects();
          showToast('Mask path closed');
          return true;
        }
        pushHistory();
        mkState.selPt = i;
        mkState.selHandle = null;
        mkState.cursorX = pts[i].x; mkState.cursorY = pts[i].y; mkState.cursorReady = true;
        renderMaskPanel();
        updateMaskOverlay();
        const onMove = ev => {
          const p = mkScreenToMask(ev.clientX - rect.left, ev.clientY - rect.top, sel);
          mkMovePoint(pts[i], p[0], p[1]);
          mkState.cursorX = p[0]; mkState.cursorY = p[1];
          mkCommitChange(mask);
        };
        const onUp = () => {
          shell.removeEventListener('pointermove', onMove);
          shell.removeEventListener('pointerup', onUp);
          shell.removeEventListener('pointercancel', onUp);
          saveProjects();
        };
        shell.addEventListener('pointermove', onMove);
        shell.addEventListener('pointerup', onUp);
        shell.addEventListener('pointercancel', onUp);
        return true;
      }
    }

    // 3. Segment hit -> insert point
    const seg = mkFindNearestSegment(sx, sy, mask, sel);
    if (seg) {
      pushHistory();
      const p = mkScreenToMask(sx, sy, sel);
      const np = { x: p[0], y: p[1], inX: p[0], inY: p[1], outX: p[0], outY: p[1], mode: 'corner' };
      pts.splice(seg.idx + 1, 0, np);
      mkState.selPt = seg.idx + 1;
      mkState.selHandle = null;
      mkState.cursorX = np.x; mkState.cursorY = np.y; mkState.cursorReady = true;
      mkCommitChange(mask);
      renderMaskPanel();
      const onMove = ev => {
        const mp = mkScreenToMask(ev.clientX - rect.left, ev.clientY - rect.top, sel);
        mkMovePoint(np, mp[0], mp[1]);
        mkState.cursorX = mp[0]; mkState.cursorY = mp[1];
        mkCommitChange(mask);
      };
      const onUp = () => {
        shell.removeEventListener('pointermove', onMove);
        shell.removeEventListener('pointerup', onUp);
        shell.removeEventListener('pointercancel', onUp);
        saveProjects();
      };
      shell.addEventListener('pointermove', onMove);
      shell.addEventListener('pointerup', onUp);
      shell.addEventListener('pointercancel', onUp);
      return true;
    }

    // 4. Pen mode tap/drag anywhere -> add corner/curve point
    if (mkState.tab === 'draw' && mkState.tool === 'pen') {
      pushHistory();
      const p = mkScreenToMask(sx, sy, sel);
      const np = { x: p[0], y: p[1], inX: p[0], inY: p[1], outX: p[0], outY: p[1], mode: 'corner' };
      const insertAt = mkState.selPt >= 0 && mkState.selPt < pts.length ? mkState.selPt + 1 : pts.length;
      pts.splice(insertAt, 0, np);
      mkState.selPt = insertAt;
      mkState.selHandle = null;
      mkState.cursorX = np.x; mkState.cursorY = np.y; mkState.cursorReady = true;
      mkCommitChange(mask);
      renderMaskPanel();
      const onMove = ev => {
        const hp = mkScreenToMask(ev.clientX - rect.left, ev.clientY - rect.top, sel);
        if (Math.hypot(hp[0] - np.x, hp[1] - np.y) > 8) {
          np.mode = 'smooth';
          mkMoveHandle(np, 'out', hp[0], hp[1]);
          mkState.cursorX = hp[0]; mkState.cursorY = hp[1];
          mkCommitChange(mask);
        }
      };
      const onUp = () => {
        shell.removeEventListener('pointermove', onMove);
        shell.removeEventListener('pointerup', onUp);
        shell.removeEventListener('pointercancel', onUp);
        saveProjects();
        renderMaskPanel();
      };
      shell.addEventListener('pointermove', onMove);
      shell.addEventListener('pointerup', onUp);
      shell.addEventListener('pointercancel', onUp);
      return true;
    }
    return false;
  }
  window.mkHandleViewportDown = mkHandleViewportDown;

  function mkUpdateReadout() {
    if (!mkPanel) return;
    const ro = mkPanel.querySelector('#mkReadout');
    if (!ro) return;
    const sel = getSelectedLayer();
    const mask = sel ? mkActiveMask(sel) : null;
    const x = Math.round(mkState.cursorX), y = Math.round(mkState.cursorY);
    let sub = '';
    if (mkState.tool === 'pen' && mask && mask.points && mask.points.length) {
      const ref = mask.points[Math.max(0, Math.min(mask.points.length - 1, mkState.selPt >= 0 ? mkState.selPt : mask.points.length - 1))];
      if (ref) {
        const dx = mkState.cursorX - ref.x, dy = mkState.cursorY - ref.y;
        const dist = Math.round(Math.hypot(dx, dy));
        const deg = Math.round(Math.atan2(dy, dx) * 180 / Math.PI);
        sub = `<div class="mk-readout-sub">${dist} px · ${deg}&deg;</div>`;
      }
    }
    ro.innerHTML = `X ${x} · Y ${y}${sub}`;
  }

  function mkDrawRuler(canvas, value, min, max, unit) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 260, h = canvas.clientHeight || 28;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const majorStep = 10;
    const minorStep = 2;
    const pxPerUnit = 4.6;
    const center = w * 0.5;
    const minVis = Math.floor((value - center / pxPerUnit) / minorStep) * minorStep;
    const maxVis = Math.ceil((value + center / pxPerUnit) / minorStep) * minorStep;

    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (let v = minVis; v <= maxVis; v += minorStep) {
      const rv = Math.round(v);
      if (rv < min || rv > max) continue;
      const x = center + (rv - value) * pxPerUnit;
      const isMajor = Math.abs(rv % majorStep) === 0;
      ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--muted').trim() || '#6B6056'; ctx.globalAlpha = isMajor ? 0.72 : 0.34;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x, isMajor ? h - 9 : h - 5);
      ctx.stroke();
      if (isMajor) {
        ctx.globalAlpha = 0.9; ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || '#3A332C';
        ctx.fillText(rv + unit, x, 11);
      }
    }
  }

  function mkRenderModePop(mask) {
    if (!mkModePop) return;
    if (!mkState.modeMenuOpen || !mask) {
      mkModePop.classList.remove('open');
      return;
    }
    const cur = mask.mode || 'add';
    mkModePop.innerHTML = MASK_MODES.map(opt =>
      `<button class="mk-mode-opt ${cur === opt.id ? 'active' : ''}" data-mk-mopt="${opt.id}">${opt.label}</button>`
    ).join('');
    mkModePop.classList.add('open');
    mkModePop.querySelectorAll('[data-mk-mopt]').forEach(btn => {
      btn.onclick = () => {
        pushHistory();
        mask.mode = btn.dataset.mkMopt;
        mkState.modeMenuOpen = false;
        mkModePop.classList.remove('open');
        saveProjects();
        syncHierarchyAndTransforms();
        renderMaskPanel();
      };
    });
  }

  function renderMaskPanel() {
    mkEnsureDOM();
    const sel = getSelectedLayer();
    if (!sel || !mkState.open) return;
    const list = mkEnsureLayerMasks(sel);
    const mask = mkActiveMask(sel);

    const kfSvg = '<svg width="16" height="16" viewBox="0 0 24 24"><path d="M12 4l8 8-8 8-8-8z" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
    const kfFillSvg = '<svg width="16" height="16" viewBox="0 0 24 24"><path d="M12 4l8 8-8 8-8-8z" fill="currentColor"/></svg>';
    const curveSvg = '<svg width="16" height="16" viewBox="0 0 24 24"><path d="M4 18C9 18 9 6 20 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="4" cy="18" r="2" fill="currentColor"/><circle cx="20" cy="6" r="2" fill="currentColor"/></svg>';
    const addButtonsHtml = `
      <div class="mk-add-row">
        <button class="mk-add-btn" data-mk-add="rect">+ ${mkKindIcon('rect')} Rectangle</button>
        <button class="mk-add-btn" data-mk-add="ellipse">+ ${mkKindIcon('ellipse')} Ellipse</button>
        <button class="mk-add-btn" data-mk-add="pen">+ ${mkKindIcon('pen')} Pen</button>
      </div>`;

    let bodyHtml = '';

    if (mkState.tab === 'masks') {
      if (!list.length) {
        bodyHtml = `
          <div class="mk-pad-wrap">
            <div class="mk-muted">No masks yet. Add one to cut this layer to a shape.</div>
            ${addButtonsHtml}
          </div>`;
      } else {
        const pills = list.map(m => `
          <button class="mk-pill ${mask && m.id === mask.id ? 'active' : ''}" data-mk-pick="${escapeHtml(m.id)}">
            ${mkKindIcon(m.kind || 'rect')}
            <span>${escapeHtml(m.name || 'Mask')}</span>
          </button>`).join('');

        bodyHtml = `
          <div class="mk-pad-wrap">
            <div class="mk-pills-row">${pills}</div>
            ${addButtonsHtml}
            <div class="mk-props-bar">
              <button class="mk-mode-trigger" id="mkModeBtn">
                <span>Mode</span>
                <b>${mkModeLabel(mask.mode)}</b>
                <svg width="12" height="12" viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9" fill="none" stroke="#7EE8C4" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
              </button>
              <div class="mk-inv-wrap">
                <span class="mk-inv-lbl">Inverted</span>
                <button class="mk-switch ${mask.invert ? 'on' : ''}" id="mkInvSwitch" aria-label="Inverted"></button>
              </div>
              <button class="mk-sq-btn" id="mkDupBtn" title="Duplicate Mask">
                <svg width="15" height="15" viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" fill="none" stroke="currentColor" stroke-width="2"/></svg>
              </button>
              <button class="mk-sq-btn danger" id="mkDelMaskBtn" title="Delete Mask">
                <svg width="15" height="15" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" fill="none" stroke="currentColor" stroke-width="2"/></svg>
              </button>
            </div>
          </div>`;
      }
    } else if (mkState.tab === 'draw') {
      if (!mask) {
        bodyHtml = `<div class="mk-pad-wrap"><div class="mk-muted">Add or pick a mask first.</div>${addButtonsHtml}</div>`;
      } else {
        const pts = mask.points || [];
        const sp = pts[mkState.selPt];
        const ptMode = sp ? (sp.mode || 'corner') : '';
        const stepTxt = pts.length ? ((mkState.selPt >= 0 ? (mkState.selPt + 1) : '-') + '/' + pts.length) : '0/0';
        const isKf = mkHasKfAt(mask, app.time || 0);
        const isPen = mkState.tool === 'pen';
        const holdLbl = isPen ? 'Add curve' : (mkState.selHandle ? 'Move handle' : 'Move point');
        const tapLbl = isPen ? 'Add corner' : 'Select';

        bodyHtml = `
          <div class="mk-draw-shell">
            <div class="mk-left-rail">
              <button class="mk-kf-btn ${isKf ? 'on' : ''}" id="mkShapeKfBtn" title="Toggle Mask Keyframe">${isKf ? kfFillSvg : kfSvg}</button>
              <button class="mk-kf-btn" id="mkCurveBtn" style="opacity:${(mask.kf && mask.kf.length > 1) ? 0.9 : 0.3}" title="Mask Keyframes">${curveSvg}</button>
            </div>
            <div class="mk-draw-main">
              <div class="mk-draw-top">
                <div class="mk-seg">
                  <button class="mk-seg-btn ${isPen ? 'active' : ''}" data-mk-tool="pen">
                    ${mkKindIcon('pen')} Pen
                  </button>
                  <button class="mk-seg-btn ${!isPen ? 'active' : ''}" data-mk-tool="select">
                    <svg width="13" height="13" viewBox="0 0 24 24"><path d="M5 3l14 9-7 1.5L9 20z" fill="none" stroke="currentColor" stroke-width="2"/></svg> Select
                  </button>
                </div>
                <div style="display:flex;gap:4px;">
                  <button class="mk-icon-btn ${mkState.showGuides ? 'on' : ''}" id="mkGuideEyeBtn" title="Toggle Overlay">
                    <svg width="18" height="18" viewBox="0 0 24 24"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/></svg>
                  </button>
                  <button class="mk-icon-btn" id="mkMoreBtn" title="Mask Options">
                    <svg width="18" height="18" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.8" fill="currentColor"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/><circle cx="19" cy="12" r="1.8" fill="currentColor"/></svg>
                  </button>
                </div>
              </div>
              <div class="mk-pop ${mkState.menuOpen ? 'open' : ''}" id="mkMorePop">
                <button data-mk-act="delpt">Delete Selected Point</button>
                <button data-mk-act="invert">${mask.invert ? 'Un-invert Mask' : 'Invert Mask'}</button>
                <button data-mk-act="close">${mask.closed !== false ? 'Open Path' : 'Close Path'}</button>
                <button data-mk-act="reset">Reset Shape</button>
                <button class="danger" data-mk-act="delete">Delete Mask</button>
              </div>
              <div class="mk-pad" id="mkTrackpad">
                <div class="mk-readout" id="mkReadout">X 0 · Y 0</div>
                <div class="mk-pad-center">${isPen ? '' : 'Swipe to move'}</div>
                <div class="mk-pad-foot">
                  <span>Tap <b>${tapLbl}</b></span>
                  <span>Hold <b>${holdLbl}</b></span>
                </div>
              </div>
              <div class="mk-draw-bot">
                <div class="mk-stepper">
                  <button class="mk-step-btn" id="mkPrevPt">&lsaquo;</button>
                  <span class="mk-step-lbl">${stepTxt}</span>
                  <button class="mk-step-btn" id="mkNextPt">&rsaquo;</button>
                </div>
                <div class="mk-mode-row">
                  <button class="mk-mode-btn ${ptMode === 'corner' ? 'active' : ''}" data-mk-ptmode="corner">Corner</button>
                  <button class="mk-mode-btn ${ptMode === 'smooth' ? 'active' : ''}" data-mk-ptmode="smooth">Smooth</button>
                  <button class="mk-mode-btn ${ptMode === 'free' ? 'active' : ''}" data-mk-ptmode="free">Free</button>
                </div>
              </div>
            </div>
          </div>`;
      }
    } else if (mkState.tab === 'feather') {
      if (!mask) {
        bodyHtml = `<div class="mk-pad-wrap"><div class="mk-muted">Add or pick a mask first.</div></div>`;
      } else {
        const isKf = mkHasKfAt(mask, app.time || 0);
        const rows = [
          { key: 'feather', label: 'Feather', unit: ' px', min: 0, max: 800, def: 0, val: Math.round(mask.feather || 0) },
          { key: 'expansion', label: 'Expansion', unit: ' px', min: -200, max: 200, def: 0, val: Math.round(mask.expansion || 0) },
          { key: 'opacity', label: 'Mask Opacity', unit: '%', min: 0, max: 100, def: 100, val: Math.round(mask.opacity ?? 100) }
        ];
        bodyHtml = `
          <div class="mk-feather-shell">
            <div class="mk-feather-rail">
              ${rows.map(() => `<button class="mk-kf-btn ${isKf ? 'on' : ''}" data-mk-fkf="1" title="Toggle Keyframe">${isKf ? kfFillSvg : kfSvg}</button>`).join('')}
            </div>
            <div class="mk-feather-wrap">
              <div class="mk-f-head">${escapeHtml(mask.name || 'Mask 1')}</div>
              ${rows.map(r => `
                <div class="mk-ruler-col">
                  <div class="mk-ruler-top">
                    <span class="mk-ruler-lbl ${mkState.activeFeatherKey === r.key ? 'active' : ''}">${r.label}</span>
                    <button class="mk-val-pill" data-mk-pill="${r.key}">${r.val}${r.unit}</button>
                  </div>
                  <div class="mk-ruler-track" data-mk-ruler="${r.key}" data-min="${r.min}" data-max="${r.max}" data-def="${r.def}" data-unit="${r.unit}">
                    <canvas class="mk-ruler-canvas"></canvas>
                    <div class="mk-ruler-needle"></div>
                  </div>
                </div>`).join('')}
            </div>
          </div>`;
      }
    } else if (mkState.tab === 'roto') {
      const isVid = sel.type === 'video';
      if (!isVid) {
        bodyHtml = `<div class="mk-pad-wrap"><div class="mk-muted">Roto Brush works on video layers.</div></div>`;
      } else {
        bodyHtml = `
          <div class="mk-pad-wrap">
            <div class="mk-muted">Paint directly on the video preview to isolate or erase foreground regions.</div>
            <div style="display:flex;gap:8px;align-items:center;">
              <div class="mk-seg">
                <button class="mk-seg-btn ${mkState.rotoMode === 'add' ? 'active' : ''}" data-mk-roto="add">+ Foreground</button>
                <button class="mk-seg-btn ${mkState.rotoMode === 'erase' ? 'active' : ''}" data-mk-roto="erase">- Erase</button>
              </div>
              <button class="mk-sq-btn" id="mkRotoClear" style="width:auto;padding:0 10px;font-size:12px;font-weight:600;">Clear</button>
            </div>
            <div style="display:flex;align-items:center;gap:10px;">
              <span class="mk-muted">Brush Size</span>
              <input type="range" id="mkRotoSize" min="12" max="160" value="${mkState.rotoSize}" style="flex:1;accent-color:#7EE8C4;">
              <span class="mk-muted" id="mkRotoSizeLbl">${mkState.rotoSize}px</span>
            </div>
          </div>`;
      }
    }

    mkPanel.innerHTML = `
      <div class="mk-tabs">
        <button class="mk-done-btn" id="mkDoneBtn" title="Done">
          <svg width="20" height="20" viewBox="0 0 24 24"><polyline points="5 12 10 17 19 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <button class="mk-tab ${mkState.tab === 'masks' ? 'active' : ''}" data-mk-tab="masks">Masks</button>
        <button class="mk-tab ${mkState.tab === 'draw' ? 'active' : ''}" data-mk-tab="draw">Draw</button>
        <button class="mk-tab ${mkState.tab === 'feather' ? 'active' : ''}" data-mk-tab="feather">Feather</button>
        <button class="mk-tab ${mkState.tab === 'roto' ? 'active' : ''}" data-mk-tab="roto">Roto</button>
      </div>
      <div class="mk-body">${bodyHtml}</div>
    `;

    mkRenderModePop(mkState.tab === 'masks' ? mask : null);

    // Header tabs & done
    mkPanel.querySelector('#mkDoneBtn').onclick = () => {
      app.activeTool = null;
      closeMaskPanel();
      renderEditor();
    };
    mkPanel.querySelectorAll('[data-mk-tab]').forEach(btn => {
      btn.onclick = () => {
        mkState.tab = btn.dataset.mkTab;
        mkState.menuOpen = false;
        mkState.modeMenuOpen = false;
        renderMaskPanel();
        updateMaskOverlay();
      };
    });

    // Add buttons
    mkPanel.querySelectorAll('[data-mk-add]').forEach(btn => {
      btn.onclick = () => mkCreateMask(btn.dataset.mkAdd);
    });

    // Masks tab controls
    if (mkState.tab === 'masks' && mask) {
      mkPanel.querySelectorAll('[data-mk-pick]').forEach(pill => {
        pill.onclick = () => {
          mkState.activeMaskId = pill.dataset.mkPick;
          const m = list.find(x => x.id === mkState.activeMaskId);
          mkState.selPt = m && m.points && m.points.length ? m.points.length - 1 : -1;
          mkState.selHandle = null;
          mkState.modeMenuOpen = false;
          if (m && m.points && m.points[mkState.selPt]) {
            mkState.cursorX = m.points[mkState.selPt].x;
            mkState.cursorY = m.points[mkState.selPt].y;
            mkState.cursorReady = true;
          }
          renderMaskPanel();
          updateMaskOverlay();
        };
      });
      const modeBtn = mkPanel.querySelector('#mkModeBtn');
      if (modeBtn) modeBtn.onclick = e => {
        e.stopPropagation();
        mkState.modeMenuOpen = !mkState.modeMenuOpen;
        mkRenderModePop(mask);
      };
      const invSw = mkPanel.querySelector('#mkInvSwitch');
      if (invSw) invSw.onclick = () => {
        pushHistory();
        mask.invert = !mask.invert;
        saveProjects(); syncHierarchyAndTransforms(); renderMaskPanel();
      };
      const dupBtn = mkPanel.querySelector('#mkDupBtn');
      if (dupBtn) dupBtn.onclick = mkDuplicateActiveMask;
      const delBtn = mkPanel.querySelector('#mkDelMaskBtn');
      if (delBtn) delBtn.onclick = () => {
        const idx = list.findIndex(x => x.id === mask.id);
        if (idx < 0) return;
        pushHistory();
        list.splice(idx, 1);
        mkState.activeMaskId = list[0] ? list[0].id : null;
        mkState.selPt = list[0] && list[0].points && list[0].points.length ? list[0].points.length - 1 : -1;
        mkState.modeMenuOpen = false;
        saveProjects(); syncHierarchyAndTransforms(); renderMaskPanel(); updateMaskOverlay();
      };
    }

    // Draw tab controls
    if (mkState.tab === 'draw' && mask) {
      mkUpdateReadout();
      mkPanel.querySelectorAll('[data-mk-tool]').forEach(b => {
        b.onclick = () => {
          mkState.tool = b.dataset.mkTool;
          mkState.selHandle = null;
          renderMaskPanel();
          updateMaskOverlay();
        };
      });
      const kfBtn = mkPanel.querySelector('#mkShapeKfBtn');
      if (kfBtn) kfBtn.onclick = () => mkToggleKf(mask);
      const curveBtn = mkPanel.querySelector('#mkCurveBtn');
      if (curveBtn) curveBtn.onclick = () => {
        if (!mask.kf || mask.kf.length < 2) showToast('Add 2+ mask keyframes to animate');
        else {
          const L = getSelectedLayer();
          const mi = (L && L.masks) ? L.masks.indexOf(mask) : -1;
          if (mi >= 0 && typeof openMaskGraphEditor === 'function') openMaskGraphEditor(mi);
          else showToast(`${mask.kf.length} mask keyframes active`);
        }
      };
      const eyeBtn = mkPanel.querySelector('#mkGuideEyeBtn');
      if (eyeBtn) eyeBtn.onclick = () => {
        mkState.showGuides = !mkState.showGuides;
        renderMaskPanel();
        updateMaskOverlay();
      };
      const moreBtn = mkPanel.querySelector('#mkMoreBtn');
      if (moreBtn) moreBtn.onclick = e => {
        e.stopPropagation();
        mkState.menuOpen = !mkState.menuOpen;
        renderMaskPanel();
      };
      mkPanel.querySelectorAll('[data-mk-act]').forEach(b => {
        b.onclick = () => {
          const act = b.dataset.mkAct;
          mkState.menuOpen = false;
          if (act === 'delpt') {
            if (mkState.selPt < 0 || !mask.points[mkState.selPt]) { showToast('Select a point first'); return; }
            pushHistory();
            mask.points.splice(mkState.selPt, 1);
            mkState.selPt = Math.min(mkState.selPt, mask.points.length - 1);
            mkState.selHandle = null;
            mkCommitChange(mask);
            saveProjects();
            renderMaskPanel();
            return;
          }
          pushHistory();
          if (act === 'invert') mask.invert = !mask.invert;
          else if (act === 'close') mask.closed = mask.closed === false;
          else if (act === 'reset') {
            const { w, h } = mkCompDims();
            const isEll = mask.kind === 'ellipse';
            mask.points = isEll ? mkMakeEllipsePoints(w, h) : mkMakeRectPoints(w, h);
            if (!isEll) mask.kind = 'rect';
            mask.closed = true;
            mkState.selPt = mask.points.length - 1; mkState.selHandle = null;
          } else if (act === 'delete') {
            const idx = list.indexOf(mask);
            if (idx >= 0) list.splice(idx, 1);
            mkState.activeMaskId = list[0] ? list[0].id : null;
            mkState.selPt = -1;
          }
          saveProjects(); syncHierarchyAndTransforms(); renderMaskPanel(); updateMaskOverlay();
        };
      });

      const prevBtn = mkPanel.querySelector('#mkPrevPt');
      const nextBtn = mkPanel.querySelector('#mkNextPt');
      const stepPoint = dir => {
        const n = mask.points.length;
        if (!n) return;
        mkState.selPt = mkState.selPt < 0 ? 0 : (mkState.selPt + dir + n) % n;
        mkState.selHandle = null;
        const p = mask.points[mkState.selPt];
        mkState.cursorX = p.x; mkState.cursorY = p.y; mkState.cursorReady = true;
        renderMaskPanel();
        updateMaskOverlay();
      };
      if (prevBtn) prevBtn.onclick = () => stepPoint(-1);
      if (nextBtn) nextBtn.onclick = () => stepPoint(1);

      mkPanel.querySelectorAll('[data-mk-ptmode]').forEach(b => {
        b.onclick = () => {
          const pt = mask.points[mkState.selPt];
          if (!pt) { showToast('Select a point first'); return; }
          pushHistory();
          mkSetPointMode(pt, b.dataset.mkPtmode, mask.points, mkState.selPt);
          mkCommitChange(mask);
          saveProjects();
          renderMaskPanel();
        };
      });

      const pad = mkPanel.querySelector('#mkTrackpad');
      if (pad) {
        let drag = null, holdTimer = null;
        const clearHold = () => { if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; } };
        const endPad = () => {
          clearHold();
          if (!drag) return;
          const d = drag; drag = null;
          if (!d.moved && !d.holding) {
            if (mkState.tool === 'pen') {
              pushHistory();
              const np = {
                x: Math.round(mkState.cursorX), y: Math.round(mkState.cursorY),
                inX: Math.round(mkState.cursorX), inY: Math.round(mkState.cursorY),
                outX: Math.round(mkState.cursorX), outY: Math.round(mkState.cursorY),
                mode: 'corner'
              };
              const idx = mkState.selPt >= 0 && mkState.selPt < mask.points.length ? mkState.selPt + 1 : mask.points.length;
              mask.points.splice(idx, 0, np);
              mkState.selPt = idx; mkState.selHandle = null;
              mkCommitChange(mask); saveProjects(); renderMaskPanel();
            } else {
              const pts = mask.points;
              let best = { dist: Infinity, idx: -1, handle: null };
              const sp = pts[mkState.selPt];
              if (sp) {
                for (const hName of ['in', 'out']) {
                  const hx = hName === 'in' ? (sp.inX ?? sp.x) : (sp.outX ?? sp.x);
                  const hy = hName === 'in' ? (sp.inY ?? sp.y) : (sp.outY ?? sp.y);
                  const dist = Math.hypot(hx - mkState.cursorX, hy - mkState.cursorY);
                  if (Math.hypot(hx - sp.x, hy - sp.y) > 4 && dist < 85 && dist < best.dist) {
                    best = { dist, idx: mkState.selPt, handle: hName };
                  }
                }
              }
              pts.forEach((p, idx) => {
                const dist = Math.hypot(p.x - mkState.cursorX, p.y - mkState.cursorY);
                if (dist < best.dist) best = { dist, idx, handle: null };
              });
              if (best.idx >= 0) {
                mkState.selPt = best.idx;
                mkState.selHandle = best.handle;
                const tp = pts[best.idx];
                mkState.cursorX = best.handle === 'in' ? (tp.inX ?? tp.x) : (best.handle === 'out' ? (tp.outX ?? tp.x) : tp.x);
                mkState.cursorY = best.handle === 'in' ? (tp.inY ?? tp.y) : (best.handle === 'out' ? (tp.outY ?? tp.y) : tp.y);
                renderMaskPanel(); updateMaskOverlay();
              }
            }
          } else if (d.holding) {
            saveProjects();
            renderMaskPanel();
          }
        };

        pad.addEventListener('pointerdown', e => {
          e.preventDefault();
          const { w, h } = mkCompDims();
          mkState.cursorReady = true;
          drag = {
            id: e.pointerId, lx: e.clientX, ly: e.clientY,
            sx: e.clientX, sy: e.clientY,
            scaleX: w / Math.max(120, pad.clientWidth),
            scaleY: h / Math.max(100, pad.clientHeight),
            moved: false, holding: false, newPt: null
          };
          try { pad.setPointerCapture(e.pointerId); } catch {}
          clearHold();
          holdTimer = setTimeout(() => {
            if (!drag || drag.moved) return;
            drag.holding = true;
            pushHistory();
            if (mkState.tool === 'pen') {
              const np = {
                x: Math.round(mkState.cursorX), y: Math.round(mkState.cursorY),
                inX: Math.round(mkState.cursorX), inY: Math.round(mkState.cursorY),
                outX: Math.round(mkState.cursorX), outY: Math.round(mkState.cursorY),
                mode: 'smooth'
              };
              const idx = mkState.selPt >= 0 && mkState.selPt < mask.points.length ? mkState.selPt + 1 : mask.points.length;
              mask.points.splice(idx, 0, np);
              mkState.selPt = idx; mkState.selHandle = 'out';
              drag.newPt = np;
              mkCommitChange(mask);
            } else if (mkState.selPt < 0 && mask.points.length) {
              mkState.selPt = 0;
            }
            if (navigator.vibrate) try { navigator.vibrate(14); } catch {}
          }, 260);
        });

        pad.addEventListener('pointermove', e => {
          if (!drag || e.pointerId !== drag.id) return;
          const dx = (e.clientX - drag.lx) * drag.scaleX * 0.85;
          const dy = (e.clientY - drag.ly) * drag.scaleY * 0.85;
          drag.lx = e.clientX; drag.ly = e.clientY;
          if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) {
            drag.moved = true;
            if (!drag.holding) clearHold();
          }
          const { w, h } = mkCompDims();
          mkState.cursorX = Math.max(-w * 0.25, Math.min(w * 1.25, mkState.cursorX + dx));
          mkState.cursorY = Math.max(-h * 0.25, Math.min(h * 1.25, mkState.cursorY + dy));

          if (drag.holding) {
            const pt = drag.newPt || mask.points[mkState.selPt];
            if (pt) {
              if (mkState.selHandle) mkMoveHandle(pt, mkState.selHandle, mkState.cursorX, mkState.cursorY);
              else mkMovePoint(pt, mkState.cursorX, mkState.cursorY);
              mkCommitChange(mask);
            }
          } else {
            updateMaskOverlay();
            mkUpdateReadout();
          }
        });

        pad.addEventListener('pointerup', endPad);
        pad.addEventListener('pointercancel', endPad);
      }
    }

    // Feather rulers
    if (mkState.tab === 'feather' && mask) {
      mkPanel.querySelectorAll('[data-mk-fkf]').forEach(b => {
        b.onclick = () => mkToggleKf(mask);
      });
      mkPanel.querySelectorAll('[data-mk-pill]').forEach(pill => {
        pill.onclick = () => {
          const key = pill.dataset.mkPill;
          const tr = mkPanel.querySelector(`[data-mk-ruler="${key}"]`);
          const min = Number(tr.dataset.min), max = Number(tr.dataset.max);
          const cur = Math.round(key === 'opacity' ? (mask.opacity ?? 100) : (mask[key] || 0));
          const raw = window.prompt(`Enter ${key} (${min} to ${max}):`, String(cur));
          if (raw === null) return;
          const val = Math.max(min, Math.min(max, Math.round(Number(raw))));
          if (!Number.isFinite(val)) return;
          pushHistory();
          mask[key] = val;
          mkState.activeFeatherKey = key;
          mkTouchKfIfKeyframed(mask);
          saveProjects(); syncHierarchyAndTransforms(); renderMaskPanel();
        };
      });
      mkPanel.querySelectorAll('[data-mk-ruler]').forEach(track => {
        const key = track.dataset.mkRuler;
        const min = Number(track.dataset.min), max = Number(track.dataset.max);
        const def = Number(track.dataset.def), unit = track.dataset.unit;
        const cv = track.querySelector('canvas');
        const pill = mkPanel.querySelector(`[data-mk-pill="${key}"]`);
        const curVal = () => (key === 'opacity' ? (mask.opacity ?? 100) : (mask[key] || 0));
        requestAnimationFrame(() => mkDrawRuler(cv, curVal(), min, max, unit));

        let rDrag = null, lastTap = 0;
        const endR = () => {
          if (!rDrag) return;
          const moved = rDrag.moved;
          rDrag = null;
          if (moved) saveProjects();
        };
        track.addEventListener('pointerdown', e => {
          e.preventDefault();
          mkState.activeFeatherKey = key;
          const now = performance.now();
          if (now - lastTap < 280) {
            pushHistory();
            mask[key] = def;
            mkTouchKfIfKeyframed(mask);
            pill.textContent = def + unit;
            mkDrawRuler(cv, def, min, max, unit);
            saveProjects(); syncHierarchyAndTransforms();
            lastTap = 0;
            return;
          }
          lastTap = now;
          pushHistory();
          rDrag = { id: e.pointerId, sx: e.clientX, sv: curVal(), moved: false };
          try { track.setPointerCapture(e.pointerId); } catch {}
        });
        track.addEventListener('pointermove', e => {
          if (!rDrag || e.pointerId !== rDrag.id) return;
          const dx = e.clientX - rDrag.sx;
          if (Math.abs(dx) > 2) rDrag.moved = true;
          const sens = (max - min) > 300 ? 1.8 : ((max - min) > 150 ? 0.8 : 0.42);
          const nv = Math.max(min, Math.min(max, Math.round(rDrag.sv - dx * sens)));
          if (nv !== mask[key]) {
            mask[key] = nv;
            mkTouchKfIfKeyframed(mask);
            pill.textContent = nv + unit;
            mkDrawRuler(cv, nv, min, max, unit);
            syncHierarchyAndTransforms();
          }
        });
        track.addEventListener('pointerup', endR);
        track.addEventListener('pointercancel', endR);
      });
    }

    // Roto controls
    if (mkState.tab === 'roto' && sel.type === 'video') {
      mkPanel.querySelectorAll('[data-mk-roto]').forEach(b => {
        b.onclick = () => { mkState.rotoMode = b.dataset.mkRoto; renderMaskPanel(); };
      });
      const sizeInp = mkPanel.querySelector('#mkRotoSize');
      const sizeLbl = mkPanel.querySelector('#mkRotoSizeLbl');
      if (sizeInp) sizeInp.oninput = () => {
        mkState.rotoSize = Number(sizeInp.value);
        if (sizeLbl) sizeLbl.textContent = mkState.rotoSize + 'px';
      };
      const clr = mkPanel.querySelector('#mkRotoClear');
      if (clr) clr.onclick = () => {
        const m = mkActiveMask(sel);
        if (!m || !m.rotoStrokes) return;
        pushHistory();
        m.rotoStrokes = [];
        saveProjects(); syncHierarchyAndTransforms(); showToast('Cleared Roto strokes');
      };
    }
  }

  // Close popups on outside tap (registered once)
  document.addEventListener('pointerdown', e => {
    if (!mkState.open) return;
    if (mkState.modeMenuOpen && !e.target.closest('#mkModePop') && !e.target.closest('#mkModeBtn')) {
      mkState.modeMenuOpen = false;
      if (mkModePop) mkModePop.classList.remove('open');
    }
    if (mkState.menuOpen && !e.target.closest('#mkMorePop') && !e.target.closest('#mkMoreBtn')) {
      mkState.menuOpen = false;
      const pop = mkPanel && mkPanel.querySelector('#mkMorePop');
      if (pop) pop.classList.remove('open');
    }
  });

  function openMaskPanel() {
    mkEnsureDOM();
    mkState.open = true;
    mkState.menuOpen = false;
    mkState.modeMenuOpen = false;
    const sel = getSelectedLayer();
    const mask = sel ? mkActiveMask(sel) : null;
    if (!mask) mkState.tab = 'masks';
    else if (mkState.selPt < 0 && mask.points && mask.points.length) {
      mkState.selPt = mask.points.length - 1;
      mkState.cursorX = mask.points[mkState.selPt].x;
      mkState.cursorY = mask.points[mkState.selPt].y;
      mkState.cursorReady = true;
    }
    mkPanel.classList.add('open');
    renderMaskPanel();
    updateMaskOverlay();
  }

  function closeMaskPanel() {
    mkState.open = false;
    mkState.menuOpen = false;
    mkState.modeMenuOpen = false;
    if (mkPanel) mkPanel.classList.remove('open');
    if (mkModePop) mkModePop.classList.remove('open');
    if (mkSvg) mkSvg.innerHTML = '';
    if (mkHint) mkHint.classList.remove('visible');
    const bbox = document.getElementById('bboxOverlay');
    if (bbox) bbox.style.visibility = '';
  }

  window.openMaskPanel = openMaskPanel;
  window.closeMaskPanel = closeMaskPanel;
  window.closeMaskPanel = closeMaskPanel;
  window.addEventListener('resize', () => { if (mkState.open) updateMaskOverlay(); });
})();
