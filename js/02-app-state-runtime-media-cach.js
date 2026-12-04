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

    const _hBig = new Map(), _hTok = new Map();
    function histReplacer(k, v) {
      if ((k === 'mediaSrc' || k === 'thumbSrc') && typeof v === 'string' && v.length > 2000 && v.startsWith('data:')) {
        let t = _hTok.get(v);
        if (!t) { t = '@hist' + _hTok.size; _hTok.set(v, t); _hBig.set(t, v); }
        return t;
      }
      return v;
    }
    function histReviver(k, v) { return (typeof v === 'string' && v.startsWith('@hist') && _hBig.has(v)) ? _hBig.get(v) : v; }
    function histClear() { _hBig.clear(); _hTok.clear(); }

    function pushHistory() {
      if (!app.project) return;
      const snap = JSON.stringify(app.project.layers, histReplacer);
      if (app.undoStack[app.undoStack.length - 1] === snap) return;
      app.undoStack.push(snap);
      if (app.undoStack.length > 30) app.undoStack.shift();
      app.redoStack = [];
      updateUndoRedoUI();
    }

    function undo() {
      if (!app.undoStack.length || !app.project) return;
      app.redoStack.push(JSON.stringify(app.project.layers, histReplacer));
      app.project.layers = JSON.parse(app.undoStack.pop(), histReviver);
      rebuildEntireScene();
      evaluateAll();
      renderEditor();
      saveProjects();
      updateUndoRedoUI();
    }

    function redo() {
      if (!app.redoStack.length || !app.project) return;
      app.undoStack.push(JSON.stringify(app.project.layers, histReplacer));
      app.project.layers = JSON.parse(app.redoStack.pop(), histReviver);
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
