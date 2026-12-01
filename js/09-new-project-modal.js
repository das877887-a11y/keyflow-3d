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
        resolution: app.draft.resolution, fps: app.draft.fps, duration: 5, bg: document.getElementById('projBgInput').value || '#000000',
        nextLayerId: 1, layers: []
      };
      app.projects.unshift(p); saveProjects();
      newProjectModal.classList.remove('open');
      openProject(p.id);
    };

    /* ===== New Project background picker ===== */
    const projBgInput = document.getElementById('projBgInput');
    function syncProjBgChips() {
      document.querySelectorAll('[data-pbg]').forEach(b => b.classList.toggle('active', b.dataset.pbg.toLowerCase() === projBgInput.value.toLowerCase()));
    }
    document.querySelectorAll('[data-pbg]').forEach(b => b.onclick = () => { projBgInput.value = b.dataset.pbg; syncProjBgChips(); });
    projBgInput.addEventListener('input', syncProjBgChips);
    document.getElementById('openNewProjBtn').addEventListener('click', () => { projBgInput.value = '#000000'; syncProjBgChips(); });
    syncProjBgChips();
