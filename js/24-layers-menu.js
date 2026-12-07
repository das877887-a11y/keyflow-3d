/* ===== 24. MIDDLE BAR: LAYERS & CLIPBOARD POPOVER ===== */
const layersMenu = document.getElementById('layersMenu');
const layersToggleBtnEl = document.getElementById('layersToggleBtn');
const LM_PRESET_KEY = 'keyflow_layer_presets_v1';

const lmMenuState = {
  clipboard: [],
  multiSelect: false,
  selectedIds: new Set(),
  showAllKeyframes: false,
  presets: (() => { try { return JSON.parse(localStorage.getItem(LM_PRESET_KEY) || '[]'); } catch { return []; } })()
};

function lmSavePresets() {
  try { localStorage.setItem(LM_PRESET_KEY, JSON.stringify(lmMenuState.presets)); } catch {}
}

function closeLayersMenu() {
  if (layersMenu) layersMenu.classList.remove('open');
  if (layersToggleBtnEl) layersToggleBtnEl.classList.remove('menu-open');
}

function lmClearSelection() {
  lmMenuState.multiSelect = false;
  lmMenuState.selectedIds.clear();
}

function lmIsLayerSelected(id) {
  if (lmMenuState.multiSelect) return lmMenuState.selectedIds.has(id);
  return app.selectedId === id;
}

function lmGetSelectedLayers() {
  if (!app.project) return [];
  if (lmMenuState.multiSelect && lmMenuState.selectedIds.size > 0) {
    return app.project.layers.filter(l => lmMenuState.selectedIds.has(l.id));
  }
  const sel = getSelectedLayer();
  return sel ? [sel] : [];
}

function lmHandleClipTap(id) {
  if (!lmMenuState.multiSelect) return false;
  if (lmMenuState.selectedIds.has(id)) {
    lmMenuState.selectedIds.delete(id);
  } else {
    lmMenuState.selectedIds.add(id);
  }
  const remaining = Array.from(lmMenuState.selectedIds);
  app.selectedId = remaining.length ? remaining[remaining.length - 1] : null;
  if (!remaining.length) lmMenuState.multiSelect = false;
  renderEditor();
  syncHierarchyAndTransforms();
  return true;
}

function lmCloneLayerObject(src, startOffset = 0, nameSuffix = '') {
  const copy = JSON.parse(JSON.stringify(src));
  copy.id = src.type.slice(0, 3) + '-' + app.project.nextLayerId++;
  if (nameSuffix) copy.name = src.name + nameSuffix;
  if (startOffset !== 0) {
    copy.start = Number(((src.start || 0) + startOffset).toFixed(2));
    copy.end = Number(((src.end ?? (app.project.duration || 5)) + startOffset).toFixed(2));
    (copy.keyframes || []).forEach(k => {
      k.time = Number((k.time + startOffset).toFixed(3));
    });
    shiftSubKfs(copy, startOffset);
  }
  const origMedia = runtimeMedia.get(src.id);
  if (origMedia && origMedia.texture && src.type === 'media') {
    runtimeMedia.set(copy.id, { texture: origMedia.texture });
  }
  return copy;
}

function lmCopyLayers() {
  const targets = lmGetSelectedLayers();
  if (!targets.length) return;
  lmMenuState.clipboard = targets.map(l => ({
    data: JSON.parse(JSON.stringify(l)),
    origId: l.id
  }));
  showToast(`Copied ${targets.length} layer${targets.length > 1 ? 's' : ''}`);
}

