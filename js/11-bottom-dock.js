    /* =====================================================
       11. BOTTOM DOCK
    ===================================================== */
    const CREATE_ITEMS = [
      { id: 'media', label: 'Media', svg: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="M21 15l-5-5L5 19"/>' },
      { id: '3d', label: '3D', svg: '<path d="M12 2l8.5 5v10L12 22l-8.5-5V7z"/><path d="M12 22V12M20.5 7L12 12 3.5 7"/>' },
      { id: 'text', label: 'Text', svg: '<path d="M9 5h10M14 5v14M10 19h8M4 9h4M4 13h3M4 17h4"/>' },
      { id: 'solid', label: 'Solid', svg: '<path d="M4 10l6-6M4 16L16 4M6 20L20 6M12 20l8-8M18 20l2-2"/>' },
      { id: 'adjustment', label: 'Adjust', svg: '<circle cx="12" cy="12" r="6"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/><path d="M12 6a6 6 0 0 1 0 12z" fill="currentColor" stroke="none"/>' },
      { id: 'null', label: 'Null', svg: '<path d="M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4M12 9v6M9 12h6"/>' },
      { id: 'shape', label: 'Shape', svg: '<circle cx="9.5" cy="9" r="3.5"/><path d="M11 19h9l-4.5-8z"/>' },
      { id: 'vector', label: 'Vector', svg: '<path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z"/><path d="M14 6l4 4"/>' },
      { id: 'camera', label: 'Camera', crown: true, svg: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>' }
    ];

    const LAYER_TOOLS = [
      { id: 'edit', label: 'Edit', svg: '<path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>' },
      { id: 'move', label: 'Move', svg: '<circle cx="12" cy="12" r="8"/><path d="M12 7v10M7 12h10"/>' },
      { id: 'mask', label: 'Mask', svg: '<rect x="3" y="5" width="18" height="14" rx="2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="4" fill="#050506" stroke="none"/>' },
      { id: 'puppet', label: 'Puppet', svg: '<circle cx="12" cy="6" r="2.2"/><path d="M12 8.5v5l-4 4.5M12 13.5l4 4.5M7 11.5h10"/>' },
      { id: 'parameters', label: 'Parameters', svg: '<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="#050506"/><circle cx="15" cy="12" r="2" fill="#050506"/><circle cx="10" cy="17" r="2" fill="#050506"/>' },
      { id: 'warp', label: 'Warp', crown: true, svg: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9.5h16M4 14.5h16M9.5 4v16M14.5 4v16"/>' },
      { id: 'effects', label: 'Effects', svg: '<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="currentColor" stroke="none"/><circle cx="18.5" cy="5.5" r="1.4" fill="currentColor" stroke="none"/>' },
      { id: 'blending', label: 'Blending', svg: '<path d="M12 3.5C12 3.5 6 10.5 6 14.5a6 6 0 0 0 12 0c0-4-6-11-6-11z"/>' },
      { id: 'speed', label: 'Speed', svg: '<polygon points="3 7 12 12 3 17"/><polygon points="21 7 12 12 21 17"/>' },
      { id: 'volume', label: 'Volume', svg: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5.5a9.5 9.5 0 0 1 0 13"/>' }
    ];

    function renderBottomDock() {
      closeShapeBar();
      close3DMenu();
      bottomDock.innerHTML = '';
      const sel = getSelectedLayer();
      dockBackBtn.classList.toggle('visible', Boolean(sel));

      if (!sel) {
        CREATE_ITEMS.forEach(item => {
          const btn = document.createElement('button');
          btn.className = 'dock-item create-mode';
          btn.innerHTML = `${item.crown ? '<span class="crown-dot">♛</span>' : ''}<svg width="21" height="21" viewBox="0 0 24 24">${item.svg}</svg><span>${item.label}</span>`;
          btn.onclick = () => handleCreateClick(item.id);
          bottomDock.appendChild(btn);
        });
        return;
      }

      const CAM_TOOLS = [
        LAYER_TOOLS.find(t => t.id === 'move'),
        { id: 'camera', label: 'Camera', svg: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>' },
        LAYER_TOOLS.find(t => t.id === 'parameters')
      ];
      const LIGHT_TOOLS = [
        LAYER_TOOLS.find(t => t.id === 'move'),
        { id: 'edit', label: 'Light', svg: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>' },
        LAYER_TOOLS.find(t => t.id === 'parameters')
      ];
      const ADJ_TOOLS = LAYER_TOOLS.filter(t => ['edit', 'move', 'parameters', 'effects', 'blending', 'speed', 'volume'].includes(t.id));
      const SCENE_TOOLS = [
        { id: 'scene', label: 'Scene', svg: '<path d="M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4"/><circle cx="12" cy="12" r="3.5"/>' },
        { id: 'enter', label: 'Enter', svg: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="3" y1="12" x2="15" y2="12"/>' },
        LAYER_TOOLS.find(t => t.id === 'move'),
        ...LAYER_TOOLS.filter(t => ['mask', 'parameters', 'effects', 'blending'].includes(t.id))
      ];
      const TEXT_TOOLS = [
        LAYER_TOOLS[0],
        { id: 'animate', label: 'Animate', svg: '<path d="M5 19c4 0 5-14 14-14"/><circle cx="5" cy="19" r="2" fill="currentColor" stroke="none"/><circle cx="19" cy="5" r="2" fill="currentColor" stroke="none"/>' },
        ...LAYER_TOOLS.slice(1)
      ];
      const W3D_TOOLS = [
        { id: 'w3d', label: '3D Scene', svg: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4 18c2-2 14-2 16 0"/>' },
        LAYER_TOOLS.find(t => t.id === 'move'),
        ...LAYER_TOOLS.filter(t => ['mask', 'parameters', 'effects', 'blending'].includes(t.id))
      ];
      const W3DM_TOOLS = [
        { id: 'w3d', label: 'Model', svg: '<path d="M12 2l8.5 5v10L12 22l-8.5-5V7z"/><path d="M12 22V12M20.5 7L12 12 3.5 7"/>' },
        LAYER_TOOLS.find(t => t.id === 'move')
      ];
      const W3DC_TOOLS = [
        { id: 'w3d', label: '3D Cam', svg: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>' },
        LAYER_TOOLS.find(t => t.id === 'move')
      ];
      const tools = sel.type === 'world3d' ? W3D_TOOLS : sel.type === 'world3dModel' ? W3DM_TOOLS : sel.type === 'world3dCam' ? W3DC_TOOLS : sel.type === 'cameraNull'
        ? CAM_TOOLS
        : (sel.type === 'light3d'
          ? LIGHT_TOOLS
          : (sel.type === 'scene3d'
            ? SCENE_TOOLS
            : (sel.type === 'adjustment'
              ? ADJ_TOOLS
              : (sel.type === 'null'
                ? LAYER_TOOLS.filter(t => ['edit', 'move', 'parameters', 'effects', 'blending', 'speed'].includes(t.id))
                : (sel.type === 'text' ? TEXT_TOOLS : ((sel.type === 'video' || sel.type === 'audio')
                  ? [LAYER_TOOLS[0], { id: 'captions', label: 'Captions', svg: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 11h4M13 11h4M7 15h6M15 15h2"/>' }, ...LAYER_TOOLS.slice(1)]
                  : LAYER_TOOLS))))));
      tools.forEach(t => {
        const isActive = app.activeTool === t.id;
        const btn = document.createElement('button');
        btn.className = 'dock-item' + (isActive ? ' active' : '');
        btn.innerHTML = `
          ${t.crown ? '<span class="crown-dot">♛</span>' : ''}
          <svg width="20" height="20" viewBox="0 0 24 24">${t.svg}</svg>
          <span>${t.label}</span>
        `;
        btn.onclick = () => {
          if (t.id === 'enter' && typeof enterScene3D === 'function') enterScene3D(sel);
          else { app.activeTool = app.activeTool === t.id ? null : t.id; renderEditor(); }
        };
        bottomDock.appendChild(btn);
      });
    }

    function toggleMake3D(sel) {
      if (!sel) return;
      pushHistory();
      const multi = (typeof lmMenuState !== 'undefined' && lmMenuState.multiSelect) ? lmGetSelectedLayers() : [];
      const targets = multi.length > 1 ? multi.filter(l => !['cameraNull', 'adjustment', 'audio'].includes(l.type)) : [sel];
      if (!targets.length) return;
      const on = !(targets.includes(sel) ? sel : targets[0]).is3D;
      targets.forEach(l => { l.is3D = on; if (l.type === 'text') buildLayerVisual(l); });
      if (on && targets.length === 1) app.activeTool = 'move';
      syncHierarchyAndTransforms();
      saveProjects();
      renderEditor();
      showToast(targets.length > 1 ? (on ? '3D enabled on ' : '2D set on ') + targets.length + ' layers' : (on ? '3D Layer Enabled (X/Y/Z unlocked)' : 'Switched to 2D Layer'));
    }

    function deselectLayer() {
      app.selectedId = null;
      app.activeTool = null;
      lmClearSelection();
      renderEditor();
      syncHierarchyAndTransforms();
    }
    dockBackBtn.onclick = deselectLayer;
    document.getElementById('deselectLayerTopBtn').onclick = deselectLayer;
    topMake3DBtn.onclick = () => toggleMake3D(getSelectedLayer());
    topAutoKeySwitch.onclick = () => {
      app.autoKey = !app.autoKey;
      topAutoKeySwitch.classList.toggle('on', app.autoKey);
      showToast(app.autoKey ? 'Auto-Key ON' : 'Auto-Key OFF');
    };
    document.getElementById('topParentBtn').onclick = () => {
      app.activeTool = app.activeTool === 'parent' ? null : 'parent';
      renderEditor();
    };
    document.getElementById('topLayerMoreBtn').onclick = () => {
      const sel = getSelectedLayer();
      if (!sel) return;
      openSheetModal(sel.name, [
        { label: 'Duplicate Layer', sub: 'Clone with keyframes & FX', fn: () => {
          pushHistory();
          const copy = JSON.parse(JSON.stringify(sel));
          copy.id = sel.type.slice(0, 3) + '-' + app.project.nextLayerId++;
          copy.name = sel.name + ' (copy)';
          const origTex = runtimeMedia.get(sel.id)?.texture;
          if (origTex && sel.type === 'media') runtimeMedia.set(copy.id, { texture: origTex });
          app.project.layers.push(copy);
          buildLayerVisual(copy);
          lmClearSelection();
          app.selectedId = null;
          app.activeTool = null;
          saveProjects(); evaluateAll(); renderEditor();
        }},
        { label: 'Reset Transform', sub: 'Center position, rotation & scale', fn: () => {
          pushHistory();
          sel.px = 0; sel.py = 0; sel.pz = 0; sel.rx = 0; sel.ry = 0; sel.rz = 0; sel.scale = 1;
          syncHierarchyAndTransforms(); saveProjects(); renderEditor();
        }},
        { label: 'Delete Layer', sub: 'Remove from timeline', danger: true, fn: deleteSelectedLayer }
      ]);
    };
