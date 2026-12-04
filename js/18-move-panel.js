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
  mvState.sig = '';
  if (typeof closeGraphEditor === 'function') closeGraphEditor();
  if (typeof closePropMoreMenu === 'function') closePropMoreMenu();
}

function openMovePanel() {
  const sel = getSelectedLayer();
  if (!sel) { closeMovePanel(); return; }
  const is3D = Boolean(sel.is3D || sel.type === 'cameraNull');
  if (!is3D && mvState.posAxis === 'pz') mvState.posAxis = 'px';
  if (!is3D) mvState.rotAxis = 'rz';

  const sep = Boolean(typeof pmState !== 'undefined' && pmState.separateDims);
  const sig = [sel.id, is3D, sel.type, mvState.tab, sep].join('|');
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
  movePanel.querySelector('#mvKfBtn').onclick = () => { const m = mvFocusedKfMeta(); if (typeof toggleKeyframeAtPlayhead === 'function') toggleKeyframeAtPlayhead(m.props, m.label); mvSyncKfBtn(); };
  movePanel.querySelector('#mvEaseBtn').onclick = () => {
    if (typeof openGraphEditor === 'function') openGraphEditor();
  };
  const mvMoreBtn = movePanel.querySelector('#mvMoreBtn');
  mvMoreBtn.onclick = e => {
    if (typeof togglePropMoreMenu === 'function') togglePropMoreMenu(e, mvMoreBtn);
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
        if (typeof renderTimeline === 'function') renderTimeline();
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
        if (typeof renderTimeline === 'function') renderTimeline();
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
      if (typeof renderTimeline === 'function') renderTimeline();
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
