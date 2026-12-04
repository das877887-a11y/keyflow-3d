/* ===== 32. 3D LIGHT PANEL & 3D SCENE CONTAINER ===== */
const lightPanel = document.getElementById('lightPanel');
const scene3dPanel = document.getElementById('scene3dPanel');
const sc3dExitPill = document.getElementById('sc3dExitPill');

const LIGHT_TYPES = [
  { id: 'parallel', label: 'Parallel' },
  { id: 'point', label: 'Point' },
  { id: 'spot', label: 'Spot' },
  { id: 'ambient', label: 'Ambient' }
];

const ltState = { dials: [], typeMenuOpen: false };
const sc3dState = { tab: 'objects', enteredSceneId: null };
let _flareTex = null;

function getLensFlareTex() {
  if (_flareTex) return _flareTex;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 60);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.22, 'rgba(180,255,210,0.72)');
  g.addColorStop(0.55, 'rgba(56,189,248,0.22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(64, 64, 42, 0, Math.PI * 2); ctx.stroke();
  _flareTex = new THREE.CanvasTexture(c);
  return _flareTex;
}

/* ---------- 1. THREE.JS VISUAL BUILDERS & RUNTIME SYNC ---------- */
function buildLight3DVisual(group, layer) {
  const kind = layer.lightKind || 'parallel';
  const col = layer.color || '#ffffff';
  const mult = (layer.intensity ?? 100) / 100;
  let lgt;
  if (kind === 'ambient') {
    lgt = new THREE.AmbientLight(col, mult * 0.8);
  } else if (kind === 'point') {
    lgt = new THREE.PointLight(col, mult * 1.6, 28, 1.5);
  } else if (kind === 'spot') {
    lgt = new THREE.SpotLight(col, mult * 1.8, 32, Math.PI / 4.5, 0.35, 1.2);
    lgt.target.position.set(0, 0, -2);
    group.add(lgt.target);
  } else {
    lgt = new THREE.DirectionalLight(col, mult * 1.4);
    lgt.target.position.set(0, 0, -2);
    group.add(lgt.target);
  }
  if (lgt.shadow) {
    lgt.castShadow = layer.castShadows !== false;
    lgt.shadow.mapSize.set(512, 512);
    lgt.shadow.bias = -0.001;
    lgt.shadow.radius = ((layer.shadowSoftness ?? 100) / 100) * 6;
  }
  lgt.name = 'sceneLight';
  group.add(lgt);

  // Green sun + target gizmo matching viewport overlay
  const gizmo = new THREE.Group();
  gizmo.name = 'lightVisual';
  const gMat = new THREE.LineBasicMaterial({ color: 0x8FE3C6, depthTest: false });
  const circlePts = (r, segs, ox, oy, oz) => {
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push(new THREE.Vector3(ox + Math.cos(a) * r, oy + Math.sin(a) * r, oz));
    }
    return new THREE.BufferGeometry().setFromPoints(pts);
  };
  gizmo.add(new THREE.Line(circlePts(0.11, 20, 0, 0, 0), gMat));
  const rayPts = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    rayPts.push(new THREE.Vector3(Math.cos(a) * 0.16, Math.sin(a) * 0.16, 0));
    rayPts.push(new THREE.Vector3(Math.cos(a) * 0.25, Math.sin(a) * 0.25, 0));
  }
  gizmo.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(rayPts), gMat));
  if (kind !== 'ambient') {
    gizmo.add(new THREE.Line(circlePts(0.12, 20, 0.28, -0.28, -0.35), gMat));
    gizmo.add(new THREE.Line(circlePts(0.04, 12, 0.28, -0.28, -0.35), gMat));
  }
  gizmo.renderOrder = 20;
  group.add(gizmo);

  const flare = new THREE.Sprite(new THREE.SpriteMaterial({
    map: getLensFlareTex(),
    color: col,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    opacity: 0.75
  }));
  flare.name = 'lightFlare';
  flare.scale.set(1.8, 1.8, 1);
  flare.visible = false;
  group.add(flare);
}

