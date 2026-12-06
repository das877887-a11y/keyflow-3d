    /* =====================================================
       5. GREEN DASHED BOUNDING BOX
    ===================================================== */
    const _box3 = new THREE.Box3();
    const _v = new THREE.Vector3();

    function updateBoundingBoxOverlay() {
      updateMotionPathOverlay();
      updateVectorOverlay();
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

      const w = canvasShell.clientWidth;
      const h = canvasShell.clientHeight;
      if (w <= 0 || h <= 0) return;

      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      const tb = sel.type === 'text' && obj.userData && obj.userData.textBounds;
      if (tb && obj.children.length) {
        const n = obj.children.length;
        const meshes = n > 1 ? [obj.children[n - 1], obj.children[n - 2]] : [obj.children[0]];
        const pts = [
          [tb.minX, tb.minY], [tb.maxX, tb.minY],
          [tb.minX, tb.maxY], [tb.maxX, tb.maxY]
        ];
        meshes.forEach(m => {
          pts.forEach(([lx, ly]) => {
            _v.set(lx, ly, 0).applyMatrix4(m.matrixWorld).project(mainCamera);
            const sx = (_v.x * 0.5 + 0.5) * w;
            const sy = (-_v.y * 0.5 + 0.5) * h;
            minX = Math.min(minX, sx); maxX = Math.max(maxX, sx);
            minY = Math.min(minY, sy); maxY = Math.max(maxY, sy);
          });
        });
        // ~2px sides, ~3.5px top/bottom clear gap inside the 1.6px border
        minX -= 3.5; maxX += 3.5;
        minY -= 5; maxY += 5;
      } else {
        _box3.setFromObject(obj);
        if (_box3.isEmpty()) { bboxOverlay.classList.remove('visible'); return; }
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
      }

      const rawW = maxX - minX, rawH = maxY - minY;
      const minDim = tb ? 16 : 24;
      const boxW = Math.max(minDim, rawW), boxH = Math.max(minDim, rawH);
      const adjX = minX - (boxW - rawW) * 0.5;
      const adjY = minY - (boxH - rawH) * 0.5;

      bboxOverlay.classList.toggle('bbox-text', sel.type === 'text');
      bboxOverlay.classList.toggle('bbox-3d', Boolean(sel.is3D));
      bboxOverlay.style.left = adjX + 'px';
      bboxOverlay.style.top = adjY + 'px';
      bboxOverlay.style.width = boxW + 'px';
      bboxOverlay.style.height = boxH + 'px';
      let keptHandle = false;
      Array.from(bboxOverlay.children).forEach(el => {
        if (!sel.is3D) { el.style.display = ''; return; }
        const h = el.dataset && el.dataset.handle;
        if (h && h !== 'rot' && !keptHandle && (h === 'br' || h === 'se' || h === 'scale')) {
          el.style.display = ''; keptHandle = true;
        } else {
          el.style.display = 'none';
        }
      });
      if (sel.is3D && !keptHandle) {
        const firstScale = bboxOverlay.querySelector('[data-handle]:not([data-handle="rot"])');
        if (firstScale) firstScale.style.display = '';
      }
      const anc = bboxOverlay.querySelector('.bbox-anchor');
      if (anc && !sel.is3D) {
        obj.getWorldPosition(_v).project(mainCamera);
        anc.style.left = ((_v.x * 0.5 + 0.5) * w - adjX) + 'px';
        anc.style.top = ((-_v.y * 0.5 + 0.5) * h - adjY) + 'px';
      }
      bboxOverlay.classList.add('visible');
    }
