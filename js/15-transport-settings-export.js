    /* =====================================================
       15. TRANSPORT, SETTINGS & EXPORT
    ===================================================== */
    const playPauseBtn = document.getElementById('playPauseBtn');
    const playIcon = document.getElementById('playIcon');

    function updatePlayBtnUI() {
      playPauseBtn.classList.toggle('playing', app.playing);
      playIcon.innerHTML = app.playing
        ? '<rect x="6" y="5" width="4" height="14"/><rect x="14" y="5" width="4" height="14"/>'
        : '<polygon points="7,4 20,12 7,20"/>';
    }

    let playHoldFired = false, playHoldTimer = 0;
    function updateLoopUI() { playPauseBtn.classList.toggle('looping', Boolean(app.loop)); }
    playPauseBtn.addEventListener('pointerdown', () => {
      playHoldFired = false;
      clearTimeout(playHoldTimer);
      playHoldTimer = setTimeout(() => {
        playHoldFired = true;
        if (window.kfPR && kfPR.openMenu()) return;
        app.loop = !app.loop;
        updateLoopUI();
        if (navigator.vibrate) navigator.vibrate(18);
        showToast(app.loop ? 'Loop ON - hold Play again to turn off' : 'Loop OFF');
        if (app.loop && app.project && !app.playing && app.project.duration > 0) {
          if (app.time >= app.project.duration - 0.03) app.time = 0;
          app.playing = true; app.lastTick = performance.now(); updatePlayBtnUI();
          if (typeof primeActiveMediaPlayback === 'function') primeActiveMediaPlayback();
          if (typeof guidesState !== 'undefined' && guidesState.quality === 'auto' && typeof applyPreviewQuality === 'function') applyPreviewQuality(false);
        }
      }, 500);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => playPauseBtn.addEventListener(t, () => clearTimeout(playHoldTimer)));
    playPauseBtn.addEventListener('contextmenu', e => e.preventDefault());

    playPauseBtn.onclick = () => {
      if (playHoldFired) { playHoldFired = false; return; }
      if (window.kfPR && kfPR.onPlayTap && kfPR.onPlayTap()) return;
      if (!app.playing && (!app.project || !(app.project.duration > 0))) { showToast('Add a layer first'); return; }
      app.playing = !app.playing;
      if (app.playing && app.project && app.time >= app.project.duration - 0.03) app.time = 0;
      if (!app.playing) stopAllMediaPlayback();
      else if (typeof primeActiveMediaPlayback === 'function') primeActiveMediaPlayback();
      if (typeof guidesState !== 'undefined' && guidesState.quality === 'auto' && typeof applyPreviewQuality === 'function') applyPreviewQuality(false);
      app.lastTick = performance.now();
      updatePlayBtnUI();
    };

    document.getElementById('gridBtn').onclick = e => {
      app.showGrid = !app.showGrid;
      e.currentTarget.classList.toggle('active', app.showGrid);
      syncHierarchyAndTransforms();
    };

    document.getElementById('fullToggleBtn').onclick = e => {
      app.fullViewport = !app.fullViewport;
      e.currentTarget.classList.toggle('active', app.fullViewport);
      e.currentTarget.textContent = app.fullViewport ? 'Fit' : 'Full';
      viewportStage.style.flex = app.fullViewport ? '2.2' : '1.08';
      requestAnimationFrame(resizeViewport);
    };

    function toggleKeyframeAtPlayhead(props, label) {
      const sel = getSelectedLayer();
      if (!sel || sel.type === 'audio') return;
      const pList = Array.isArray(props) && props.length ? props : null;
      const pre = typeof label === 'string' && label ? label + ' k' : 'K';
      pushHistory();
      const idx = findKfIndex(sel, app.time, pList);
      if (idx >= 0 && (!pList || kfHasProps(sel.keyframes[idx], pList))) {
        const kf = sel.keyframes[idx];
        if (pList && Array.isArray(kf.keys)) {
          kf.keys = kf.keys.filter(k => !pList.includes(k));
          if (!kf.keys.length) sel.keyframes.splice(idx, 1);
        } else {
          sel.keyframes.splice(idx, 1);
        }
        showToast(pre + 'eyframe removed');
      } else {
        upsertKeyframe(sel, app.time, pList);
        showToast(pre + 'eyframe added');
      }
      saveProjects(); renderTimeline();
    }
    if (keyframeBtn) keyframeBtn.onclick = toggleKeyframeAtPlayhead;

    function getAllSelectedKfTimes(sel) {
      if (!sel) return [];
      const pFilter = typeof getActiveParamFilter === 'function' ? getActiveParamFilter(sel) : null;
      const times = (sel.keyframes || [])
        .filter(k => !pFilter || typeof kfHasProps !== 'function' || kfHasProps(k, pFilter))
        .map(k => k.time);
      (sel.animators || []).forEach(a => {
        if (!a) return;
        if (Array.isArray(a.strengthKfs)) a.strengthKfs.forEach(k => times.push(k.time));
        if (a.propKfs && typeof a.propKfs === 'object') {
          Object.values(a.propKfs).forEach(arr => {
            if (Array.isArray(arr)) arr.forEach(k => times.push(k.time));
          });
        }
      });
      if (Array.isArray(sel.maskKfs)) sel.maskKfs.forEach(k => times.push(k.time));
      (sel.masks || []).forEach(m => { if (m && Array.isArray(m.kf)) m.kf.forEach(k => times.push(k.time)); });
      return times;
    }

    document.getElementById('prevKeyBtn').onclick = () => {
      if (!app.project) return;
      app.playing = false; stopAllMediaPlayback(); updatePlayBtnUI();
      const sel = getSelectedLayer();
      const selKfs = getAllSelectedKfTimes(sel);
      const markers = (app.project.markers || []).map(m => m.time);
      const pool = selKfs.length ? selKfs : markers;
      const times = pool.filter(t => t < app.time - 0.025);
      app.time = times.length ? Math.max(...times) : 0;
      evaluateAll(); updateTimeReadoutAndClips(); syncDrawerSliders();
    };

    document.getElementById('nextKeyBtn').onclick = () => {
      if (!app.project) return;
      app.playing = false; stopAllMediaPlayback(); updatePlayBtnUI();
      const sel = getSelectedLayer();
      const dur = app.project.duration || 0;
      const selKfs = getAllSelectedKfTimes(sel);
      const markers = (app.project.markers || []).map(m => m.time);
      const pool = selKfs.length ? selKfs : markers;
      const times = pool.filter(t => t > app.time + 0.025);
      app.time = times.length ? Math.min(...times) : dur;
      evaluateAll(); updateTimeReadoutAndClips(); syncDrawerSliders();
    };

    document.getElementById('layersToggleBtn').onclick = () => {
      if (!app.project || !app.project.layers.length) { showToast('No layers yet'); return; }
      openSheetModal('Scene Layers', app.project.layers.map(l => ({
        label: l.name,
        sub: l.type.toUpperCase() + (l.is3D ? ' · 3D' : ''),
        fn: () => { app.selectedId = l.id; renderEditor(); syncHierarchyAndTransforms(); }
      })));
    };

    document.getElementById('undoBtn').onclick = undo;
    document.getElementById('redoBtn').onclick = redo;

    document.getElementById('toggle3DViewBtn').onclick = e => {
      app.free3DMode = !app.free3DMode;
      e.currentTarget.classList.toggle('active', app.free3DMode);
      syncHierarchyAndTransforms(); updateViewChip();
    };

    document.getElementById('edSettingsBtn').onclick = () => {
      if (!app.project) return;
      refreshProjectSettings();
      psModal.classList.add('open');
    };

    /* ===== PROJECT SETTINGS WINDOW ===== */
    const psModal = document.getElementById('projectSettingsModal');
    const psFpsRuler = document.getElementById('psFpsRuler');
    const psFpsBadge = document.getElementById('psFpsBadge');
    const psFpsIndicator = document.getElementById('psFpsIndicator');
    const psShutRuler = document.getElementById('psShutRuler');
    const psShutBadge = document.getElementById('psShutBadge');
    const psShutIndicator = document.getElementById('psShutIndicator');

    (function buildPsTicks() {
      const ft = document.getElementById('psFpsTicks');
      for (let f = 5; f <= 60; f++) {
        const tick = document.createElement('div');
        const major = f % 10 === 0;
        tick.className = 'fps-tick ' + (major ? 'major' : 'minor');
        if (major) tick.innerHTML = '<span>' + f + ' FPS</span>';
        ft.appendChild(tick);
      }
      const st = document.getElementById('psShutTicks');
      for (let a = 0; a <= 36; a++) {
        const tick = document.createElement('div');
        const major = a % 9 === 0;
        tick.className = 'fps-tick ' + (major ? 'major' : 'minor');
        if (major) tick.innerHTML = '<span>' + (a * 10) + '°</span>';
        st.appendChild(tick);
      }
    })();

    function refreshProjectSettings() {
      const p = app.project;
      if (!p) return;
      const dims = computeResolutionDims(p.ratioW || 16, p.ratioH || 9, p.resolution || '1080p');
      document.getElementById('psProjName').textContent = p.name;
      document.getElementById('psSize').textContent = dims.w + ' × ' + dims.h;
      document.getElementById('psAspect').textContent = p.ratioLabel || '16:9';
      psModal.querySelectorAll('[data-ps-ratio]').forEach(b => b.classList.toggle('active', b.dataset.psRatio === p.ratioLabel));
      psModal.querySelectorAll('[data-ps-res]').forEach(b => b.classList.toggle('active', b.dataset.psRes === (p.resolution || '1080p')));
      const fps = p.fps || 30;
      psModal.querySelectorAll('[data-ps-fps]').forEach(b => b.classList.toggle('active', Number(b.dataset.psFps) === fps));
      psFpsBadge.textContent = fps + ' FPS';
      psFpsBadge.style.left = clamp(((fps - 5) / 55) * 100, 8, 92) + '%';
      psFpsIndicator.style.left = 'calc(12px + (100% - 24px) * ' + ((fps - 5) / 55) + ')';
      const dur = p.duration || 0;
      psModal.querySelectorAll('[data-ps-dur]').forEach(b => b.classList.toggle('active', Number(b.dataset.psDur) === dur));
      const sh = p.shutterAngle ?? 180;
      document.getElementById('psShutValue').textContent = sh + '°';
      psShutBadge.textContent = sh + '°';
      psShutBadge.style.left = clamp((sh / 360) * 100, 8, 92) + '%';
      psShutIndicator.style.left = 'calc(12px + (100% - 24px) * ' + (sh / 360) + ')';
      psModal.querySelectorAll('[data-ps-shut]').forEach(b => b.classList.toggle('active', Number(b.dataset.psShut) === sh));
      document.getElementById('psBgInput').value = p.bg || '#000000';
    }

    function psApply() {
      const p = app.project;
      if (!p) return;
      edTimeTotal.textContent = formatTimecode(p.duration || 0, p.fps || 30);
      updateTimeReadoutAndClips();
      updateViewChip();
      resizeViewport();
      syncHierarchyAndTransforms();
      saveProjects();
      refreshProjectSettings();
    }

    psModal.querySelectorAll('[data-ps-ratio]').forEach(b => b.onclick = () => {
      const r = RATIO_PRESETS[b.dataset.psRatio];
      app.project.ratioLabel = b.dataset.psRatio;
      app.project.ratioW = r[0];
      app.project.ratioH = r[1];
      psApply();
    });
    psModal.querySelectorAll('[data-ps-res]').forEach(b => b.onclick = () => { app.project.resolution = b.dataset.psRes; psApply(); });
    psModal.querySelectorAll('[data-ps-fps]').forEach(b => b.onclick = () => { app.project.fps = Number(b.dataset.psFps); psApply(); });
    psModal.querySelectorAll('[data-ps-dur]').forEach(b => b.onclick = () => { setDuration(Number(b.dataset.psDur)); refreshProjectSettings(); });
    psModal.querySelectorAll('[data-ps-shut]').forEach(b => b.onclick = () => { app.project.shutterAngle = Number(b.dataset.psShut); psApply(); });
    document.getElementById('psBgInput').addEventListener('input', e => { app.project.bg = e.target.value; psApply(); });

    function psBindRuler(ruler, onFrac) {
      let dragging = false;
      const pick = x => {
        const r = ruler.getBoundingClientRect();
        onFrac(clamp((x - r.left - 12) / Math.max(1, r.width - 24), 0, 1));
      };
      ruler.addEventListener('pointerdown', e => { dragging = true; ruler.setPointerCapture(e.pointerId); pick(e.clientX); });
      ruler.addEventListener('pointermove', e => { if (dragging) pick(e.clientX); });
      ruler.addEventListener('pointerup', () => { dragging = false; });
      ruler.addEventListener('pointercancel', () => { dragging = false; });
    }
    psBindRuler(psFpsRuler, f => { app.project.fps = Math.round(5 + f * 55); psApply(); });
    psBindRuler(psShutRuler, f => { app.project.shutterAngle = Math.round(f * 36) * 10; psApply(); });

    document.getElementById('psCloseBtn').onclick = () => psModal.classList.remove('open');
    psModal.onclick = e => { if (e.target === psModal) psModal.classList.remove('open'); };

    function setDuration(sec) {
      app.project.duration = sec;
      edTimeTotal.textContent = formatTimecode(sec, app.project.fps || 30);
      if (app.time > sec) app.time = sec;
      saveProjects(); renderRuler(); renderTimeline();
    }
    function setBg(hex) { app.project.bg = hex; syncHierarchyAndTransforms(); saveProjects(); }

    document.getElementById('exportBtn').onclick = () => {
      if (!app.project) return;
      openSheetModal('Export Project', [
        { label: 'Export Video (.webm)', sub: 'Records full timeline', fn: recordVideoExport },
        { label: 'Save Project File (.json)', sub: 'Re-import on Workbench', fn: () => downloadProjectJson(app.project) }
      ]);
    };

    function recordVideoExport() {
      if (typeof MediaRecorder === 'undefined' || !renderer.domElement.captureStream) {
        showToast('Video export unsupported in this WebView — open in Chrome');
        return;
      }
      if (!app.project || !(app.project.duration > 0)) { showToast('Add a layer before exporting'); return; }
      const prevGrid = app.showGrid, prevFree = app.free3DMode, prevSel = app.selectedId;
      if (typeof applyPreviewQuality === 'function') applyPreviewQuality(true);
      app.showGrid = false; app.free3DMode = false; app.selectedId = null;
      app.loop = false; updateLoopUI();
      app.time = 0; app.playing = true; app.lastTick = performance.now();
      renderEditor(); syncHierarchyAndTransforms(); updatePlayBtnUI();

      const stream = renderer.domElement.captureStream(app.project.fps || 30);
      const chunks = [];
      let rec;
      try { rec = new MediaRecorder(stream, { mimeType: 'video/webm' }); } catch { rec = new MediaRecorder(stream); }
      rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      rec.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        app.playing = false; stopAllMediaPlayback();
        app.showGrid = prevGrid; app.free3DMode = prevFree; app.selectedId = prevSel;
        if (typeof applyPreviewQuality === 'function') applyPreviewQuality(false);
        renderEditor(); syncHierarchyAndTransforms(); updatePlayBtnUI();
        const blob = new Blob(chunks, { type: 'video/webm' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `${app.project.name.replace(/\s+/g, '_')}.webm`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        showToast('Video exported!');
      };
      rec.start();
      showToast(`Recording ${app.project.duration}s...`);
      setTimeout(() => { if (rec.state === 'recording') rec.stop(); }, app.project.duration * 1000);
    }

    function isAppFullscreen() {
      return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    }

    function syncFullscreenUI() {
      const on = isAppFullscreen();
      const svg = on
        ? '<svg width="18" height="18" viewBox="0 0 24 24"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>'
        : '<svg width="18" height="18" viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
      document.querySelectorAll('[data-fs-btn]').forEach(btn => {
        btn.classList.toggle('active', on);
        btn.innerHTML = svg;
      });
      requestAnimationFrame(() => {
        if (typeof resizeViewport === 'function') resizeViewport();
        if (typeof s3dResize === 'function') s3dResize();
      });
    }

    function toggleAppFullscreen() {
      const el = document.documentElement;
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (!req) { showToast('Fullscreen not supported here'); return; }
      try {
        const p = isAppFullscreen() ? (exit && exit.call(document)) : req.call(el);
        if (p && typeof p.catch === 'function') p.catch(() => showToast('Tap again for fullscreen'));
      } catch {
        showToast('Fullscreen unavailable');
      }
    }

    document.querySelectorAll('[data-fs-btn]').forEach(btn => { btn.onclick = toggleAppFullscreen; });
    document.addEventListener('fullscreenchange', syncFullscreenUI);
    document.addEventListener('webkitfullscreenchange', syncFullscreenUI);
    function setAppH() {
      document.documentElement.style.setProperty('--app-h', window.innerHeight + 'px');
      if (typeof resizeViewport === 'function') resizeViewport();
    }
    function setAppHSoon() { [0, 150, 400, 800].forEach(t => setTimeout(setAppH, t)); }
    setAppH();
    window.addEventListener('resize', setAppH);
    window.addEventListener('orientationchange', setAppHSoon);
    document.addEventListener('fullscreenchange', setAppHSoon);
    document.addEventListener('webkitfullscreenchange', setAppHSoon);