function buildScene3DVisual(group, layer) {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 18),
    new THREE.MeshStandardMaterial({ color: '#181c22', roughness: 0.72, metalness: 0.08 })
  );
  floor.name = 'sceneFloor';
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.35;
  floor.receiveShadow = true;
  floor.visible = Boolean(layer.envFloor);
  group.add(floor);

  const fGrid = new THREE.GridHelper(18, 18, 0x8FE3C6, 0x252a33);
  fGrid.name = 'sceneFloorGrid';
  fGrid.position.y = -1.34;
  fGrid.visible = Boolean(layer.envFloor);
  group.add(fGrid);

  // shortcut: shadow darkness modulates a soft shadow-catcher plane; upgrade to custom shadow shader for per-mesh tint
  const catcher = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 18),
    new THREE.ShadowMaterial({ opacity: 0.45 })
  );
  catcher.name = 'sceneShadowCatcher';
  catcher.rotation.x = -Math.PI / 2;
  catcher.position.y = -1.335;
  catcher.receiveShadow = true;
  catcher.visible = Boolean(layer.envSharedShadows !== false);
  group.add(catcher);
}

function syncLight3DObject(obj, layer, inRange) {
  const active = layer.visible !== false && inRange;
  const ev = typeof getExprVal === 'function' ? (k, d) => getExprVal(layer, k, d) : (k, d) => (layer[k] ?? d);
  const mult = Math.max(0, ev('intensity', 100) / 100);
  const kind = layer.lightKind || 'parallel';
  const baseMul = kind === 'ambient' ? 0.8 : (kind === 'point' ? 1.6 : (kind === 'spot' ? 1.8 : 1.4));
  const lgt = obj.getObjectByName('sceneLight');
  if (lgt) {
    lgt.color.set(layer.color || '#ffffff');
    lgt.intensity = active ? mult * baseMul : 0;
    if (lgt.shadow) {
      let allowShadow = layer.castShadows !== false;
      if (layer.parentId && app.project) {
        const par = app.project.layers.find(x => x.id === layer.parentId && x.type === 'scene3d');
        if (par && par.envSharedShadows === false) allowShadow = false;
      }
      lgt.castShadow = active && allowShadow;
      lgt.shadow.radius = ((layer.shadowSoftness ?? 100) / 100) * 6;
    }
  }
  const vis = obj.getObjectByName('lightVisual');
  if (vis) vis.visible = active && (app.showGrid || app.selectedId === layer.id || sc3dState.enteredSceneId === layer.parentId);
}

