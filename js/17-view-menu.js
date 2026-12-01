/* ===== 17. 3D VIEW MENU + CUSTOM VIEW PANEL ===== */
const cvDefault = { yaw: 0.45, pitch: 0.25, dist: 10 };
const viewMenu = document.getElementById('viewMenu');
const cvPanel = document.getElementById('cvPanel');
const cvResetBtn = document.getElementById('cvReset');
const view3DBtn = document.getElementById('toggle3DViewBtn');
let cvPanelOpen = false;
app.viewMode = 'camera';
app.cvOrbit = Object.assign({}, cvDefault);
const cvDials = [];

function cvMode() { return app.free3DMode ? (app.viewMode || 'custom') : 'camera'; }

let _dpBackdrop = null;
function openDialNumPad(opts) {
  if (!_dpBackdrop) {
    _dpBackdrop = document.createElement('div');
    _dpBackdrop.className = 'dp-backdrop';
    _dpBackdrop.id = 'dialPadModal';
    document.body.appendChild(_dpBackdrop);
  }
  const { title, value, min, max, wrap, isInt, onCommit } = opts;
  let buf = String(Math.round(value * 100) / 100);
  let fresh = true;
  const allowNeg = Boolean(wrap || min === undefined || min < 0);
  const rangeTxt = wrap ? '0 to 360 deg' : ((min !== undefined && max !== undefined) ? `${min} to ${max}` : '');

  _dpBackdrop.innerHTML = `
    <div class="dp-card">
      <div class="dp-head">
        <div>
          <div class="dp-title">${escapeHtml(title)}</div>
          ${rangeTxt ? `<div class="dp-range">${rangeTxt}</div>` : ''}
        </div>
        <button class="dp-close" id="dpClose" type="button">&times;</button>
      </div>
      <div class="dp-disp">
        <span class="dp-val" id="dpVal"></span>
        <span class="dp-note" id="dpNote"></span>
      </div>
      <div class="dp-grid">
        <button class="dp-key" data-dp="7">7</button>
        <button class="dp-key" data-dp="8">8</button>
        <button class="dp-key" data-dp="9">9</button>
        <button class="dp-key act" data-dp="bk">&#9003;</button>
        <button class="dp-key" data-dp="4">4</button>
        <button class="dp-key" data-dp="5">5</button>
        <button class="dp-key" data-dp="6">6</button>
        <button class="dp-key act" data-dp="clr">C</button>
        <button class="dp-key" data-dp="1">1</button>
        <button class="dp-key" data-dp="2">2</button>
        <button class="dp-key" data-dp="3">3</button>
        <button class="dp-key act" data-dp="neg">&plusmn;</button>
        <button class="dp-key" data-dp="00">00</button>
        <button class="dp-key" data-dp="0">0</button>
        <button class="dp-key" data-dp="." ${isInt ? 'disabled' : ''}>.</button>
        <button class="dp-key ok" data-dp="ok">OK</button>
      </div>
    </div>`;

  const valEl = _dpBackdrop.querySelector('#dpVal');
  const noteEl = _dpBackdrop.querySelector('#dpNote');
  let noteTimer = 0;
  const showNote = msg => {
    noteEl.textContent = msg;
    noteEl.classList.add('show');
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => noteEl.classList.remove('show'), 1400);
  };
  const renderDisp = () => {
    valEl.textContent = buf === '' ? '0' : buf;
    valEl.classList.toggle('fresh', fresh);
  };
  const clampLive = () => {
    if (wrap || buf === '' || buf === '-' || buf === '.' || buf === '-.') return;
    const n = parseFloat(buf);
    if (!Number.isFinite(n)) return;
    if (max !== undefined && n > max) { buf = String(max); fresh = false; showNote('Max ' + max); }
    else if (min !== undefined && n < min && n < 0) { buf = String(min); fresh = false; showNote('Min ' + min); }
  };
  const close = () => _dpBackdrop.classList.remove('open');
  _dpBackdrop.onclick = e => { if (e.target === _dpBackdrop) close(); };
  _dpBackdrop.querySelector('#dpClose').onclick = close;

  _dpBackdrop.querySelectorAll('[data-dp]').forEach(btn => {
    btn.onclick = () => {
      const k = btn.dataset.dp;
      if (k === 'ok') {
        let n = parseFloat(buf);
        if (!Number.isFinite(n)) n = 0;
        if (wrap) n = ((n % 360) + 360) % 360;
        else {
          if (min !== undefined && n < min) n = min;
          if (max !== undefined && n > max) n = max;
        }
        close();
        onCommit(n);
        return;
      }
      if (k === 'clr') { buf = ''; fresh = false; }
      else if (k === 'bk') { buf = fresh ? '' : buf.slice(0, -1); fresh = false; }
      else if (k === 'neg') {
        if (!allowNeg) { buf = String(min ?? 0); fresh = false; showNote('Min ' + (min ?? 0)); }
        else if (buf === '' || buf === '0' || (fresh && value === 0)) { buf = '-'; fresh = false; }
        else { buf = buf.startsWith('-') ? buf.slice(1) : ('-' + buf); fresh = false; }
        clampLive();
      } else if (k === '.') {
        if (isInt) return;
        if (fresh) { buf = '0.'; fresh = false; }
        else if (!buf.includes('.')) buf = (buf === '' || buf === '-') ? (buf + '0.') : (buf + '.');
      } else {
        if (fresh) { buf = (k === '00' ? '0' : k); fresh = false; }
        else if (buf === '0') buf = (k === '00' ? '0' : k);
        else if (buf === '-0') buf = '-' + (k === '00' ? '0' : k);
        else if (buf.length < 9) buf += k;
        clampLive();
      }
      renderDisp();
    };
  });
  renderDisp();
  _dpBackdrop.classList.add('open');
}

