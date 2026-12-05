/* ===== 18. MOVE, ANCHOR & ALIGN PANEL ===== */
const movePanel = document.getElementById('movePanel');
const mvState = {
  tab: 'attr',
  posAxis: 'px',
  rotAxis: 'rz',
  focused: 'pos',
  dials: [],
  sig: ''
};

function applyAnchorOffset(obj, layer) {
  if (!obj || !obj.children.length) return;
  if (!obj.userData.anchorInit) {
    const b = new THREE.Box3();
    obj.children.forEach(c => {
      c.userData._origPos = c.position.clone();
      if (c.geometry) {
        c.geometry.computeBoundingBox();
        if (c.geometry.boundingBox) b.union(c.geometry.boundingBox);
      }
    });
    const sz = new THREE.Vector3();
    b.getSize(sz);
    obj.userData.baseW = sz.x || 1;
    obj.userData.baseH = sz.y || 1;
    obj.userData.anchorInit = true;
  }
  const ax = layer.ax ?? 50;
  const ay = layer.ay ?? 50;
  const dx = -((ax - 50) / 100) * obj.userData.baseW;
  const dy = -((50 - ay) / 100) * obj.userData.baseH;
  obj.children.forEach(c => {
    if (c.userData._origPos) {
      c.position.set(c.userData._origPos.x + dx, c.userData._origPos.y + dy, c.userData._origPos.z);
    }
  });
}

function mvPxScale() {
  const p = app.project || {};
  const dims = computeResolutionDims(p.ratioW || 16, p.ratioH || 9, p.resolution || '1080p');
  const worldH = 2 * 7.5 * Math.tan(25 * DEG);
  return dims.h / worldH;
}

function mvMakeDial(rowEl, dialEl, cfg) {
  return createSmoothDial(dialEl, Object.assign({}, cfg, {
    clsPrefix: 'mv',
    useStepMode: true,
    onDown: () => {
      mvState.focused = cfg.key;
      if (cfg.key === 'px' || cfg.key === 'py' || cfg.key === 'pz') mvState.posAxis = cfg.key;
      movePanel.querySelectorAll('.mv-row').forEach(r => r.classList.toggle('focused', r === rowEl));
      pushHistory();
    }
  }));
}

function mvAlignCanvas(dir) {
  const sel = getSelectedLayer();
  if (!sel) return;
  const obj = objectMap.get(sel.id);
  if (!obj) return;
  pushHistory();
  scene.updateMatrixWorld(true);
  mainCamera.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(obj);
  if (b.isEmpty()) return;

  const camLayer = app.project.layers.find(l => l.type === 'cameraNull' && l.visible !== false);
  const camZ = camLayer ? (camLayer.camDist ?? 7.5) : 7.5;
  const dist = Math.max(0.5, camZ - (sel.is3D ? sel.pz : 0));
  const visH = 2 * dist * Math.tan((mainCamera.fov * DEG) / 2);
  const visW = visH * mainCamera.aspect;

  if (dir === 'left') setProp('px', sel.px + (-visW / 2 - b.min.x), false);
  else if (dir === 'centerH') setProp('px', sel.px - (b.min.x + b.max.x) / 2, false);
  else if (dir === 'right') setProp('px', sel.px + (visW / 2 - b.max.x), false);
  else if (dir === 'top') setProp('py', sel.py + (visH / 2 - b.max.y), false);
  else if (dir === 'centerV') setProp('py', sel.py - (b.min.y + b.max.y) / 2, false);
  else if (dir === 'bottom') setProp('py', sel.py + (-visH / 2 - b.min.y), false);
  refreshMovePanel();
}

function mvPropsForKey(f) {
  if (f === 'pos') return ['px', 'py', 'pz'];
  if (f === 'px' || f === 'py' || f === 'pz') return [f];
  if (f === 'scale') return ['scale'];
  if (f === 'rot') return ['rx', 'ry', 'rz'];
  if (f === 'opacity') return ['opacity'];
  return null;
}

function mvFocusedKfMeta() {
  if (mvState.tab !== 'attr') return { props: null, label: '' };
  const f = mvState.focused;
  const props = mvPropsForKey(f);
  if (f === 'pos') return { props, label: 'Position' };
  if (f === 'px' || f === 'py' || f === 'pz') return { props, label: 'Position ' + f[1].toUpperCase() };
  if (f === 'scale') return { props, label: 'Scale' };
  if (f === 'rot') return { props, label: 'Rotation' };
  if (f === 'opacity') return { props, label: 'Opacity' };
  return { props: null, label: '' };
}

function mvSyncKfBtn() {
  const btn = movePanel.querySelector('#mvKfBtn');
  if (!btn) return;
  const sel = getSelectedLayer();
  const meta = mvFocusedKfMeta();
  const idx = sel ? findKfIndex(sel, app.time, meta.props) : -1;
  const onKf = idx >= 0 && (typeof kfHasProps !== 'function' || kfHasProps(sel.keyframes[idx], meta.props));
  btn.classList.toggle('kf-remove', Boolean(onKf));
  btn.classList.toggle('kf-add', Boolean(sel && !onKf));
  btn.title = onKf ? 'Remove Keyframe' : 'Add Keyframe';
  movePanel.querySelectorAll('[data-mv-kfi]').forEach(dot => {
    const props = mvPropsForKey(dot.dataset.mvKfi);
    const kfs = (sel && sel.keyframes) || [];
    const has = props && kfs.some(k => typeof kfHasProps !== 'function' || kfHasProps(k, props));
    const atNow = has && idx >= 0 && (typeof kfHasProps !== 'function' || kfHasProps(kfs[idx], props));
    dot.style.opacity = has ? '1' : '0';
    dot.style.background = atNow ? '#8FE3C6' : 'rgba(143,227,198,0.45)';
    dot.style.boxShadow = atNow ? '0 0 6px #8FE3C6' : 'none';
  });
}

