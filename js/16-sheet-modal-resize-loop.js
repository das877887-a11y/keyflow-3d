    /* =====================================================
       16. SHEET MODAL, RESIZE & LOOP
    ===================================================== */
    const sheetModal = document.getElementById('sheetModal');
    const sheetModalTitle = document.getElementById('sheetModalTitle');
    const sheetModalBody = document.getElementById('sheetModalBody');

    function openSheetModal(title, items) {
      sheetModalTitle.textContent = title;
      sheetModalBody.innerHTML = '';
      items.forEach(item => {
        const b = document.createElement('button');
        b.className = 'sheet-option' + (item.danger ? ' danger' : '');
        b.innerHTML = `<span>${escapeHtml(item.label)}</span><small>${escapeHtml(item.sub || '')}</small>`;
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
    }
    window.addEventListener('resize', resizeViewport);

    function tick(now) {
      requestAnimationFrame(tick);
      if (editorScreen.classList.contains('active') && app.project) {
        if (app.playing) {
          const dt = Math.min(0.05, (now - app.lastTick) / 1000);
          const dur = app.project.duration || 0;
          if (dur <= 0) { app.playing = false; stopAllMediaPlayback(); updatePlayBtnUI(); } else {
          app.time += dt;
          if (app.time >= dur) {
            if (app.loop) {
              app.time = 0;
            } else {
              app.time = dur; app.playing = false;
              stopAllMediaPlayback(); updatePlayBtnUI();
            }
          }
          evaluateAll();
          updateTimeReadoutAndClips();
          syncDrawerSliders();
          }
        }
        renderer.render(scene, app.free3DMode ? orbitCamera : mainCamera);
      }
      app.lastTick = now;
    }

    renderHome();
    updateNewProjectSummary();
    requestAnimationFrame(tick);
  