function createSmoothDial(el, cfg) {
  const p = cfg.clsPrefix || 'mv';
  const h = p === 'cv' ? 34 : 32;
  el.innerHTML =
    '<div class="' + p + '-dial-label">' + cfg.label + '</div>' +
    '<div class="' + p + '-dial-badge"></div>' +
    '<canvas class="' + p + '-ticks" style="width:100%;height:' + h + 'px;display:block"></canvas>' +
    '<div class="' + p + '-dial-line"></div>';
  const badge = el.querySelector('.' + p + '-dial-badge');
  const cvs = el.querySelector('.' + p + '-ticks');
  const ctx = cvs.getContext('2d');
  let lastV = NaN, lastW = 0;

  function draw(v) {
    const w = el.clientWidth || 260;
    if (Math.abs(v - lastV) < 1e-4 && w === lastW) return;
    lastV = v; lastW = w;
    badge.textContent = cfg.fmt ? cfg.fmt(v) : String(Math.round(v));

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (cvs.width !== pw || cvs.height !== ph) { cvs.width = pw; cvs.height = ph; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const half = w / 2 / cfg.ppu + 2;
    const step = cfg.step || 1;
    const lo = Math.floor((v - half) / step) * step;
    const hi = Math.ceil((v + half) / step) * step;
    const majorStep = cfg.major || 10;
    const midStep = cfg.mid || 0;

    ctx.font = '9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';

    for (let u = lo; u <= hi; u += step) {
      if (cfg.min !== undefined && u < cfg.min) continue;
      if (cfg.max !== undefined && u > cfg.max) continue;
      const x = w / 2 + (u - v) * cfg.ppu;
      const isMaj = u % majorStep === 0;
      const isMid = !isMaj && midStep && (u % midStep === 0);
      const th = isMaj ? 11 : (isMid ? 8 : 5);
      ctx.fillStyle = isMaj ? '#8c93a0' : (isMid ? '#59606d' : '#3e434d');
      ctx.fillRect(x - 0.5, h - th, 1, th);
      if (isMaj) {
        ctx.fillStyle = '#8c93a0';
        ctx.fillText(cfg.tick ? cfg.tick(u) : String(u), x, h - 13);
      }
    }
  }

  let drag = null, rafId = 0, glideId = 0, pendingV = null, pxVel = 0, curV = 0, lastOut = NaN;

  function normVal(v) {
    if (cfg.wrap) return ((v % 360) + 360) % 360;
    if (cfg.min !== undefined && cfg.max !== undefined) return clamp(v, cfg.min, cfg.max);
    return v;
  }

  function applyNow(v) {
    curV = normVal(v);
    let out = curV;
    if (cfg.useStepMode && typeof pmState !== 'undefined' && pmState.moveMode === 'step') {
      const snap = cfg.snap || 10;
      out = Math.round(out / snap) * snap;
      if (cfg.min !== undefined && cfg.max !== undefined) out = clamp(out, cfg.min, cfg.max);
    } else if (cfg.int) {
      out = Math.round(out);
    }
    draw(curV);
    if (out !== lastOut) {
      lastOut = out;
      cfg.set(out);
    }
  }

  function stopGlide(commit) {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    if (glideId) { cancelAnimationFrame(glideId); glideId = 0; }
    if (commit && window._dialDragging) {
      window._dialDragging = false;
      if (cfg.onEnd) cfg.onEnd();
      else {
        const sel = typeof getSelectedLayer === 'function' ? getSelectedLayer() : null;
        if (sel && app.autoKey && sel.keyframes && sel.keyframes.length > 0 && typeof renderTimeline === 'function') renderTimeline();
        if (typeof saveProjects === 'function') saveProjects();
      }
    }
  }

  function startGlide(prevT) {
    if (!el.isConnected) { glideId = 0; stopGlide(true); return; }
    const now = performance.now();
    const dt = Math.min(34, Math.max(4, now - prevT));
    pxVel *= Math.pow(0.945, dt / 16.7);
    const raw = curV - (pxVel * dt) / cfg.ppu;
    const next = normVal(raw);
    applyNow(next);
    if ((!cfg.wrap && next !== raw) || Math.abs(pxVel) < 0.015) {
      glideId = 0;
      stopGlide(true);
      return;
    }
    glideId = requestAnimationFrame(() => startGlide(now));
  }

  el.addEventListener('pointerdown', e => {
    stopGlide(false);
    if (cfg.onDown) cfg.onDown(e);
    window._dialDragging = true;
    curV = cfg.get();
    lastOut = cfg.int ? Math.round(curV) : curV;
    pxVel = 0;
    pendingV = null;
    drag = { x: e.clientX, v: curV, lastX: e.clientX, lastT: performance.now() };
    el.setPointerCapture(e.pointerId);
  });

  el.addEventListener('pointermove', e => {
    if (!drag) return;
    const now = performance.now();
    const dtms = Math.max(4, now - drag.lastT);
    const instVel = (e.clientX - drag.lastX) / dtms;
    pxVel = pxVel === 0 ? instVel : (pxVel * 0.45 + instVel * 0.55);
    drag.lastX = e.clientX;
    drag.lastT = now;
    pendingV = drag.v - (e.clientX - drag.x) / cfg.ppu;
    if (!rafId) {
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        if (pendingV !== null) {
          const v = pendingV;
          pendingV = null;
          applyNow(v);
        }
      });
    }
  });

  const onRelease = () => {
    if (!drag) return;
    const lastT = drag.lastT;
    drag = null;
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    if (pendingV !== null) { applyNow(pendingV); pendingV = null; }
    const isStep = cfg.useStepMode && typeof pmState !== 'undefined' && pmState.moveMode === 'step';
    if (!isStep && Math.abs(pxVel) > 0.08 && (performance.now() - lastT) < 120) {
      const t0 = performance.now();
      glideId = requestAnimationFrame(() => startGlide(t0));
    } else {
      stopGlide(true);
    }
  };
  el.addEventListener('pointerup', onRelease);
  el.addEventListener('pointercancel', onRelease);

  return { render: () => { if (!drag && !glideId) draw(cfg.get()); } };
}