function syncScene3DEnvironments() {
  if (!app.project) return;
  let fogScene = null;
  let bloomVal = 0;
  let flareScene = null;

  app.project.layers.forEach(layer => {
    if (layer.type !== 'scene3d') return;
    const inRange = app.time >= (layer.start || 0) - 0.001 && app.time <= (layer.end ?? app.project.duration) + 0.001;
    const active = layer.visible !== false && inRange;
    const obj = objectMap.get(layer.id);
    if (!obj) return;

    const floor = obj.getObjectByName('sceneFloor');
    const fGrid = obj.getObjectByName('sceneFloorGrid');
    const catcher = obj.getObjectByName('sceneShadowCatcher');
    if (floor) floor.visible = active && Boolean(layer.envFloor);
    if (fGrid) fGrid.visible = active && Boolean(layer.envFloor);
    if (catcher) {
      const lights = app.project.layers.filter(l => l.type === 'light3d' && l.visible !== false && (!l.parentId || l.parentId === layer.id));
      const dark = lights.length ? Math.max(...lights.map(l => (l.shadowDarkness ?? 100) / 100)) : 0.7;
      catcher.visible = active && layer.envSharedShadows !== false;
      catcher.material.opacity = clamp(dark * 0.52, 0.05, 0.85);
    }

    if (active) {
      if (layer.envFog && !fogScene) fogScene = layer;
      if (layer.envBloom) bloomVal = Math.max(bloomVal, layer.bloomStrength ?? 0.45);
      if (layer.envFlare && !flareScene) flareScene = layer;
    }

    // Scene Motion preset
    if (active && layer.motionPreset && layer.motionPreset !== 'none') {
      const t = Math.max(0, app.time - (layer.start || 0)) * (layer.motionSpeed ?? 1);
      const kids = app.project.layers.filter(l => l.parentId === layer.id);
      const target = layer.motionTargetId ? kids.find(k => k.id === layer.motionTargetId) : kids[0];
      const tObj = target && objectMap.get(target.id);
      if (tObj) {
        if (layer.motionPreset === 'spinY') tObj.rotation.y += t * 1.4;
        else if (layer.motionPreset === 'float') tObj.position.y += Math.sin(t * 2.6) * 0.25;
        else if (layer.motionPreset === 'orbit') {
          const r = Math.max(0.8, Math.hypot(tObj.position.x, tObj.position.z));
          tObj.position.x = Math.cos(t * 1.2) * r;
          tObj.position.z = Math.sin(t * 1.2) * r;
        }
      }
    }
  });

  scene.fog = fogScene ? new THREE.FogExp2(app.project.bg || '#090b0e', clamp(fogScene.fogDensity ?? 0.06, 0.005, 0.35)) : null;

  // shortcut: scene bloom uses CSS filter on WebGL canvas, upgrade to EffectComposer UnrealBloomPass if postprocessing is added
  renderer.domElement.style.filter = bloomVal > 0.01
    ? `brightness(${(1 + bloomVal * 0.22).toFixed(2)}) contrast(${(1 + bloomVal * 0.14).toFixed(2)}) drop-shadow(0 0 ${(bloomVal * 14).toFixed(1)}px rgba(255,255,255,0.45))`
    : '';

  app.project.layers.forEach(l => {
    if (l.type !== 'light3d') return;
    const obj = objectMap.get(l.id);
    const fl = obj && obj.getObjectByName('lightFlare');
    if (!fl) return;
    const show = Boolean(flareScene) && l.visible !== false && (!l.parentId || l.parentId === flareScene.id);
    fl.visible = show;
    if (show) {
      fl.material.color.set(l.color || '#ffffff');
      const sc = 1.1 + (flareScene.flareIntensity ?? 0.7) * 1.6;
      fl.scale.set(sc, sc, 1);
    }
  });
}

/* ---------- 2. LIGHT PANEL ---------- */
function ltSyncKfBtn() {
  const btn = lightPanel && lightPanel.querySelector('#ltKfBtn');
  if (!btn) return;
  const sel = getSelectedLayer();
  const onKf = sel && findKfIndex(sel, app.time) >= 0;
  btn.classList.toggle('kf-remove', Boolean(onKf));
  btn.classList.toggle('kf-add', Boolean(sel && !onKf));
}

function closeLightPanel() {
  if (lightPanel) lightPanel.classList.remove('open');
  ltState.dials = [];
  ltState.typeMenuOpen = false;
}

function refreshLightPanel() {
  if (!lightPanel || !lightPanel.classList.contains('open')) return;
  ltState.dials.forEach(d => d.render());
  ltSyncKfBtn();
}

function ltMakeDial(dialEl, cfg) {
  return createSmoothDial(dialEl, Object.assign({}, cfg, {
    clsPrefix: 'mv', major: 10, mid: 5, int: true,
    onDown: () => pushHistory()
  }));
}