function refreshMovePanel() {
  if (!movePanel.classList.contains('open')) return;
  if (movePanel.dataset.mode === 'speed' && typeof refreshSpeedPanel === 'function') { refreshSpeedPanel(); return; }
  if (movePanel.dataset.mode === 'audio' && typeof refreshAudioPanel === 'function') { refreshAudioPanel(); return; }
  const sel = getSelectedLayer();
  if (!sel) { closeMovePanel(); return; }
  mvState.dials.forEach(d => d.render());
  mvSyncKfBtn();

  const u = mvPxScale();
  movePanel.querySelectorAll('[data-mv-paxis]').forEach(b => {
    const k = b.dataset.mvPaxis;
    b.classList.toggle('active', mvState.posAxis === k);
    b.querySelector('strong').textContent = Math.round((sel[k] || 0) * u);
  });
  movePanel.querySelectorAll('[data-mv-raxis]').forEach(b => {
    const k = b.dataset.mvRaxis;
    b.classList.toggle('active', mvState.rotAxis === k);
    b.querySelector('strong').textContent = Math.round(sel[k] || 0) + '°';
  });
  const ax = Math.round(sel.ax ?? 50), ay = Math.round(sel.ay ?? 50);
  movePanel.querySelectorAll('[data-mv-preset]').forEach(b => {
    const [px, py] = b.dataset.mvPreset.split(',').map(Number);
    b.classList.toggle('active', ax === px && ay === py);
  });
  mvSyncKfBtn();
}

function closeMovePanel() {
  movePanel.classList.remove('open');
  movePanel.dataset.mode = '';
  mvState.sig = '';
  if (typeof spState !== 'undefined') spState.sig = '';
  if (typeof auState !== 'undefined') { auState.sig = ''; auStopMeter(); }
  closeGraphEditor();
  closePropMoreMenu();
}