function cvMakeDial(el, cfg) {
  return createSmoothDial(el, Object.assign({}, cfg, { clsPrefix: 'cv', mid: 5, onEnd: () => {} }));
}

function cvRefresh() {
  if (!cvPanel.classList.contains('open')) return;
  cvDials.forEach(d => d.render());
  const o = app.freeOrbit;
  const yd = ((o.yaw / DEG) % 360 + 360) % 360;
  const changed = Math.abs(yd - cvDefault.yaw / DEG) > 0.5 || Math.abs(o.pitch - cvDefault.pitch) > 0.01 || Math.abs(o.dist - cvDefault.dist) > 0.05;
  cvResetBtn.classList.toggle('show', changed);
}

function cvApply() { syncHierarchyAndTransforms(); cvRefresh(); }

cvDials.push(cvMakeDial(document.getElementById('cvDialH'), {
  label: 'Rotate horizontal', ppu: 3.6, major: 10, wrap: true,
  get: () => ((app.freeOrbit.yaw / DEG) % 360 + 360) % 360,
  set: d => { app.freeOrbit.yaw = d * DEG; cvApply(); },
  fmt: v => String(Math.round(v) % 360),
  tick: u => (((u % 360) + 360) % 360) + '°'
}));
cvDials.push(cvMakeDial(document.getElementById('cvDialV'), {
  label: 'Rotate vertical', ppu: 3.6, major: 10, min: -89, max: 89,
  get: () => app.freeOrbit.pitch / DEG,
  set: d => { app.freeOrbit.pitch = d * DEG; cvApply(); },
  fmt: v => Math.round(v) + '°',
  tick: u => u + '°'
}));
cvDials.push(cvMakeDial(document.getElementById('cvDialD'), {
  label: 'Distance', ppu: 3.6, major: 10, min: 50, max: 400,
  get: () => app.freeOrbit.dist / 6.25 * 100,
  set: p => { app.freeOrbit.dist = p / 100 * 6.25; cvApply(); },
  fmt: v => Math.round(v) + '%',
  tick: u => u + '%'
}));