function openLightPanel() {
  const sel = getSelectedLayer();
  if (!sel || sel.type !== 'light3d') { closeLightPanel(); return; }
  if (sel.intensity === undefined) sel.intensity = 100;
  if (sel.shadowDarkness === undefined) sel.shadowDarkness = 100;
  if (sel.shadowSoftness === undefined) sel.shadowSoftness = 100;
  if (sel.castShadows === undefined) sel.castShadows = true;

  const curType = LIGHT_TYPES.find(t => t.id === (sel.lightKind || 'parallel')) || LIGHT_TYPES[0];
  const isAmbient = curType.id === 'ambient';
  ltState.dials = [];
  lightPanel.classList.add('open');

  lightPanel.innerHTML = `
    <div class="mv-rail">
      <div class="mv-rail-top">
        <button class="mv-rail-btn" id="ltCloseBtn" title="Close">
          <svg width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg>
        </button>
        <div class="mv-rail-sep"></div>
        <button class="mv-rail-btn" id="ltKfBtn" title="Toggle Keyframe">
          <svg width="22" height="22" viewBox="0 0 24 24"><polygon points="12 3 21 12 12 21 3 12"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/></svg>
        </button>
        <button class="mv-rail-btn" id="ltEaseBtn" title="Easing Curve">
          <svg width="21" height="21" viewBox="0 0 24 24"><path d="M4 19V5M4 19h16"/><path d="M5 17c4 0 5-10 14-10"/></svg>
        </button>
      </div>
      <button class="mv-rail-btn" id="ltMoreBtn" title="More Options">
        <svg width="20" height="20" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="19" r="1.6" fill="currentColor"/></svg>
      </button>
    </div>
    <div class="lt-main">
      <div class="lt-body">
        <div class="lt-title">Light</div>

        <div class="lt-row">
          <span>Color</span>
          <label class="lt-col-box" style="background:${safeColor(sel.color, '#ffffff')}">
            <input type="color" id="ltColorInp" value="${safeColor(sel.color, '#ffffff')}">
          </label>
        </div>

        <div class="lt-row lt-type-row">
          <span class="lt-green">Type</span>
          <button class="lt-type-btn" id="ltTypeBtn">${curType.label} ▾</button>
          <div class="lt-type-menu ${ltState.typeMenuOpen ? 'open' : ''}" id="ltTypeMenu">
            ${LIGHT_TYPES.map(t => `<button class="lt-type-opt ${t.id === curType.id ? 'active' : ''}" data-lt-type="${t.id}">${t.label}</button>`).join('')}
          </div>
        </div>

        <div class="mv-row"><div class="mv-dial" id="ltDialInt"></div></div>

        <div class="lt-row ${isAmbient ? 'dim' : ''}">
          <span>Casts shadows</span>
          <button class="mini-switch ${sel.castShadows && !isAmbient ? 'on' : ''}" id="ltShadSw"></button>
        </div>

        <div class="mv-row ${(!sel.castShadows || isAmbient) ? 'dim' : ''}"><div class="mv-dial" id="ltDialDark"></div></div>
        <div class="mv-row ${(!sel.castShadows || isAmbient) ? 'dim' : ''}"><div class="mv-dial" id="ltDialSoft"></div></div>

        <div class="lt-note">Lights 3D models, 3D text and 3D shapes only. Photos, video and 2D layers are not lit.</div>
      </div>
    </div>
  `;

  lightPanel.querySelector('#ltCloseBtn').onclick = () => { app.activeTool = null; renderEditor(); };
  lightPanel.querySelector('#ltKfBtn').onclick = () => { toggleKeyframeAtPlayhead(); ltSyncKfBtn(); };
  lightPanel.querySelector('#ltEaseBtn').onclick = () => { if (typeof openGraphEditor === 'function') openGraphEditor(); };
  const moreBtn = lightPanel.querySelector('#ltMoreBtn');
  moreBtn.onclick = e => { if (typeof togglePropMoreMenu === 'function') togglePropMoreMenu(e, moreBtn); };

  lightPanel.querySelector('#ltColorInp').addEventListener('input', e => {
    sel.color = e.target.value;
    e.target.parentElement.style.background = sel.color;
    syncHierarchyAndTransforms();
    saveProjects();
  });

  lightPanel.querySelector('#ltTypeBtn').onclick = e => {
    e.stopPropagation();
    ltState.typeMenuOpen = !ltState.typeMenuOpen;
    lightPanel.querySelector('#ltTypeMenu').classList.toggle('open', ltState.typeMenuOpen);
  };
  lightPanel.querySelectorAll('[data-lt-type]').forEach(b => b.onclick = e => {
    e.stopPropagation();
    pushHistory();
    sel.lightKind = b.dataset.ltType;
    ltState.typeMenuOpen = false;
    buildLayerVisual(sel);
    syncHierarchyAndTransforms();
    saveProjects();
    openLightPanel();
  });

  lightPanel.querySelector('#ltShadSw').onclick = () => {
    if (isAmbient) return;
    pushHistory();
    sel.castShadows = !sel.castShadows;
    syncHierarchyAndTransforms();
    saveProjects();
    openLightPanel();
  };

  ltState.dials.push(ltMakeDial(lightPanel.querySelector('#ltDialInt'), {
    label: 'Intensity (%)', ppu: 4.6, min: 0, max: 300,
    get: () => sel.intensity ?? 100,
    set: v => { setProp('intensity', v, false); refreshLightPanel(); }
  }));
  ltState.dials.push(ltMakeDial(lightPanel.querySelector('#ltDialDark'), {
    label: 'Shadow darkness', ppu: 4.6, min: 0, max: 100,
    get: () => sel.shadowDarkness ?? 100,
    set: v => { sel.shadowDarkness = v; syncHierarchyAndTransforms(); refreshLightPanel(); }
  }));
  ltState.dials.push(ltMakeDial(lightPanel.querySelector('#ltDialSoft'), {
    label: 'Shadow softness', ppu: 4.6, min: 0, max: 100,
    get: () => sel.shadowSoftness ?? 100,
    set: v => { sel.shadowSoftness = v; syncHierarchyAndTransforms(); refreshLightPanel(); }
  }));

  requestAnimationFrame(refreshLightPanel);
}

