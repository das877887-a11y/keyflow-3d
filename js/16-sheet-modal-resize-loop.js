    /* =====================================================
       16. SHEET MODAL, RESIZE & LOOP
    ===================================================== */
    const sheetModal = document.getElementById('sheetModal');
    const sheetModalTitle = document.getElementById('sheetModalTitle');
    const sheetModalBody = document.getElementById('sheetModalBody');

    const SHEET_ICONS = {
  copy: '<svg width="18" height="18" viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  export: '<svg width="18" height="18" viewBox="0 0 24 24"><path d="M12 3v12m0-12l-4 4m4-4l4 4"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/></svg>',
  trash: '<svg width="18" height="18" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4a1.5 1.5 0 0 1 1.5-1.5h5A1.5 1.5 0 0 1 16 4v2"/><path d="M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14"/></svg>',
  dot: '<svg width="16" height="16" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/></svg>'
};

function openSheetModal(title, items) {
  sheetModalTitle.textContent = title;
  sheetModalBody.innerHTML = '';
  items.forEach(item => {
    const b = document.createElement('button');
    const tone = item.danger ? ' danger' : (item.tone ? ' tone-' + item.tone : '');
    b.className = 'sheet-option' + tone;
    const ico = SHEET_ICONS[item.icon] || (item.danger ? SHEET_ICONS.trash : SHEET_ICONS.dot);
    b.innerHTML = `
      <span class="so-ico">${ico}</span>
      <span class="so-text">
        <span class="so-lbl">${escapeHtml(item.label)}</span>
        ${item.sub ? `<small class="so-sub">${escapeHtml(item.sub)}</small>` : ''}
      </span>
      <svg class="so-chev" width="16" height="16" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>
    `;
    b.onclick = () => { sheetModal.classList.remove('open'); item.fn(); };
    sheetModalBody.appendChild(b);
  });
  sheetModal.classList.add('open');
}
document.getElementById('closeSheetModalBtn').onclick = () => sheetModal.classList.remove('open');
    sheetModal.onclick = e => { if (e.target === sheetModal) sheetModal.classList.remove('open'); };

    function resizeViewport() {
      if (!app.project || !editorScreen.classList.contains('active')) return;
      const aspect = (app.project.ratioW || 16) / (app.project.ratioH || 9);
      const availW = viewportStage.clientWidth - 20;
      const availH = viewportStage.clientHeight - 30;
      if (availW <= 0 || availH <= 0) return;

      let w = availW, h = w / aspect;
      if (h > availH) { h = availH; w = h * aspect; }
      w = Math.max(100, Math.floor(w)); h = Math.max(100, Math.floor(h));

      canvasShell.style.width = w + 'px';
      canvasShell.style.height = h + 'px';
      renderer.setSize(w, h, false);
      mainCamera.aspect = w / h; mainCamera.updateProjectionMatrix();
      orbitCamera.aspect = w / h; orbitCamera.updateProjectionMatrix();
      updateBoundingBoxOverlay();
      window._kfDirty = true;
    }
    window.addEventListener('resize', resizeViewport);

    function tick(now) {
      requestAnimationFrame(tick);
      if (editorScreen.classList.contains('active') && app.project) {
        if (app.playing) {
          const dt = Math.min(0.25, Math.max(0, (now - app.lastTick) / 1000));
          const dur = app.project.duration || 0;
          if (dur <= 0) { app.playing = false; stopAllMediaPlayback(); updatePlayBtnUI(); } else {
          const waitSeek = isAnyActiveMediaSeeking(now);
          const endT = window.kfPR ? kfPR.endT(dur) : dur;
          if (!waitSeek) app.time += dt * (window.kfPR ? kfPR.clock() : 1);
          if (app.time >= endT && !(window.kfPR && kfPR.atEnd(endT))) {
            if (app.loop) {
              app.time = window.kfPR ? kfPR.startT() : 0;
            } else {
              app.time = endT; app.playing = false;
              stopAllMediaPlayback(); updatePlayBtnUI();
              if (typeof guidesState !== 'undefined' && guidesState.quality === 'auto' && typeof applyPreviewQuality === 'function') applyPreviewQuality(false);
            }
          }
          evaluateAll();
          updateTimeReadoutAndClips();
          syncDrawerSliders();
          }
        }
        const panelDrag = Boolean(window._kfPanelDrag);
        if (!panelDrag && window.kfPR && kfPR.tick()) {
          window._kfDirty = false;
        } else if (app.playing || (!panelDrag && window._kfDirty !== false)) {
          renderer.render(scene, app.free3DMode ? orbitCamera : mainCamera);
          window._kfDirty = false;
          if (!panelDrag && window.kfPR) kfPR.afterRender();
        }
      }
      app.lastTick = now;
    }

    renderHome();
    updateNewProjectSummary();
    requestAnimationFrame(tick);
  
