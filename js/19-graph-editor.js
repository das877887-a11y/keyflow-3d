/* ===== 19. GRAPH EDITOR & VIEWPORT MOTION PATH ===== */
const graphPanel = document.getElementById('graphPanel');
const motionPathSvg = document.getElementById('motionPathSvg');
const GE_CUSTOM_KEY = 'keyflow_custom_curves_v1';

const GE_PRESETS = [
  { id: 'linear', name: 'Linear', b: [0, 0, 1, 1] },
  { id: 'ease', name: 'Smooth', b: [0.42, 0, 0.58, 1] },
  { id: 'easeOut', name: 'Ease Out', b: [0.11, 0.66, 0.30, 0.93] },
  { id: 'easeIn', name: 'Ease In', b: [0.65, 0.05, 0.85, 0.35] },
  { id: 'sharpS', name: 'Sharp S', b: [0.85, 0, 0.15, 1] },
  { id: 'snapOut', name: 'Snappy Out', b: [0.05, 0.9, 0.2, 1] },
  { id: 'snapIn', name: 'Snappy In', b: [0.8, 0, 0.95, 0.1] },
  { id: 'overshoot', name: 'Overshoot', b: [0.34, 1.45, 0.64, 1] }
];

const geState = {
  tab: 'ease',
  clipboard: null,
  custom: (() => { try { return JSON.parse(localStorage.getItem(GE_CUSTOM_KEY) || '[]'); } catch { return []; } })(),
  canvas: null,
  ctx: null,
  dragHandle: 0,
  padZoom: 1,
  built: false,
  returnPanel: 'move',
  flowAnimIdx: null,
  flowProp: 'strength',
  maskIdx: null
};

function geSaveCustom() {
  try { localStorage.setItem(GE_CUSTOM_KEY, JSON.stringify(geState.custom)); } catch {}
}


function geActiveSegment() {
  const sel = getSelectedLayer();
  if (!sel) return null;
  const pFilter = typeof getActiveParamFilter === 'function' ? getActiveParamFilter(sel) : null;
  let kfs = (pFilter && Array.isArray(sel.keyframes))
    ? sel.keyframes.filter(k => typeof kfHasProps !== 'function' || kfHasProps(k, pFilter))
    : sel.keyframes;
  let isFlow = false, isMask = false;
  if (geState.maskIdx !== null && geState.maskIdx !== undefined) {
    const mk = sel.masks && sel.masks[geState.maskIdx];
    kfs = mk && mk.kf;
    if (!Array.isArray(kfs) || kfs.length < 2) return null;
    isMask = true;
  } else if (geState.flowAnimIdx !== null) {
    const anim = sel.animators && sel.animators[geState.flowAnimIdx];
    if (!anim || (anim.type !== 'flow' && anim.type !== 'range')) return null;
    kfs = anim.type === 'range'
      ? (anim.propKfs && anim.propKfs[geState.flowProp])
      : (typeof txGetFlowPropKfs === 'function' ? txGetFlowPropKfs(anim, geState.flowProp || 'strength', false) : anim.strengthKfs);
    if (!Array.isArray(kfs) || kfs.length < 2) return null;
    isFlow = true;
  } else if (!kfs || kfs.length < 2) {
    return null;
  }
  kfs.sort((a, b) => a.time - b.time);
  let idx = 0;
  for (let i = 0; i < kfs.length - 1; i++) {
    if (app.time >= kfs[i].time - 0.001 && app.time <= kfs[i + 1].time + 0.001) { idx = i; break; }
    if (app.time > kfs[i + 1].time) idx = i;
  }
  return { sel, a: kfs[idx], b: kfs[idx + 1], idx, isFlow, isMask };
}

function geCommitChange(seg, save = false) {
  if (seg && seg.isFlow && typeof txRefreshAnimTexture === 'function') txRefreshAnimTexture(seg.sel);
  evaluateAll();
  if (save) saveProjects();
  refreshGraphEditor();
}

function gePresetSvg(b) {
  const [x1, y1, x2, y2] = b;
  const X = v => (4 + v * 36).toFixed(1);
  const Y = v => (30 - clamp(v, -0.25, 1.25) * 24).toFixed(1);
  return `<svg width="44" height="34" viewBox="0 0 44 34"><path d="M ${X(0)} ${Y(0)} C ${X(x1)} ${Y(y1)}, ${X(x2)} ${Y(y2)}, ${X(1)} ${Y(1)}" stroke="currentColor" stroke-width="2" fill="none"/></svg>`;
}

const GE_MODE_PRESETS = {
  elastic: [
    { amp: 0.40, p: 3.0 },
    { amp: 0.25, p: 2.0 },
    { amp: 0.65, p: 3.5 },
    { amp: 0.20, p: 1.2 },
    { amp: 0.45, p: 5.0 }
  ],
  bounce: [
    { amp: 0.55, p: 3 },
    { amp: 0.35, p: 2 },
    { amp: 0.75, p: 4 },
    { amp: 0.85, p: 5 },
    { amp: 0.25, p: 1 }
  ],
  wave: [
    { amp: 0.25, p: 3.0 },
    { amp: 0.15, p: 2.0 },
    { amp: 0.40, p: 4.0 },
    { amp: 0.50, p: 1.5 },
    { amp: 0.20, p: 6.0 }
  ],
  steps: [
    { amp: 0, p: 4 },
    { amp: 0, p: 6 },
    { amp: 0, p: 8 },
    { amp: 0, p: 12 },
    { amp: 0, p: 2 }
  ]
};

