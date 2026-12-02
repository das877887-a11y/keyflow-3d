    /* =====================================================
       9. NEW PROJECT MODAL
    ===================================================== */
    const newProjectModal = document.getElementById('newProjectModal');
    const projNameInput = document.getElementById('projNameInput');
    const tabCanvas = document.getElementById('tabCanvas');
    const tabQuality = document.getElementById('tabQuality');
    const customRatioBtn = document.getElementById('customRatioBtn');
    const customW = document.getElementById('customW');
    const customH = document.getElementById('customH');
    const fpsRuler = document.getElementById('fpsRuler');
    const fpsBadge = document.getElementById('fpsBadge');
    const fpsIndicator = document.getElementById('fpsIndicator');
    const fpsTicks = document.getElementById('fpsTicks');

    for (let f = 5; f <= 60; f++) {
      const tick = document.createElement('div');
      const isMajor = f % 10 === 0;
      tick.className = 'fps-tick ' + (isMajor ? 'major' : 'minor');
      if (isMajor) tick.innerHTML = `<span>${f} FPS</span>`;
      fpsTicks.appendChild(tick);
    }

    function computeResolutionDims(wRatio, hRatio, resKey) {
      const base = RES_BASE[resKey] || 1080;
      const r = Math.max(0.1, wRatio / Math.max(0.1, hRatio));
      let w = r >= 1 ? Math.round(base * r) : base;
      let h = r >= 1 ? base : Math.round(base / r);
      return { w: Math.round(w / 2) * 2, h: Math.round(h / 2) * 2 };
    }

    function updateNewProjectSummary() {
      const d = app.draft;
      const { w, h } = computeResolutionDims(d.ratioW, d.ratioH, d.resolution);
      document.getElementById('summaryDims').textContent = `${w} × ${h}`;
      document.getElementById('summarySpec').textContent = `${d.resolution} · ${d.fps} FPS`;
      const pct = clamp(((d.fps - 5) / 55) * 100, 8, 92);
      fpsBadge.style.left = pct + '%';
      fpsBadge.textContent = `${d.fps} FPS`;
      fpsIndicator.style.left = `calc(12px + (100% - 24px) * ${(d.fps - 5) / 55})`;
      document.querySelectorAll('#fpsQuickSeg .seg-btn').forEach(b => b.classList.toggle('active', Number(b.dataset.fps) === d.fps));
    }

    document.getElementById('openNewProjBtn').onclick = () => {
      projNameInput.value = `Project ${app.projects.length + 1}`;
      updateNewProjectSummary();
      newProjectModal.classList.add('open');
    };
    document.getElementById('cancelNewProjBtn').onclick = () => newProjectModal.classList.remove('open');
    newProjectModal.onclick = e => { if (e.target === newProjectModal) newProjectModal.classList.remove('open'); };

    document.querySelectorAll('#newProjTabs .seg-btn').forEach(btn => {
      btn.onclick = () => {
        const isC = btn.dataset.tab === 'canvas';
        tabCanvas.style.display = isC ? 'block' : 'none';
        tabQuality.style.display = isC ? 'none' : 'block';
        document.querySelectorAll('#newProjTabs .seg-btn').forEach(b => b.classList.toggle('active', b === btn));
      };
    });

    document.querySelectorAll('#ratioGrid .ratio-tile').forEach(tile => {
      tile.onclick = () => {
        const [rw, rh] = RATIO_PRESETS[tile.dataset.ratio];
        app.draft.ratioLabel = tile.dataset.ratio; app.draft.ratioW = rw; app.draft.ratioH = rh; app.draft.isCustom = false;
        document.querySelectorAll('#ratioGrid .ratio-tile').forEach(t => t.classList.toggle('active', t === tile));
        customRatioBtn.classList.remove('active');
        updateNewProjectSummary();
      };
    });

    function activateCustomRatio() {
      const rw = Math.max(1, parseInt(customW.value, 10) || 16);
      const rh = Math.max(1, parseInt(customH.value, 10) || 10);
      app.draft.isCustom = true; app.draft.ratioW = rw; app.draft.ratioH = rh; app.draft.ratioLabel = `${rw}:${rh}`;
      document.querySelectorAll('#ratioGrid .ratio-tile').forEach(t => t.classList.remove('active'));
      customRatioBtn.classList.add('active');
      updateNewProjectSummary();
    }
    customRatioBtn.onclick = activateCustomRatio;
    customW.addEventListener('input', activateCustomRatio);
    customH.addEventListener('input', activateCustomRatio);

    document.querySelectorAll('#resSeg .seg-btn').forEach(btn => {
      btn.onclick = () => {
        app.draft.resolution = btn.dataset.res;
        document.querySelectorAll('#resSeg .seg-btn').forEach(b => b.classList.toggle('active', b === btn));
        updateNewProjectSummary();
      };
    });

    document.querySelectorAll('#fpsQuickSeg .seg-btn').forEach(btn => {
      btn.onclick = () => { app.draft.fps = Number(btn.dataset.fps); updateNewProjectSummary(); };
    });

    let draggingFps = false;
    function setFpsFromClientX(clientX) {
      const rect = fpsRuler.getBoundingClientRect();
      app.draft.fps = Math.round(5 + clamp((clientX - rect.left - 12) / Math.max(1, rect.width - 24), 0, 1) * 55);
      updateNewProjectSummary();
    }
    fpsRuler.addEventListener('pointerdown', e => { draggingFps = true; fpsRuler.setPointerCapture(e.pointerId); setFpsFromClientX(e.clientX); });
    fpsRuler.addEventListener('pointermove', e => { if (draggingFps) setFpsFromClientX(e.clientX); });
    fpsRuler.addEventListener('pointerup', () => draggingFps = false);
    fpsRuler.addEventListener('pointercancel', () => draggingFps = false);

    document.getElementById('createProjectBtn').onclick = () => {
      const p = {
        id: 'proj-' + Date.now(),
        name: projNameInput.value.trim() || `Project ${app.projects.length + 1}`,
        ratioLabel: app.draft.ratioLabel, ratioW: app.draft.ratioW, ratioH: app.draft.ratioH,
        resolution: app.draft.resolution, fps: app.draft.fps, duration: 0, bg: document.getElementById('projBgInput').value || '#000000',
        nextLayerId: 1, layers: []
      };
      app.projects.unshift(p); saveProjects();
      newProjectModal.classList.remove('open');
      openProject(p.id);
    };

    /* ===== New Project background color wheel ===== */
    const projBgInput = document.getElementById('projBgInput');
    const projBgWheelBtn = document.getElementById('projBgWheelBtn');
    const projBgWheelBox = document.getElementById('projBgWheelBox');
    const projBgWheel = document.getElementById('projBgWheel');
    const projBgWheelDim = document.getElementById('projBgWheelDim');
    const projBgWheelThumb = document.getElementById('projBgWheelThumb');
    const projBgSwatch = document.getElementById('projBgSwatch');
    const projBgHex = document.getElementById('projBgHex');
    const projBgVal = document.getElementById('projBgVal');
    const projBgValTxt = document.getElementById('projBgValTxt');
    const pbgHsv = { h: 0, s: 0, v: 0 };

    function syncProjBgChips() {
      const hex = (projBgInput.value || '#000000').toUpperCase();
      let matched = false;
      document.querySelectorAll('[data-pbg]').forEach(b => {
        const hit = b.dataset.pbg.toUpperCase() === hex;
        if (hit) matched = true;
        b.classList.toggle('active', hit);
      });
      projBgWheelBtn.classList.toggle('active', !matched || projBgWheelBox.classList.contains('open'));
      projBgSwatch.style.background = hex;
      if (document.activeElement !== projBgHex) projBgHex.value = hex;
    }

    function syncProjBgWheel(fromHex = true) {
      if (typeof hexToHsv !== 'function' || typeof hsvToHex !== 'function') return;
      if (fromHex) Object.assign(pbgHsv, hexToHsv(projBgInput.value || '#000000'));
      const rad = (pbgHsv.h - 90) * Math.PI / 180;
      projBgWheelThumb.style.left = (50 + Math.cos(rad) * pbgHsv.s * 50) + '%';
      projBgWheelThumb.style.top = (50 + Math.sin(rad) * pbgHsv.s * 50) + '%';
      projBgWheelDim.style.opacity = '0';
      projBgWheelThumb.style.background = projBgInput.value;
      projBgWheelBox.style.setProperty('--pc', projBgInput.value);
      projBgVal.value = Math.round(pbgHsv.v * 100);
      projBgValTxt.textContent = Math.round(pbgHsv.v * 100) + '%';
      projBgVal.style.background = `linear-gradient(to right, #000000, ${hsvToHex(pbgHsv.h, pbgHsv.s, 1)})`;
      syncProjBgChips();
    }

    function setProjBgFromWheel(clientX, clientY) {
      if (typeof hsvToHex !== 'function') return;
      const r = projBgWheel.getBoundingClientRect();
      const dx = clientX - (r.left + r.width / 2);
      const dy = clientY - (r.top + r.height / 2);
      const radius = Math.max(1, r.width / 2);
      pbgHsv.h = (Math.atan2(dy, dx) * 180 / Math.PI + 450) % 360;
      pbgHsv.s = Math.min(1, Math.hypot(dx, dy) / radius);
      if (pbgHsv.v < 0.02) pbgHsv.v = 1;
      projBgInput.value = hsvToHex(pbgHsv.h, pbgHsv.s, pbgHsv.v);
      syncProjBgWheel(false);
    }

    let draggingPbgWheel = false;
    projBgWheel.addEventListener('pointerdown', e => {
      draggingPbgWheel = true;
      projBgWheel.setPointerCapture(e.pointerId);
      setProjBgFromWheel(e.clientX, e.clientY);
    });
    projBgWheel.addEventListener('pointermove', e => { if (draggingPbgWheel) setProjBgFromWheel(e.clientX, e.clientY); });
    projBgWheel.addEventListener('pointerup', () => { draggingPbgWheel = false; });
    projBgWheel.addEventListener('pointercancel', () => { draggingPbgWheel = false; });

    projBgVal.addEventListener('input', () => {
      if (typeof hsvToHex !== 'function') return;
      pbgHsv.v = parseInt(projBgVal.value, 10) / 100;
      projBgInput.value = hsvToHex(pbgHsv.h, pbgHsv.s, pbgHsv.v);
      syncProjBgWheel(false);
    });

    projBgHex.addEventListener('input', () => {
      const val = projBgHex.value.trim();
      if (/^#[0-9a-fA-F]{6}$/.test(val)) {
        projBgInput.value = val.toUpperCase();
        syncProjBgWheel(true);
      }
    });

    projBgWheelBtn.onclick = () => {
      projBgWheelBox.classList.toggle('open');
      syncProjBgWheel(true);
      if (projBgWheelBox.classList.contains('open')) projBgWheelBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };

    document.querySelectorAll('[data-pbg]').forEach(b => b.onclick = () => {
      projBgInput.value = b.dataset.pbg;
      syncProjBgWheel(true);
    });
    document.getElementById('openNewProjBtn').addEventListener('click', () => {
      projBgInput.value = '#000000';
      projBgWheelBox.classList.remove('open');
      syncProjBgChips();
    });
    syncProjBgChips();
