    /* =====================================================
       14. DIRECT VIEWPORT & BOUNDING-BOX TOUCH GESTURES
    ===================================================== */
    let activeDrag = null;

    canvasShell.addEventListener('pointerdown', e => {
      const handle = e.target.dataset?.handle;
      const sel = getSelectedLayer();

      if (sel && sel.type === 'vector' && app.activeTool === 'edit' && !app.free3DMode && typeof vcHandleViewportDown === 'function') {
        if (vcHandleViewportDown(e)) return;
      }
      if (sel && app.activeTool === 'mask' && !app.free3DMode && typeof mkHandleViewportDown === 'function') {
        if (mkHandleViewportDown(e)) return;
      }
      if (sel && (sel.type === 'world3dCam' || sel.type === 'world3d') && !app.free3DMode && window.kfW3D && kfW3D.handleViewportDown(e)) return;

      if (typeof vpPointers !== 'undefined' && vpPointers.size >= 2) { activeDrag = null; return; }
      if (handle && sel) {
        e.stopPropagation();
        pushHistory();
        activeDrag = {
          pointerId: e.pointerId,
          mode: handle === 'rot' ? 'rot2d' : 'scale',
          x: e.clientX, y: e.clientY,
          origScale: sel.scale ?? 1, origRz: sel.rz ?? 0
        };
        canvasShell.setPointerCapture(e.pointerId);
        return;
      }

      if (!app.free3DMode && !sel) return;
      if (!app.free3DMode) pushHistory();
      activeDrag = {
        pointerId: e.pointerId,
        mode: app.free3DMode ? 'orbit' : (sel.is3D ? 'rot3d' : 'move'),
        x: e.clientX, y: e.clientY
      };
      canvasShell.setPointerCapture(e.pointerId);
    });

    canvasShell.addEventListener('pointermove', e => {
      if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
      if (typeof vpPointers !== 'undefined' && vpPointers.size >= 2) { activeDrag = null; return; }
      const dx = e.clientX - activeDrag.x;
      const dy = e.clientY - activeDrag.y;

      if (activeDrag.mode === 'orbit') {
        activeDrag.x = e.clientX; activeDrag.y = e.clientY;
        app.freeOrbit.yaw -= dx * 0.01;
        app.freeOrbit.pitch = clamp(app.freeOrbit.pitch + dy * 0.01, -1.35, 1.35); cvRefresh();
        syncHierarchyAndTransforms();
        return;
      }

      const sel = getSelectedLayer();
      if (!sel || sel.type === 'adjustment' || sel.type === 'audio') return;

      if (activeDrag.mode === 'scale') {
        setProp('scale', clamp(activeDrag.origScale + (dx - dy) * 0.005, 0.1, 3.5), true);
      } else if (activeDrag.mode === 'rot2d') {
        setProp('rz', clamp(activeDrag.origRz - dx * 0.7, -360, 360), true);
      } else if (activeDrag.mode === 'move') {
        activeDrag.x = e.clientX; activeDrag.y = e.clientY;
        setProp('px', clamp(sel.px + dx * 0.014, -8, 8), true);
        setProp('py', clamp(sel.py - dy * 0.014, -8, 8), true);
      } else if (activeDrag.mode === 'rot3d') {
        activeDrag.x = e.clientX; activeDrag.y = e.clientY;
        const dir = sel.type === 'cameraNull' ? -1 : 1;
        setProp('ry', clamp(sel.ry + dx * 0.65 * dir, -360, 360), true);
        setProp('rx', clamp(sel.rx + dy * 0.65 * dir, -360, 360), true);
      }
    });

    canvasShell.addEventListener('pointerup', e => { if (activeDrag && e.pointerId === activeDrag.pointerId) activeDrag = null; });
    canvasShell.addEventListener('pointercancel', e => { if (activeDrag && e.pointerId === activeDrag.pointerId) activeDrag = null; });

    const timelineArea = document.getElementById('timelineArea');
    let scrubbingTimeline = false, timelineMoved = false, tlStartX = 0, tlStartY = 0, tlStartTime = 0;
    let tlStartScrollTop = 0, tlScrollMode = null;

    let tlRaf = 0, tlGlideRaf = 0, tlScrollGlideRaf = 0, tlVel = 0, tlVelY = 0, tlLastX = 0, tlLastY = 0, tlLastT = 0;
    const CLIP_HOLD_MS = 450;
    const CLIP_DRAG_PX = 9;
    const KF_HOLD_MS = 220;
    let holdTimer = 0, holdLayerId = null, tlPointerId = 0, clipDrag = null;
    let kfHoldTimer = 0, kfHoldInfo = null, kfDrag = null;
    const clipElFor = id => Array.from(tracksScroll.querySelectorAll('.track-clip')).find(el => el.dataset.layerId === id);

    function tlApply() { updateTimeReadoutAndClips(); evaluateAll(); syncDrawerSliders(); }
    function tlSchedule() {
      if (tlRaf) return;
      tlRaf = requestAnimationFrame(() => { tlRaf = 0; tlApply(); });
    }
    function tlStopGlide() {
      if (tlGlideRaf) cancelAnimationFrame(tlGlideRaf); tlGlideRaf = 0;
      if (tlScrollGlideRaf) cancelAnimationFrame(tlScrollGlideRaf); tlScrollGlideRaf = 0;
    }
    function tlScrollGlide(prev) {
      const now = performance.now();
      const dt = Math.min(34, now - prev);
      tlVelY *= Math.pow(0.945, dt / 16.7);
      const before = tracksScroll.scrollTop;
      tracksScroll.scrollTop = before - tlVelY * dt;
      if (Math.abs(tracksScroll.scrollTop - before) < 0.1 || Math.abs(tlVelY) < 0.02) { tlScrollGlideRaf = 0; return; }
      tlScrollGlideRaf = requestAnimationFrame(() => tlScrollGlide(now));
    }
    function tlGlide(prev) {
      if (!app.project || app.playing) { tlGlideRaf = 0; return; }
      const now = performance.now();
      const dt = Math.min(34, now - prev);
      tlVel *= Math.pow(0.945, dt / 16.7);
      const dur = app.project.duration || 0;
      if (dur <= 0) { app.time = 0; tlGlideRaf = 0; tlApply(); return; }
      const raw = app.time - (tlVel * dt) / PX_PER_SEC;
      const t = clamp(raw, 0, dur);
      app.time = Number(t.toFixed(3));
      tlApply();
      if (t !== raw || Math.abs(tlVel) < 0.015) { tlGlideRaf = 0; return; }
      tlGlideRaf = requestAnimationFrame(() => tlGlide(now));
    }

    function cancelHold() {
      clearTimeout(holdTimer); holdTimer = 0; holdLayerId = null;
      clearTimeout(kfHoldTimer); kfHoldTimer = 0; kfHoldInfo = null;
    }

    function startKfDrag() {
      kfHoldTimer = 0;
      const info = kfHoldInfo; kfHoldInfo = null;
      if (!info || !scrubbingTimeline || !app.project) return;
      const layer = app.project.layers.find(l => l.id === info.layerId);
      if (!layer) return;
      const isFlow = info.flowAnimIdx !== null && info.flowAnimIdx !== undefined;
      const list = isFlow
        ? (typeof txGetFlowPropKfs === 'function' ? txGetFlowPropKfs(layer.animators && layer.animators[info.flowAnimIdx], info.flowProp || 'strength', false) : (layer.animators && layer.animators[info.flowAnimIdx] && layer.animators[info.flowAnimIdx].strengthKfs))
        : ((info.maskIdx !== null && info.maskIdx !== undefined) ? (layer.masks && layer.masks[info.maskIdx] && layer.masks[info.maskIdx].kf) : layer.keyframes);
      if (!list || !list[info.idx]) return;
      scrubbingTimeline = false;
      timelineMoved = true;
      tlStopGlide();
      pushHistory();
      const kf = list[info.idx];
      kfDrag = { layerId: info.layerId, kf, list, isFlow, animIdx: info.flowAnimIdx, origTime: kf.time, startX: tlLastX };
      try { timelineArea.setPointerCapture(tlPointerId); } catch (err) {}
      if (navigator.vibrate) navigator.vibrate(18);
      if (app.selectedId !== info.layerId) { app.selectedId = info.layerId; renderEditor(); syncHierarchyAndTransforms(); }
      const selAttr = (info.maskIdx !== null && info.maskIdx !== undefined) ? `[data-mask-idx="${info.maskIdx}"]` : (isFlow ? `[data-flow-anim-idx="${info.flowAnimIdx}"]` : ':not([data-flow-anim-idx]):not([data-mask-idx])');
      const d = tracksScroll.querySelector(`.kf-diamond[data-layer-id="${info.layerId}"][data-kf-idx="${info.idx}"]${selAttr}`);
      if (d) d.classList.add('dragging');
      showToast('Drag left or right to move keyframe');
    }

    function endKfDrag() {
      const done = kfDrag;
      kfDrag = null;
      if (done && done.isFlow && app.project && typeof txRefreshAnimTexture === 'function') {
        const l = app.project.layers.find(x => x.id === done.layerId);
        if (l) txRefreshAnimTexture(l);
      }
      renderTimeline();
      evaluateAll();
      refreshGraphEditor();
      saveProjects();
    }

    function startClipDrag(originX) {
      clearTimeout(holdTimer); holdTimer = 0;
      const id = holdLayerId; holdLayerId = null;
      const layer = app.project && app.project.layers.find(l => l.id === id);
      if (!layer || !scrubbingTimeline) return;
      scrubbingTimeline = false;
      timelineMoved = true;
      tlStopGlide();
      const isGroup = typeof lmMenuState !== 'undefined' && lmMenuState.multiSelect && lmMenuState.selectedIds.has(id) && lmGetSelectedLayers().length > 1;
      const items = (isGroup ? lmGetSelectedLayers() : [layer]).map(l => ({
        id: l.id,
        start: l.start || 0,
        end: l.end ?? (app.project.duration || 5),
        kfs: (l.keyframes || []).map(k => k.time),
        flowKfs: (l.animators || []).map(a => (a && Array.isArray(a.strengthKfs)) ? a.strengthKfs.map(k => k.time) : null),
        propKfs: (l.animators || []).map(a => (a && a.propKfs && typeof a.propKfs === 'object') ? Object.fromEntries(Object.entries(a.propKfs).map(([key, arr]) => [key, Array.isArray(arr) ? arr.map(k => k.time) : null])) : null),
        maskKfs: (l.masks || []).map(m => (m && Array.isArray(m.kf)) ? m.kf.map(k => k.time) : null)
      }));
      clipDrag = { id, x: originX ?? tlLastX, items, active: false, isGroup };
      try { timelineArea.setPointerCapture(tlPointerId); } catch (err) {}
      if (navigator.vibrate) navigator.vibrate(18);
      items.forEach(it => { const el = clipElFor(it.id); if (el) el.classList.add('dragging'); });
      showToast(items.length > 1 ? `Drag to move ${items.length} clips` : 'Drag left or right to move');
    }

    function activateClipDrag(x) { /* runs only after the finger moved CLIP_DRAG_PX; before that nothing changes */
      clipDrag.active = true; clipDrag.x = x;
      pushHistory();
      if (!clipDrag.isGroup && app.selectedId !== clipDrag.id) { app.selectedId = clipDrag.id; renderEditor(); syncHierarchyAndTransforms(); }
      clipDrag.items.forEach(it => { const el = clipElFor(it.id); if (el) el.classList.add('dragging'); });
    }

    function endClipDrag() {
      const moved = clipDrag && clipDrag.active;
      if (clipDrag && !moved) clipDrag.items.forEach(it => { const el = clipElFor(it.id); if (el) el.classList.remove('dragging'); });
      clipDrag = null;
      if (!moved) return; /* released or cancelled under the threshold: nothing changed */
      fitProjectDuration();
      renderTimeline();
      evaluateAll();
      saveProjects();
    }

    timelineArea.addEventListener('contextmenu', e => e.preventDefault());

    const tlPointers = new Map();
    let tlPinch = null, tlPinchDidRun = false, tlZoomRaf = 0;

    timelineArea.addEventListener('pointerdown', e => {
      if (e.target.closest('.quick-trim-bar')) return;
      tlPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (tlPointers.size === 2) {
        const pts = Array.from(tlPointers.values());
        tlPinch = {
          dist: Math.max(24, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)),
          startPps: PX_PER_SEC
        };
        tlPinchDidRun = true;
        window._tlPinching = true;
        scrubbingTimeline = false;
        timelineMoved = true;
        cancelHold();
        tlStopGlide();
        clipDrag = null;
        kfDrag = null;
        if (layerDrag) endLayerDrag();
      }
    }, true);

    timelineArea.addEventListener('pointermove', e => {
      if (!tlPointers.has(e.pointerId)) return;
      tlPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (tlPinch && tlPointers.size >= 2) {
        const pts = Array.from(tlPointers.values());
        const dist = Math.max(24, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        const nextPps = clamp(Math.round(tlPinch.startPps * (dist / tlPinch.dist)), 24, 280);
        if (nextPps !== PX_PER_SEC) {
          PX_PER_SEC = nextPps;
          if (!tlZoomRaf) {
            tlZoomRaf = requestAnimationFrame(() => {
              tlZoomRaf = 0;
              applyTimelineZoom();
            });
          }
        }
      }
    }, true);

    const clearTlPointer = e => {
      if (!tlPointers.delete(e.pointerId)) return;
      if (tlPinch && tlPointers.size < 2) {
        tlPinch = null;
        window._tlPinching = false;
        timelineMoved = true;
      }
      if (tlPointers.size === 0 && tlPinchDidRun) {
        tlPinchDidRun = false;
        renderTimeline();
      }
    };
    window.addEventListener('pointerup', clearTlPointer, true);
    window.addEventListener('pointercancel', clearTlPointer, true);

    let layerDrag = null;

    function getLaneBlock(lane) {
      const nodes = [lane];
      let n = lane.nextElementSibling;
      while (n && n.classList.contains('track-sublane')) { nodes.push(n); n = n.nextElementSibling; }
      return nodes;
    }

    function moveLayerDragBy(delta) {
      if (!layerDrag || !app.project) return false;
      const lanes = Array.from(tracksScroll.querySelectorAll('.track-lane'));
      const pos = lanes.indexOf(layerDrag.lane);
      const targetPos = pos + delta;
      if (pos < 0 || targetPos < 0 || targetPos >= lanes.length) return false;
      const targetLane = lanes[targetPos];
      const layers = app.project.layers;
      const idx = layers.findIndex(l => l.id === layerDrag.layerId);
      // Timeline is reversed: moving up (delta < 0) increases array index (front)
      const nextIdx = idx - delta;
      if (idx < 0 || nextIdx < 0 || nextIdx >= layers.length) return false;
      if (!layerDrag.historyPushed) { pushHistory(); layerDrag.historyPushed = true; }
      const [item] = layers.splice(idx, 1);
      layers.splice(nextIdx, 0, item);
      const block = getLaneBlock(layerDrag.lane);
      if (delta < 0) {
        block.forEach(n => tracksScroll.insertBefore(n, targetLane));
      } else {
        const targetBlock = getLaneBlock(targetLane);
        const anchor = targetBlock[targetBlock.length - 1].nextSibling;
        block.forEach(n => tracksScroll.insertBefore(n, anchor));
      }
      if (navigator.vibrate) try { navigator.vibrate(10); } catch {}
      syncHierarchyAndTransforms();
      return true;
    }

    function updateLayerDrag() {
      if (!layerDrag) return;
      const lane = layerDrag.lane;
      const h = lane.offsetHeight || 40;
      const dragCenterY = layerDrag.curY - layerDrag.grabOffsetY + h * 0.5;
      for (let guard = 0; guard < 12; guard++) {
        const lanes = Array.from(tracksScroll.querySelectorAll('.track-lane'));
        const pos = lanes.indexOf(lane);
        const prev = pos > 0 ? lanes[pos - 1] : null;
        const next = pos >= 0 && pos < lanes.length - 1 ? lanes[pos + 1] : null;
        if (prev && dragCenterY < prev.getBoundingClientRect().top + prev.offsetHeight * 0.5) {
          if (!moveLayerDragBy(-1)) break;
        } else if (next && dragCenterY > next.getBoundingClientRect().top + next.offsetHeight * 0.5) {
          if (!moveLayerDragBy(1)) break;
        } else break;
      }
      const naturalTop = lane.getBoundingClientRect().top - layerDrag.ty;
      layerDrag.ty = layerDrag.curY - layerDrag.grabOffsetY - naturalTop;
      lane.style.transform = `translateY(${layerDrag.ty}px)`;
    }

    function layerDragAutoScroll() {
      if (!layerDrag) return;
      const rect = tracksScroll.getBoundingClientRect();
      const edge = 38;
      let step = 0;
      if (layerDrag.curY < rect.top + edge) {
        step = -Math.ceil(clamp((rect.top + edge - layerDrag.curY) / edge, 0.25, 1) * 9);
      } else if (layerDrag.curY > rect.bottom - edge) {
        step = Math.ceil(clamp((layerDrag.curY - (rect.bottom - edge)) / edge, 0.25, 1) * 9);
      }
      if (step !== 0) {
        const before = tracksScroll.scrollTop;
        tracksScroll.scrollTop = before + step;
        if (tracksScroll.scrollTop !== before) updateLayerDrag();
      }
      layerDrag.scrollRaf = requestAnimationFrame(layerDragAutoScroll);
    }

    function endLayerDrag() {
      if (!layerDrag) return;
      const done = layerDrag;
      layerDrag = null;
      if (done.scrollRaf) cancelAnimationFrame(done.scrollRaf);
      done.lane.classList.remove('reordering');
      done.lane.style.transform = '';
      if (done.historyPushed) {
        renderTimeline();
        syncHierarchyAndTransforms();
        saveProjects();
      }
    }

    timelineArea.addEventListener('pointerdown', e => {
      const dragBtn = e.target.closest('.drag-col');
      if (dragBtn && app.project && !window._tlPinching && tlPointers.size <= 1) {
        const lane = dragBtn.closest('.track-lane');
        const lid = dragBtn.dataset.dragLayerId;
        if (lane && lid) {
          e.preventDefault();
          tlStopGlide(); cancelHold();
          const rect = lane.getBoundingClientRect();
          layerDrag = {
            pointerId: e.pointerId, layerId: lid, lane,
            grabOffsetY: e.clientY - rect.top, curY: e.clientY,
            ty: 0, historyPushed: false, scrollRaf: 0
          };
          lane.classList.add('reordering');
          try { timelineArea.setPointerCapture(e.pointerId); } catch (err) {}
          if (navigator.vibrate) try { navigator.vibrate(12); } catch {}
          layerDrag.scrollRaf = requestAnimationFrame(layerDragAutoScroll);
        }
        return;
      }
      if (!app.project || !(app.project.duration > 0)) return;
      if (window._tlPinching || tlPointers.size > 1 || e.target.closest('.quick-trim-bar') || e.target.closest('.eye-col') || e.target.closest('.drag-col') || e.target.closest('.trim-cap') || e.target.closest('.ruler-marker')) return;
      tlStopGlide(); tlVel = 0; tlVelY = 0; tlScrollMode = null; cancelHold();
      scrubbingTimeline = true; timelineMoved = false;
      tlStartX = e.clientX; tlStartY = e.clientY; tlStartTime = app.time;
      tlStartScrollTop = tracksScroll.scrollTop;
      tlLastX = e.clientX; tlLastY = e.clientY; tlLastT = performance.now();
      tlPointerId = e.pointerId;
      const kfEl = e.target.closest('.kf-diamond');
      if (kfEl && kfEl.dataset.layerId) {
        const fai = kfEl.dataset.flowAnimIdx !== undefined ? Number(kfEl.dataset.flowAnimIdx) : null;
        kfHoldInfo = { layerId: kfEl.dataset.layerId, idx: Number(kfEl.dataset.kfIdx), flowAnimIdx: fai, flowProp: kfEl.dataset.flowProp || 'strength', maskIdx: kfEl.dataset.maskIdx !== undefined ? Number(kfEl.dataset.maskIdx) : null };
        kfHoldTimer = setTimeout(startKfDrag, KF_HOLD_MS);
      } else {
        const clipEl = e.target.closest('.track-clip');
        if (clipEl && clipEl.dataset.layerId) {
          holdLayerId = clipEl.dataset.layerId;
          if (lmIsLayerSelected(holdLayerId)) holdTimer = setTimeout(startClipDrag, CLIP_HOLD_MS);
        }
      }
      app.playing = false; stopAllMediaPlayback(); updatePlayBtnUI();
    });

    timelineArea.addEventListener('pointermove', e => {
      if (window._tlPinching) return;
      if (layerDrag) {
        if (e.pointerId === layerDrag.pointerId) {
          layerDrag.curY = e.clientY;
          updateLayerDrag();
        }
        return;
      }
      if (kfDrag) {
        const layer = app.project && app.project.layers.find(l => l.id === kfDrag.layerId);
        if (!layer) return;
        const s = layer.start || 0, en = layer.end ?? (app.project.duration || 5);
        const nt = clamp(Number((kfDrag.origTime + (e.clientX - kfDrag.startX) / PX_PER_SEC).toFixed(2)), s, en);
        kfDrag.kf.time = nt;
        kfDrag.list.sort((a, b) => a.time - b.time);
        const clipEl = clipElFor(layer.id);
        if (clipEl) {
          const lenSec = Math.max(0.25, en - s);
          const kfsEl = clipEl.querySelector('.clip-kfs');
          if (kfsEl) {
            const normHtml = (layer.keyframes || []).map((k, i) => {
              const pct = ((k.time - s) / lenSec) * 100;
              const dragCls = k === kfDrag.kf ? ' dragging' : '';
              return (pct >= 0 && pct <= 100) ? `<div class="kf-diamond${dragCls}" data-kf-idx="${i}" data-layer-id="${layer.id}" style="left:${pct}%"></div>` : '';
            }).join('');
            const flowEntries = (layer.animators || []).flatMap((a, aIdx) => {
              if (!a || (a.type !== 'flow' && a.type !== 'range')) return [];
              const out = [];
              if (Array.isArray(a.strengthKfs)) a.strengthKfs.forEach((k, kIdx) => out.push({ k, aIdx, kIdx, prop: 'strength' }));
              if (a.propKfs && typeof a.propKfs === 'object') Object.entries(a.propKfs).forEach(([prop, arr]) => { if (prop !== 'strength' && Array.isArray(arr)) arr.forEach((k, kIdx) => out.push({ k, aIdx, kIdx, prop })); });
              return out;
            });
            const flowHtml = flowEntries.map(({ k, aIdx, kIdx, prop }) => {
              const pct = ((k.time - s) / lenSec) * 100;
              const dragCls = k === kfDrag.kf ? ' dragging' : '';
              return (pct >= 0 && pct <= 100) ? `<div class="kf-diamond kf-flow${dragCls}" data-kf-idx="${kIdx}" data-flow-anim-idx="${aIdx}" data-flow-prop="${escapeHtml(prop)}" data-layer-id="${escapeHtml(layer.id)}" style="left:${pct}%"></div>` : '';
            }).join('');
            const maskHtml = (layer.masks || []).map((m, mIdx) => (m && Array.isArray(m.kf)) ? m.kf.map((k, kIdx) => {
              const pct = ((k.time - s) / lenSec) * 100;
              const dragCls = k === kfDrag.kf ? ' dragging' : '';
              return (pct >= 0 && pct <= 100) ? `<div class="kf-diamond kf-flow kf-mask${dragCls}" data-kf-idx="${kIdx}" data-mask-idx="${mIdx}" data-layer-id="${escapeHtml(layer.id)}" style="left:${pct}%"></div>` : '';
            }).join('') : '').join('');
            kfsEl.innerHTML = normHtml + flowHtml + maskHtml;
            tracksScroll.querySelectorAll('.track-sublane .kf-diamond[data-layer-id="' + layer.id + '"]').forEach(d => {
              const an = (layer.animators || [])[Number(d.dataset.flowAnimIdx)];
              const arr = an && (d.dataset.flowProp === 'strength' ? an.strengthKfs : (an.propKfs && an.propKfs[d.dataset.flowProp]));
              const kk = arr && arr[Number(d.dataset.kfIdx)];
              if (!kk) return;
              d.style.left = (((kk.time - s) / lenSec) * 100) + '%';
              d.classList.toggle('dragging', kk === kfDrag.kf);
            });
          }
        }
        if (kfDrag.isFlow && typeof txRefreshAnimTexture === 'function') txRefreshAnimTexture(layer);
        tlSchedule();
        return;
      }
      if (clipDrag) {
        if (!clipDrag.active) {
          if (Math.abs(e.clientX - clipDrag.x) < CLIP_DRAG_PX) return;
          activateClipDrag(e.clientX);
        }
        const rawDelta = Number(((e.clientX - clipDrag.x) / PX_PER_SEC).toFixed(2));
        const minStart = Math.min(...clipDrag.items.map(it => it.start));
        const delta = Math.max(-minStart, rawDelta);
        clipDrag.items.forEach(it => {
          const l = app.project.layers.find(x => x.id === it.id);
          if (!l) return;
          const len = it.end - it.start;
          const ns = Number((it.start + delta).toFixed(2));
          l.start = ns;
          l.end = Number((ns + len).toFixed(2));
          (l.keyframes || []).forEach((k, i) => {
            if (it.kfs[i] !== undefined) k.time = Number((it.kfs[i] + delta).toFixed(3));
          });
          (l.animators || []).forEach((a, ai) => {
            if (a && Array.isArray(a.strengthKfs) && it.flowKfs && it.flowKfs[ai]) {
              a.strengthKfs.forEach((k, ki) => {
                if (it.flowKfs[ai][ki] !== undefined) k.time = Number((it.flowKfs[ai][ki] + delta).toFixed(3));
              });
            }
          });
          (l.animators || []).forEach((a, ai) => {
            const snap = it.propKfs && it.propKfs[ai];
            if (!a || !snap || !a.propKfs) return;
            Object.keys(snap).forEach(key => {
              if (!Array.isArray(snap[key]) || !Array.isArray(a.propKfs[key])) return;
              a.propKfs[key].forEach((k, ki) => { if (snap[key][ki] !== undefined) k.time = Number((snap[key][ki] + delta).toFixed(3)); });
            });
          });
          (l.masks || []).forEach((m, mi) => {
            const snap = it.maskKfs && it.maskKfs[mi];
            if (m && snap && Array.isArray(m.kf)) m.kf.forEach((k, ki) => { if (snap[ki] !== undefined) k.time = Number((snap[ki] + delta).toFixed(3)); });
          });
          const el = clipElFor(it.id);
          if (el) el.dataset.startPx = Math.round(ns * PX_PER_SEC);
        });
        fitProjectDuration();
        tlSchedule();
        return;
      }
      if (!scrubbingTimeline || !app.project || e.pointerId !== tlPointerId) return;
      const now = performance.now();
      if (!timelineMoved) {
        const dx = Math.abs(e.clientX - tlStartX);
        const dy = Math.abs(e.clientY - tlStartY);
        if (Math.max(dx, dy) <= 10) return;
        if (dy > dx) {
          cancelHold();
          tlScrollMode = 'y';
          timelineMoved = true;
          try { timelineArea.setPointerCapture(e.pointerId); } catch (err) {}
        } else {
          cancelHold();
          tlScrollMode = 'x';
          timelineMoved = true;
          try { timelineArea.setPointerCapture(e.pointerId); } catch (err) {}
        }
      }
      const dtms = Math.max(4, now - tlLastT);
      if (tlScrollMode === 'y') {
        const instVelY = (e.clientY - tlLastY) / dtms;
        tlVelY = tlVelY === 0 ? instVelY : (tlVelY * 0.45 + instVelY * 0.55);
        tlLastY = e.clientY; tlLastT = now;
        tracksScroll.scrollTop = tlStartScrollTop - (e.clientY - tlStartY);
        return;
      }
      const instVel = (e.clientX - tlLastX) / dtms;
      tlVel = tlVel === 0 ? instVel : (tlVel * 0.45 + instVel * 0.55);
      tlLastX = e.clientX; tlLastT = now;

      const dur = app.project.duration || 0;
      if (dur <= 0) { app.time = 0; return; }
      const raw = tlStartTime - (e.clientX - tlStartX) / PX_PER_SEC;
      const t = clamp(raw, 0, dur);
      if (t !== raw) { tlStartX = e.clientX; tlStartTime = t; }
      app.time = Number(t.toFixed(3));
      tlSchedule();
    });

    window.addEventListener('pointermove', e => {
      if (!window._eyeSweepActive || typeof lmMenuState === 'undefined' || !lmMenuState.multiSelect) return;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const eye = el && el.closest && el.closest('[data-eye-layer-id]');
      if (eye && !lmMenuState.selectedIds.has(eye.dataset.eyeLayerId)) {
        lmMenuState.selectedIds.add(eye.dataset.eyeLayerId);
        app.selectedId = eye.dataset.eyeLayerId;
        if (navigator.vibrate) navigator.vibrate(10);
        renderEditor();
        syncHierarchyAndTransforms();
      }
    });
    window.addEventListener('pointerup', () => { window._eyeSweepActive = false; });
    window.addEventListener('pointercancel', () => { window._eyeSweepActive = false; });

    timelineArea.addEventListener('pointerup', e => {
      cancelHold();
      if (layerDrag) { endLayerDrag(); return; }
      if (kfDrag) { endKfDrag(); return; }
      if (clipDrag) { endClipDrag(); return; }
      const tapEmpty = !timelineMoved && (e.target === timelineArea || e.target === tracksScroll || e.target.classList.contains('track-lane'));
      const wasScrubbing = scrubbingTimeline;
      const mode = tlScrollMode;
      scrubbingTimeline = false;
      tlScrollMode = null;
      const isMulti = typeof lmMenuState !== 'undefined' && lmMenuState.multiSelect;
      if (tapEmpty && (app.selectedId || isMulti)) deselectLayer();
      if (wasScrubbing && timelineMoved && performance.now() - tlLastT < 120) {
        if (mode === 'y' && Math.abs(tlVelY) > 0.08) {
          const t0 = performance.now();
          tlScrollGlideRaf = requestAnimationFrame(() => tlScrollGlide(t0));
        } else if (mode === 'x' && !app.playing && Math.abs(tlVel) > 0.08) {
          const t0 = performance.now();
          tlGlideRaf = requestAnimationFrame(() => tlGlide(t0));
        }
      }
    });
    timelineArea.addEventListener('pointercancel', () => {
      cancelHold(); scrubbingTimeline = false; tlScrollMode = null;
      if (layerDrag) endLayerDrag();
      if (kfDrag) endKfDrag();
      if (clipDrag) endClipDrag();
    });

    function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