function openMovePanel() {
  const sel = getSelectedLayer();
  if (!sel) { closeMovePanel(); return; }
  const is3D = Boolean(sel.is3D || sel.type === 'cameraNull');
  if (!is3D && mvState.posAxis === 'pz') mvState.posAxis = 'px';
  if (!is3D) mvState.rotAxis = 'rz';

  const sep = Boolean(typeof pmState !== 'undefined' && pmState.separateDims);
  const sig = [sel.id, is3D, sel.type, mvState.tab, sep].join('|');
  if (movePanel.dataset.mode !== 'move') mvState.sig = '';
  movePanel.dataset.mode = 'move';
  if (typeof spState !== 'undefined') spState.sig = '';
  if (typeof auState !== 'undefined') { auState.sig = ''; auStopMeter(); }
  movePanel.classList.add('open');
  if (mvState.sig === sig) { refreshMovePanel(); return; }
  mvState.sig = sig;
  mvState.dials = [];

  movePanel.innerHTML = `
    <div class="mv-rail">
      <div class="mv-rail-top">
        <button class="mv-rail-btn" id="mvCloseBtn" title="Close">
          <svg width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg>
        </button>
        <div class="mv-rail-sep"></div>
        <button class="mv-rail-btn" id="mvKfBtn" title="Toggle Keyframe">
          <svg width="22" height="22" viewBox="0 0 24 24"><polygon points="12 3 21 12 12 21 3 12"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/></svg>
        </button>
        <button class="mv-rail-btn active" id="mvEaseBtn" title="Easing Curve">
          <svg width="21" height="21" viewBox="0 0 24 24"><path d="M4 19V5M4 19h16"/><path d="M5 17c4 0 5-10 14-10"/></svg>
        </button>
      </div>
      <button class="mv-rail-btn" id="mvMoreBtn" title="Reset Options">
        <svg width="20" height="20" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="19" r="1.6" fill="currentColor"/></svg>
      </button>
    </div>
    <div class="mv-main">
      <div class="mv-tabs">
        <button class="mv-tab ${mvState.tab === 'attr' ? 'active' : ''}" data-mv-tab="attr">Attributes</button>
        <button class="mv-tab ${mvState.tab === 'anchor' ? 'active' : ''}" data-mv-tab="anchor">Anchor &amp; Align</button>
      </div>
      <div class="mv-body" id="mvBody"></div>
    </div>
  `;

  movePanel.querySelector('#mvCloseBtn').onclick = () => { app.activeTool = null; renderEditor(); };
  movePanel.querySelector('#mvKfBtn').onclick = () => { const m = mvFocusedKfMeta(); toggleKeyframeAtPlayhead(m.props, m.label); mvSyncKfBtn(); };
  movePanel.querySelector('#mvEaseBtn').onclick = () => {
    openGraphEditor();
  };
  const mvMoreBtn = movePanel.querySelector('#mvMoreBtn');
  mvMoreBtn.onclick = e => {
    togglePropMoreMenu(e, mvMoreBtn);
  };
  movePanel.querySelectorAll('[data-mv-tab]').forEach(b => b.onclick = () => {
    mvState.tab = b.dataset.mvTab;
    openMovePanel();
  });

  const body = movePanel.querySelector('#mvBody');

  function addDialRow(cfg, axesHtml) {
    const row = document.createElement('div');
    row.className = 'mv-row' + (mvState.focused === cfg.key ? ' focused' : '');
    row.style.position = 'relative';
    const kfi = document.createElement('span');
    kfi.dataset.mvKfi = cfg.key;
    kfi.style.cssText = 'position:absolute;top:7px;right:8px;width:6px;height:6px;transform:rotate(45deg);border-radius:1px;pointer-events:none;opacity:0;transition:opacity .15s';
    row.appendChild(kfi);
    const dial = document.createElement('div');
    dial.className = 'mv-dial';
    row.appendChild(dial);
    if (axesHtml) {
      const ax = document.createElement('div');
      ax.className = 'mv-axes';
      ax.innerHTML = axesHtml;
      row.appendChild(ax);
    }
    row.addEventListener('pointerdown', () => {
      if (mvState.focused !== cfg.key) {
        mvState.focused = cfg.key;
        movePanel.querySelectorAll('.mv-row').forEach(r => r.classList.toggle('focused', r === row));
        mvSyncKfBtn();
        renderTimeline();
        if (typeof graphPanel !== 'undefined' && graphPanel.classList.contains('open') && typeof openGraphEditor === 'function') openGraphEditor();
      }
    }, { capture: true });
    body.appendChild(row);
    mvState.dials.push(mvMakeDial(row, dial, cfg));
    return row;
  }

  if (mvState.tab === 'attr') {
    const posAxes = is3D ? [['px','X'], ['py','Y'], ['pz','Z']] : [['px','X'], ['py','Y']];
    if (sep) {
      posAxes.forEach(([k, l]) => {
        addDialRow({
          key: k, label: 'Pos ' + l, ppu: 4.5, major: 10, mid: 5, snap: 10,
          min: () => -Math.round((k === 'pz' ? 10 : 8) * mvPxScale()),
          max: () => Math.round((k === 'pz' ? 10 : 8) * mvPxScale()),
          get: () => (sel[k] || 0) * mvPxScale(),
          set: v => {
            const lim = k === 'pz' ? 10 : 8;
            setProp(k, clamp(v / mvPxScale(), -lim, lim), false);
          },
          fmt: v => String(Math.round(v))
        });
      });
    } else {
      const posRow = addDialRow({
        key: 'pos', label: 'Position', ppu: 4.5, major: 10, mid: 5, snap: 10,
        padTitle: () => 'Position ' + mvState.posAxis.slice(1).toUpperCase(),
        min: () => -Math.round((mvState.posAxis === 'pz' ? 10 : 8) * mvPxScale()),
        max: () => Math.round((mvState.posAxis === 'pz' ? 10 : 8) * mvPxScale()),
        get: () => (sel[mvState.posAxis] || 0) * mvPxScale(),
        set: v => {
          const lim = mvState.posAxis === 'pz' ? 10 : 8;
          setProp(mvState.posAxis, clamp(v / mvPxScale(), -lim, lim), false);
        },
        fmt: v => String(Math.round(v))
      }, posAxes.map(([k, l]) => `<button class="mv-axis-btn" data-mv-paxis="${k}"><strong>0</strong><span>${l}</span></button>`).join(''));
      posRow.querySelectorAll('[data-mv-paxis]').forEach(b => b.onclick = () => {
        const k = b.dataset.mvPaxis;
        const alreadyActive = mvState.posAxis === k;
        mvState.posAxis = k;
        mvState.focused = 'pos';
        movePanel.querySelectorAll('.mv-row').forEach(r => r.classList.toggle('focused', r === posRow));
        refreshMovePanel();
        renderTimeline();
        if (alreadyActive && typeof openDialNumPad === 'function') {
          const lim = k === 'pz' ? 10 : 8;
          const u = mvPxScale();
          openDialNumPad({
            title: 'Position ' + k.slice(1).toUpperCase(),
            value: Math.round((sel[k] || 0) * u),
            min: -Math.round(lim * u),
            max: Math.round(lim * u),
            isInt: true,
            onCommit: n => {
              pushHistory();
              setProp(k, clamp(n / mvPxScale(), -lim, lim), false);
            }
          });
        }
      });
    }

    if (sel.type !== 'cameraNull') {
      addDialRow({
        key: 'scale', label: 'Scale (%)', ppu: 4.8, major: 10, mid: 5, min: 10, max: 350,
        get: () => (sel.scale ?? 1) * 100,
        set: v => setProp('scale', clamp(v / 100, 0.1, 3.5), false),
        fmt: v => String(Math.round(v))
      });
    }

    const rotAxesHtml = is3D
      ? [['rx','X'], ['ry','Y'], ['rz','Z']].map(([k, l]) => `<button class="mv-axis-btn" data-mv-raxis="${k}"><strong>0°</strong><span>${l}</span></button>`).join('')
      : '';
    const rotRow = addDialRow({
      key: 'rot', label: 'Rotation', ppu: 4.6, major: 10, mid: 5, snap: 5, min: -360, max: 360,
      padTitle: () => 'Rotation ' + mvState.rotAxis.slice(1).toUpperCase(),
      get: () => sel[mvState.rotAxis] || 0,
      set: v => setProp(mvState.rotAxis, clamp(v, -360, 360), false),
      fmt: v => String(Math.round(v)),
      tick: u => (((u % 360) + 360) % 360) + '°'
    }, rotAxesHtml);
    rotRow.querySelectorAll('[data-mv-raxis]').forEach(b => b.onclick = () => {
      const k = b.dataset.mvRaxis;
      const alreadyActive = mvState.rotAxis === k;
      mvState.rotAxis = k;
      mvState.focused = 'rot';
      movePanel.querySelectorAll('.mv-row').forEach(r => r.classList.toggle('focused', r === rotRow));
      refreshMovePanel();
      renderTimeline();
      if (alreadyActive && typeof openDialNumPad === 'function') {
        openDialNumPad({
          title: 'Rotation ' + k.slice(1).toUpperCase(),
          value: Math.round(sel[k] || 0),
          min: -360,
          max: 360,
          isInt: true,
          onCommit: n => {
            pushHistory();
            setProp(k, clamp(n, -360, 360), false);
          }
        });
      }
    });

    if (sel.type === 'cameraNull') {
    } else {
      addDialRow({
        key: 'opacity', label: 'Opacity (%)', ppu: 4.8, major: 10, mid: 5, min: 0, max: 100,
        get: () => (sel.opacity ?? 1) * 100,
        set: v => setProp('opacity', clamp(v / 100, 0, 1), false),
        fmt: v => String(Math.round(v))
      });
    }
  } else {
    addDialRow({
      key: 'ax', label: 'Anchor X', ppu: 4.8, major: 10, mid: 5, min: 0, max: 100, int: true,
      get: () => sel.ax ?? 50,
      set: v => { sel.ax = clamp(Math.round(v), 0, 100); syncHierarchyAndTransforms(); if (!window._dialDragging) saveProjects(); refreshMovePanel(); }
    });
    addDialRow({
      key: 'ay', label: 'Anchor Y', ppu: 4.8, major: 10, mid: 5, min: 0, max: 100, int: true,
      get: () => sel.ay ?? 50,
      set: v => { sel.ay = clamp(Math.round(v), 0, 100); syncHierarchyAndTransforms(); if (!window._dialDragging) saveProjects(); refreshMovePanel(); }
    });

    const aa = document.createElement('div');
    aa.className = 'mv-aa-grid';
    const presets = [['TL',0,0],['TC',50,0],['TR',100,0],['ML',0,50],['C',50,50],['MR',100,50],['BL',0,100],['BC',50,100],['BR',100,100]];
    const aligns = [
      ['left', '<line x1="5" y1="5" x2="5" y2="19"/><rect x="8" y="9" width="10" height="6" rx="1" fill="#8FE3C6" stroke="none"/>'],
      ['centerH', '<line x1="12" y1="4" x2="12" y2="20"/><rect x="7" y="9" width="10" height="6" rx="1" fill="#8FE3C6" stroke="none"/>'],
      ['right', '<line x1="19" y1="5" x2="19" y2="19"/><rect x="6" y="9" width="10" height="6" rx="1" fill="#8FE3C6" stroke="none"/>'],
      ['top', '<line x1="5" y1="5" x2="19" y2="5"/><rect x="9" y="8" width="6" height="10" rx="1" fill="#8FE3C6" stroke="none"/>'],
      ['centerV', '<line x1="4" y1="12" x2="20" y2="12"/><rect x="9" y="7" width="6" height="10" rx="1" fill="#8FE3C6" stroke="none"/>'],
      ['bottom', '<line x1="5" y1="19" x2="19" y2="19"/><rect x="9" y="6" width="6" height="10" rx="1" fill="#8FE3C6" stroke="none"/>']
    ];
    aa.innerHTML = `
      <div>
        <div class="mv-aa-lbl">Preset Anchor</div>
        <div class="mv-preset-grid">
          ${presets.map(([l, x, y]) => `<button class="mv-preset-btn" data-mv-preset="${x},${y}">${l}</button>`).join('')}
        </div>
      </div>
      <div>
        <div class="mv-aa-lbl">Align to Canvas</div>
        <div class="mv-align-grid">
          ${aligns.map(([d, svg]) => `<button class="mv-align-btn" data-mv-align="${d}"><svg width="20" height="20" viewBox="0 0 24 24">${svg}</svg></button>`).join('')}
        </div>
      </div>
    `;
    aa.querySelectorAll('[data-mv-preset]').forEach(b => b.onclick = () => {
      const [px, py] = b.dataset.mvPreset.split(',').map(Number);
      pushHistory();
      sel.ax = px; sel.ay = py;
      syncHierarchyAndTransforms(); saveProjects(); refreshMovePanel();
    });
    aa.querySelectorAll('[data-mv-align]').forEach(b => b.onclick = () => mvAlignCanvas(b.dataset.mvAlign));
    body.appendChild(aa);
  }

  requestAnimationFrame(refreshMovePanel);
}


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
  if (typeof auState !== 'undefined') { auState.sig = ''; auStopMeter(); }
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