/* ---------- 3. 3D SCENE PANEL & ENTER SCENE ---------- */
function sc3dSyncKfBtn() {
  const btn = scene3dPanel && scene3dPanel.querySelector('#sc3dKfBtn');
  if (!btn) return;
  const sel = getSelectedLayer();
  const onKf = sel && findKfIndex(sel, app.time) >= 0;
  btn.classList.toggle('kf-remove', Boolean(onKf));
  btn.classList.toggle('kf-add', Boolean(sel && !onKf));
}

function closeScene3DPanel() {
  if (scene3dPanel) scene3dPanel.classList.remove('open');
}

function refreshScene3DPanel() {
  if (scene3dPanel && scene3dPanel.classList.contains('open')) sc3dSyncKfBtn();
}

function enterScene3D(sceneLayer) {
  if (!sceneLayer) return;
  sc3dState.enteredSceneId = sceneLayer.id;
  app.free3DMode = true;
  app.viewMode = 'custom';
  app.showGrid = true;
  app.activeTool = null;
  if (sc3dExitPill) {
    sc3dExitPill.textContent = `← Exit ${sceneLayer.name}`;
    sc3dExitPill.classList.add('visible');
  }
  syncHierarchyAndTransforms();
  renderEditor();
  showToast(`Entered ${sceneLayer.name} · Drag to orbit`);
}

function exitScene3D() {
  const id = sc3dState.enteredSceneId;
  sc3dState.enteredSceneId = null;
  if (sc3dExitPill) sc3dExitPill.classList.remove('visible');
  if (typeof setViewMode === 'function') setViewMode('camera');
  else app.free3DMode = false;
  if (id && app.project && app.project.layers.some(l => l.id === id)) {
    app.selectedId = id;
    app.activeTool = 'scene';
  }
  syncHierarchyAndTransforms();
  renderEditor();
}

if (sc3dExitPill) sc3dExitPill.onclick = exitScene3D;