function lmPasteLayers() {
  if (!lmMenuState.clipboard.length || !app.project) return;
  pushHistory();
  const minStart = Math.min(...lmMenuState.clipboard.map(c => c.data.start || 0));
  const delta = Number((app.time - minStart).toFixed(2));
  const newIds = [];

  lmMenuState.clipboard.forEach(item => {
    const copy = JSON.parse(JSON.stringify(item.data));
    copy.id = copy.type.slice(0, 3) + '-' + app.project.nextLayerId++;
    copy.start = Math.max(0, Number(((copy.start || 0) + delta).toFixed(2)));
    copy.end = Math.max(copy.start + 0.25, Number(((copy.end ?? 5) + delta).toFixed(2)));
    (copy.keyframes || []).forEach(k => {
      k.time = Math.max(0, Number((k.time + delta).toFixed(3)));
    });
    shiftSubKfs(copy, delta);
    const origMedia = runtimeMedia.get(item.origId);
    if (origMedia && origMedia.texture && copy.type === 'media') {
      runtimeMedia.set(copy.id, { texture: origMedia.texture });
    }
    ensureProjectDuration(copy.end);
    app.project.layers.push(copy);
    buildLayerVisual(copy);
    newIds.push(copy.id);
  });

  if (newIds.length > 1) {
    lmMenuState.multiSelect = true;
    lmMenuState.selectedIds = new Set(newIds);
  } else {
    lmClearSelection();
  }
  app.selectedId = newIds[newIds.length - 1] || null;
  saveProjects();
  evaluateAll();
  renderEditor();
  showToast(`Pasted ${newIds.length} layer${newIds.length > 1 ? 's' : ''}`);
}

function lmPasteProperties(srcOverride) {
  const targets = lmGetSelectedLayers();
  if ((!srcOverride && !lmMenuState.clipboard.length) || !targets.length) return;
  const src = srcOverride || lmMenuState.clipboard[0].data;
  const PROP_KEYS = [
    'px', 'py', 'pz', 'ax', 'ay', 'rx', 'ry', 'rz', 'scale', 'flipX', 'flipY',
    'opacity', 'brightness', 'contrast', 'saturation',
    'maskType', 'maskFeather', 'maskInvert',
    'puppetBendX', 'puppetBendY', 'puppetTwist', 'puppetSway',
    'warpWaveAmp', 'warpWaveFreq', 'warpBulge',
    'fxRgbSplit', 'fxVignette', 'fxPixelate', 'fxShake',
    'blendMode', 'ease'
  ];

  pushHistory();
  targets.forEach(dst => {
    PROP_KEYS.forEach(k => {
      if (src[k] !== undefined) dst[k] = src[k];
    });
    if (src.expressions) dst.expressions = JSON.parse(JSON.stringify(src.expressions));
    if (src.keyframes && src.keyframes.length) {
      const srcBase = src.start || 0;
      const dstBase = dst.start || 0;
      dst.keyframes = src.keyframes.map(k => ({
        ...JSON.parse(JSON.stringify(k)),
        time: Number((dstBase + Math.max(0, k.time - srcBase)).toFixed(3))
      }));
    }
  });

  saveProjects();
  evaluateAll();
  renderEditor();
  showToast(`Pasted properties to ${targets.length} layer${targets.length > 1 ? 's' : ''}`);
}

function lmDuplicateLayers() {
  const targets = lmGetSelectedLayers();
  if (!targets.length || !app.project) return;
  pushHistory();
  const newIds = [];
  targets.forEach(src => {
    const copy = lmCloneLayerObject(src, 0, ' (copy)');
    const idx = app.project.layers.indexOf(src);
    app.project.layers.splice(idx + 1, 0, copy);
    buildLayerVisual(copy);
    newIds.push(copy.id);
  });

  lmClearSelection();
  app.selectedId = null;
  app.activeTool = null;
  saveProjects();
  evaluateAll();
  renderEditor();
  showToast(`Duplicated ${newIds.length} layer${newIds.length > 1 ? 's' : ''}`);
}

function lmOpenPresetsModal() {
  const targets = lmGetSelectedLayers();
  const rows = [];
  if (targets.length) {
    rows.push({
      label: 'Save Selected as Preset',
      sub: `Save ${targets[0].name} transform, keyframes & FX`,
      fn: () => {
        const name = window.prompt('Preset name:', targets[0].name + ' Preset');
        if (!name || !name.trim()) return;
        lmMenuState.presets.unshift({
          name: name.trim(),
          data: JSON.parse(JSON.stringify(targets[0]))
        });
        if (lmMenuState.presets.length > 15) lmMenuState.presets.pop();
        lmSavePresets();
        showToast('Preset saved');
      }
    });
  }
  lmMenuState.presets.forEach((p, idx) => {
    rows.push({
      label: p.name,
      sub: targets.length ? 'Apply to selected layer' : 'Select a layer to apply',
      fn: () => {
        if (!targets.length) { showToast('Select a layer first'); return; }
        lmPasteProperties(p.data);
      }
    });
  });
  if (!rows.length) {
    showToast('Select a layer to save a preset');
    return;
  }
  openSheetModal('Layer Presets', rows);
}

