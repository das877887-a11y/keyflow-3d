import os, shutil, subprocess, sys

BACKUP = ".bak_speed_ui"
FILES = [
    "js/18-move-panel.js",
    "js/13-inspector-drawer.js",
    "js/19-graph-editor.js",
]

def patch_file(path, replacements):
    with open(path, "r", encoding="utf-8") as f:
        src = f.read()
    for idx, (old, new) in enumerate(replacements):
        if old not in src:
            raise RuntimeError(f"Anchor #{idx+1} not found in {path}")
        if src.count(old) > 1:
            raise RuntimeError(f"Anchor #{idx+1} matched multiple times in {path}")
        src = src.replace(old, new, 1)
    with open(path, "w", encoding="utf-8") as f:
        f.write(src)
    print(f"OK: {path}")

os.makedirs(BACKUP, exist_ok=True)
for f in FILES:
    if not os.path.exists(f):
        sys.exit(f"Missing file: {f} (run inside keyflow-3d-main)")
    dst = os.path.join(BACKUP, os.path.basename(f))
    if not os.path.exists(dst):
        shutil.copy2(f, dst)

# 1. js/13-inspector-drawer.js: route speed tool into the Move-style panel
patch_file("js/13-inspector-drawer.js", [
    (
        "      if (app.activeTool === 'move' && typeof openMovePanel === 'function') {\n"
        "        inspectorDrawer.classList.remove('open');\n"
        "        inspectorDrawer.innerHTML = '';\n"
        "        closeTextPanel();\n"
        "        closeSolidPanel();\n"
        "      closeVectorPanel();\n"
        "      closeCameraPanel();\n"
        "        openMovePanel();\n"
        "        return;\n"
        "      }",
        "      if (app.activeTool === 'move' && typeof openMovePanel === 'function') {\n"
        "        inspectorDrawer.classList.remove('open');\n"
        "        inspectorDrawer.innerHTML = '';\n"
        "        closeTextPanel();\n"
        "        closeSolidPanel();\n"
        "      closeVectorPanel();\n"
        "      closeCameraPanel();\n"
        "        openMovePanel();\n"
        "        return;\n"
        "      }\n"
        "      if (app.activeTool === 'speed' && typeof openSpeedPanel === 'function') {\n"
        "        inspectorDrawer.classList.remove('open');\n"
        "        inspectorDrawer.innerHTML = '';\n"
        "        closeTextPanel();\n"
        "        closeSolidPanel();\n"
        "        closeVectorPanel();\n"
        "        closeCameraPanel();\n"
        "        openSpeedPanel();\n"
        "        return;\n"
        "      }"
    ),
])

# 2. js/19-graph-editor.js: return to openSpeedPanel() when closing graph
patch_file("js/19-graph-editor.js", [
    (
        "    } else if (geState.returnPanel === 'speed' && typeof renderInspectorDrawer === 'function') {\n"
        "      renderInspectorDrawer();",
        "    } else if (geState.returnPanel === 'speed' && typeof openSpeedPanel === 'function') {\n"
        "      openSpeedPanel();"
    ),
])

