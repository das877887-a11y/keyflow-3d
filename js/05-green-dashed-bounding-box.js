    /* =====================================================
       5. GREEN DASHED BOUNDING BOX
    ===================================================== */
    const _box3 = new THREE.Box3();
    const _v = new THREE.Vector3();

    function updateBoundingBoxOverlay() {
      if (typeof updateMotionPathOverlay === 'function') updateMotionPathOverlay();
      if (typeof updateVectorOverlay === 'function') updateVectorOverlay();
      const sel = getSelectedLayer();
      if (!sel || app.free3DMode || ['cameraNull', 'adjustment', 'audio', 'null', 'light3d', 'scene3d'].includes(sel.type) || (sel.type === 'vector' && app.activeTool === 'edit') || (typeof rangePanelState !== 'undefined' && rangePanelState.dragging)) {
        bboxOverlay.classList.remove('visible');
        return;
      }
      const obj = objectMap.get(sel.id);
      if (!obj || !obj.visible) {
        bboxOverlay.classList.remove('visible');
        return;
      }

      scene.updateMatrixWorld(true);
      mainCamera.updateMatrixWorld(true);
      _box3.setFromObject(obj);
      if (_box3.isEmpty()) { bboxOverlay.classList.remove('visible'); return; }

      const w = canvasShell.clientWidth;
      const h = canvasShell.clientHeight;
      if (w <= 0 || h <= 0) return;

      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      const corners = [
        [_box3.min.x, _box3.min.y, _box3.min.z], [_box3.min.x, _box3.min.y, _box3.max.z],
        [_box3.min.x, _box3.max.y, _box3.min.z], [_box3.min.x, _box3.max.y, _box3.max.z],
        [_box3.max.x, _box3.min.y, _box3.min.z], [_box3.max.x, _box3.min.y, _box3.max.z],
        [_box3.max.x, _box3.max.y, _box3.min.z], [_box3.max.x, _box3.max.y, _box3.max.z]
      ];
      corners.forEach(([x, y, z]) => {
        _v.set(x, y, z).project(mainCamera);
        const sx = (_v.x * 0.5 + 0.5) * w;
        const sy = (-_v.y * 0.5 + 0.5) * h;
        minX = Math.min(minX, sx); maxX = Math.max(maxX, sx);
        minY = Math.min(minY, sy); maxY = Math.max(maxY, sy);
      });

      bboxOverlay.style.left = minX + 'px';
      bboxOverlay.style.top = minY + 'px';
      bboxOverlay.style.width = Math.max(24, maxX - minX) + 'px';
      bboxOverlay.style.height = Math.max(24, maxY - minY) + 'px';
      const anc = bboxOverlay.querySelector('.bbox-anchor');
      if (anc) {
        obj.getWorldPosition(_v).project(mainCamera);
        anc.style.left = ((_v.x * 0.5 + 0.5) * w - minX) + 'px';
        anc.style.top = ((-_v.y * 0.5 + 0.5) * h - minY) + 'px';
      }
      bboxOverlay.classList.add('visible');
    }