function lmGroupSelectedLayers() {
  const targets = lmGetSelectedLayers().filter(l => !['cameraNull', 'adjustment', 'audio'].includes(l.type));
  if (!targets.length || !app.project) {
    showToast('Select visual layers to group');
    return;
  }
  pushHistory();
  const minStart = Math.min(...targets.map(l => l.start || 0));
  const maxEnd = Math.max(...targets.map(l => l.end ?? (app.project.duration || 5)));
  const groupId = 'null-' + app.project.nextLayerId++;
  const groupLayer = defaultLayerProps({
    id: groupId,
    type: 'null',
    name: `Group ${app.project.nextLayerId - 1}`,
    is3D: true,
    start: minStart,
    end: maxEnd
  });

  app.project.layers.push(groupLayer);
  buildLayerVisual(groupLayer);
  targets.forEach(l => { l.parentId = groupId; });

  lmClearSelection();
  app.selectedId = groupId;
  saveProjects();
  syncHierarchyAndTransforms();
  renderEditor();
  showToast(`Grouped ${targets.length} layer${targets.length > 1 ? 's' : ''}`);
}

function renderLayersMenu() {
  if (!app.project) return;
  const targets = lmGetSelectedLayers();
  const hasSel = targets.length > 0;
  const hasClip = lmMenuState.clipboard.length > 0;
  const clipCount = lmMenuState.clipboard.length;
  const clipLabel = hasClip
    ? `Clipboard · ${clipCount} layer${clipCount > 1 ? 's' : ''}`
    : 'Clipboard · Empty';

  const copySvg = '<svg width="20" height="20" viewBox="0 0 24 24"><rect x="8" y="8" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>';
  const pasteSvg = '<svg width="20" height="20" viewBox="0 0 24 24"><rect x="6" y="4" width="12" height="16" rx="2"/><path d="M9 4.5h6V7H9z"/></svg>';
  const propSvg = '<svg width="20" height="20" viewBox="0 0 24 24"><rect x="4" y="4" width="12" height="5" rx="1.5"/><path d="M16 6.5h3v4h-7v4"/><path d="M12 14.5v5"/></svg>';
  const dupSvg = '<svg width="20" height="20" viewBox="0 0 24 24"><rect x="8" y="8" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/><path d="M13.5 11v5M11 13.5h5"/></svg>';
  const presetSvg = '<svg width="20" height="20" viewBox="0 0 24 24"><path d="M6 4h12a1 1 0 0 1 1 1v15l-7-4-7 4V5a1 1 0 0 1 1-1z"/><path d="M12 8v5M9.5 10.5h5"/></svg>';

  const selAllSvg = '<svg width="20" height="20" viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2" stroke-dasharray="2.5 2.5"/><rect x="8.5" y="8.5" width="7" height="7" rx="1"/></svg>';
  const selMultiSvg = '<svg width="20" height="20" viewBox="0 0 24 24"><polyline points="4 8 6.5 10.5 10.5 6.5"/><line x1="13" y1="8.5" x2="20" y2="8.5"/><polyline points="4 15.5 6.5 18 10.5 14"/><line x1="13" y1="16" x2="20" y2="16"/></svg>';
  const groupSvg = '<svg width="20" height="20" viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="currentColor" stroke="none"/><path d="M12 10.5v5M9.5 13h5" stroke="#1b1d21" stroke-width="2"/></svg>';
  const kfPathSvg = '<svg width="20" height="20" viewBox="0 0 24 24"><polyline points="4 16 9 10 14 14 20 7"/></svg>';

  layersMenu.innerHTML = `
    <div class="lym-scroll">
      <div class="lym-head">${clipLabel}</div>
      <div class="lym-bar">
        <button class="lym-act ${hasSel ? '' : 'disabled'}" data-lym-act="copy"><i class="fly-tile">${copySvg}</i><span>Copy</span></button>
        <button class="lym-act ${hasClip ? '' : 'disabled'}" data-lym-act="paste"><i class="fly-tile">${pasteSvg}</i><span>Paste</span></button>
        <button class="lym-act ${(hasClip && hasSel) ? '' : 'disabled'}" data-lym-act="props"><i class="fly-tile">${propSvg}</i><span>Properties</span></button>
        <button class="lym-act ${hasSel ? '' : 'disabled'}" data-lym-act="dup"><i class="fly-tile">${dupSvg}</i><span>Duplicate</span></button>
        <button class="lym-act ${(hasSel || lmMenuState.presets.length) ? '' : 'disabled'}" data-lym-act="preset"><i class="fly-tile">${presetSvg}</i><span>Preset</span></button>
      </div>
      <div class="lym-list">
        <button class="lym-item ${app.project.layers.length ? '' : 'disabled'}" data-lym-act="selAll"><i class="fly-tile">${selAllSvg}</i><span class="fly-txt"><b>Select All Layers</b><small>Pick every layer</small></span></button>
        <button class="lym-item ${lmMenuState.multiSelect ? 'active' : ''}" data-lym-act="selMulti"><i class="fly-tile">${selMultiSvg}</i><span class="fly-txt"><b>Select Multiple Layers</b><small>Tap layers to add or remove</small></span></button>
        <button class="lym-item ${hasSel ? '' : 'disabled'}" data-lym-act="group"><i class="fly-tile">${groupSvg}</i><span class="fly-txt"><b>Group Layers</b><small>Combine selected layers</small></span></button>
        <button class="lym-item ${lmMenuState.showAllKeyframes ? 'active' : ''}" data-lym-act="showKfs"><i class="fly-tile">${kfPathSvg}</i><span class="fly-txt"><b>Show All Keyframes</b><small>See every keyframe on the timeline</small></span></button>
      </div>
    </div>
  `;

  layersMenu.querySelectorAll('.lym-bar .lym-act, .lym-list .lym-item').forEach((el, idx) => {
    el.style.setProperty('--i', idx);
  });

  layersMenu.querySelectorAll('[data-lym-act]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation();
      const act = btn.dataset.lymAct;
      closeLayersMenu();
      if (act === 'copy') lmCopyLayers();
      else if (act === 'paste') lmPasteLayers();
      else if (act === 'props') lmPasteProperties();
      else if (act === 'dup') lmDuplicateLayers();
      else if (act === 'preset') lmOpenPresetsModal();
      else if (act === 'selAll') {
        if (!app.project.layers.length) return;
        lmMenuState.multiSelect = true;
        lmMenuState.selectedIds = new Set(app.project.layers.map(l => l.id));
        app.selectedId = app.project.layers[app.project.layers.length - 1].id;
        renderEditor();
        syncHierarchyAndTransforms();
        showToast(`Selected ${lmMenuState.selectedIds.size} layers`);
      } else if (act === 'selMulti') {
        lmMenuState.multiSelect = !lmMenuState.multiSelect;
        if (lmMenuState.multiSelect) {
          lmMenuState.selectedIds = new Set(app.selectedId ? [app.selectedId] : []);
          showToast('Tap clips on timeline to multi-select');
        } else {
          lmMenuState.selectedIds.clear();
          showToast('Multi-select OFF');
        }
        renderTimeline();
      } else if (act === 'group') {
        lmGroupSelectedLayers();
      } else if (act === 'showKfs') {
        lmMenuState.showAllKeyframes = !lmMenuState.showAllKeyframes;
        renderTimeline();
        showToast(lmMenuState.showAllKeyframes ? 'Showing all keyframes' : 'Showing selected layer keyframes');
      }
    };
  });
}

