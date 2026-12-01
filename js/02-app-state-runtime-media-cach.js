    /* =====================================================
       2. APP STATE & RUNTIME MEDIA CACHE
    ===================================================== */
    const runtimeMedia = new Map(); // layerId -> { el?, texture?, src? }

    const app = {
      projects: loadProjects(),
      project: null,
      draft: { ratioLabel: '16:9', ratioW: 16, ratioH: 9, isCustom: false, resolution: '1080p', fps: 30 },
      addMediaKind: 'photos',
      addMediaPlace: 'sequence',
      time: 0,
      playing: false,
      lastTick: 0,
      showGrid: false,
      fullViewport: false,
      free3DMode: false,
      autoKey: true,
      freeOrbit: { yaw: 0.45, pitch: 0.25, dist: 10 },
      selectedId: null,
      activeTool: null,
      undoStack: [],
      redoStack: []
    };

    function showToast(msg) {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.classList.add('show');
      clearTimeout(el._t);
      el._t = setTimeout(() => el.classList.remove('show'), 2600);
    }

    function pushHistory() {
      if (!app.project) return;
      const snap = JSON.stringify(app.project.layers);
      if (app.undoStack[app.undoStack.length - 1] === snap) return;
      app.undoStack.push(snap);
      if (app.undoStack.length > 30) app.undoStack.shift();
      app.redoStack = [];
      updateUndoRedoUI();
    }

    function undo() {
      if (!app.undoStack.length || !app.project) return;
      app.redoStack.push(JSON.stringify(app.project.layers));
      app.project.layers = JSON.parse(app.undoStack.pop());
      rebuildEntireScene();
      evaluateAll();
      renderEditor();
      saveProjects();
      updateUndoRedoUI();
    }

    function redo() {
      if (!app.redoStack.length || !app.project) return;
      app.undoStack.push(JSON.stringify(app.project.layers));
      app.project.layers = JSON.parse(app.redoStack.pop());
      rebuildEntireScene();
      evaluateAll();
      renderEditor();
      saveProjects();
      updateUndoRedoUI();
    }

    function updateUndoRedoUI() {
      document.getElementById('undoBtn').disabled = app.undoStack.length === 0;
      document.getElementById('redoBtn').disabled = app.redoStack.length === 0;
    }