/* ===== 18c. AUDIO PRO PANEL (REUSES MOVE PANEL SHELL) ===== */
const auState = { tab: 'mix', fadeSide: 'fadeIn', dials: [], sig: '', meterRaf: 0 };

(function () {
  if (document.getElementById('auPanelCss')) return;
  const s = document.createElement('style');
  s.id = 'auPanelCss';
  s.textContent = [
    '.au-meter{display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:12px;background:rgba(128,128,128,0.10)}',
    '.au-meter-lbl{font-size:10.5px;font-weight:700;opacity:.75;min-width:34px}',
    '.au-meter-track{position:relative;flex:1;height:8px;border-radius:99px;background:rgba(0,0,0,0.22);overflow:hidden}',
    '.au-meter-fill{height:100%;width:0%;border-radius:99px;background:linear-gradient(90deg,#22c55e 0%,#8FE3C6 65%,#f59e0b 85%,#ef4444 100%);transition:width 45ms linear}',
    '.au-meter-db{font-size:10.5px;font-family:ui-monospace,monospace;min-width:42px;text-align:right;opacity:.85}',
    '.au-meter-db.clip{color:#ef4444;font-weight:800}',
    '.au-eq-cvs{width:100%;height:78px;border-radius:12px;background:rgba(0,0,0,0.16);display:block}',
    '.au-rec-on{background:#ef4444!important;color:#fff!important;border-color:#ef4444!important}'
  ].join('\n');
  document.head.appendChild(s);
})();

function auStopMeter() {
  if (auState.meterRaf) { cancelAnimationFrame(auState.meterRaf); auState.meterRaf = 0; }
}

function auStartMeter() {
  auStopMeter();
  const loop = () => {
    if (!movePanel.classList.contains('open') || movePanel.dataset.mode !== 'audio') { auState.meterRaf = 0; return; }
    const fill = movePanel.querySelector('#auMeterFill');
    const txt = movePanel.querySelector('#auMeterDb');
    const lbl = movePanel.querySelector('#auMeterLbl');
    if (fill && txt && window.kfMix) {
      const m = kfMix.getLevelDb();
      const pct = clamp(((m.peakDb + 60) / 60) * 100, 0, 100);
      fill.style.width = pct.toFixed(1) + '%';
      txt.textContent = m.peakDb <= -59 ? '-∞ dB' : m.peakDb.toFixed(1) + ' dB';
      txt.classList.toggle('clip', m.clipping);
      if (lbl) lbl.textContent = kfMix.rec.active ? 'MIC' : 'OUT';
    }
    auState.meterRaf = requestAnimationFrame(loop);
  };
  auState.meterRaf = requestAnimationFrame(loop);
}