function cvSyncUI() {
  const mode = cvMode();
  viewMenu.querySelectorAll('.vm-item').forEach(b => b.classList.toggle('active', b.dataset.view === mode));
  view3DBtn.classList.toggle('active', mode !== 'camera');
  const open = cvPanelOpen && mode === 'custom';
  cvPanel.classList.toggle('open', open);
  if (open) cvRefresh();
}

function setViewMode(mode) {
  if (cvMode() === 'custom') app.cvOrbit = Object.assign({}, app.freeOrbit);
  app.viewMode = mode;
  app.free3DMode = mode !== 'camera';
  cvPanelOpen = mode === 'custom';
  if (mode === 'custom') app.freeOrbit = Object.assign({}, app.cvOrbit);
  if (mode === 'top') app.freeOrbit = { yaw: 0, pitch: 89 * DEG, dist: app.freeOrbit.dist };
  if (mode === 'left') app.freeOrbit = { yaw: -Math.PI / 2, pitch: 0, dist: app.freeOrbit.dist };
  syncHierarchyAndTransforms();
  updateViewChip();
}

function updateViewChip() {
  const sel = getSelectedLayer();
  const mode = cvMode();
  if (mode !== 'camera') {
    const names = { custom: 'Custom View', top: 'Top', left: 'Left' };
    viewChip.innerHTML = '<strong>' + names[mode] + '</strong> · not the render';
  } else if (sel) {
    viewChip.innerHTML = '<strong>' + escapeHtml(sel.name) + '</strong> · ' + (sel.is3D ? '3D Mode' : '2D Mode');
  } else {
    viewChip.textContent = 'Camera View · ' + ((app.project && app.project.ratioLabel) || '16:9');
  }
  cvSyncUI();
}

view3DBtn.onclick = e => { e.stopPropagation(); viewMenu.classList.toggle('open'); cvSyncUI(); };
viewMenu.querySelectorAll('.vm-item').forEach(b => b.onclick = e => {
  e.stopPropagation();
  viewMenu.classList.remove('open');
  setViewMode(b.dataset.view);
});
document.addEventListener('click', e => { if (!viewMenu.contains(e.target)) viewMenu.classList.remove('open'); });
document.getElementById('cvClose').onclick = () => { cvPanelOpen = false; cvSyncUI(); };
cvResetBtn.onclick = () => { app.freeOrbit = Object.assign({}, cvDefault); cvApply(); };