function openScene3DPanel() {
  const sel = getSelectedLayer();
  if (!sel || sel.type !== 'scene3d') { closeScene3DPanel(); return; }
  scene3dPanel.classList.add('open');

  const showKf = sc3dState.tab === 'env';
  scene3dPanel.innerHTML = `
    <div class="mv-rail">
      <div class="mv-rail-top">
        <button class="mv-rail-btn" id="sc3dCloseBtn" title="Close">
          <svg width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg>
        </button>
        ${showKf ? `
          <div class="mv-rail-sep"></div>
          <button class="mv-rail-btn" id="sc3dKfBtn" title="Toggle Keyframe">
            <svg width="22" height="22" viewBox="0 0 24 24"><polygon points="12 3 21 12 12 21 3 12"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/></svg>
          </button>
        ` : ''}
      </div>
      <div></div>
    </div>
    <div class="sc3d-main">
      <div class="sc3d-tabs">
        <button class="sc3d-tab ${sc3dState.tab === 'objects' ? 'active' : ''}" data-sc-tab="objects">Objects</button>
        <button class="sc3d-tab ${sc3dState.tab === 'env' ? 'active' : ''}" data-sc-tab="env">Environment</button>
        <button class="sc3d-tab ${sc3dState.tab === 'motion' ? 'active' : ''}" data-sc-tab="motion">Motion</button>
      </div>
      <div class="sc3d-body" id="sc3dBody"></div>
    </div>
  `;

  scene3dPanel.querySelector('#sc3dCloseBtn').onclick = () => { app.activeTool = null; renderEditor(); };
  if (showKf) {
    scene3dPanel.querySelector('#sc3dKfBtn').onclick = () => { toggleKeyframeAtPlayhead(); sc3dSyncKfBtn(); };
  }
  scene3dPanel.querySelectorAll('[data-sc-tab]').forEach(b => b.onclick = () => {
    sc3dState.tab = b.dataset.scTab;
    openScene3DPanel();
  });

  const body = scene3dPanel.querySelector('#sc3dBody');
  if (sc3dState.tab === 'objects') renderSceneObjectsTab(body, sel);
  else if (sc3dState.tab === 'env') renderSceneEnvTab(body, sel);
  else renderSceneMotionTab(body, sel);
  sc3dSyncKfBtn();
}

function renderSceneObjectsTab(body, sel) {
  const kids = app.project.layers.filter(l => l.parentId === sel.id);
  body.innerHTML = `
    <button class="sc3d-enter-btn" id="sc3dEnterBtn">
      <span class="sc3d-enter-left">
        <svg width="20" height="20" viewBox="0 0 24 24"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="3" y1="12" x2="15" y2="12"/></svg>
        <strong>Enter scene</strong>
      </span>
      <svg width="16" height="16" viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg>
    </button>

    ${kids.length ? `
      <div class="sc3d-obj-list">
        ${kids.map(k => `
          <div class="sc3d-obj-row">
            <button class="sc3d-obj-name" data-sc-pick="${escapeHtml(k.id)}">${escapeHtml(k.name)} <small>${k.type.toUpperCase()}</small></button>
            <button class="sc3d-obj-un" data-sc-un="${escapeHtml(k.id)}" title="Remove from scene">✕</button>
          </div>
        `).join('')}
      </div>
    ` : `<div class="sc3d-empty">This scene is empty. Add a 3D object, a light or a null below.</div>`}

    <div class="sc3d-add-lbl">Add to scene</div>
    <div class="sc3d-add-row">
      <button class="sc3d-add-btn" data-sc-add="import">
        <svg width="15" height="15" viewBox="0 0 24 24"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/></svg>
        <span>Import model</span>
      </button>
      <button class="sc3d-add-btn" data-sc-add="text3d">
        <svg width="15" height="15" viewBox="0 0 24 24"><path d="M8 7h8M12 7v10"/></svg>
        <span>3D Text</span>
      </button>
      <button class="sc3d-add-btn" data-sc-add="light">
        <svg width="15" height="15" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>
        <span>Light</span>
      </button>
      <button class="sc3d-add-btn" data-sc-add="null">
        <svg width="15" height="15" viewBox="0 0 24 24"><path d="M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4M12 9v6M9 12h6"/></svg>
        <span>Null</span>
      </button>
    </div>
  `;

  body.querySelector('#sc3dEnterBtn').onclick = () => enterScene3D(sel);

  body.querySelectorAll('[data-sc-pick]').forEach(b => b.onclick = () => {
    const k = app.project.layers.find(x => x.id === b.dataset.scPick);
    if (!k) return;
    app.selectedId = k.id;
    app.activeTool = (k.type === 'light3d' || k.modelKind === 'text3d' || k.modelKind === 'imported') ? 'edit' : 'move';
    renderEditor();
    syncHierarchyAndTransforms();
  });

  body.querySelectorAll('[data-sc-un]').forEach(b => b.onclick = () => {
    const k = app.project.layers.find(x => x.id === b.dataset.scUn);
    if (!k) return;
    pushHistory();
    k.parentId = null;
    syncHierarchyAndTransforms(); saveProjects(); openScene3DPanel();
  });

  body.querySelectorAll('[data-sc-add]').forEach(b => b.onclick = () => {
    const kind = b.dataset.scAdd;
    const dur = app.project.duration || 5;
    if (kind === 'import') {
      window._pendingSceneParentId = sel.id;
      document.getElementById('d3ImportInput').click();
    } else if (kind === 'text3d') {
      window._pendingSceneParentId = sel.id;
      openStudio3D(defaultText3DLayer(), true);
    } else if (kind === 'light') {
      const count = app.project.layers.filter(l => l.type === 'light3d').length + 1;
      addLayerToProject(defaultLayerProps({
        id: 'lgt-' + app.project.nextLayerId++,
        type: 'light3d', name: `Light ${count}`, is3D: true, parentId: sel.id,
        lightKind: 'parallel', color: '#ffffff', intensity: 100,
        castShadows: true, shadowDarkness: 100, shadowSoftness: 100,
        px: 2.0, py: 2.4, pz: 3.2, start: sel.start || 0, end: sel.end ?? dur
      }), 'edit');
      showToast('Lights only affect 3D models, 3D text and 3D shapes.');
    } else if (kind === 'null') {
      const count = app.project.layers.filter(l => l.type === 'null').length + 1;
      addLayerToProject(defaultLayerProps({
        id: 'null-' + app.project.nextLayerId++,
        type: 'null', name: `Null Object ${count}`, is3D: true, parentId: sel.id,
        start: sel.start || 0, end: sel.end ?? dur
      }), 'move');
    }
  });
}