function auDrawEq(sel) {
  const c = movePanel.querySelector('#auEqCanvas');
  if (!c || !window.kfMix || !sel) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = c.clientWidth || 260, h = c.clientHeight || 78;
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  const ctx = c.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const midY = h * 0.5;
  ctx.strokeStyle = 'rgba(143,227,198,0.18)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, midY); ctx.lineTo(w, midY); ctx.stroke();
  [100, 1000, 4500, 10000].forEach(f => {
    const x = (Math.log10(f / 20) / 3) * w;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  });
  const { db } = kfMix.getEqCurve(sel, 72);
  ctx.beginPath();
  for (let i = 0; i < db.length; i++) {
    const x = (i / (db.length - 1)) * w;
    const y = clamp(midY - (db[i] / 15) * (h * 0.42), 4, h - 4);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = '#8FE3C6'; ctx.lineWidth = 2; ctx.stroke();
  ctx.lineTo(w, midY); ctx.lineTo(0, midY); ctx.closePath();
  ctx.fillStyle = 'rgba(143,227,198,0.15)'; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.font = '9px ui-monospace,monospace';
  ctx.fillText('100', (Math.log10(100 / 20) / 3) * w + 2, h - 4);
  ctx.fillText('1k', (Math.log10(1000 / 20) / 3) * w + 2, h - 4);
  ctx.fillText('4.5k', (Math.log10(4500 / 20) / 3) * w + 2, h - 4);
  ctx.fillText('10k', (Math.log10(10000 / 20) / 3) * w + 2, h - 4);
}

function auApplyDuck(sel) {
  pushHistory();
  const t = Number((app.time || 0).toFixed(3));
  const cur = sel.volume ?? 1;
  const duck = Number(clamp(cur * 0.28, 0.08, 0.5).toFixed(2));
  const pts = [
    [Math.max(sel.start || 0, t - 0.35), cur],
    [t, duck],
    [t + 1.8, duck],
    [t + 2.25, cur]
  ];
  pts.forEach(([tm, v]) => { sel.volume = v; upsertKeyframe(sel, tm, ['volume']); });
  evaluateAll(); renderTimeline(); saveProjects(); refreshAudioPanel();
  showToast('Duck fade envelope added');
}

function auApplyVoicePolish(sel) {
  if (!window.kfMix) return;
  pushHistory(); kfMix.defaults(sel);
  sel.hpf = 100; sel.eqLow = 2; sel.eqMid = 0; sel.eqPres = 3.5; sel.eqHigh = 2.5;
  sel.comp = true; sel.compThresh = -22; sel.compRatio = 3; sel.compAttack = 0.01; sel.compRelease = 0.12; sel.compMakeup = 3;
  kfMix.applyNow(sel); saveProjects(); refreshAudioPanel();
  showToast('Voice Polish (100Hz HPF + EQ + 3:1 Comp)');
}

function auSyncKfBtn() {
  const btn = movePanel.querySelector('#auKfBtn');
  if (!btn) return;
  const sel = getSelectedLayer();
  const kfs = (sel && sel.keyframes) || [];
  const idx = sel ? findKfIndex(sel, app.time, ['volume']) : -1;
  const onKf = idx >= 0;
  btn.classList.toggle('kf-remove', Boolean(onKf));
  btn.classList.toggle('kf-add', Boolean(sel && !onKf));
  btn.title = onKf ? 'Remove Volume Keyframe' : 'Add Volume Envelope Point';
  const dot = movePanel.querySelector('[data-au-kfi]');
  if (dot) {
    const has = kfs.some(k => kfHasProps(k, ['volume']));
    dot.style.opacity = has ? '1' : '0';
    dot.style.background = onKf ? '#8FE3C6' : 'rgba(143,227,198,0.45)';
    dot.style.boxShadow = onKf ? '0 0 6px #8FE3C6' : 'none';
  }
  const eBtn = movePanel.querySelector('#auEaseBtn');
  if (eBtn) eBtn.classList.toggle('active', kfs.filter(k => kfHasProps(k, ['volume'])).length >= 2);
}

function refreshAudioPanel() {
  if (!movePanel.classList.contains('open') || movePanel.dataset.mode !== 'audio') return;
  const sel = getSelectedLayer();
  if (!sel) { closeMovePanel(); return; }
  if (window.kfMix) kfMix.defaults(sel);
  auState.dials.forEach(d => d.render());
  auSyncKfBtn();
  auDrawEq(sel);

  const mBtn = movePanel.querySelector('[data-au-ms="mute"]');
  const sBtn = movePanel.querySelector('[data-au-ms="solo"]');
  if (mBtn) mBtn.classList.toggle('active', Boolean(sel.muted));
  if (sBtn) sBtn.classList.toggle('active', Boolean(sel.solo));
  movePanel.querySelectorAll('[data-au-fside]').forEach(b => {
    const k = b.dataset.auFside;
    b.classList.toggle('active', auState.fadeSide === k);
    b.querySelector('strong').textContent = (sel[k] || 0).toFixed(1) + 's';
  });
  const nBtn = movePanel.querySelector('#auNormBtn');
  if (nBtn) {
    const nd = sel.normDb || 0;
    nBtn.classList.toggle('active', Math.abs(nd) > 0.05);
    nBtn.textContent = Math.abs(nd) > 0.05 ? `Norm ${nd > 0 ? '+' : ''}${nd}dB` : 'Norm -1dB';
  }
  const cBtn = movePanel.querySelector('#auCompToggle');
  if (cBtn) { cBtn.classList.toggle('active', Boolean(sel.comp)); cBtn.textContent = sel.comp ? 'Comp: ON' : 'Comp: OFF'; }
  movePanel.querySelectorAll('[data-au-recbtn]').forEach(b => {
    const on = Boolean(window.kfMix && kfMix.rec.active);
    b.classList.toggle('au-rec-on', on);
    b.textContent = on ? '■ Stop Rec' : '● Rec Mic';
  });
  movePanel.querySelectorAll('[data-au-ch]').forEach(b => b.classList.toggle('active', Boolean(window.kfMix && kfMix.rec.mono) === (b.dataset.auCh === 'mono')));
  movePanel.querySelectorAll('[data-au-sr]').forEach(b => b.classList.toggle('active', Number(b.dataset.auSr) === (window.kfMix ? kfMix.rec.rate : 48000)));
}

function openAudioPanel() {
  const sel = getSelectedLayer();
  if (!sel) { closeMovePanel(); return; }
  if (window.kfMix) kfMix.defaults(sel);
  const sig = [sel.id, sel.type, auState.tab].join('|');

  if (movePanel.dataset.mode !== 'audio') auState.sig = '';
  movePanel.dataset.mode = 'audio';
  mvState.sig = '';
  if (typeof spState !== 'undefined') spState.sig = '';
  movePanel.classList.add('open');
  auStartMeter();
  if (auState.sig === sig) { refreshAudioPanel(); return; }
  auState.sig = sig;
  auState.dials = [];

  movePanel.innerHTML = `
    <div class="mv-rail">
      <div class="mv-rail-top">
        <button class="mv-rail-btn" id="auCloseBtn" title="Close">
          <svg width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg>
        </button>
        <div class="mv-rail-sep"></div>
        <button class="mv-rail-btn" id="auKfBtn" title="Volume Envelope Keyframe">
          <svg width="22" height="22" viewBox="0 0 24 24"><polygon points="12 3 21 12 12 21 3 12"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/></svg>
        </button>
        <button class="mv-rail-btn" id="auEaseBtn" title="Volume Envelope Curve">
          <svg width="21" height="21" viewBox="0 0 24 24"><path d="M4 19V5M4 19h16"/><path d="M5 17c4 0 5-10 14-10"/></svg>
        </button>
      </div>
      <button class="mv-rail-btn" id="auMoreBtn" title="Audio Tools & Export">
        <svg width="20" height="20" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="19" r="1.6" fill="currentColor"/></svg>
      </button>
    </div>
    <div class="mv-main">
      <div class="mv-tabs">
        <button class="mv-tab ${auState.tab === 'mix' ? 'active' : ''}" data-au-tab="mix">Mix</button>
        <button class="mv-tab ${auState.tab === 'eq' ? 'active' : ''}" data-au-tab="eq">EQ</button>
        <button class="mv-tab ${auState.tab === 'comp' ? 'active' : ''}" data-au-tab="comp">Comp &amp; Rec</button>
      </div>
      <div class="mv-body" id="auBody"></div>
    </div>
  `;

  movePanel.querySelector('#auCloseBtn').onclick = () => { app.activeTool = null; renderEditor(); };
  movePanel.querySelector('#auKfBtn').onclick = () => {
    pushHistory();
    const idx = findKfIndex(sel, app.time, ['volume']);
    if (idx >= 0) {
      const k = sel.keyframes[idx];
      if (Array.isArray(k.keys) && k.keys.length > 1) { k.keys = k.keys.filter(x => x !== 'volume'); delete k.volume; }
      else sel.keyframes.splice(idx, 1);
    } else {
      upsertKeyframe(sel, app.time, ['volume']);
    }
    evaluateAll(); renderTimeline(); saveProjects(); refreshAudioPanel();
  };
  movePanel.querySelector('#auEaseBtn').onclick = () => { if (typeof openVolumeGraphEditor === 'function') openVolumeGraphEditor(); };
  movePanel.querySelector('#auMoreBtn').onclick = () => {
    const items = [
      { label: 'Voice Polish (Audacity EQ + Comp)', sub: '100Hz HPF + 4.5k Presence + -22dB 3:1 Comp', fn: () => auApplyVoicePolish(sel) },
      { label: 'Normalize Peak to -1.0 dB', sub: 'Scans clip peak & applies non-destructive gain', fn: async () => { showToast('Scanning peak...'); const d = await kfMix.normalize(sel, -1); if (d !== null) { showToast(`Normalized (${d > 0 ? '+' : ''}${d} dB)`); refreshAudioPanel(); } } },
      { label: 'Add Ducking Fade Envelope', sub: 'Drops volume to 28% for 1.8s at playhead', fn: () => auApplyDuck(sel) },
      { label: kfMix.rec.active ? 'Stop Mic Recording' : 'Record Voiceover (Mic)', sub: 'Adds recording onto timeline at playhead', fn: async () => { if (kfMix.rec.active) { await kfMix.recStop(); showToast('Voiceover added'); } else { if (await kfMix.recStart()) { showToast('Recording mic...'); refreshAudioPanel(); } } } },
      { label: 'Export Mixed Audio (48 kHz WAV)', sub: 'Video standard · bakes EQ, Comp, Pan & Envelopes', fn: () => kfMix.exportWav(48000) },
      { label: 'Export Mixed Audio (44.1 kHz WAV)', sub: 'Music/Podcast standard WAV mixdown', fn: () => kfMix.exportWav(44100) },
      { label: 'Reset Audio FX & Normalize', danger: true, fn: () => {
        pushHistory();
        sel.volume = 1; sel.muted = false; sel.solo = false; sel.fadeIn = 0; sel.fadeOut = 0; sel.pan = 0;
        sel.hpf = 0; sel.eqLow = 0; sel.eqMid = 0; sel.eqPres = 0; sel.eqHigh = 0; sel.normDb = 0; sel.comp = false;
        sel.keyframes = (sel.keyframes || []).filter(k => !(Array.isArray(k.keys) && k.keys.length === 1 && k.keys[0] === 'volume'));
        kfMix.applyAll(); evaluateAll(); renderTimeline(); saveProjects(); refreshAudioPanel();
      } }
    ];
    openSheetModal('Audio Studio', items);
  };
  movePanel.querySelectorAll('[data-au-tab]').forEach(b => b.onclick = () => { auState.tab = b.dataset.auTab; openAudioPanel(); });

  const body = movePanel.querySelector('#auBody');
  const upd = () => { if (window.kfMix) kfMix.applyNow(sel); refreshAudioPanel(); };

  function addDialRow(cfg, axesHtml, showKfi) {
    const row = document.createElement('div');
    row.className = 'mv-row' + (showKfi ? ' focused' : '');
    row.style.position = 'relative';
    if (showKfi) {
      const kfi = document.createElement('span');
      kfi.dataset.auKfi = '1';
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
    auState.dials.push(createSmoothDial(dial, Object.assign({}, cfg, {
      clsPrefix: 'mv',
      useStepMode: true,
      onDown: () => pushHistory(),
      onEnd: () => { saveProjects(); if (typeof renderTimeline === 'function') renderTimeline(); refreshAudioPanel(); }
    })));
    return row;
  }

  function addSec(title, cls, html) {
    const sec = document.createElement('div');
    sec.className = 'sp-sec';
    sec.innerHTML = `<div class="mv-aa-lbl">${title}</div><div class="${cls}">${html}</div>`;
    body.appendChild(sec);
    return sec;
  }

  const meter = document.createElement('div');
  meter.className = 'au-meter';
  meter.innerHTML = '<span class="au-meter-lbl" id="auMeterLbl">OUT</span><div class="au-meter-track"><div class="au-meter-fill" id="auMeterFill"></div></div><span class="au-meter-db" id="auMeterDb">-∞ dB</span>';
  body.appendChild(meter);

  if (auState.tab === 'mix') {
    const volRow = addDialRow({
      key: 'volume', label: 'Volume (%)', ppu: 3.4, major: 20, mid: 10, snap: 5, min: 0, max: 200, int: true,
      get: () => Math.round((sel.volume ?? 1) * 100),
      set: v => {
        sel.volume = clamp(v, 0, 200) / 100;
        if ((sel.keyframes || []).some(k => kfHasProps(k, ['volume']))) upsertKeyframe(sel, app.time, ['volume']);
        upd();
      },
      fmt: v => Math.round(v) + '%'
    }, '<button class="mv-axis-btn" data-au-ms="mute"><strong>M</strong><span>Mute</span></button><button class="mv-axis-btn" data-au-ms="solo"><strong>S</strong><span>Solo</span></button>', true);
    volRow.querySelector('[data-au-ms="mute"]').onclick = () => { pushHistory(); sel.muted = !sel.muted; kfMix.applyAll(); saveProjects(); refreshAudioPanel(); };
    volRow.querySelector('[data-au-ms="solo"]').onclick = () => { pushHistory(); sel.solo = !sel.solo; kfMix.applyAll(); saveProjects(); refreshAudioPanel(); };

    const fadeRow = addDialRow({
      key: 'fade', label: 'Fade (sec)', ppu: 4.4, major: 10, mid: 5, min: 0, max: 50, int: true,
      get: () => Math.round((sel[auState.fadeSide] || 0) * 10),
      set: v => { sel[auState.fadeSide] = Number((clamp(v, 0, 50) / 10).toFixed(1)); upd(); },
      fmt: v => (v / 10).toFixed(1) + 's',
      tick: u => (u / 10).toFixed(0) + 's'
    }, '<button class="mv-axis-btn" data-au-fside="fadeIn"><strong>0.0s</strong><span>In</span></button><button class="mv-axis-btn" data-au-fside="fadeOut"><strong>0.0s</strong><span>Out</span></button>');
    fadeRow.querySelectorAll('[data-au-fside]').forEach(b => b.onclick = () => { auState.fadeSide = b.dataset.auFside; refreshAudioPanel(); });

    addDialRow({
      key: 'pan', label: 'Stereo Pan (%)', ppu: 3.4, major: 25, mid: 5, snap: 5, min: -100, max: 100, int: true,
      get: () => Math.round((sel.pan || 0) * 100),
      set: v => { sel.pan = clamp(v, -100, 100) / 100; upd(); },
      fmt: v => v === 0 ? 'C' : (v < 0 ? 'L' + Math.abs(Math.round(v)) : 'R' + Math.round(v))
    });

    const act = addSec('Audacity Tools', 'sp-g4',
      '<button class="mv-preset-btn" id="auNormBtn">Norm -1dB</button>' +
      '<button class="mv-preset-btn" id="auDuckBtn">Duck Fade</button>' +
      '<button class="mv-preset-btn" data-au-recbtn="1">● Rec Mic</button>' +
      '<button class="mv-preset-btn" id="auWavBtn">Export WAV</button>'
    );
    act.querySelector('#auNormBtn').onclick = async () => {
      if (Math.abs(sel.normDb || 0) > 0.05) { sel.normDb = 0; upd(); saveProjects(); showToast('Normalize cleared'); return; }
      showToast('Scanning peak...');
      const d = await kfMix.normalize(sel, -1);
      if (d !== null) { showToast(`Normalized to -1 dB (${d > 0 ? '+' : ''}${d} dB)`); refreshAudioPanel(); }
    };
    act.querySelector('#auDuckBtn').onclick = () => auApplyDuck(sel);
    act.querySelector('[data-au-recbtn]').onclick = async () => {
      if (kfMix.rec.active) { await kfMix.recStop(); showToast('Voiceover added'); }
      else if (await kfMix.recStart()) { showToast('Recording mic...'); refreshAudioPanel(); }
    };
    act.querySelector('#auWavBtn').onclick = () => kfMix.exportWav(kfMix.rec.rate);

  } else if (auState.tab === 'eq') {
    const cvs = document.createElement('canvas');
    cvs.className = 'au-eq-cvs'; cvs.id = 'auEqCanvas';
    body.appendChild(cvs);

    const eqPre = addSec('Filter Curve Presets', 'sp-g4',
      '<button class="mv-preset-btn" data-au-eqp="flat">Flat</button>' +
      '<button class="mv-preset-btn" data-au-eqp="voice">Voice Polish</button>' +
      '<button class="mv-preset-btn" data-au-eqp="bass">Bass+</button>' +
      '<button class="mv-preset-btn" data-au-eqp="pod">Podcast</button>'
    );
    const EQP = {
      flat:  [0, 0, 0, 0, 0],
      voice: [100, 2, 0, 3.5, 2.5],
      bass:  [35, 6, -1, 1.5, 2],
      pod:   [110, 3, -1.5, 4, 3]
    };
    eqPre.querySelectorAll('[data-au-eqp]').forEach(b => b.onclick = () => {
      pushHistory();
      const [h, l, m, p, hi] = EQP[b.dataset.auEqp];
      sel.hpf = h; sel.eqLow = l; sel.eqMid = m; sel.eqPres = p; sel.eqHigh = hi;
      upd(); saveProjects();
    });

    addDialRow({
      key: 'hpf', label: 'Low Cut / HPF (Hz)', ppu: 2.2, major: 50, mid: 10, snap: 10, min: 0, max: 300, int: true,
      get: () => Math.round(sel.hpf || 0),
      set: v => { sel.hpf = v < 20 ? 0 : Math.round(v); upd(); },
      fmt: v => v < 20 ? 'Off' : Math.round(v) + 'Hz'
    });
    [['eqLow', 'Bass 180Hz (dB)'], ['eqMid', 'Mid 1kHz (dB)'], ['eqPres', 'Presence 4.5kHz (dB)'], ['eqHigh', 'Air 8.5kHz (dB)']].forEach(([k, lbl]) => {
      addDialRow({
        key: k, label: lbl, ppu: 5.0, major: 4, mid: 2, min: -24, max: 24, int: true,
        get: () => Math.round((sel[k] || 0) * 2),
        set: v => { sel[k] = Number((clamp(v, -24, 24) / 2).toFixed(1)); upd(); },
        fmt: v => (v > 0 ? '+' : '') + (v / 2).toFixed(1) + 'dB',
        tick: u => String(u / 2)
      });
    });

  } else {
    const cSec = addSec('Compressor', 'sp-g3',
      '<button class="mv-preset-btn" id="auCompToggle">Comp: OFF</button>' +
      '<button class="mv-preset-btn" id="auCompVoice">Voice -22dB</button>' +
      '<button class="mv-preset-btn" id="auCompPunch">Punchy 5:1</button>'
    );
    cSec.querySelector('#auCompToggle').onclick = () => { pushHistory(); sel.comp = !sel.comp; upd(); saveProjects(); };
    cSec.querySelector('#auCompVoice').onclick = () => { pushHistory(); sel.comp = true; sel.compThresh = -22; sel.compRatio = 3; sel.compAttack = 0.01; sel.compRelease = 0.12; sel.compMakeup = 3; upd(); saveProjects(); };
    cSec.querySelector('#auCompPunch').onclick = () => { pushHistory(); sel.comp = true; sel.compThresh = -18; sel.compRatio = 5; sel.compAttack = 0.005; sel.compRelease = 0.10; sel.compMakeup = 5; upd(); saveProjects(); };

    addDialRow({
      key: 'compThresh', label: 'Threshold (dB)', ppu: 4.5, major: 10, mid: 5, min: -50, max: 0, int: true,
      get: () => Math.round(sel.compThresh ?? -22),
      set: v => { sel.comp = true; sel.compThresh = clamp(Math.round(v), -50, 0); upd(); },
      fmt: v => Math.round(v) + 'dB'
    });
    addDialRow({
      key: 'compRatio', label: 'Ratio (:1)', ppu: 5.0, major: 5, mid: 1, min: 10, max: 200, int: true,
      get: () => Math.round((sel.compRatio ?? 3) * 10),
      set: v => { sel.comp = true; sel.compRatio = Number((clamp(v, 10, 200) / 10).toFixed(1)); upd(); },
      fmt: v => (v / 10).toFixed(1) + ':1',
      tick: u => (u / 10).toFixed(0) + ':1'
    });
    addDialRow({
      key: 'compAttack', label: 'Attack (ms)', ppu: 2.4, major: 50, mid: 10, min: 1, max: 250, int: true,
      get: () => Math.round((sel.compAttack ?? 0.01) * 1000),
      set: v => { sel.comp = true; sel.compAttack = clamp(v, 1, 250) / 1000; upd(); },
      fmt: v => Math.round(v) + 'ms'
    });
    addDialRow({
      key: 'compRelease', label: 'Release (ms)', ppu: 1.2, major: 200, mid: 50, min: 50, max: 1000, int: true,
      get: () => Math.round((sel.compRelease ?? 0.15) * 1000),
      set: v => { sel.comp = true; sel.compRelease = clamp(v, 50, 1000) / 1000; upd(); },
      fmt: v => Math.round(v) + 'ms'
    });
    addDialRow({
      key: 'compMakeup', label: 'Make-up Gain (dB)', ppu: 5.0, major: 4, mid: 2, min: 0, max: 36, int: true,
      get: () => Math.round((sel.compMakeup ?? 3) * 2),
      set: v => { sel.comp = true; sel.compMakeup = Number((clamp(v, 0, 36) / 2).toFixed(1)); upd(); },
      fmt: v => '+' + (v / 2).toFixed(1) + 'dB',
      tick: u => '+' + (u / 2)
    });

    const rSec = addSec('Voiceover Studio & WAV Rate', 'sp-g4',
      '<button class="mv-preset-btn" data-au-recbtn="1">● Rec Mic</button>' +
      '<button class="mv-preset-btn" data-au-ch="mono">Mono</button>' +
      '<button class="mv-preset-btn" data-au-ch="stereo">Stereo</button>' +
      '<button class="mv-preset-btn" id="auWavBtn2">WAV</button>'
    );
    rSec.querySelector('[data-au-recbtn]').onclick = async () => {
      if (kfMix.rec.active) { await kfMix.recStop(); showToast('Voiceover added'); }
      else if (await kfMix.recStart()) { showToast('Recording mic...'); refreshAudioPanel(); }
    };
    rSec.querySelectorAll('[data-au-ch]').forEach(b => b.onclick = () => { kfMix.rec.mono = (b.dataset.auCh === 'mono'); refreshAudioPanel(); });
    rSec.querySelector('#auWavBtn2').onclick = () => kfMix.exportWav(kfMix.rec.rate);

    const srSec = addSec('Export Sample Rate', 'sp-g2',
      '<button class="mv-preset-btn" data-au-sr="44100">44.1 kHz (Music)</button>' +
      '<button class="mv-preset-btn" data-au-sr="48000">48 kHz (Video)</button>'
    );
    srSec.querySelectorAll('[data-au-sr]').forEach(b => b.onclick = () => { kfMix.rec.rate = Number(b.dataset.auSr); refreshAudioPanel(); });

    addDialRow({
      key: 'micGain', label: 'Mic Input Gain (%)', ppu: 3.4, major: 25, mid: 5, min: 0, max: 200, int: true,
      get: () => Math.round((window.kfMix ? kfMix.rec.gain : 1) * 100),
      set: v => { if (window.kfMix) kfMix.setMicGain(v / 100); refreshAudioPanel(); },
      fmt: v => Math.round(v) + '%'
    });
    addDialRow({
      key: 'masterOut', label: 'Master Playback (%)', ppu: 3.6, major: 25, mid: 5, min: 0, max: 150, int: true,
      get: () => Math.round((window.kfMix ? kfMix.getMasterVol() : 1) * 100),
      set: v => { if (window.kfMix) kfMix.setMasterVol(v / 100); refreshAudioPanel(); },
      fmt: v => Math.round(v) + '%'
    });
  }

  if (typeof syncPanelLayout === 'function') syncPanelLayout();
  requestAnimationFrame(refreshAudioPanel);
}
window.openAudioPanel = openAudioPanel;
window.refreshAudioPanel = refreshAudioPanel;
