    /* =====================================================
       10. EDITOR UI, RULER, FILMSTRIP TIMELINE & TRIM/SPLIT
    ===================================================== */
    const edHeaderProject = document.getElementById('edHeaderProject');
    const edHeaderLayer = document.getElementById('edHeaderLayer');
    const edSelectedLayerName = document.getElementById('edSelectedLayerName');
    const topMake3DBtn = document.getElementById('topMake3DBtn');
    const topAutoKeySwitch = document.getElementById('topAutoKeySwitch');
    const edProjectName = document.getElementById('edProjectName');
    const edTimeNow = document.getElementById('edTimeNow');
    const edTimeTotal = document.getElementById('edTimeTotal');
    const playheadPill = document.getElementById('playheadPill');
    const rulerCanvas = document.getElementById('rulerCanvas');
    const tracksScroll = document.getElementById('tracksScroll');
    const timelineEmpty = document.getElementById('timelineEmpty');
    const quickTrimBar = document.getElementById('quickTrimBar');
    const inspectorDrawer = document.getElementById('inspectorDrawer');
    const bottomDock = document.getElementById('bottomDock');
    const dockBackBtn = document.getElementById('dockBackBtn');
    const viewChip = document.getElementById('viewChip');
    const keyframeBtn = document.getElementById('keyframeBtn');

    function openProject(id) {
      const p = app.projects.find(x => x.id === id);
      if (!p) return;
      app.project = p;
      app.time = 0; app.playing = false; app.selectedId = null; app.activeTool = null; app.free3DMode = false;
      app.undoStack = []; app.redoStack = [];

      edProjectName.textContent = p.name;
      edTimeTotal.textContent = formatTimecode(p.duration || 5, p.fps || 30);
      document.getElementById('toggle3DViewBtn').classList.remove('active');

      rebuildEntireScene();
      evaluateAll();
      homeScreen.classList.remove('active');
      editorScreen.classList.add('active');
      updatePlayBtnUI(); updateUndoRedoUI(); renderEditor();
      requestAnimationFrame(resizeViewport);
    }

    function backToWorkbench() {
      app.playing = false;
      stopAllMediaPlayback();
      saveProjects();
      editorScreen.classList.remove('active');
      homeScreen.classList.add('active');
      renderHome();
    }
    document.getElementById('backWorkbenchBtn').onclick = backToWorkbench;

    function getSelectedLayer() {
      if (!app.project || !app.selectedId) return null;
      return app.project.layers.find(l => l.id === app.selectedId) || null;
    }

    function renderEditor() {
      const sel = getSelectedLayer();
      const multiList = (typeof lmMenuState !== 'undefined' && lmMenuState.multiSelect) ? lmGetSelectedLayers() : [];
      const isMulti = multiList.length > 0;
      const activeLayer = sel || multiList[0] || null;
      editorScreen.classList.toggle('multi-mode', multiList.length > 1);
      edHeaderProject.style.display = activeLayer ? 'none' : 'flex';
      edHeaderLayer.style.display = activeLayer ? 'flex' : 'none';
      quickTrimBar.classList.toggle('visible', Boolean(activeLayer && !app.activeTool));

      if (activeLayer) {
        edSelectedLayerName.textContent = multiList.length > 1 ? `${multiList.length} layers selected` : activeLayer.name;
        topMake3DBtn.classList.toggle('active', Boolean(activeLayer.is3D));
        topAutoKeySwitch.classList.toggle('on', app.autoKey);
        const pb = document.getElementById('topParentBtn');
        if (pb) pb.classList.toggle('active', Boolean(activeLayer.parentId));
      } else {
        if (typeof closeParentMenu === 'function') closeParentMenu();
      }

      renderRuler();
      renderTimeline();
      renderInspectorDrawer();
      renderBottomDock();
      updateViewChip();
      updateBoundingBoxOverlay();
      requestAnimationFrame(resizeViewport);
    }

    function updateViewChip() {
      const sel = getSelectedLayer();
      if (app.free3DMode) viewChip.innerHTML = `<strong>3D Orbit View</strong> · Drag to inspect`;
      else if (sel) viewChip.innerHTML = `<strong>${escapeHtml(sel.name)}</strong> · ${sel.is3D ? '3D Mode' : '2D Mode'}`;
      else viewChip.textContent = `Camera View · ${app.project?.ratioLabel || '16:9'}`;
    }

    function renderRuler() {
      if (!app.project) return;
      const dur = Math.max(5, app.project.duration || 5);
      rulerCanvas.style.width = (dur * PX_PER_SEC + 60) + 'px';
      rulerCanvas.innerHTML = '';
      const subs = PX_PER_SEC >= 140 ? 8 : (PX_PER_SEC >= 45 ? 4 : 2);
      const lblStep = PX_PER_SEC < 34 ? 2 : 1;
      for (let t = 0; t <= Math.ceil(dur * subs); t++) {
        const isSec = t % subs === 0;
        const sec = t / subs;
        const m = document.createElement('div');
        m.className = 'ruler-mark ' + (isSec ? 'sec' : 'sub');
        m.style.left = (sec * PX_PER_SEC) + 'px';
        if (isSec && sec % lblStep === 0) m.innerHTML = `<span>${sec}</span>`;
        rulerCanvas.appendChild(m);
      }
      if (typeof renderRulerMarkers === 'function') renderRulerMarkers();
    }

    function applyTimelineZoom() {
      if (!app.project) return;
      renderRuler();
      tracksScroll.querySelectorAll('.track-clip').forEach(el => {
        const l = app.project.layers.find(x => x.id === el.dataset.layerId);
        if (!l) return;
        const s = l.start || 0;
        const len = Math.max(0.25, (l.end ?? (app.project.duration || 5)) - s);
        el.dataset.startPx = Math.round(s * PX_PER_SEC);
        el.style.width = Math.round(len * PX_PER_SEC) + 'px';
      });
      updateTimeReadoutAndClips();
    }

    function updateTimeReadoutAndClips() {
      if (!app.project) return;
      const tc = formatTimecode(app.time, app.project.fps || 30);
      edTimeNow.textContent = tc;
      playheadPill.textContent = tc;

      const shiftX = -app.time * PX_PER_SEC;
      rulerCanvas.style.transform = `translate3d(${shiftX}px, 0, 0)`;
      tracksScroll.querySelectorAll('.track-clip').forEach(el => {
        const startPx = parseFloat(el.dataset.startPx || '0');
        el.style.transform = `translate3d(${shiftX + startPx}px, 0, 0)`;
      });

      const sel = getSelectedLayer();
      if (keyframeBtn) {
        keyframeBtn.disabled = !sel || sel.type === 'audio';
        const onKf = sel && findKfIndex(sel, app.time) >= 0;
        keyframeBtn.classList.toggle('active', Boolean(onKf));
        keyframeBtn.classList.toggle('kf-remove', Boolean(onKf));
        keyframeBtn.classList.toggle('kf-add', Boolean(sel && !keyframeBtn.disabled && !onKf));
      }
      if (typeof syncMarkerBtnUI === 'function') syncMarkerBtnUI();
      if (typeof mvSyncKfBtn === 'function') mvSyncKfBtn();
      if (typeof txSyncKfBtn === 'function') txSyncKfBtn();
      if (typeof vcSyncKfBtn === 'function') vcSyncKfBtn();
      if (typeof cmSyncKfBtn === 'function') cmSyncKfBtn();
      if (typeof slSyncKfBtn === 'function') slSyncKfBtn();
      if (typeof ltSyncKfBtn === 'function') ltSyncKfBtn();
      if (typeof sc3dSyncKfBtn === 'function') sc3dSyncKfBtn();
      if (typeof blSyncKfBtn === 'function') blSyncKfBtn();
      if (typeof refreshGraphEditor === 'function') refreshGraphEditor();
    }

    function buildWaveHtml(seed, widthPx) {
      const bars = Math.max(10, Math.min(85, Math.floor(widthPx / 5)));
      let html = '';
      for (let i = 0; i < bars; i++) {
        const h = 25 + Math.abs(Math.sin(i * 0.7 + (seed || 1)) * Math.cos(i * 0.35)) * 70;
        html += `<i style="height:${Math.round(h)}%"></i>`;
      }
      return html;
    }

    function fitProjectDuration() {
      const P = app.project;
      if (!P || !P.layers.length) return;
      const util = ['adjustment', 'cameraNull', 'null'];
      let list = P.layers.filter(l => !util.includes(l.type));
      if (!list.length) list = P.layers;
      const old = P.duration || 5;
      const end = Math.max(0.5, ...list.map(l => (l.end ?? old)));
      P.duration = Number(end.toFixed(2));
      if (app.time > P.duration) app.time = P.duration;
      edTimeTotal.textContent = formatTimecode(P.duration, P.fps || 30);
      if (Math.ceil(Math.max(5, P.duration)) !== Math.ceil(Math.max(5, old))) renderRuler();
    }

    function renderTimeline() {
      if (!app.project) return;
      fitProjectDuration();
      tracksScroll.innerHTML = '';

      if (!app.project.layers.length) {
        timelineEmpty.style.display = 'flex';
        updateTimeReadoutAndClips();
        return;
      }
      timelineEmpty.style.display = 'none';

      [...app.project.layers].reverse().forEach(layer => {
        const start = layer.start || 0;
        const end = layer.end ?? (app.project.duration || 5);
        const lenSec = Math.max(0.25, end - start);
        const clipW = Math.round(lenSec * PX_PER_SEC);
        const startPx = Math.round(start * PX_PER_SEC);

        const lane = document.createElement('div');
        lane.className = 'track-lane';

        const isMultiEye = typeof lmMenuState !== 'undefined' && lmMenuState.multiSelect && lmMenuState.selectedIds.has(layer.id);
        const eyeBtn = document.createElement('button');
        eyeBtn.className = 'eye-col' + (layer.visible === false ? ' hidden-layer' : '') + (isMultiEye ? ' multi-eye' : '');
        eyeBtn.dataset.eyeLayerId = layer.id;
        eyeBtn.innerHTML = layer.visible === false
          ? '<svg width="16" height="16" viewBox="0 0 24 24"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M1 1l22 22"/></svg>'
          : '<svg width="16" height="16" viewBox="0 0 24 24"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg>';

        let eyeHoldTimer = 0, eyeHoldFired = false;
        eyeBtn.addEventListener('pointerdown', e => {
          e.stopPropagation();
          eyeHoldFired = false;
          clearTimeout(eyeHoldTimer);
          eyeHoldTimer = setTimeout(() => {
            eyeHoldFired = true;
            if (typeof lmMenuState !== 'undefined') {
              if (!lmMenuState.multiSelect) {
                lmMenuState.multiSelect = true;
                lmMenuState.selectedIds = new Set(app.selectedId ? [app.selectedId] : []);
              }
              lmMenuState.selectedIds.add(layer.id);
              app.selectedId = layer.id;
              app.activeTool = null;
              window._eyeSweepActive = true;
              if (navigator.vibrate) navigator.vibrate(18);
              renderEditor();
              syncHierarchyAndTransforms();
            }
          }, 300);
        });
        ['pointerup', 'pointercancel'].forEach(ev => eyeBtn.addEventListener(ev, () => clearTimeout(eyeHoldTimer)));
        eyeBtn.addEventListener('contextmenu', e => e.preventDefault());

        eyeBtn.onclick = e => {
          e.stopPropagation();
          if (eyeHoldFired) { eyeHoldFired = false; return; }
          if (typeof lmMenuState !== 'undefined' && lmMenuState.multiSelect) {
            if (lmMenuState.selectedIds.has(layer.id)) lmMenuState.selectedIds.delete(layer.id);
            else lmMenuState.selectedIds.add(layer.id);
            const rem = Array.from(lmMenuState.selectedIds);
            app.selectedId = rem.length ? rem[rem.length - 1] : null;
            if (!rem.length) lmClearSelection();
            renderEditor();
            syncHierarchyAndTransforms();
            return;
          }
          layer.visible = layer.visible === false ? true : false;
          syncHierarchyAndTransforms();
          renderTimeline();
          saveProjects();
        };

        const isPrimarySel = layer.id === app.selectedId;
        const isMultiSel = typeof lmIsLayerSelected === 'function' && lmIsLayerSelected(layer.id);
        const clip = document.createElement('div');
        clip.className = `track-clip type-${layer.type}` + (isPrimarySel ? ' selected' : '') + (isMultiSel && !isPrimarySel ? ' multi-selected' : '');
        clip.style.left = '50%';
        clip.style.width = clipW + 'px';
        clip.dataset.startPx = startPx;
        clip.dataset.layerId = layer.id;
        if (layer.labelColor) {
          clip.style.background = layer.labelColor + '44';
          clip.style.borderColor = layer.labelColor;
          clip.style.boxShadow = 'inset 0 3px 0 ' + layer.labelColor;
        }

        const thumbHtml = layer.thumbSrc ? `<div class="clip-thumbs" style="background-image:url(${layer.thumbSrc})"></div>` : '';
        const waveHtml = layer.type === 'audio' ? `<div class="clip-wave">${buildWaveHtml(layer.waveSeed, clipW)}</div>` : '';
        const showKfs = isPrimarySel || isMultiSel || (typeof lmMenuState !== 'undefined' && lmMenuState.showAllKeyframes);
        const kfsHtml = showKfs ? (layer.keyframes || []).map((k, i) => {
          const pct = ((k.time - start) / lenSec) * 100;
          return (pct >= 0 && pct <= 100) ? `<div class="kf-diamond" data-kf-idx="${i}" data-layer-id="${layer.id}" style="left:${pct}%"></div>` : '';
        }).join('') : '';

        clip.innerHTML = `
          ${thumbHtml}${waveHtml}
          <div class="trim-cap left" data-trim="left">◂</div>
          <div class="clip-label">${escapeHtml(layer.name)}</div>
          <div class="clip-kfs">${kfsHtml}</div>
          <div class="trim-cap right" data-trim="right">≡</div>
        `;

        clip.querySelectorAll('.trim-cap').forEach(cap => {
          cap.onclick = e => e.stopPropagation();
          cap.addEventListener('pointerdown', e => {
            e.stopPropagation();
            if (window._tlPinching) return;
            pushHistory();
            const side = cap.dataset.trim;
            const startX = e.clientX;
            const isGroup = typeof lmMenuState !== 'undefined' && lmMenuState.multiSelect && lmMenuState.selectedIds.has(layer.id) && lmGetSelectedLayers().length > 1;
            const group = (isGroup ? lmGetSelectedLayers() : [layer]).map(l => ({
              l,
              el: tracksScroll.querySelector(`.track-clip[data-layer-id="${l.id}"]`) || (l === layer ? clip : null),
              origStart: l.start || 0,
              origEnd: l.end ?? (app.project.duration || 5),
              origOffset: l.mediaOffset || 0
            }));
            cap.setPointerCapture(e.pointerId);

            // Update DOM inline during drag so pointer capture stays alive until release
            const onMove = ev => {
              if (window._tlPinching) return;
              const dt = (ev.clientX - startX) / PX_PER_SEC;
              group.forEach(item => {
                if (side === 'left') {
                  const nextStart = clamp(Number((item.origStart + dt).toFixed(2)), 0, item.origEnd - 0.25);
                  item.l.mediaOffset = Math.max(0, item.origOffset + (nextStart - item.origStart));
                  item.l.start = nextStart;
                } else {
                  const nextEnd = clamp(Number((item.origEnd + dt).toFixed(2)), item.origStart + 0.25, 120);
                  item.l.end = nextEnd;
                }
                if (item.el) {
                  const s = item.l.start || 0;
                  const len = Math.max(0.25, (item.l.end ?? 5) - s);
                  item.el.dataset.startPx = Math.round(s * PX_PER_SEC);
                  item.el.style.width = Math.round(len * PX_PER_SEC) + 'px';
                }
              });
              fitProjectDuration();
              updateTimeReadoutAndClips();
              syncHierarchyAndTransforms();
            };
            const onUp = () => {
              cap.removeEventListener('pointermove', onMove);
              cap.removeEventListener('pointerup', onUp);
              cap.removeEventListener('pointercancel', onUp);
              renderTimeline();
              saveProjects();
            };
            cap.addEventListener('pointermove', onMove);
            cap.addEventListener('pointerup', onUp);
            cap.addEventListener('pointercancel', onUp);
          });
        });

        clip.onclick = e => {
          e.stopPropagation();
          if (timelineMoved) return;
          if (typeof lmHandleClipTap === 'function' && lmHandleClipTap(layer.id)) return;
          app.selectedId = layer.id;
          renderEditor();
          syncHierarchyAndTransforms();
        };

        lane.append(eyeBtn, clip);
        tracksScroll.appendChild(lane);
      });

      updateTimeReadoutAndClips();
    }

    document.getElementById('qtTrimStart').onclick = () => {
      const targets = typeof lmGetSelectedLayers === 'function' ? lmGetSelectedLayers() : (getSelectedLayer() ? [getSelectedLayer()] : []);
      if (!targets.length) return;
      const valid = targets.filter(l => app.time > (l.start || 0) && app.time < (l.end ?? 5) - 0.2);
      if (!valid.length) { showToast('Move playhead inside clip'); return; }
      pushHistory();
      valid.forEach(l => {
        const prevStart = l.start || 0;
        l.start = Number(app.time.toFixed(2));
        l.mediaOffset = Math.max(0, (l.mediaOffset || 0) + (l.start - prevStart));
      });
      saveProjects(); syncHierarchyAndTransforms(); renderTimeline();
      showToast(valid.length > 1 ? `Trimmed ${valid.length} clips` : 'Trimmed start');
    };

    document.getElementById('qtTrimEnd').onclick = () => {
      const targets = typeof lmGetSelectedLayers === 'function' ? lmGetSelectedLayers() : (getSelectedLayer() ? [getSelectedLayer()] : []);
      if (!targets.length) return;
      const valid = targets.filter(l => app.time > (l.start || 0) + 0.2 && app.time < (l.end ?? 5));
      if (!valid.length) { showToast('Move playhead inside clip'); return; }
      pushHistory();
      valid.forEach(l => { l.end = Number(app.time.toFixed(2)); });
      saveProjects(); syncHierarchyAndTransforms(); renderTimeline();
      showToast(valid.length > 1 ? `Trimmed ${valid.length} clips` : 'Trimmed end');
    };

    document.getElementById('qtSplit').onclick = () => {
      const targets = typeof lmGetSelectedLayers === 'function' ? lmGetSelectedLayers() : (getSelectedLayer() ? [getSelectedLayer()] : []);
      if (!targets.length || !app.project) return;
      const splitT = Number(app.time.toFixed(2));
      const splittable = targets.filter(l => splitT > (l.start || 0) + 0.15 && splitT < (l.end ?? (app.project.duration || 5)) - 0.15);
      if (!splittable.length) { showToast('Place playhead inside clip to split'); return; }
      pushHistory();
      const newRightIds = [];
      splittable.forEach(sel => {
        const s = sel.start || 0, e = sel.end ?? (app.project.duration || 5);
        const rightCopy = JSON.parse(JSON.stringify(sel));
        rightCopy.id = sel.type.slice(0, 3) + '-' + app.project.nextLayerId++;
        rightCopy.start = splitT;
        rightCopy.end = e;
        rightCopy.mediaOffset = (sel.mediaOffset || 0) + (splitT - s) * (sel.speed || 1);
        sel.end = splitT;

        const origTex = runtimeMedia.get(sel.id)?.texture;
        if (origTex && sel.type === 'media') runtimeMedia.set(rightCopy.id, { texture: origTex });

        const idx = app.project.layers.indexOf(sel);
        app.project.layers.splice(idx + 1, 0, rightCopy);
        buildLayerVisual(rightCopy);
        newRightIds.push(rightCopy.id);
      });
      if (typeof lmMenuState !== 'undefined' && lmMenuState.multiSelect) {
        lmMenuState.selectedIds = new Set(newRightIds);
      }
      app.selectedId = newRightIds[newRightIds.length - 1];
      saveProjects(); evaluateAll(); renderEditor();
      showToast(newRightIds.length > 1 ? `Split ${newRightIds.length} clips` : 'Clip split');
    };

    document.getElementById('qtDelete').onclick = () => deleteSelectedLayer();