function positionLayersMenu() {
  if (!layersMenu || !layersToggleBtnEl) return;
  const ed = document.getElementById('editorScreen') || editorScreen;
  if (!ed) return;
  const edRect = ed.getBoundingClientRect();
  const bar = layersToggleBtnEl.closest('.mid-bar');
  const bRect = layersToggleBtnEl.getBoundingClientRect();
  const barRect = bar ? bar.getBoundingClientRect() : bRect;
  const margin = 10, tipGap = 10, tipPad = 18;
  const safeBottom = parseFloat(getComputedStyle(layersMenu).scrollMarginBottom) || 0;
  const minTop = margin;
  const maxBottom = Math.max(minTop + 80, Math.floor(edRect.height - margin - safeBottom));
  const availW = Math.max(220, Math.floor(edRect.width - margin * 2));

  layersMenu.style.bottom = 'auto';
  layersMenu.style.maxHeight = '';
  const scrollBox = layersMenu.querySelector('.lym-scroll');
  const menuW = Math.min(layersMenu.offsetWidth || 340, availW);
  const natH = Math.max(scrollBox ? scrollBox.scrollHeight + 16 : layersMenu.scrollHeight, 120);

  const belowTop = Math.round(barRect.bottom - edRect.top + tipGap);
  const spaceBelow = Math.max(0, maxBottom - belowTop);
  const aboveBottom = Math.round(barRect.top - edRect.top - tipGap);
  const spaceAbove = Math.max(0, aboveBottom - minTop);

  let dir, top, maxH;
  if (natH <= spaceBelow) {
    dir = 'down';
    top = belowTop;
    maxH = spaceBelow;
  } else if (natH <= spaceAbove) {
    dir = 'up';
    top = aboveBottom - natH;
    maxH = spaceAbove;
  } else if (spaceAbove >= spaceBelow && spaceAbove >= 80) {
    dir = 'up';
    top = minTop;
    maxH = spaceAbove;
  } else if (spaceBelow >= 80) {
    dir = 'down';
    top = belowTop;
    maxH = spaceBelow;
  } else {
    dir = 'up';
    top = minTop;
    maxH = Math.max(80, maxBottom - minTop);
  }

  const cx = (bRect.left + bRect.width / 2) - edRect.left;
  const left = clamp(
    Math.round(cx - menuW / 2),
    margin,
    Math.max(margin, Math.round(edRect.width - menuW - margin))
  );
  const tipX = typeof window.kfClampTip === 'function'
    ? window.kfClampTip(cx - left, menuW, tipPad)
    : clamp(Math.round(cx - left), tipPad, Math.max(tipPad, Math.round(menuW - tipPad)));

  layersMenu.dataset.dir = dir;
  layersMenu.style.top = top + 'px';
  layersMenu.style.left = left + 'px';
  layersMenu.style.maxHeight = Math.floor(maxH) + 'px';
  layersMenu.style.setProperty('--tip-x', tipX + 'px');
  layersMenu.style.transformOrigin = tipX + 'px ' + (dir === 'up' ? 'bottom' : 'top');
}

if (layersToggleBtnEl) {
  layersToggleBtnEl.onclick = e => {
    e.stopPropagation();
    closeGuidesMenu();
    closeQualityMenu();
    if (typeof close3DMenu === 'function') close3DMenu();
    if (typeof closeShapeBar === 'function') closeShapeBar();
    if (layersMenu.classList.contains('open')) {
      closeLayersMenu();
    } else {
      renderLayersMenu();
      positionLayersMenu();
      void layersMenu.offsetWidth;
      layersMenu.classList.add('open');
      layersToggleBtnEl.classList.add('menu-open');
    }
  };
}

window.addEventListener('resize', () => {
  if (layersMenu && layersMenu.classList.contains('open')) positionLayersMenu();
});
window.addEventListener('orientationchange', () => {
  if (layersMenu && layersMenu.classList.contains('open')) setTimeout(positionLayersMenu, 60);
});

document.addEventListener('click', e => {
  if (
    layersMenu &&
    layersMenu.classList.contains('open') &&
    !layersMenu.contains(e.target) &&
    !(layersToggleBtnEl && layersToggleBtnEl.contains(e.target))
  ) {
    closeLayersMenu();
  }
});