function renderSceneEnvTab(body, sel) {
  body.innerHTML = `
    <div class="sc3d-env-row">
      <span>Shared shadows</span>
      <button class="mini-switch ${sel.envSharedShadows !== false ? 'on' : ''}" id="scEnvShad"></button>
    </div>
    <div class="sc3d-env-row">
      <span>Floor</span>
      <button class="mini-switch ${sel.envFloor ? 'on' : ''}" id="scEnvFloor"></button>
    </div>
    <div class="sc3d-env-row">
      <span>Fog</span>
      <button class="mini-switch ${sel.envFog ? 'on' : ''}" id="scEnvFog"></button>
    </div>
    ${sel.envFog ? `
      <div class="sc3d-sub-sl">
        <span>Fog density</span>
        <input type="range" id="scFogDens" min="0.01" max="0.25" step="0.01" value="${sel.fogDensity ?? 0.06}">
        <span>${Math.round((sel.fogDensity ?? 0.06) * 400)}%</span>
      </div>
    ` : ''}
    <div class="sc3d-env-row">
      <span>Bloom</span>
      <button class="mini-switch ${sel.envBloom ? 'on' : ''}" id="scEnvBloom"></button>
    </div>
    ${sel.envBloom ? `
      <div class="sc3d-sub-sl">
        <span>Bloom</span>
        <input type="range" id="scBloomStr" min="0.1" max="1" step="0.05" value="${sel.bloomStrength ?? 0.45}">
        <span>${Math.round((sel.bloomStrength ?? 0.45) * 100)}%</span>
      </div>
    ` : ''}
    <div class="sc3d-env-row">
      <span>Lens flare</span>
      <button class="mini-switch ${sel.envFlare ? 'on' : ''}" id="scEnvFlare"></button>
    </div>
    ${sel.envFlare ? `
      <div class="sc3d-sub-sl">
        <span>Flare</span>
        <input type="range" id="scFlareInt" min="0.1" max="1.5" step="0.05" value="${sel.flareIntensity ?? 0.7}">
        <span>${Math.round((sel.flareIntensity ?? 0.7) * 100)}%</span>
      </div>
    ` : ''}
    <div class="sc3d-note">Floor, fog, bloom and lens flare apply to the whole scene. Ones with a diamond can be keyframed.</div>
  `;

  const bindToggle = (id, key, defVal = false) => {
    body.querySelector('#' + id).onclick = () => {
      pushHistory();
      sel[key] = !(sel[key] ?? defVal);
      syncHierarchyAndTransforms(); saveProjects(); openScene3DPanel();
    };
  };
  bindToggle('scEnvShad', 'envSharedShadows', true);
  bindToggle('scEnvFloor', 'envFloor', false);
  bindToggle('scEnvFog', 'envFog', false);
  bindToggle('scEnvBloom', 'envBloom', false);
  bindToggle('scEnvFlare', 'envFlare', false);

  const fogInp = body.querySelector('#scFogDens');
  if (fogInp) fogInp.addEventListener('input', e => {
    setProp('fogDensity', parseFloat(e.target.value), false);
    e.target.nextElementSibling.textContent = Math.round(sel.fogDensity * 400) + '%';
  });
  const blInp = body.querySelector('#scBloomStr');
  if (blInp) blInp.addEventListener('input', e => {
    setProp('bloomStrength', parseFloat(e.target.value), false);
    e.target.nextElementSibling.textContent = Math.round(sel.bloomStrength * 100) + '%';
  });
  const flInp = body.querySelector('#scFlareInt');
  if (flInp) flInp.addEventListener('input', e => {
    setProp('flareIntensity', parseFloat(e.target.value), false);
    e.target.nextElementSibling.textContent = Math.round(sel.flareIntensity * 100) + '%';
  });
}

