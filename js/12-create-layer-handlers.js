    /* =====================================================
       12. CREATE LAYER HANDLERS
    ===================================================== */
    function addLayerToProject(layer, openTool = null) {
      pushHistory();
      app.project.layers.push(layer);
      buildLayerVisual(layer);
      app.selectedId = layer.id;
      app.activeTool = openTool;
      syncHierarchyAndTransforms();
      saveProjects();
      renderEditor();
    }

    function handleCreateClick(kind) {
      if (!app.project) return;
      const dur = app.project.duration || 5;

      if (kind === 'media') {
        openAddMediaScreen();
      } else if (kind === 'camera') {
        const count = app.project.layers.filter(l => l.type === 'cameraNull').length + 1;
        const id = 'cam-' + app.project.nextLayerId++;
        addLayerToProject(defaultLayerProps({
          id, type: 'cameraNull', name: `Camera ${count}`, is3D: true,
          start: 0, end: dur, camDist: 7.5, camZoom: 100, fov: 60,
          dofEnabled: false, dofTargetLayerId: null, dofFocusDist: 1404,
          dofAperture: 40, dofIrisShape: 'Circle', dofIrisRot: 0,
          dofBoost: 0, dofThreshold: 50, camParams: []
        }), 'camera');
      } else if (kind === 'text') {
        const id = 'text-' + app.project.nextLayerId++;
        addLayerToProject(defaultLayerProps({
          id, type: 'text', name: 'Keyflow Text', is3D: false, start: 0, end: dur,
          text: 'Keyflow Text', color: '#ffffff', glowColor: '#000000',
          font: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          fontName: 'Default', fontKind: 'System', fontWeight: 400, fontSize: 48, depth: 6
        }), 'edit');
      } else if (kind === '3d') {
        openSheetModal('Add 3D Object', [
          { label: '3D Cube', sub: 'Shaded + edges', fn: () => spawn3D('cube', '3D Cube', '#a855f7') },
          { label: '3D Sphere', sub: 'Smooth orb', fn: () => spawn3D('sphere', '3D Sphere', '#38bdf8') },
          { label: '3D Torus', sub: '3D Ring', fn: () => spawn3D('torus', '3D Torus', '#22c55e') },
          { label: '3D Pyramid', sub: '4-sided cone', fn: () => spawn3D('pyramid', '3D Pyramid', '#f472b6') }
        ]);
      } else if (kind === 'null') {
        const count = app.project.layers.filter(l => l.type === 'null').length + 1;
        const id = 'null-' + app.project.nextLayerId++;
        addLayerToProject(defaultLayerProps({
          id, type: 'null', name: `Null Object ${count}`, is3D: false, start: 0, end: dur
        }), null);
      } else if (kind === 'solid') {
        const p = app.project;
        const dims = computeResolutionDims(p.ratioW || 16, p.ratioH || 9, p.resolution || '1080p');
        const count = p.layers.filter(l => l.type === 'solid').length + 1;
        const id = 'solid-' + p.nextLayerId++;
        addLayerToProject(defaultLayerProps({
          id, type: 'solid', name: `Solid Color ${count}`,
          color: '#1A1A2E', solidW: dims.w, solidH: dims.h,
          pz: 0, start: 0, end: dur
        }), 'edit');
      } else if (kind === 'adjustment') {
        const ex = app.project.layers.find(l => l.type === 'adjustment');
        if (ex) { app.selectedId = ex.id; app.activeTool = 'edit'; renderEditor(); return; }
        const id = 'adj-' + app.project.nextLayerId++;
        addLayerToProject(defaultLayerProps({
          id, type: 'adjustment', name: 'Light & Tint', color: '#86efac', brightness: 1.0, start: 0, end: dur
        }), 'edit');
      } else if (kind === 'shape') {
        if (typeof toggleShapeBar === 'function') toggleShapeBar();
      } else if (kind === 'vector') {
        const count = app.project.layers.filter(l => l.type === 'vector').length + 1;
        const id = 'vec-' + app.project.nextLayerId++;
        addLayerToProject(defaultLayerProps({
          id, type: 'vector', name: `Path ${count}`, is3D: false,
          points: [], closed: false,
          strokeEnabled: true, strokeColor: '#22c55e', strokeWidth: 6,
          strokeCap: 'round', strokeJoin: 'round', strokeDash: 0,
          trimStart: 0, trimEnd: 100,
          fillEnabled: false, color: '#22c55e', fillOpacity: 1,
          start: 0, end: dur
        }), 'edit');
      }
    }

    function spawn3D(primitive, name, color) {
      addLayerToProject(defaultLayerProps({
        id: 'obj-' + app.project.nextLayerId++, type: '3d', primitive, name, color, is3D: true,
        pz: -0.6, rx: 20, ry: 30, scale: 0.9, start: 0, end: app.project.duration || 5
      }), 'move');
    }
    function spawnShape(shapeKind, name, color) {
      addLayerToProject(defaultLayerProps({
        id: 'shp-' + app.project.nextLayerId++, type: 'shape', shapeKind, name, color,
        start: 0, end: app.project.duration || 5
      }), 'move');
    }
    function spawnVector(vecKind, name, color) {
      addLayerToProject(defaultLayerProps({
        id: 'vec-' + app.project.nextLayerId++, type: 'vector', vecKind, name, color, is3D: true,
        start: 0, end: app.project.duration || 5
      }), 'move');
    }

    function deleteSelectedLayer() {
      const targets = (typeof lmGetSelectedLayers === 'function' && lmGetSelectedLayers().length)
        ? lmGetSelectedLayers()
        : (getSelectedLayer() ? [getSelectedLayer()] : []);
      if (!targets.length || !app.project) return;
      pushHistory();
      const ids = new Set(targets.map(l => l.id));
      app.project.layers.forEach(l => { if (ids.has(l.parentId)) l.parentId = null; });
      app.project.layers = app.project.layers.filter(l => !ids.has(l.id));
      app.selectedId = null; app.activeTool = null;
      if (typeof lmClearSelection === 'function') lmClearSelection();
      ids.forEach(id => {
        try {
          const obj = objectMap.get(id);
          if (obj) { if (obj.parent) obj.parent.remove(obj); disposeGroup(obj); }
        } catch (err) { console.warn(err); }
        objectMap.delete(id);
        try {
          const rm = runtimeMedia.get(id);
          if (rm && rm.el) rm.el.pause();
        } catch (err) { console.warn(err); }
        runtimeMedia.delete(id);
      });
      renderEditor();
      try { syncHierarchyAndTransforms(); } catch (err) { console.warn(err); }
      saveProjects();
    }