function geCurveThumbSvg(mode, cfg) {
  let d = '';
  const fakeKf = mode === 'bezier'
    ? { interp: 'bezier', bezier: cfg }
    : { interp: mode, curveAmp: cfg.amp, curveParam: cfg.p };
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const ev = evalSegmentEase(fakeKf, u);
    const x = (4 + u * 36).toFixed(1);
    const y = (mode === 'elastic' ? (28 - clamp(ev, -0.35, 1.75) * 14) : (30 - clamp(ev, -0.25, 1.25) * 22)).toFixed(1);
    d += (i === 0 ? 'M ' : ' L ') + x + ' ' + y;
  }
  return `<svg width="44" height="34" viewBox="0 0 44 34"><path d="${d}" stroke="currentColor" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

function geModeMenuHtml(cur) {
  const items = [
    ['bezier', 'Bezier', '<path d="M3 18L19 4"/>'],
    ['elastic', 'Elastic', '<path d="M2 18Q6 2 9 11T15 8T21 10"/>'],
    ['bounce', 'Bounce', '<path d="M2 18Q7 4 11 18Q14 9 17 18Q19 13 21 18"/>'],
    ['wave', 'Wave', '<path d="M2 12Q6 4 10 12T18 12T22 12"/>'],
    ['steps', 'Steps', '<path d="M2 18H7V13H12V8H17V4H22"/>']
  ];
  return items.map(([id, lbl, path]) => `
    <button class="ge-mm-item ${cur === id ? 'active' : ''}" data-ge-mode="${id}">
      <svg width="20" height="18" viewBox="0 0 24 22">${path}</svg>
      <span>${lbl}</span>
    </button>
  `).join('');
}

function geBuildUI() {
  if (geState.built) return;
  geState.built = true;
  graphPanel.innerHTML = `
    <div class="ge-rail">
      <div class="ge-rail-top">
        <button class="mv-rail-btn" id="geCloseBtn" title="Back">
          <svg width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg>
        </button>
        <button class="mv-rail-btn" id="geFlipBtn" title="Flip Curve">
          <svg width="20" height="20" viewBox="0 0 24 24"><path d="M7 8h11l-3-3M17 16H6l3 3"/></svg>
        </button>
        <button class="mv-rail-btn" id="geClipBtn" title="Copy / Paste Curve">
          <svg width="20" height="20" viewBox="0 0 24 24"><rect x="6" y="4" width="12" height="16" rx="2"/><path d="M9 4.5h6V7H9z"/></svg>
        </button>
        <button class="mv-rail-btn" id="geResetBtn" title="Reset to Linear">
          <svg width="20" height="20" viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>
        </button>
      </div>
      <button class="mv-rail-btn" id="geFitBtn" title="Fit Graph">
        <svg width="19" height="19" viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>
      </button>
    </div>
    <div class="ge-main">
      <div class="ge-head">
        <div class="ge-tabs">
          <button class="ge-tab active" data-ge-tab="ease">Ease</button>
          <button class="ge-tab" data-ge-tab="value">Value</button>
          <button class="ge-tab" data-ge-tab="speed">Speed</button>
        </div>
        <div class="ge-seg" id="geSegLabel">◆1 → ◆2</div>
      </div>
      <div class="ge-canvas-box">
        <div class="ge-subbar">
          <button class="ge-mode-btn" id="geModeBtn">Bezier ▾</button>
          <div class="ge-readout" id="geReadout">cubic-bezier(0.00, 0.00, 1.00, 1.00)</div>
        </div>
        <canvas class="ge-canvas" id="geCanvas"></canvas>
        <div class="ge-empty" id="geEmpty" style="display:none">Add at least 2 keyframes on this layer to edit its graph.</div>
      </div>
    </div>
    <div class="ge-presets" id="gePresets"></div>
    <div class="ge-mode-menu" id="geModeMenu"></div>
  `;

  geState.canvas = graphPanel.querySelector('#geCanvas');
  geState.ctx = geState.canvas.getContext('2d');
  const modeMenu = graphPanel.querySelector('#geModeMenu');

  graphPanel.querySelector('#geCloseBtn').onclick = () => {
    modeMenu.classList.remove('open');
    closeGraphEditor();
    if (geState.returnPanel === 'text' && (app.activeTool === 'edit' || app.activeTool === 'animate') && typeof openTextPanel === 'function') {
      openTextPanel();
    } else if (geState.returnPanel === 'mask' && typeof openMaskPanel === 'function') {
      openMaskPanel();
    } else if (geState.returnPanel === 'speed' && typeof openSpeedPanel === 'function') {
      openSpeedPanel();
    } else if (geState.returnPanel === 'volume' && typeof openAudioPanel === 'function') {
      openAudioPanel();
    } else if (app.activeTool === 'move' && typeof openMovePanel === 'function') {
      openMovePanel();
    }
    syncPanelLayout();
  };

  graphPanel.querySelector('#geFlipBtn').onclick = () => {
    const seg = geActiveSegment();
    if (!seg) return;
    pushHistory();
    const [x1, y1, x2, y2] = getKfBezier(seg.a);
    seg.a.interp = 'bezier';
    seg.a.bezier = [Number((1 - x2).toFixed(2)), Number((1 - y2).toFixed(2)), Number((1 - x1).toFixed(2)), Number((1 - y1).toFixed(2))];
    geCommitChange(seg, true);
    showToast('Curve flipped');
  };

  graphPanel.querySelector('#geClipBtn').onclick = () => {
    const seg = geActiveSegment();
    if (!seg) return;
    const opts = [{
      label: 'Copy Curve',
      sub: (seg.a.interp || 'bezier').toUpperCase(),
      fn: () => {
        geState.clipboard = { bezier: getKfBezier(seg.a).slice(), interp: seg.a.interp || 'bezier', curveAmp: seg.a.curveAmp, curveParam: seg.a.curveParam };
        showToast('Curve copied');
      }
    }];
    if (geState.clipboard) {
      opts.push({
        label: 'Paste Curve',
        sub: (geState.clipboard.interp || 'bezier').toUpperCase(),
        fn: () => {
          pushHistory();
          seg.a.bezier = geState.clipboard.bezier.slice();
          seg.a.interp = geState.clipboard.interp;
          seg.a.curveAmp = geState.clipboard.curveAmp;
          seg.a.curveParam = geState.clipboard.curveParam;
          geCommitChange(seg, true);
          showToast('Curve pasted');
        }
      });
    }
    openSheetModal('Curve Clipboard', opts);
  };

  graphPanel.querySelector('#geResetBtn').onclick = () => {
    const seg = geActiveSegment();
    if (!seg) return;
    pushHistory();
    seg.a.interp = 'bezier';
    seg.a.bezier = [0, 0, 1, 1];
    seg.a.ease = 'linear';
    geCommitChange(seg, true);
    showToast('Reset to linear');
  };

  graphPanel.querySelector('#geFitBtn').onclick = () => {
    geState.padZoom = geState.padZoom === 1 ? 0.65 : 1;
    refreshGraphEditor();
  };

  graphPanel.querySelectorAll('[data-ge-tab]').forEach(b => b.onclick = () => {
    geState.tab = b.dataset.geTab;
    refreshGraphEditor();
  });

  graphPanel.querySelector('#geModeBtn').onclick = e => {
    e.stopPropagation();
    const seg = geActiveSegment();
    if (!seg) return;
    const cur = (seg.a.interp === 'linear' || !seg.a.interp) ? 'bezier' : seg.a.interp;
    modeMenu.innerHTML = geModeMenuHtml(cur);
    modeMenu.querySelectorAll('[data-ge-mode]').forEach(btn => {
      btn.onclick = ev => {
        ev.stopPropagation();
        const m = btn.dataset.geMode;
        pushHistory();
        seg.a.interp = m;
        if (m === 'bezier' && !seg.a.bezier) seg.a.bezier = getKfBezier(seg.a);
        if (m === 'elastic') { seg.a.curveAmp = seg.a.curveAmp ?? 0.40; seg.a.curveParam = seg.a.curveParam ?? 3.0; }
        if (m === 'bounce') { seg.a.curveAmp = seg.a.curveAmp ?? 0.55; seg.a.curveParam = seg.a.curveParam ?? 3; }
        if (m === 'wave') { seg.a.curveAmp = seg.a.curveAmp ?? 0.25; seg.a.curveParam = seg.a.curveParam ?? 3.0; }
        if (m === 'steps') { seg.a.curveParam = seg.a.curveParam ?? 6; }
        modeMenu.classList.remove('open');
        geCommitChange(seg, true);
      };
    });
    modeMenu.classList.toggle('open');
  };

  document.addEventListener('click', e => {
    if (modeMenu.classList.contains('open') && !modeMenu.contains(e.target) && e.target.id !== 'geModeBtn') {
      modeMenu.classList.remove('open');
    }
  });

  geBindCanvasPointer();
}

function geGraphRect() {
  const w = geState.canvas.clientWidth || 260;
  const h = geState.canvas.clientHeight || 200;
  const l = 26, r = w - 16, t = 40, b = h - 18;
  return { w, h, l, r, t, b, gw: Math.max(40, r - l), gh: Math.max(40, b - t) };
}

function geHandleCoords(seg, rect) {
  const m = (seg && seg.a && seg.a.interp) || 'bezier';
  const isParamMode = ['elastic', 'bounce', 'wave', 'steps'].includes(m);
  const topFrac = m === 'elastic' ? 0.36 : (m === 'wave' ? 0.22 : (geState.tab === 'value' ? 0.14 : 0.12));
  const botFrac = m === 'elastic' ? 0.12 : (m === 'wave' ? 0.18 : 0.08);
  const topY = rect.t + rect.gh * topFrac * geState.padZoom;
  const botY = rect.b - rect.gh * botFrac * geState.padZoom;
  const mapY = ny => botY - ny * (botY - topY);

  if (isParamMode && geState.tab !== 'speed') {
    if (m === 'elastic') {
      const amp = clamp(seg.a.curveAmp ?? 0.40, 0, 0.95);
      const osc = clamp(seg.a.curveParam ?? 2.5, 0.5, 5.0);
      const peakU = clamp(0.5 / osc, 0.07, 0.88);
      const peakVal = evalSegmentEase(seg.a, peakU);
      const oscNorm = (osc - 0.5) / 4.5;
      return {
        topY, botY, mode: m,
        p1: { x: rect.l + peakU * rect.gw, y: mapY(peakVal), lbl: `+${Math.round(amp * 100)}%` },
        p2: { x: rect.l + (0.08 + oscNorm * 0.84) * rect.gw, y: rect.b - 10, lbl: `Oscillations ${osc.toFixed(2)}` }
      };
    }
    if (m === 'bounce') {
      const amp = clamp(seg.a.curveAmp ?? 0.55, 0.1, 0.95);
      const cnt = clamp(Math.round(seg.a.curveParam ?? 3), 1, 8);
      const troughU = clamp(1 / (cnt + 0.5), 0.1, 0.85);
      const val = evalSegmentEase(seg.a, troughU);
      const cNorm = (cnt - 1) / 7;
      return {
        topY, botY, mode: m,
        p1: { x: rect.l + troughU * rect.gw, y: mapY(val), lbl: `${Math.round(amp * 100)}%` },
        p2: { x: rect.l + (0.08 + cNorm * 0.84) * rect.gw, y: rect.b - 10, lbl: `Bounces ${cnt}` }
      };
    }
    if (m === 'wave') {
      const amp = clamp(seg.a.curveAmp ?? 0.25, 0.02, 0.7);
      const waves = clamp(seg.a.curveParam ?? 3.0, 0.5, 8.0);
      const peakU = clamp(0.25 / waves, 0.08, 0.75);
      const val = evalSegmentEase(seg.a, peakU);
      const wNorm = (waves - 0.5) / 7.5;
      return {
        topY, botY, mode: m,
        p1: { x: rect.l + peakU * rect.gw, y: mapY(val), lbl: `+${Math.round(amp * 100)}%` },
        p2: { x: rect.l + (0.08 + wNorm * 0.84) * rect.gw, y: rect.b - 10, lbl: `Waves ${waves.toFixed(2)}` }
      };
    }
    const st = clamp(Math.round(seg.a.curveParam ?? 6), 2, 24);
    const sNorm = (st - 2) / 22;
    return {
      topY, botY, mode: m,
      p1: null,
      p2: { x: rect.l + (0.08 + sNorm * 0.84) * rect.gw, y: rect.b - 10, lbl: `Steps ${st}` }
    };
  }

  const [x1, y1, x2, y2] = getKfBezier(seg.a);
  if (geState.tab === 'speed') {
    const midY = rect.t + rect.gh * 0.5;
    return {
      topY, botY, mode: 'bezier',
      p1: { x: rect.l + x1 * rect.gw, y: clamp(midY - (y1 - x1) * rect.gh * 0.45, rect.t, rect.b) },
      p2: { x: rect.l + x2 * rect.gw, y: clamp(midY - (y2 - x2) * rect.gh * 0.45, rect.t, rect.b) }
    };
  }
  return {
    topY, botY, mode: 'bezier',
    p1: { x: rect.l + x1 * rect.gw, y: mapY(y1) },
    p2: { x: rect.l + x2 * rect.gw, y: mapY(y2) }
  };
}

function geBindCanvasPointer() {
  const c = geState.canvas;
  c.addEventListener('pointerdown', e => {
    const seg = geActiveSegment();
    if (!seg || seg.a.interp === 'hold') return;
    const r = c.getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    const rect = geGraphRect();
    const { p1, p2, topY, botY, mode } = geHandleCoords(seg, rect);
    const d1 = p1 ? Math.hypot(mx - p1.x, my - p1.y) : Infinity;
    const d2 = p2 ? Math.hypot(mx - p2.x, my - p2.y) : Infinity;
    if (!Number.isFinite(d1) && !Number.isFinite(d2)) return;

    geState.dragHandle = d1 <= d2 ? 1 : 2;
    pushHistory();
    if (!seg.a.interp || seg.a.interp === 'linear') {
      seg.a.interp = 'bezier';
      if (!seg.a.bezier) seg.a.bezier = getKfBezier(seg.a);
    }
    const defAmp = mode === 'bounce' ? 0.55 : (mode === 'wave' ? 0.25 : 0.40);
    const defP = mode === 'steps' ? 6 : (mode === 'elastic' ? 2.5 : 3);
    geState.dragStart = {
      mx, my, mode,
      b: getKfBezier(seg.a).slice(),
      amp: seg.a.curveAmp ?? defAmp,
      param: seg.a.curveParam ?? defP,
      gw: rect.gw,
      gh: rect.gh,
      spanY: Math.max(10, botY - topY)
    };
    c.setPointerCapture(e.pointerId);
    geDrawCanvas(seg);
  });

  c.addEventListener('pointermove', e => {
    if (!geState.dragHandle || !geState.dragStart) return;
    const seg = geActiveSegment();
    if (!seg) return;
    const r = c.getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    const st = geState.dragStart;
    const dx = mx - st.mx, dy = my - st.my;

    if (st.mode === 'elastic' || st.mode === 'bounce' || st.mode === 'wave' || st.mode === 'steps') {
      if (geState.dragHandle === 1) {
        if (st.mode === 'elastic') seg.a.curveAmp = Number(clamp(st.amp - dy / st.spanY, 0, 0.90).toFixed(2));
        else if (st.mode === 'bounce') seg.a.curveAmp = Number(clamp(st.amp + dy / st.spanY, 0.05, 0.95).toFixed(2));
        else if (st.mode === 'wave') seg.a.curveAmp = Number(clamp(st.amp - dy / st.spanY, 0, 0.65).toFixed(2));
      } else {
        const frac = dx / Math.max(40, st.gw * 0.78);
        if (st.mode === 'elastic') seg.a.curveParam = Number(clamp(st.param + frac * 4.5, 0.5, 5.0).toFixed(2));
        else if (st.mode === 'bounce') seg.a.curveParam = Math.round(clamp(st.param + frac * 7, 1, 8));
        else if (st.mode === 'wave') seg.a.curveParam = Number(clamp(st.param + frac * 7.5, 0.5, 8.0).toFixed(2));
        else if (st.mode === 'steps') seg.a.curveParam = Math.round(clamp(st.param + frac * 18, 2, 24));
      }
      geCommitChange(seg, false);
      return;
    }

    const b = st.b.slice();
    const sy = geState.tab === 'speed' ? Math.max(10, st.gh * 0.45) : st.spanY;
    if (geState.dragHandle === 1) {
      b[0] = Number(clamp(st.b[0] + dx / st.gw, 0, 1).toFixed(2));
      b[1] = Number(clamp(st.b[1] - dy / sy, -0.45, 1.5).toFixed(2));
    } else {
      b[2] = Number(clamp(st.b[2] + dx / st.gw, 0, 1).toFixed(2));
      b[3] = Number(clamp(st.b[3] - dy / sy, -0.45, 1.5).toFixed(2));
    }
    seg.a.bezier = b;
    geCommitChange(seg, false);
  });

  const end = () => {
    if (geState.dragHandle) {
      geState.dragHandle = 0;
      geState.dragStart = null;
      saveProjects();
      const seg = geActiveSegment();
      if (seg) geDrawCanvas(seg);
    }
  };
  c.addEventListener('pointerup', end);
  c.addEventListener('pointercancel', end);
}

function geRenderPresets(seg) {
  const wrap = graphPanel.querySelector('#gePresets');
  wrap.classList.toggle('hidden', geState.tab !== 'ease');
  if (geState.tab !== 'ease') return;
  const m = (seg && seg.a && seg.a.interp) || 'bezier';

  if (GE_MODE_PRESETS[m]) {
    const list = GE_MODE_PRESETS[m];
    const curAmp = seg ? (seg.a.curveAmp ?? list[0].amp) : list[0].amp;
    const curP = seg ? (seg.a.curveParam ?? list[0].p) : list[0].p;
    wrap.innerHTML = `<button class="ge-preset add-btn" id="geAddPresetBtn" title="Reset Preset">+</button>` +
      list.map((p, idx) => {
        const hit = Math.abs(curP - p.p) < 0.25 && (m === 'steps' || Math.abs(curAmp - p.amp) < 0.08);
        return `<button class="ge-preset ${hit ? 'active' : ''}" data-ge-mpre="${idx}">${geCurveThumbSvg(m, p)}</button>`;
      }).join('');
    wrap.querySelectorAll('[data-ge-mpre]').forEach(btn => btn.onclick = () => {
      if (!seg) return;
      pushHistory();
      const p = list[Number(btn.dataset.geMpre)];
      seg.a.interp = m;
      seg.a.curveAmp = p.amp;
      seg.a.curveParam = p.p;
      geCommitChange(seg, true);
    });
    return;
  }

  const cur = seg ? getKfBezier(seg.a) : [0, 0, 1, 1];
  const same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 0.03);
  const all = [...geState.custom.map((b, i) => ({ id: 'c' + i, b })), ...GE_PRESETS];
  wrap.innerHTML = `<button class="ge-preset add-btn" id="geAddPresetBtn" title="Save Current Curve">+</button>` +
    all.map((p, idx) => `<button class="ge-preset ${same(cur, p.b) ? 'active' : ''}" data-ge-pre="${idx}">${gePresetSvg(p.b)}</button>`).join('');
  wrap.querySelector('#geAddPresetBtn').onclick = () => {
    if (!seg) return;
    geState.custom.unshift(getKfBezier(seg.a).slice());
    if (geState.custom.length > 8) geState.custom.pop();
    geSaveCustom();
    geRenderPresets(seg);
    showToast('Custom curve saved');
  };
  wrap.querySelectorAll('[data-ge-pre]').forEach(btn => btn.onclick = () => {
    if (!seg) return;
    pushHistory();
    const p = all[Number(btn.dataset.gePre)];
    seg.a.interp = 'bezier';
    seg.a.bezier = p.b.slice();
    geCommitChange(seg, true);
  });
}

function geDrawCanvas(seg) {
  const c = geState.canvas, ctx = geState.ctx;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = c.clientWidth || 260, h = c.clientHeight || 200;
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  if (!seg) return;

  const rect = geGraphRect();
  const { p1, p2, topY, botY, mode } = geHandleCoords(seg, rect);
  const dt = Math.max(0.001, seg.b.time - seg.a.time);
  const rawNow = clamp((app.time - seg.a.time) / dt, 0, 1);

  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const gx = rect.l + (rect.gw * i) / 4;
    ctx.beginPath(); ctx.moveTo(gx, rect.t); ctx.lineTo(gx, rect.b); ctx.stroke();
    const gy = rect.t + (rect.gh * i) / 4;
    ctx.beginPath(); ctx.moveTo(rect.l, gy); ctx.lineTo(rect.r, gy); ctx.stroke();
  }

  if (geState.tab === 'ease' || geState.tab === 'value') {
    const mapY = ny => botY - ny * (botY - topY);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.moveTo(rect.l, botY); ctx.lineTo(rect.r, botY);
    ctx.moveTo(rect.l, topY); ctx.lineTo(rect.r, topY);
    ctx.stroke();

    if (geState.tab === 'ease') {
      ctx.fillStyle = '#6c727e';
      ctx.font = '10px ui-monospace, monospace';
      ctx.fillText('1', 10, topY + 4);
      ctx.fillText('0', 10, botY + 4);
      if (mode === 'bezier') {
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.beginPath(); ctx.moveTo(rect.l, botY); ctx.lineTo(rect.r, topY); ctx.stroke();
      }
    }

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    const samples = 96;
    for (let i = 0; i <= samples; i++) {
      const u = i / samples;
      const ev = evalSegmentEase(seg.a, u);
      const px = rect.l + u * rect.gw;
      const py = mapY(ev);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();

    const phX = rect.l + rawNow * rect.gw;
    const phY = mapY(evalSegmentEase(seg.a, rawNow));
    ctx.save();
    ctx.strokeStyle = 'rgba(143,227,198,0.55)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(phX, rect.t); ctx.lineTo(phX, rect.b); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#8FE3C6';
    ctx.beginPath(); ctx.arc(phX, phY, 3.6, 0, Math.PI * 2); ctx.fill();

    if (mode === 'bezier' && seg.a.interp !== 'hold') {
      ctx.strokeStyle = '#8FE3C6'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(rect.l, botY); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      ctx.strokeStyle = '#f59e0b';
      ctx.beginPath(); ctx.moveTo(rect.r, topY); ctx.lineTo(p2.x, p2.y); ctx.stroke();
      if (geState.dragHandle === 1) { ctx.fillStyle = 'rgba(143,227,198,0.28)'; ctx.beginPath(); ctx.arc(p1.x, p1.y, 16, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#8FE3C6';
      ctx.beginPath(); ctx.arc(p1.x, p1.y, 7.5, 0, Math.PI * 2); ctx.fill();
      if (geState.dragHandle === 2) { ctx.fillStyle = 'rgba(245,158,11,0.28)'; ctx.beginPath(); ctx.arc(p2.x, p2.y, 16, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath(); ctx.arc(p2.x, p2.y, 7.5, 0, Math.PI * 2); ctx.fill();
    } else if (['elastic', 'bounce', 'wave', 'steps'].includes(mode)) {
      ctx.font = '700 10.5px ui-monospace, monospace';
      if (p1) {
        if (geState.dragHandle === 1) { ctx.fillStyle = 'rgba(143,227,198,0.28)'; ctx.beginPath(); ctx.arc(p1.x, p1.y, 16, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = '#8FE3C6';
        ctx.beginPath(); ctx.arc(p1.x, p1.y, 7.5, 0, Math.PI * 2); ctx.fill();
        if (p1.lbl) ctx.fillText(p1.lbl, Math.min(rect.r - 36, p1.x + 11), Math.max(rect.t + 10, p1.y + 4));
      }
      if (p2) {
        if (geState.dragHandle === 2) { ctx.fillStyle = 'rgba(245,158,11,0.28)'; ctx.beginPath(); ctx.arc(p2.x, p2.y, 16, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath(); ctx.arc(p2.x, p2.y, 7.5, 0, Math.PI * 2); ctx.fill();
        if (p2.lbl) {
          const lx = p2.x > rect.l + rect.gw * 0.58 ? Math.max(rect.l, p2.x - 110) : p2.x + 11;
          ctx.fillText(p2.lbl, lx, p2.y + 4);
        }
      }
    }
  } else {
    const samples = [];
    let maxS = 2.2;
    for (let i = 0; i <= 72; i++) {
      const u = i / 72;
      const eps = 0.008;
      const s = Math.abs((evalSegmentEase(seg.a, Math.min(1, u + eps)) - evalSegmentEase(seg.a, Math.max(0, u - eps))) / (2 * eps));
      samples.push({ u, s });
      if (s > maxS) maxS = s;
    }
    const baseY = rect.b - 18;
    const scaleY = (rect.gh - 36) / (maxS * geState.padZoom);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    samples.forEach((pt, i) => {
      const px = rect.l + pt.u * rect.gw;
      const py = clamp(baseY - pt.s * scaleY, rect.t + 6, rect.b - 4);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();

    const eps = 0.008;
    const sNow = Math.abs((evalSegmentEase(seg.a, Math.min(1, rawNow + eps)) - evalSegmentEase(seg.a, Math.max(0, rawNow - eps))) / (2 * eps));
    const phX = rect.l + rawNow * rect.gw;
    const phY = clamp(baseY - sNow * scaleY, rect.t + 6, rect.b - 4);
    ctx.save();
    ctx.strokeStyle = 'rgba(143,227,198,0.55)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(phX, rect.t); ctx.lineTo(phX, rect.b); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#8FE3C6';
    ctx.beginPath(); ctx.arc(phX, phY, 3.6, 0, Math.PI * 2); ctx.fill();
  }
}

function refreshGraphEditor() {
  if (!graphPanel.classList.contains('open')) return;
  const seg = geActiveSegment();
  graphPanel.querySelectorAll('[data-ge-tab]').forEach(b => b.classList.toggle('active', b.dataset.geTab === geState.tab));
  graphPanel.querySelector('#geFitBtn').style.visibility = geState.tab === 'ease' ? 'hidden' : 'visible';
  graphPanel.querySelector('#geEmpty').style.display = seg ? 'none' : 'flex';
  graphPanel.querySelector('#geSegLabel').textContent = seg ? `◆${seg.idx + 1} → ◆${seg.idx + 2}` : 'Need 2 KFs';

  const modeBtn = graphPanel.querySelector('#geModeBtn');
  const readout = graphPanel.querySelector('#geReadout');
  const modeNames = { bezier: 'Bezier', elastic: 'Elastic', bounce: 'Bounce', wave: 'Wave', steps: 'Steps', linear: 'Bezier', hold: 'Hold' };
  if (seg) {
    const m = seg.a.interp || 'bezier';
    modeBtn.textContent = (modeNames[m] || 'Bezier') + ' ▾';
    const b = getKfBezier(seg.a);
    if (m === 'elastic') readout.textContent = `elastic(${(seg.a.curveAmp ?? 0.4).toFixed(2)}, ${(seg.a.curveParam ?? 3).toFixed(2)}, out)`;
    else if (m === 'bounce') readout.textContent = `bounce(${(seg.a.curveAmp ?? 0.55).toFixed(2)}, ${Math.round(seg.a.curveParam ?? 3)}, out)`;
    else if (m === 'wave') readout.textContent = `wave(${(seg.a.curveAmp ?? 0.25).toFixed(2)}, ${(seg.a.curveParam ?? 3).toFixed(2)})`;
    else if (m === 'steps') readout.textContent = `steps(${Math.round(seg.a.curveParam ?? 6)}, end)`;
    else readout.textContent = geState.tab === 'ease' ? `cubic-bezier(${b.map(v => v.toFixed(2)).join(', ')})` : '';
  } else {
    readout.textContent = '';
  }
  geRenderPresets(seg);
  geDrawCanvas(seg);
}

function openGraphEditor() {
  geBuildUI();
  const tp = document.getElementById('textPanel');
  const fromText = Boolean(tp && tp.classList.contains('open'));
  geState.returnPanel = fromText ? 'text' : 'move';
  geState.flowAnimIdx = null;
  geState.maskIdx = null;
  if (fromText) {
    const sel = getSelectedLayer();
    if (typeof txState !== 'undefined' && txState.tab === 'animator' && sel && Array.isArray(sel.animators)) {
      let aIdx = txState.editingAnimIdx;
      if (aIdx === null || !sel.animators[aIdx] || (sel.animators[aIdx].type !== 'flow' && sel.animators[aIdx].type !== 'range')) {
        aIdx = sel.animators.findIndex(a => a && (a.type === 'flow' || a.type === 'range'));
      }
      if (aIdx >= 0) {
        const anim = sel.animators[aIdx];
        const foc = anim.type === 'range'
          ? (typeof rangePanelState !== 'undefined' && rangePanelState.focusedKey)
          : ((typeof flowPanelState !== 'undefined' && flowPanelState.focusedKey) || 'strength');
        const focKfs = anim.type === 'range'
          ? (foc && anim.propKfs && anim.propKfs[foc])
          : (typeof txGetFlowPropKfs === 'function' ? txGetFlowPropKfs(anim, foc, false) : null);
        if (focKfs && focKfs.length >= 2) {
          geState.flowAnimIdx = aIdx;
          geState.flowProp = foc;
        } else if (anim.type === 'flow' && Array.isArray(anim.strengthKfs) && anim.strengthKfs.length >= 2) {
          geState.flowAnimIdx = aIdx;
          geState.flowProp = 'strength';
        } else if (anim.propKfs) {
          const hit = Object.keys(anim.propKfs).find(k => Array.isArray(anim.propKfs[k]) && anim.propKfs[k].length >= 2);
          if (hit) { geState.flowAnimIdx = aIdx; geState.flowProp = hit; }
        }
      }
    }
  }
  ['movePanel','textPanel','solidPanel','vectorPanel','cameraPanel','lightPanel','scene3dPanel','paramsPanel','effectsPanel','blendingPanel','maskPanel'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.remove('open');
  });
  graphPanel.classList.add('open');
  syncPanelLayout();
  requestAnimationFrame(refreshGraphEditor);
}

function openMaskGraphEditor(maskIdx) {
  const sel = getSelectedLayer();
  const mk = sel && sel.masks && sel.masks[maskIdx];
  if (!mk || !Array.isArray(mk.kf) || mk.kf.length < 2) return;
  mk.kf.forEach(k => { if (!k.interp && !k.bezier && !k.ease) { k.interp = 'bezier'; k.bezier = [0, 0, 1, 1]; } });
  closeMaskPanel();
  openGraphEditor();
  geState.maskIdx = maskIdx;
  geState.flowAnimIdx = null;
  geState.returnPanel = 'mask';
  requestAnimationFrame(refreshGraphEditor);
}
window.openMaskGraphEditor = openMaskGraphEditor;

function openSpeedGraphEditor() {
  const sel = getSelectedLayer();
  if (!sel) return;
  const prop = sel.twixRemapMode === 'frame' ? 'timeRemap' : 'speed';
  const kfs = (sel.keyframes || []).filter(k => kfHasProps(k, [prop]));
  if (kfs.length < 2) { showToast('Add at least 2 keyframes first'); return; }
  inspectorDrawer.classList.remove('open');
  openGraphEditor();
  geState.returnPanel = 'speed';
  geState.tab = 'ease';
  requestAnimationFrame(refreshGraphEditor);
}
window.openSpeedGraphEditor = openSpeedGraphEditor;

function openVolumeGraphEditor() {
  const sel = getSelectedLayer();
  if (!sel) return;
  const kfs = (sel.keyframes || []).filter(k => kfHasProps(k, ['volume']));
  if (kfs.length < 2) { showToast('Add at least 2 volume keyframes first'); return; }
  inspectorDrawer.classList.remove('open');
  openGraphEditor();
  geState.returnPanel = 'volume';
  geState.tab = 'ease';
  requestAnimationFrame(refreshGraphEditor);
}
window.openVolumeGraphEditor = openVolumeGraphEditor;

function closeGraphEditor() {
  graphPanel.classList.remove('open');
  syncPanelLayout();
}

function updateMotionPathOverlay() {
  if (!motionPathSvg) return;
  if (typeof guidesState !== 'undefined' && !guidesState.motionPath) { motionPathSvg.innerHTML = ''; return; }
  const sel = getSelectedLayer();
  if (!sel || app.free3DMode || ['cameraNull', 'adjustment', 'audio'].includes(sel.type) || !sel.keyframes || sel.keyframes.length < 2) {
    motionPathSvg.innerHTML = '';
    return;
  }
  const kfs = [...sel.keyframes].sort((a, b) => a.time - b.time);
  const hasPosMove = kfs.some((k, i) => i > 0 && (Math.abs((k.px || 0) - (kfs[i - 1].px || 0)) > 0.01 || Math.abs((k.py || 0) - (kfs[i - 1].py || 0)) > 0.01 || Math.abs((k.pz || 0) - (kfs[i - 1].pz || 0)) > 0.01));
  if (!hasPosMove) { motionPathSvg.innerHTML = ''; return; }

  const w = canvasShell.clientWidth, h = canvasShell.clientHeight;
  if (w <= 0 || h <= 0) return;

  const proj = (x, y, z) => {
    const v = new THREE.Vector3(x, y, sel.is3D ? z : z * 0.001).project(mainCamera);
    return [((v.x * 0.5 + 0.5) * w).toFixed(1), ((-v.y * 0.5 + 0.5) * h).toFixed(1)];
  };

  let html = '';
  for (let i = 0; i < kfs.length - 1; i++) {
    const a = kfs[i], b = kfs[i + 1];
    const steps = 22;
    for (let s = 1; s < steps; s++) {
      const t = evalSegmentEase(a, s / steps);
      const [sx, sy] = proj(a.px + (b.px - a.px) * t, a.py + (b.py - a.py) * t, a.pz + (b.pz - a.pz) * t);
      html += `<circle cx="${sx}" cy="${sy}" r="2.2" fill="#38bdf8" stroke="#0c1926" stroke-width="0.9"/>`;
    }
  }
  kfs.forEach(k => {
    const [sx, sy] = proj(k.px || 0, k.py || 0, k.pz || 0);
    html += `<rect x="${sx - 4}" y="${sy - 4}" width="8" height="8" rx="1.2" fill="#0f172a" stroke="#60a5fa" stroke-width="1.8"/>`;
  });
  motionPathSvg.innerHTML = html;
}