# 3. js/18-move-panel.js: hook speed mode into movePanel + append openSpeedPanel()
SPEED_PANEL_CODE = r"""

/* ===== 18b. SPEED & SMOOTH PANEL (REUSES MOVE PANEL SHELL) ===== */
const spState = { tab: 'speed', dials: [], sig: '' };

(function () {
  if (document.getElementById('spPanelCss')) return;
  const s = document.createElement('style');
  s.id = 'spPanelCss';
  s.textContent = [
    '.sp-sec{display:flex;flex-direction:column;gap:5px;padding:2px 2px 4px}',
    '.sp-g2{display:grid;grid-template-columns:repeat(2,1fr);gap:6px}',
    '.sp-g3{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}',
    '.sp-g4{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}',
    '.sp-g6{display:grid;grid-template-columns:repeat(6,1fr);gap:5px}',
    '.sp-sec .mv-preset-btn{min-height:34px;font-size:11.5px;padding:0 4px}'
  ].join('\n');
  document.head.appendChild(s);
})();

function spPropKey(sel) {
  return (sel && sel.twixRemapMode === 'frame') ? 'timeRemap' : 'speed';
}

function spEnsureFlow(sel) {
  if (!sel || sel.type !== 'video' || sel.smoothMotion) return;
  sel.smoothSlow = false;
  sel.smoothMotion = true;
  sel.twixMotionVec = sel.twixMotionVec || 'best';
  sel.twixImagePrep = sel.twixImagePrep || 'contrast';
}

function spSetSpeed(sel, v, baseDur) {
  const hasKfs = (sel.keyframes || []).some(k => kfHasProps(k, ['speed']));
  if (hasKfs) {
    sel.speed = v;
    upsertKeyframe(sel, app.time, ['speed']);
  } else {
    if (v > 0 && sel.end != null) {
      const st0 = sel.start || 0;
      const srcSpan = baseDur != null ? baseDur : (sel.end - st0) * (sel.speed || 1);
      sel.end = Number((st0 + srcSpan / v).toFixed(3));
      if (typeof ensureProjectDuration === 'function') ensureProjectDuration(sel.end);
    }
    sel.speed = v;
  }
  syncHierarchyAndTransforms();
}

function spApplyPreset(sel, kind) {
  const projFps = (app.project && app.project.fps) || 30;
  const st0 = sel.start || 0;
  const en0 = sel.end ?? (st0 + (sel.duration || app.project.duration || 5));
  pushHistory();
  sel.twixRemapMode = 'speed';
  sel.keyframes = (sel.keyframes || []).filter(k => !(Array.isArray(k.keys) && k.keys.length === 1 && k.keys[0] === 'speed'));
  if (kind === 'ae') {
    const mid = Number(((st0 + en0) * 0.5).toFixed(3));
    sel.keyframes.push(
      { time: Number(st0.toFixed(3)), speed: 1.0, keys: ['speed'], interp: 'bezier', bezier: [0.65, 0, 0.35, 1], ease: 'easeInOut' },
      { time: mid, speed: 0.3, keys: ['speed'], interp: 'bezier', bezier: [0.85, 0, 0.15, 1], ease: 'easeInOut' },
      { time: Number(en0.toFixed(3)), speed: 1.0, keys: ['speed'], interp: 'bezier', bezier: [0.42, 0, 0.58, 1], ease: 'easeInOut' }
    );
    if (sel.type === 'video') { sel.smoothSlow = false; sel.smoothMotion = true; sel.twixMotionVec = 'best'; sel.twixImagePrep = 'contrast'; sel.twixWarp = 'inverse'; }
    showToast('AE 100→30→100 ramp applied');
  } else {
    sel.keyframes.push(
      { time: Number(st0.toFixed(3)), speed: 1.0, keys: ['speed'], interp: 'linear', ease: 'linear' },
      { time: Number((st0 + 1 / projFps).toFixed(3)), speed: 0.07, keys: ['speed'], interp: 'linear', ease: 'linear' }
    );
    if (sel.type === 'video') { sel.smoothSlow = false; sel.smoothMotion = true; sel.twixMotionVec = 'best'; sel.twixImagePrep = 'contrast'; sel.twixDeadFrames = 'normal'; sel.twixWarp = 'inverse'; }
    showToast('Anime 7% Twixtor applied');
  }
  sel.keyframes.sort((a, b) => a.time - b.time);
  evaluateAll(); renderTimeline(); saveProjects(); openSpeedPanel();
}

function spSyncKfBtn() {
  const btn = movePanel.querySelector('#spKfBtn');
  if (!btn) return;
  const sel = getSelectedLayer();
  const prop = spPropKey(sel);
  const kfs = (sel && sel.keyframes) || [];
  const idx = sel ? findKfIndex(sel, app.time, [prop]) : -1;
  const onKf = idx >= 0;
  btn.classList.toggle('kf-remove', Boolean(onKf));
  btn.classList.toggle('kf-add', Boolean(sel && !onKf));
  btn.title = onKf ? 'Remove Keyframe' : 'Add Keyframe';
  const dot = movePanel.querySelector('[data-sp-kfi]');
  if (dot) {
    const has = kfs.some(k => kfHasProps(k, [prop]));
    dot.style.opacity = has ? '1' : '0';
    dot.style.background = onKf ? '#8FE3C6' : 'rgba(143,227,198,0.45)';
    dot.style.boxShadow = onKf ? '0 0 6px #8FE3C6' : 'none';
  }
  const eBtn = movePanel.querySelector('#spEaseBtn');
  if (eBtn) eBtn.classList.toggle('active', kfs.filter(k => kfHasProps(k, [prop])).length >= 2);
}

function refreshSpeedPanel() {
  if (!movePanel.classList.contains('open') || movePanel.dataset.mode !== 'speed') return;
  const sel = getSelectedLayer();
  if (!sel) { closeMovePanel(); return; }
  spState.dials.forEach(d => d.render());
  spSyncKfBtn();

  const spPct = Math.round((sel.speed ?? 1) * 100);
  movePanel.querySelectorAll('[data-sp-pct]').forEach(b => b.classList.toggle('active', Math.abs(spPct - Number(b.dataset.spPct)) <= 1));
  const interp = sel.smoothMotion ? 'motion' : (sel.smoothSlow ? 'blend' : 'off');
  movePanel.querySelectorAll('[data-sp-interp]').forEach(b => b.classList.toggle('active', b.dataset.spInterp === interp));
  movePanel.querySelectorAll('[data-sp-vec]').forEach(b => b.classList.toggle('active', b.dataset.spVec === (sel.twixMotionVec || 'best')));
  movePanel.querySelectorAll('[data-sp-warp]').forEach(b => b.classList.toggle('active', b.dataset.spWarp === (sel.twixWarp || 'inverse')));
  movePanel.querySelectorAll('[data-sp-prep]').forEach(b => b.classList.toggle('active', b.dataset.spPrep === (sel.twixImagePrep || 'contrast')));
  movePanel.querySelectorAll('[data-sp-dead]').forEach(b => b.classList.toggle('active', b.dataset.spDead === (sel.twixDeadFrames || 'off')));
  movePanel.querySelectorAll('[data-sp-infps]').forEach(b => b.classList.toggle('active', Math.abs(Number(b.dataset.spInfps) - (sel.twixInputFps || 30)) < 0.1));
  const mBtn = movePanel.querySelector('#spMuteBtn');
  if (mBtn) { mBtn.classList.toggle('active', Boolean(sel.muted)); mBtn.textContent = sel.muted ? 'Audio: Muted' : 'Audio: On'; }
}

function openSpeedPanel() {
  const sel = getSelectedLayer();
  if (!sel) { closeMovePanel(); return; }
  const isVid = sel.type === 'video';
  if (!isVid && spState.tab === 'smooth') spState.tab = 'speed';
  const mode = sel.twixRemapMode || 'speed';
  const projFps = (app.project && app.project.fps) || 30;
  const sig = [sel.id, sel.type, spState.tab, mode, projFps < 60 ? 1 : 0].join('|');

  if (movePanel.dataset.mode !== 'speed') spState.sig = '';
  movePanel.dataset.mode = 'speed';
  mvState.sig = '';
  movePanel.classList.add('open');
  if (spState.sig === sig) { refreshSpeedPanel(); return; }
  spState.sig = sig;
  spState.dials = [];

  movePanel.innerHTML = `
    <div class="mv-rail">
      <div class="mv-rail-top">
        <button class="mv-rail-btn" id="spCloseBtn" title="Close">
          <svg width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg>
        </button>
        <div class="mv-rail-sep"></div>
        <button class="mv-rail-btn" id="spKfBtn" title="Toggle Keyframe">
          <svg width="22" height="22" viewBox="0 0 24 24"><polygon points="12 3 21 12 12 21 3 12"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/></svg>
        </button>
        <button class="mv-rail-btn" id="spEaseBtn" title="Speed Graph Curve">
          <svg width="21" height="21" viewBox="0 0 24 24"><path d="M4 19V5M4 19h16"/><path d="M5 17c4 0 5-10 14-10"/></svg>
        </button>
      </div>
      <button class="mv-rail-btn" id="spMoreBtn" title="Speed Presets & Options">
        <svg width="20" height="20" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="19" r="1.6" fill="currentColor"/></svg>
      </button>
    </div>
    <div class="mv-main">
      <div class="mv-tabs">
        <button class="mv-tab ${spState.tab === 'speed' ? 'active' : ''}" data-sp-tab="speed">Speed</button>
        ${isVid ? `<button class="mv-tab ${spState.tab === 'smooth' ? 'active' : ''}" data-sp-tab="smooth">Smooth</button>` : ''}
      </div>
      <div class="mv-body" id="spBody"></div>
    </div>
  `;

  movePanel.querySelector('#spCloseBtn').onclick = () => { app.activeTool = null; renderEditor(); };
  movePanel.querySelector('#spKfBtn').onclick = () => {
    const prop = spPropKey(sel);
    pushHistory();
    const idx = findKfIndex(sel, app.time, [prop]);
    if (idx >= 0) {
      const k = sel.keyframes[idx];
      if (Array.isArray(k.keys) && k.keys.length > 1) { k.keys = k.keys.filter(x => x !== prop); delete k[prop]; }
      else sel.keyframes.splice(idx, 1);
    } else {
      upsertKeyframe(sel, app.time, [prop]);
    }
    evaluateAll(); renderTimeline(); saveProjects(); refreshSpeedPanel();
  };
  movePanel.querySelector('#spEaseBtn').onclick = () => {
    if (typeof openSpeedGraphEditor === 'function') openSpeedGraphEditor();
  };
  movePanel.querySelector('#spMoreBtn').onclick = () => {
    const prop = spPropKey(sel);
    const items = [
      { label: 'AE Smooth Ramp (100 → 30 → 100%)', sub: '3 eased keys + Best Optical Flow', fn: () => spApplyPreset(sel, 'ae') },
      { label: 'Anime Twixtor (7% + Dead Frames)', sub: '100%→7% + Duplicate Frame Skip', fn: () => spApplyPreset(sel, 'anime') },
      { label: sel.muted ? 'Unmute Clip Audio' : 'Mute Clip Audio', sub: sel.muted ? 'Currently muted' : 'Currently on', fn: () => { sel.muted = !sel.muted; syncHierarchyAndTransforms(); saveProjects(); refreshSpeedPanel(); } }
    ];
    if (projFps < 60) {
      items.push({ label: 'Switch Project to 60 FPS', sub: `Currently ${projFps} FPS (recommended for Twixtor)`, fn: () => { app.project.fps = 60; saveProjects(); renderEditor(); showToast('Switched to 60 FPS'); } });
    }
    if ((sel.keyframes || []).some(k => kfHasProps(k, [prop]))) {
      items.push({
        label: 'Clear ' + (prop === 'timeRemap' ? 'Remap' : 'Speed') + ' Keyframes', danger: true,
        fn: () => {
          pushHistory();
          sel.keyframes = (sel.keyframes || []).filter(k => !(Array.isArray(k.keys) && k.keys.length === 1 && k.keys[0] === prop));
          evaluateAll(); renderTimeline(); saveProjects(); refreshSpeedPanel();
        }
      });
    }
    items.push({
      label: 'Reset Speed & Smooth', danger: true,
      fn: () => {
        pushHistory();
        sel.twixRemapMode = 'speed'; sel.speed = 1; sel.smoothSlow = false; sel.smoothMotion = false;
        sel.twixFlowStr = 1; sel.twixEdgeSafe = 0.5; sel.twixMotionBlur = 0; sel.twixDeadFrames = 'off';
        sel.keyframes = (sel.keyframes || []).filter(k => !(Array.isArray(k.keys) && k.keys.length === 1 && (k.keys[0] === 'speed' || k.keys[0] === 'timeRemap')));
        evaluateAll(); renderTimeline(); saveProjects(); openSpeedPanel();
      }
    });
    openSheetModal('Speed & Twixtor', items);
  };
  movePanel.querySelectorAll('[data-sp-tab]').forEach(b => b.onclick = () => { spState.tab = b.dataset.spTab; openSpeedPanel(); });

  const body = movePanel.querySelector('#spBody');

  function addDialRow(cfg, axesHtml, showKfi) {
    const row = document.createElement('div');
    row.className = 'mv-row' + (showKfi ? ' focused' : '');
    row.style.position = 'relative';
    if (showKfi) {
      const kfi = document.createElement('span');
      kfi.dataset.spKfi = '1';
      kfi.style.cssText = 'position:absolute;top:7px;right:8px;width:6px;height:6px;transform:rotate(45deg);border-radius:1px;pointer-events:none;opacity:0;transition:opacity .15s';
      row.appendChild(kfi);
    }
    const dial = document.createElement('div');
    dial.className = 'mv-dial';
    row.appendChild(dial);
    if (axesHtml) {
      const ax = document.createElement('div');
      ax.className = 'mv-axes';
      ax.innerHTML = axesHtml;
      row.appendChild(ax);
    }
    body.appendChild(row);
    spState.dials.push(createSmoothDial(dial, Object.assign({}, cfg, {
      clsPrefix: 'mv',
      useStepMode: true,
      onDown: () => { pushHistory(); if (cfg.onStart) cfg.onStart(); },
      onEnd: () => { saveProjects(); if (typeof renderTimeline === 'function') renderTimeline(); refreshSpeedPanel(); }
    })));
    return row;
  }

  function addSection(title, cls, html) {
    const sec = document.createElement('div');
    sec.className = 'sp-sec';
    sec.innerHTML = `<div class="mv-aa-lbl">${title}</div><div class="${cls}">${html}</div>`;
    body.appendChild(sec);
    return sec;
  }

  if (spState.tab === 'speed') {
    const modeAxes = `
      <button class="mv-axis-btn ${mode === 'speed' ? 'active' : ''}" data-sp-mode="speed"><strong>%</strong><span>Speed</span></button>
      <button class="mv-axis-btn ${mode === 'frame' ? 'active' : ''}" data-sp-mode="frame"><strong>f</strong><span>Remap</span></button>
    `;
    let dragBaseDur = null;
    let mainRow;
    if (mode === 'speed') {
      mainRow = addDialRow({
        key: 'speed', label: 'Speed (%)', ppu: 2.8, major: 25, mid: 5, snap: 5, min: 5, max: 400, int: true,
        get: () => Math.round((sel.speed ?? 1) * 100),
        onStart: () => { dragBaseDur = sel.end != null ? (sel.end - (sel.start || 0)) * (sel.speed || 1) : null; },
        set: v => { spSetSpeed(sel, clamp(v / 100, 0.05, 4), dragBaseDur); refreshSpeedPanel(); },
        fmt: v => Math.round(v) + '%'
      }, modeAxes, true);

      const preSec = addSection('Quick Speed', 'sp-g6', [7, 30, 50, 100, 200, 400].map(p => `<button class="mv-preset-btn" data-sp-pct="${p}">${p}%</button>`).join(''));
      preSec.querySelectorAll('[data-sp-pct]').forEach(b => b.onclick = () => {
        pushHistory();
        spSetSpeed(sel, Number(b.dataset.spPct) / 100, null);
        saveProjects(); if (typeof renderTimeline === 'function') renderTimeline(); refreshSpeedPanel();
      });
    } else {
      const entry = runtimeMedia.get(sel.id);
      const maxDur = (entry && entry.el && isFinite(entry.el.duration) && entry.el.duration > 0) ? entry.el.duration : (sel.duration || 10);
      const inFps = sel.twixInputFps || 30;
      const maxFr = Math.max(1, Math.round(maxDur * inFps));
      mainRow = addDialRow({
        key: 'timeRemap', label: 'Source Frame', ppu: 4.5, major: 10, mid: 5, min: 0, max: maxFr, int: true,
        get: () => Math.round((sel.timeRemap ?? Math.max(0, app.time - (sel.start || 0))) * inFps),
        set: v => {
          sel.timeRemap = Number((clamp(v, 0, maxFr) / inFps).toFixed(3));
          if ((sel.keyframes || []).some(k => kfHasProps(k, ['timeRemap']))) upsertKeyframe(sel, app.time, ['timeRemap']);
          syncHierarchyAndTransforms(); refreshSpeedPanel();
        },
        fmt: v => Math.round(v) + 'f'
      }, modeAxes, true);

      const stepSec = addSection('Frame Step & Anime Pack', 'sp-g3',
        '<button class="mv-preset-btn" data-sp-step="-1">-1 Frame</button>' +
        '<button class="mv-preset-btn" data-sp-step="1">+1 Frame</button>' +
        '<button class="mv-preset-btn" id="spPackBtn">Pack Keys</button>'
      );
      stepSec.querySelectorAll('[data-sp-step]').forEach(b => b.onclick = () => {
        const dir = Number(b.dataset.spStep);
        app.time = Math.max(0, Number((app.time + dir / projFps).toFixed(3)));
        sel.timeRemap = clamp(Number(((sel.timeRemap ?? 0) + dir / inFps).toFixed(3)), 0, maxDur);
        evaluateAll(); renderTimeline(); refreshSpeedPanel();
      });
      stepSec.querySelector('#spPackBtn').onclick = () => {
        const rkfs = (sel.keyframes || []).filter(k => kfHasProps(k, ['timeRemap'])).sort((a, b) => a.time - b.time);
        if (rkfs.length < 2) { showToast('Add at least 2 Remap keys first'); return; }
        pushHistory();
        const st0 = sel.start || 0;
        rkfs.forEach((k, i) => { k.time = Number((st0 + i / projFps).toFixed(3)); });
        sel.keyframes.sort((a, b) => a.time - b.time);
        evaluateAll(); renderTimeline(); saveProjects(); showToast(`Packed ${rkfs.length} keys`);
      };
      const fpsSec = addSection('Input Frame Rate', 'sp-g4', [['23.98', 23.976], ['24', 24], ['30', 30], ['60', 60]].map(([l, v]) => `<button class="mv-preset-btn" data-sp-infps="${v}">${l}</button>`).join(''));
      fpsSec.querySelectorAll('[data-sp-infps]').forEach(b => b.onclick = () => { sel.twixInputFps = Number(b.dataset.spInfps); saveProjects(); openSpeedPanel(); });
    }

    mainRow.querySelectorAll('[data-sp-mode]').forEach(b => b.onclick = () => {
      const m = b.dataset.spMode;
      if (m === mode) return;
      sel.twixRemapMode = m;
      if (m === 'frame' && sel.timeRemap === undefined) sel.timeRemap = Math.max(0, app.time - (sel.start || 0));
      syncHierarchyAndTransforms(); saveProjects(); openSpeedPanel();
    });

    if (isVid) {
      const intSec = addSection('Frame Interp', 'sp-g3',
        '<button class="mv-preset-btn" data-sp-interp="off">Off</button>' +
        '<button class="mv-preset-btn" data-sp-interp="blend">Blend</button>' +
        '<button class="mv-preset-btn" data-sp-interp="motion">Optical Flow</button>'
      );
      intSec.querySelectorAll('[data-sp-interp]').forEach(b => b.onclick = () => {
        const v = b.dataset.spInterp;
        sel.smoothSlow = (v === 'blend'); sel.smoothMotion = (v === 'motion');
        if (v === 'motion') { sel.twixMotionVec = sel.twixMotionVec || 'best'; sel.twixImagePrep = sel.twixImagePrep || 'contrast'; }
        saveProjects(); refreshSpeedPanel();
      });
    }

    const qCols = projFps < 60 ? 'sp-g4' : 'sp-g3';
    const qSec = addSection('Presets & Audio', qCols,
      '<button class="mv-preset-btn" id="spAeBtn">AE Ramp</button>' +
      '<button class="mv-preset-btn" id="spAnimeBtn">Anime 7%</button>' +
      '<button class="mv-preset-btn" id="spMuteBtn">Audio: On</button>' +
      (projFps < 60 ? '<button class="mv-preset-btn" id="sp60Btn">60 FPS</button>' : '')
    );
    qSec.querySelector('#spAeBtn').onclick = () => spApplyPreset(sel, 'ae');
    qSec.querySelector('#spAnimeBtn').onclick = () => spApplyPreset(sel, 'anime');
    qSec.querySelector('#spMuteBtn').onclick = () => { sel.muted = !sel.muted; syncHierarchyAndTransforms(); saveProjects(); refreshSpeedPanel(); };
    const f60 = qSec.querySelector('#sp60Btn');
    if (f60) f60.onclick = () => { app.project.fps = 60; saveProjects(); renderEditor(); showToast('Switched to 60 FPS'); };
  } else {
    const intSec = addSection('Frame Interp', 'sp-g3',
      '<button class="mv-preset-btn" data-sp-interp="off">Off</button>' +
      '<button class="mv-preset-btn" data-sp-interp="blend">Blend</button>' +
      '<button class="mv-preset-btn" data-sp-interp="motion">Motion Weighted</button>'
    );
    intSec.querySelectorAll('[data-sp-interp]').forEach(b => b.onclick = () => {
      const v = b.dataset.spInterp;
      sel.smoothSlow = (v === 'blend'); sel.smoothMotion = (v === 'motion');
      if (v === 'motion') { sel.twixMotionVec = sel.twixMotionVec || 'best'; sel.twixImagePrep = sel.twixImagePrep || 'contrast'; }
      saveProjects(); refreshSpeedPanel();
    });

    addDialRow({
      key: 'flowStr', label: 'Flow Strength (%)', ppu: 3.6, major: 25, mid: 5, min: 0, max: 150, int: true,
      get: () => Math.round((sel.twixFlowStr ?? 1) * 100),
      set: v => { spEnsureFlow(sel); sel.twixFlowStr = clamp(v, 0, 150) / 100; refreshSpeedPanel(); },
      fmt: v => Math.round(v) + '%'
    });
    addDialRow({
      key: 'edgeSafe', label: 'Edge Safety (%)', ppu: 4.8, major: 10, mid: 5, min: 0, max: 100, int: true,
      get: () => Math.round((sel.twixEdgeSafe ?? 0.5) * 100),
      set: v => { spEnsureFlow(sel); sel.twixEdgeSafe = clamp(v, 0, 100) / 100; refreshSpeedPanel(); },
      fmt: v => Math.round(v) + '%'
    });
    addDialRow({
      key: 'motionBlur', label: 'Motion Blur (%)', ppu: 4.8, major: 10, mid: 5, min: 0, max: 100, int: true,
      get: () => Math.round((sel.twixMotionBlur ?? 0) * 100),
      set: v => { spEnsureFlow(sel); sel.twixMotionBlur = clamp(v, 0, 100) / 100; refreshSpeedPanel(); },
      fmt: v => Math.round(v) + '%'
    });

    const vecSec = addSection('Motion Vectors', 'sp-g4', [['Sloppy', 'sloppy'], ['Medium', 'medium'], ['High', 'high'], ['Best', 'best']].map(([l, v]) => `<button class="mv-preset-btn" data-sp-vec="${v}">${l}</button>`).join(''));
    vecSec.querySelectorAll('[data-sp-vec]').forEach(b => b.onclick = () => { spEnsureFlow(sel); sel.twixMotionVec = b.dataset.spVec; saveProjects(); refreshSpeedPanel(); });

    const wp = document.createElement('div');
    wp.className = 'mv-aa-grid';
    wp.innerHTML = `
      <div>
        <div class="mv-aa-lbl">Warping</div>
        <div class="sp-g3">
          <button class="mv-preset-btn" data-sp-warp="inverse">Inverse</button>
          <button class="mv-preset-btn" data-sp-warp="smart">Smart</button>
          <button class="mv-preset-btn" data-sp-warp="forward">Fwd</button>
        </div>
      </div>
      <div>
        <div class="mv-aa-lbl">Image Prep</div>
        <div class="sp-g2">
          <button class="mv-preset-btn" data-sp-prep="none">None</button>
          <button class="mv-preset-btn" data-sp-prep="contrast">Edge+</button>
        </div>
      </div>
    `;
    wp.querySelectorAll('[data-sp-warp]').forEach(b => b.onclick = () => { spEnsureFlow(sel); sel.twixWarp = b.dataset.spWarp; saveProjects(); refreshSpeedPanel(); });
    wp.querySelectorAll('[data-sp-prep]').forEach(b => b.onclick = () => { spEnsureFlow(sel); sel.twixImagePrep = b.dataset.spPrep; saveProjects(); refreshSpeedPanel(); });
    body.appendChild(wp);

    const deadSec = addSection('Dead Frames (Anime)', 'sp-g4', [['Off', 'off'], ['Strict', 'strict'], ['Normal', 'normal'], ['Sens', 'sensitive']].map(([l, v]) => `<button class="mv-preset-btn" data-sp-dead="${v}">${l}</button>`).join(''));
    deadSec.querySelectorAll('[data-sp-dead]').forEach(b => b.onclick = () => { spEnsureFlow(sel); sel.twixDeadFrames = b.dataset.spDead; saveProjects(); refreshSpeedPanel(); });
  }

  if (typeof syncPanelLayout === 'function') syncPanelLayout();
  requestAnimationFrame(refreshSpeedPanel);
}
window.openSpeedPanel = openSpeedPanel;
window.refreshSpeedPanel = refreshSpeedPanel;
"""

