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

    async function openProject(id) {
      const p = app.projects.find(x => x.id === id);
      if (!p) return;
      if (p.layers.some(l => l.mediaKey && !l.mediaSrc)) { try { await restoreProjectMedia(p); } catch (e) {} }
      app.project = p;
      app.time = 0; app.playing = false; app.selectedId = null; app.activeTool = null; app.free3DMode = false;
      app.undoStack = []; app.redoStack = []; histClear();

      edProjectName.textContent = p.name;
      edTimeTotal.textContent = formatTimecode(p.duration || 0, p.fps || 30);
      document.getElementById('toggle3DViewBtn').classList.remove('active');

      clearRuntimeMedia();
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
      try {
        if (app.project) {
          if (app.project.layers && app.project.layers.length && typeof renderer !== 'undefined' && renderer.domElement) {
            if (typeof evaluateAll === 'function') evaluateAll();
            renderer.render(scene, mainCamera);
            const src = renderer.domElement;
            const sc = Math.min(1, 320 / Math.max(src.width || 1, src.height || 1));
            const c = document.createElement('canvas');
            c.width = Math.max(2, Math.round((src.width || 320) * sc));
            c.height = Math.max(2, Math.round((src.height || 320) * sc));
            const ctx = c.getContext('2d');
            ctx.fillStyle = app.project.bg || '#141619';
            ctx.fillRect(0, 0, c.width, c.height);
            ctx.drawImage(src, 0, 0, c.width, c.height);
            app.project.coverThumb = c.toDataURL('image/jpeg', 0.7);
          } else {
            delete app.project.coverThumb;
          }
        }
      } catch (e) {}
      clearSceneObjects();
      clearRuntimeMedia();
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

    function renameSelectedLayer() {
      const sel = getSelectedLayer();
      if (!sel) return;
      if (typeof lmGetSelectedLayers === 'function' && lmGetSelectedLayers().length > 1) return;
      const next = window.prompt('Rename layer:', sel.name || '');
      if (next === null) return;
      const clean = next.trim();
      if (!clean || clean === sel.name) return;
      pushHistory();
      sel.name = clean;
      edSelectedLayerName.textContent = clean;
      updateViewChip();
      renderTimeline();
      saveProjects();
      showToast('Renamed to ' + clean);
    }
    edSelectedLayerName.onclick = renameSelectedLayer;

    function syncPanelLayout() {
      const ids = ['movePanel','graphPanel','textPanel','solidPanel','vectorPanel','cameraPanel','lightPanel','scene3dPanel','paramsPanel','effectsPanel','blendingPanel','maskPanel'];
      const open = ids.some(id => { const el = document.getElementById(id); return el && el.classList.contains('open'); });
      editorScreen.classList.toggle('panel-open', open);
      if (open) {
        const selClip = tracksScroll && tracksScroll.querySelector('.track-clip.selected');
        if (selClip && selClip.parentElement) selClip.parentElement.scrollIntoView({ block: 'nearest' });
      }
      requestAnimationFrame(resizeViewport);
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
      syncPanelLayout();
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
      const dur = app.project.duration || 0;
      rulerCanvas.innerHTML = '';
      if (dur <= 0) {
        rulerCanvas.dataset.rulerDur = '0';
        rulerCanvas.style.width = '0px';
        return;
      }
      rulerCanvas.dataset.rulerDur = String(dur);
      rulerCanvas.style.width = (dur * PX_PER_SEC + 60) + 'px';
      const bar = document.createElement('div');
      bar.className = 'ruler-dur-bar';
      bar.style.width = Math.round(dur * PX_PER_SEC) + 'px';
      rulerCanvas.appendChild(bar);
      const subs = PX_PER_SEC >= 140 ? 8 : (PX_PER_SEC >= 45 ? 4 : 2);
      const lblStep = PX_PER_SEC < 34 ? 2 : 1;
      for (let t = 0; t <= Math.floor(dur * subs); t++) {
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
      if (app._lastTc !== tc) {
        app._lastTc = tc;
        edTimeNow.textContent = tc;
        playheadPill.textContent = tc;
      }

      const shiftX = -app.time * PX_PER_SEC;
      rulerCanvas.style.transform = `translate3d(${shiftX}px, 0, 0)`;
      tracksScroll.querySelectorAll('.track-clip').forEach(el => {
        const startPx = parseFloat(el.dataset.startPx || '0');
        el.style.transform = `translate3d(${shiftX + startPx}px, 0, 0)`;
      });

      const sel = getSelectedLayer();
      if (keyframeBtn) {
        keyframeBtn.disabled = !sel || sel.type === 'audio';
        const pFiltBtn = sel && typeof getActiveParamFilter === 'function' ? getActiveParamFilter(sel) : null;
        const onKf = sel && findKfIndex(sel, app.time, pFiltBtn) >= 0;
        keyframeBtn.classList.toggle('active', Boolean(onKf));
        keyframeBtn.classList.toggle('kf-remove', Boolean(onKf));
        keyframeBtn.classList.toggle('kf-add', Boolean(sel && !keyframeBtn.disabled && !onKf));
      }
      if (typeof syncQuickTrimBar === 'function') syncQuickTrimBar();
      if (typeof syncMarkerBtnUI === 'function') syncMarkerBtnUI();
      if (!app.playing || editorScreen.classList.contains('panel-open')) {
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
      if (!P) return;
      if (!P.layers.length) {
        P.duration = 0;
        app.time = 0;
        edTimeTotal.textContent = formatTimecode(0, P.fps || 30);
        renderRuler();
        return;
      }
      const old = P.duration || 0;
      const end = Math.max(0.25, ...P.layers.map(l => (l.end ?? old)));
      P.duration = Number(end.toFixed(2));
      if (app.time > P.duration) app.time = P.duration;
      edTimeTotal.textContent = formatTimecode(P.duration, P.fps || 30);
      if (P.duration !== old) renderRuler();
    }

    function renderLayerParamSubLanes(layer, start, lenSec, startPx, clipW) {
      if (typeof lmMenuState === 'undefined' || !lmMenuState.showAllKeyframes) return;
      const kfs = layer.keyframes || [];
      if (!kfs.length) return;
      const groups = [
        { key: 'pos', label: 'Position', props: ['px', 'py', 'pz'] },
        { key: 'scale', label: 'Scale', props: ['scale'] },
        { key: 'rot', label: 'Rotation', props: ['rx', 'ry', 'rz'] },
        { key: 'opacity', label: 'Opacity', props: ['opacity'] },
        { key: 'camDist', label: 'Cam Dist', props: ['camDist'] },
        { key: 'fov', label: 'FOV', props: ['fov'] },
        { key: 'intensity', label: 'Intensity', props: ['intensity'] },
        { key: 'points', label: 'Path', props: ['points'] }
      ];
      const isSel = layer.id === app.selectedId;
      const curFocus = (typeof mvState !== 'undefined' && mvState.focused) || 'pos';
      groups.forEach(g => {
        const matching = kfs.map((k, i) => ({ k, i })).filter(({ k }) => typeof kfHasProps === 'function' && kfHasProps(k, g.props));
        if (!matching.length) return;
        const lane = document.createElement('div');
        const isActive = isSel && app.activeTool === 'move' && curFocus === g.key;
        lane.className = 'track-sublane' + (isActive ? ' active' : '');
        const diamonds = matching.map(({ k, i }) => {
          const pct = ((k.time - start) / lenSec) * 100;
          return (pct >= 0 && pct <= 100)
            ? `<div class="kf-diamond" data-kf-idx="${i}" data-layer-id="${escapeHtml(layer.id)}" style="left:${pct}%"></div>`
            : '';
        }).join('');
        lane.innerHTML = `<div class="sub-lbl">${g.label}</div><div class="track-clip sub-clip" data-start-px="${startPx}" data-layer-id="${escapeHtml(layer.id)}" style="left:50%;width:${clipW}px"><div class="clip-kfs">${diamonds}</div></div>`;
        lane.onclick = e => {
          e.stopPropagation();
          app.selectedId = layer.id;
          if (typeof mvState !== 'undefined') { mvState.tab = 'attr'; mvState.focused = g.key; }
          if (!app.activeTool) app.activeTool = 'move';
          renderEditor();
          if (typeof graphPanel !== 'undefined' && graphPanel.classList.contains('open') && typeof openGraphEditor === 'function') openGraphEditor();
        };
        tracksScroll.appendChild(lane);
      });
    }

    function renderTimeline() {
      if (!app.project) return;
      fitProjectDuration();
      const prevScrollTop = tracksScroll.scrollTop;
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

        const safeThumb = safeImgUrl(layer.thumbSrc); const thumbHtml = safeThumb ? `<div class="clip-thumbs" style="background-image:url(${safeThumb})"></div>` : '';
        const waveHtml = layer.type === 'audio' ? `<div class="clip-wave">${buildWaveHtml(layer.waveSeed, clipW)}</div>` : '';
        const showKfs = isPrimarySel || isMultiSel || (typeof lmMenuState !== 'undefined' && lmMenuState.showAllKeyframes);
        const pFilter = (isPrimarySel && typeof getActiveParamFilter === 'function') ? getActiveParamFilter(layer) : null;
        const kfsHtml = showKfs ? (layer.keyframes || []).map((k, i) => {
          const isDim = Boolean(pFilter && typeof kfHasProps === 'function' && !kfHasProps(k, pFilter));
          const pct = ((k.time - start) / lenSec) * 100;
          return (pct >= 0 && pct <= 100) ? `<div class="kf-diamond${isDim ? ' kf-dim' : ''}" data-kf-idx="${i}" data-layer-id="${escapeHtml(layer.id)}" style="left:${pct}%"></div>` : '';
        }).join('') : '';
        const allFlowEntries = (layer.animators || []).flatMap((a, aIdx) => {
          if (!a || (a.type !== 'flow' && a.type !== 'range')) return [];
          const out = [];
          if (Array.isArray(a.strengthKfs) && a.strengthKfs.length) {
            a.strengthKfs.forEach((k, kIdx) => out.push({ k, aIdx, kIdx, prop: 'strength' }));
          }
          if (a.propKfs && typeof a.propKfs === 'object') {
            Object.entries(a.propKfs).forEach(([prop, arr]) => {
              if (prop !== 'strength' && Array.isArray(arr) && arr.length) {
                arr.forEach((k, kIdx) => out.push({ k, aIdx, kIdx, prop }));
              }
            });
          }
          return out;
        });
        const flowKfsHtml = showKfs ? allFlowEntries.map(({ k, aIdx, kIdx, prop }) => {
          const pct = ((k.time - start) / lenSec) * 100;
          return (pct >= 0 && pct <= 100) ? `<div class="kf-diamond kf-flow" data-kf-idx="${kIdx}" data-flow-anim-idx="${aIdx}" data-flow-prop="${escapeHtml(prop)}" data-layer-id="${escapeHtml(layer.id)}" style="left:${pct}%"></div>` : '';
        }).join('') : '';

        const maskKfsHtml = showKfs ? (layer.masks || []).map((m, mIdx) => (m && Array.isArray(m.kf)) ? m.kf.map((k, kIdx) => {
          const pct = ((k.time - start) / lenSec) * 100;
          return (pct >= 0 && pct <= 100) ? `<div class="kf-diamond kf-flow kf-mask" data-kf-idx="${kIdx}" data-mask-idx="${mIdx}" data-layer-id="${escapeHtml(layer.id)}" style="left:${pct}%"></div>` : '';
        }).join('') : '').join('') : '';

        clip.innerHTML = `
          ${thumbHtml}${waveHtml}
          <div class="trim-cap left" data-trim="left">◂</div>
          <div class="clip-label">${escapeHtml(layer.name)}</div>
          <div class="clip-kfs">${kfsHtml}${flowKfsHtml}${maskKfsHtml}</div>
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
          if (app.selectedId === layer.id) { deselectLayer(); return; }
          app.selectedId = layer.id;
          renderEditor();
          syncHierarchyAndTransforms();
        };

        lane.append(eyeBtn, clip);
        tracksScroll.appendChild(lane);
        renderLayerParamSubLanes(layer, start, lenSec, startPx, clipW);

        if (typeof lmMenuState !== 'undefined' && lmMenuState.showAllKeyframes && layer.type === 'text' && Array.isArray(layer.animators)) {
          layer.animators.forEach((a, aIdx) => {
            if (!a || (a.type !== 'flow' && a.type !== 'range')) return;
            const props = [];
            if (Array.isArray(a.strengthKfs) && a.strengthKfs.length) props.push(['strength', a.strengthKfs]);
            if (a.propKfs) Object.entries(a.propKfs).forEach(([pk, arr]) => { if (pk !== 'strength' && Array.isArray(arr) && arr.length) props.push([pk, arr]); });
            props.forEach(([pk, arr]) => {
              const sub = document.createElement('div');
              sub.className = 'track-sublane';
              const lbl = (typeof FLOW_PROP_LABELS !== 'undefined' && FLOW_PROP_LABELS[pk]) ? FLOW_PROP_LABELS[pk] : pk;
              const subKfs = arr.map((k, kIdx) => {
                const pct = ((k.time - start) / lenSec) * 100;
                return (pct >= 0 && pct <= 100) ? `<div class="kf-diamond kf-flow" data-kf-idx="${kIdx}" data-flow-anim-idx="${aIdx}" data-flow-prop="${pk}" data-layer-id="${layer.id}" style="left:${pct}%"></div>` : '';
              }).join('');
              sub.innerHTML = `<div class="sub-lbl">${escapeHtml(lbl)} ${aIdx + 1}</div><div class="track-clip sub-clip" data-start-px="${startPx}" data-layer-id="${layer.id}" style="left:50%;width:${clipW}px"><div class="clip-kfs">${subKfs}</div></div>`;
              tracksScroll.appendChild(sub);
            });
          });
        }
      });

      tracksScroll.scrollTop = prevScrollTop;
      updateTimeReadoutAndClips();
    }

    const qtStartBtn = document.getElementById('qtTrimStart');
    const qtSplitBtn = document.getElementById('qtSplit');
    const qtEndBtn = document.getElementById('qtTrimEnd');
    const QT_ICONS = {
      inStart: '<svg width="18" height="18" viewBox="0 0 24 24"><line x1="6" y1="5" x2="6" y2="19"/><polyline points="14 8 10 12 14 16"/><line x1="10" y1="12" x2="19" y2="12"/></svg>',
      inSplit: '<svg width="18" height="18" viewBox="0 0 24 24"><line x1="8" y1="6" x2="8" y2="18"/><line x1="12" y1="4" x2="12" y2="20" stroke="#8FE3C6"/><line x1="16" y1="6" x2="16" y2="18"/></svg>',
      inEnd: '<svg width="18" height="18" viewBox="0 0 24 24"><line x1="18" y1="5" x2="18" y2="19"/><polyline points="10 8 14 12 10 16"/><line x1="5" y1="12" x2="14" y2="12"/></svg>',
      outMove: '<svg width="18" height="18" viewBox="0 0 24 24"><line x1="5" y1="5" x2="5" y2="19"/><line x1="19" y1="5" x2="19" y2="19"/><polyline points="10 9 7 12 10 15"/><polyline points="14 9 17 12 14 15"/><line x1="7" y1="12" x2="17" y2="12"/></svg>',
      outExtL: '<svg width="18" height="18" viewBox="0 0 24 24"><line x1="5" y1="5" x2="5" y2="19"/><line x1="19" y1="5" x2="19" y2="19"/><polyline points="12 8 8 12 12 16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>',
      outExtR: '<svg width="18" height="18" viewBox="0 0 24 24"><line x1="5" y1="5" x2="5" y2="19"/><line x1="19" y1="5" x2="19" y2="19"/><polyline points="12 8 16 12 12 16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>'
    };

    function qtTargets() {
      return typeof lmGetSelectedLayers === 'function' ? lmGetSelectedLayers() : (getSelectedLayer() ? [getSelectedLayer()] : []);
    }

    function qtSide(l) {
      const s = l.start || 0, e = l.end ?? (app.project.duration || 5);
      if (app.time < s - 0.02) return 'left';
      if (app.time > e + 0.02) return 'right';
      return 'in';
    }

    function syncQuickTrimBar() {
      const targets = qtTargets();
      if (!targets.length || !app.project) return;
      const mode = qtSide(targets[0]);
      if (quickTrimBar.dataset.qtMode === mode) return;
      quickTrimBar.dataset.qtMode = mode;
      const isLeft = mode === 'left', isRight = mode === 'right', isOut = isLeft || isRight;
      qtStartBtn.classList.toggle('qt-out', isLeft);
      qtStartBtn.classList.toggle('qt-dim', isRight);
      qtSplitBtn.classList.toggle('qt-out', isOut);
      qtSplitBtn.classList.remove('qt-dim');
      qtEndBtn.classList.toggle('qt-out', isRight);
      qtEndBtn.classList.toggle('qt-dim', isLeft);
      qtStartBtn.innerHTML = isLeft ? QT_ICONS.outExtL : QT_ICONS.inStart;
      qtSplitBtn.innerHTML = isOut ? QT_ICONS.outMove : QT_ICONS.inSplit;
      qtEndBtn.innerHTML = isRight ? QT_ICONS.outExtR : QT_ICONS.inEnd;
      qtStartBtn.title = isLeft ? 'Stretch Start to Playhead' : 'Trim Start to Playhead';
      qtSplitBtn.title = isOut ? 'Move Clip to Playhead' : 'Split Clip at Playhead';
      qtEndBtn.title = isRight ? 'Stretch End to Playhead' : 'Trim End to Playhead';
    }

    qtStartBtn.onclick = () => {
      const targets = qtTargets();
      if (!targets.length || !app.project) return;
      if (qtSide(targets[0]) === 'right') return;
      const t = Number(app.time.toFixed(3));
      const dur = app.project.duration || 5;
      const valid = targets.filter(l => t < (l.end ?? dur) - 0.2 && Math.abs(t - (l.start || 0)) > 0.01);
      if (!valid.length) { showToast('Move playhead inside or left of clip'); return; }
      pushHistory();
      let stretched = false;
      valid.forEach(l => {
        const prevStart = l.start || 0;
        if (t < prevStart) stretched = true;
        l.start = Math.max(0, t);
        l.mediaOffset = Math.max(0, (l.mediaOffset || 0) + (l.start - prevStart));
      });
      saveProjects(); evaluateAll(); renderTimeline();
      showToast(stretched ? 'Stretched start' : 'Trimmed start');
    };

    qtEndBtn.onclick = () => {
      const targets = qtTargets();
      if (!targets.length || !app.project) return;
      if (qtSide(targets[0]) === 'left') return;
      const t = Number(app.time.toFixed(3));
      const dur = app.project.duration || 5;
      const valid = targets.filter(l => t > (l.start || 0) + 0.2 && Math.abs(t - (l.end ?? dur)) > 0.01);
      if (!valid.length) { showToast('Move playhead inside or right of clip'); return; }
      pushHistory();
      let stretched = false;
      valid.forEach(l => {
        if (t > (l.end ?? dur)) stretched = true;
        l.end = t;
      });
      saveProjects(); evaluateAll(); renderTimeline();
      showToast(stretched ? 'Stretched end' : 'Trimmed end');
    };

    qtSplitBtn.onclick = () => {
      const targets = qtTargets();
      if (!targets.length || !app.project) return;
      const t = Number(app.time.toFixed(3));
      const dur = app.project.duration || 5;
      const side = qtSide(targets[0]);
      if (side !== 'in') {
        pushHistory();
        targets.forEach(l => {
          const s = l.start || 0, e = l.end ?? dur;
          const len = Math.max(0.25, e - s);
          const ns = side === 'left' ? Math.max(0, t) : Math.max(0, Number((t - len).toFixed(3)));
          const delta = ns - s;
          l.start = ns;
          l.end = Number((ns + len).toFixed(3));
          (l.keyframes || []).forEach(k => { k.time = Math.max(0, Number((k.time + delta).toFixed(3))); });
          shiftSubKfs(l, delta);
        });
        saveProjects(); evaluateAll(); renderTimeline();
        showToast(targets.length > 1 ? `Moved ${targets.length} clips` : 'Moved clip to playhead');
        return;
      }
      const splittable = targets.filter(l => t > (l.start || 0) + 0.15 && t < (l.end ?? dur) - 0.15);
      if (!splittable.length) { showToast('Place playhead inside clip to split'); return; }
      pushHistory();
      const newRightIds = [];
      splittable.forEach(sel => {
        const s = sel.start || 0, e = sel.end ?? dur;
        const rightCopy = JSON.parse(JSON.stringify(sel));
        rightCopy.id = sel.type.slice(0, 3) + '-' + app.project.nextLayerId++;
        rightCopy.start = t;
        rightCopy.end = e;
        rightCopy.mediaOffset = (sel.mediaOffset || 0) + (t - s) * (sel.speed || 1);
        sel.end = t;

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