function renderSceneMotionTab(body, sel) {
  const kids = app.project.layers.filter(l => l.parentId === sel.id);
  if (!kids.length) {
    body.innerHTML = `<div class="sc3d-empty">Add an object to the scene first.</div>`;
    return;
  }
  const curId = sel.motionTargetId || kids[0].id;
  const preset = sel.motionPreset || 'none';
  body.innerHTML = `
    <div class="sc3d-add-lbl">Target object</div>
    <div class="s3d-chips">
      ${kids.map(k => `<button class="s3d-chip ${curId === k.id ? 'active' : ''}" data-mt-id="${escapeHtml(k.id)}">${escapeHtml(k.name)}</button>`).join('')}
    </div>
    <div class="sc3d-add-lbl">Scene motion</div>
    <div class="s3d-chips">
      ${[['none', 'None'], ['spinY', 'Spin Y'], ['float', 'Float'], ['orbit', 'Orbit']].map(([k, l]) =>
        `<button class="s3d-chip ${preset === k ? 'active' : ''}" data-mp="${k}">${l}</button>`
      ).join('')}
    </div>
    <div class="sc3d-sub-sl">
      <span>Speed</span>
      <input type="range" id="scMotSpd" min="0.2" max="3" step="0.1" value="${sel.motionSpeed ?? 1}">
      <span>${Number(sel.motionSpeed ?? 1).toFixed(1)}x</span>
    </div>
  `;
  body.querySelectorAll('[data-mt-id]').forEach(b => b.onclick = () => {
    sel.motionTargetId = b.dataset.mtId;
    syncHierarchyAndTransforms(); saveProjects(); openScene3DPanel();
  });
  body.querySelectorAll('[data-mp]').forEach(b => b.onclick = () => {
    pushHistory();
    sel.motionPreset = b.dataset.mp;
    syncHierarchyAndTransforms(); saveProjects(); openScene3DPanel();
  });
  body.querySelector('#scMotSpd').addEventListener('input', e => {
    sel.motionSpeed = parseFloat(e.target.value);
    e.target.nextElementSibling.textContent = sel.motionSpeed.toFixed(1) + 'x';
    syncHierarchyAndTransforms(); saveProjects();
  });
}

document.addEventListener('click', e => {
  if (ltState.typeMenuOpen && lightPanel && !e.target.closest('#ltTypeMenu') && !e.target.closest('#ltTypeBtn')) {
    ltState.typeMenuOpen = false;
    const m = lightPanel.querySelector('#ltTypeMenu');
    if (m) m.classList.remove('open');
  }
});