patch_file("js/18-move-panel.js", [
    (
        "function refreshMovePanel() {\n"
        "  if (!movePanel.classList.contains('open')) return;",
        "function refreshMovePanel() {\n"
        "  if (!movePanel.classList.contains('open')) return;\n"
        "  if (movePanel.dataset.mode === 'speed' && typeof refreshSpeedPanel === 'function') { refreshSpeedPanel(); return; }"
    ),
    (
        "function closeMovePanel() {\n"
        "  movePanel.classList.remove('open');\n"
        "  mvState.sig = '';\n"
        "  closeGraphEditor();\n"
        "  closePropMoreMenu();\n"
        "}",
        "function closeMovePanel() {\n"
        "  movePanel.classList.remove('open');\n"
        "  movePanel.dataset.mode = '';\n"
        "  mvState.sig = '';\n"
        "  if (typeof spState !== 'undefined') spState.sig = '';\n"
        "  closeGraphEditor();\n"
        "  closePropMoreMenu();\n"
        "}"
    ),
    (
        "  const sig = [sel.id, is3D, sel.type, mvState.tab, sep].join('|');\n"
        "  movePanel.classList.add('open');",
        "  const sig = [sel.id, is3D, sel.type, mvState.tab, sep].join('|');\n"
        "  if (movePanel.dataset.mode !== 'move') mvState.sig = '';\n"
        "  movePanel.dataset.mode = 'move';\n"
        "  if (typeof spState !== 'undefined') spState.sig = '';\n"
        "  movePanel.classList.add('open');"
    ),
])

with open("js/18-move-panel.js", "r", encoding="utf-8") as f:
    src18 = f.read()
if "function openSpeedPanel(" not in src18:
    with open("js/18-move-panel.js", "a", encoding="utf-8") as f:
        f.write(SPEED_PANEL_CODE)
    print("OK: appended openSpeedPanel to js/18-move-panel.js")

if shutil.which("node"):
    for f in FILES:
        r = subprocess.run(["node", "--check", f], capture_output=True, text=True)
        if r.returncode != 0:
            sys.exit(f"Syntax error in {f}:\n{r.stderr}")
    print("ALL 3 FILES PASSED node --check")
else:
    print("Patched all 3 files.")
