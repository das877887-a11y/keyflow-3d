    /* =====================================================
       13. INSPECTOR DRAWER
    ===================================================== */
    function renderInspectorDrawer() {
      const sel = getSelectedLayer();
      ['closeMovePanel', 'closeTextPanel', 'closeSolidPanel', 'closeVectorPanel', 'closeCameraPanel', 'closeLightPanel', 'closeScene3DPanel', 'closeParamsPanel', 'closeEffectsPanel', 'closeBlendingPanel', 'closeMaskPanel'].forEach(fn => {
        if (typeof window[fn] === 'function') window[fn]();
      });
      if (!sel || !app.activeTool) {
        inspectorDrawer.classList.remove('open');
        inspectorDrawer.innerHTML = '';
        if (typeof closeMovePanel === 'function') closeMovePanel();
        if (typeof closeTextPanel === 'function') closeTextPanel();
        if (typeof closeSolidPanel === 'function') closeSolidPanel();
      if (typeof closeVectorPanel === 'function') closeVectorPanel();
      if (typeof closeCameraPanel === 'function') closeCameraPanel();
        return;
      }
      if (app.activeTool === 'mask' && typeof openMaskPanel === 'function') {
        inspectorDrawer.classList.remove('open');
        inspectorDrawer.innerHTML = '';
        openMaskPanel();
        return;
      }
      if (app.activeTool === 'move' && typeof openMovePanel === 'function') {
        inspectorDrawer.classList.remove('open');
        inspectorDrawer.innerHTML = '';
        if (typeof closeTextPanel === 'function') closeTextPanel();
        if (typeof closeSolidPanel === 'function') closeSolidPanel();
      if (typeof closeVectorPanel === 'function') closeVectorPanel();
      if (typeof closeCameraPanel === 'function') closeCameraPanel();
        openMovePanel();
        return;
      }
      if ((app.activeTool === 'edit' || app.activeTool === 'animate') && sel.type === 'text' && typeof openTextPanel === 'function') {
        if (app.activeTool === 'animate' && typeof txState !== 'undefined') txState.tab = 'animator';
        inspectorDrawer.classList.remove('open');
        inspectorDrawer.innerHTML = '';
        if (typeof closeMovePanel === 'function') closeMovePanel();
        if (typeof closeSolidPanel === 'function') closeSolidPanel();
      if (typeof closeVectorPanel === 'function') closeVectorPanel();
      if (typeof closeCameraPanel === 'function') closeCameraPanel();
        openTextPanel();
        return;
      }
      if (app.activeTool === 'edit' && sel.type === 'solid' && typeof openSolidPanel === 'function') {
        inspectorDrawer.classList.remove('open');
        inspectorDrawer.innerHTML = '';
        if (typeof closeMovePanel === 'function') closeMovePanel();
        if (typeof closeTextPanel === 'function') closeTextPanel();
        openSolidPanel();
        return;
      }
      if (app.activeTool === 'edit' && sel.type === 'vector' && typeof openVectorPanel === 'function') {
        inspectorDrawer.classList.remove('open');
        inspectorDrawer.innerHTML = '';
        if (typeof closeMovePanel === 'function') closeMovePanel();
        if (typeof closeTextPanel === 'function') closeTextPanel();
        if (typeof closeSolidPanel === 'function') closeSolidPanel();
        openVectorPanel();
        return;
      }
      if (app.activeTool === 'camera' && sel.type === 'cameraNull' && typeof openCameraPanel === 'function') {
        inspectorDrawer.classList.remove('open');
        inspectorDrawer.innerHTML = '';
        if (typeof closeMovePanel === 'function') closeMovePanel();
        if (typeof closeTextPanel === 'function') closeTextPanel();
        if (typeof closeSolidPanel === 'function') closeSolidPanel();
        if (typeof closeVectorPanel === 'function') closeVectorPanel();
        openCameraPanel();
        return;
      }
      if (app.activeTool === 'edit' && sel.type === '3d' && (sel.modelKind === 'text3d' || sel.modelKind === 'imported') && typeof openStudio3D === 'function') {
        inspectorDrawer.classList.remove('open');
        inspectorDrawer.innerHTML = '';
        if (typeof closeMovePanel === 'function') closeMovePanel();
        openStudio3D(sel, false);
        return;
      }
      if (app.activeTool === 'edit' && sel.type === 'light3d' && typeof openLightPanel === 'function') {
        inspectorDrawer.classList.remove('open');
        inspectorDrawer.innerHTML = '';
        if (typeof closeMovePanel === 'function') closeMovePanel();
        openLightPanel();
        return;
      }
      if ((app.activeTool === 'scene' || app.activeTool === 'edit') && sel.type === 'scene3d' && typeof openScene3DPanel === 'function') {
        inspectorDrawer.classList.remove('open');
        inspectorDrawer.innerHTML = '';
        if (typeof closeMovePanel === 'function') closeMovePanel();
        openScene3DPanel();
        return;
      }
      if (app.activeTool === 'parameters' && typeof openParamsPanel === 'function') {
        inspectorDrawer.classList.remove('open');
        inspectorDrawer.innerHTML = '';
        if (typeof closeMovePanel === 'function') closeMovePanel();
        openParamsPanel();
        return;
      }
      if (app.activeTool === 'effects' && typeof openEffectsPanel === 'function') {
        inspectorDrawer.classList.remove('open');
        inspectorDrawer.innerHTML = '';
        if (typeof closeMovePanel === 'function') closeMovePanel();
        openEffectsPanel();
        return;
      }
      if (app.activeTool === 'blending' && typeof openBlendingPanel === 'function') {
        inspectorDrawer.classList.remove('open');
        inspectorDrawer.innerHTML = '';
        if (typeof closeMovePanel === 'function') closeMovePanel();
        openBlendingPanel();
        return;
      }
      if (typeof closeMovePanel === 'function') closeMovePanel();
      if (typeof closeTextPanel === 'function') closeTextPanel();
      if (typeof closeVectorPanel === 'function') closeVectorPanel();
      if (typeof closeCameraPanel === 'function') closeCameraPanel();
      if (typeof closeSolidPanel === 'function') closeSolidPanel();
      if (typeof closeVectorPanel === 'function') closeVectorPanel();
      if (typeof closeCameraPanel === 'function') closeCameraPanel();

      inspectorDrawer.classList.add('open');
      inspectorDrawer.innerHTML = '';

      const titles = {
        edit: sel.type === 'text' ? 'Edit 3D Text' : `Edit · ${sel.name}`,
        move: sel.type === 'cameraNull' ? 'Camera Null Transform' : (sel.is3D ? 'Move & 3D Rotate' : 'Move, Rotate & Scale'),
        mask: 'Shape Mask',
        puppet: 'Puppet Mesh Bend',
        parameters: 'Color & Opacity Parameters',
        warp: 'Warp Deformation',
        effects: 'Visual Effects',
        blending: 'Blending Mode',
        speed: 'Clip Speed',
        volume: 'Audio Volume',
        parent: 'Parent to 3D Null'
      };

      const head = document.createElement('div');
      head.className = 'drawer-head';
      head.innerHTML = `
        <div class="drawer-title">${escapeHtml(titles[app.activeTool] || app.activeTool)}</div>
        <button class="drawer-mini-btn" id="drawerClose">Done</button>
      `;
      head.querySelector('#drawerClose').onclick = () => { app.activeTool = null; renderEditor(); };
      inspectorDrawer.appendChild(head);

      const t = app.activeTool;

      if (t === 'edit') {
        if (sel.type === 'text') {
          const ta = document.createElement('textarea');
          ta.className = 'kf-textarea'; ta.rows = 2; ta.value = sel.text;
          ta.addEventListener('input', () => {
            sel.text = ta.value;
            sel.name = (ta.value.replace(/\n/g, ' ').trim() || '3D Text').slice(0, 14);
            edSelectedLayerName.textContent = sel.name;
            buildLayerVisual(sel); syncHierarchyAndTransforms(); renderTimeline(); saveProjects();
          });
          const colors = document.createElement('div');
          colors.className = 'inline-2';
          colors.innerHTML = `
            <div class="color-box"><span>Color</span><input type="color" id="txtCol" value="${safeColor(sel.color, '#ffffff')}"></div>
            <div class="color-box"><span>Glow</span><input type="color" id="glwCol" value="${safeColor(sel.glowColor, '#000000')}"></div>
          `;
          colors.querySelector('#txtCol').addEventListener('input', e => { sel.color = e.target.value; buildLayerVisual(sel); syncHierarchyAndTransforms(); saveProjects(); });
          colors.querySelector('#glwCol').addEventListener('input', e => { sel.glowColor = e.target.value; buildLayerVisual(sel); syncHierarchyAndTransforms(); saveProjects(); });

          const depthRow = makeCustomSlider('3D Depth', sel.depth || 8, 1, 16, 1, v => {
            sel.depth = Math.round(v); buildLayerVisual(sel); syncHierarchyAndTransforms(); saveProjects();
          });
          inspectorDrawer.append(ta, colors, depthRow);
        } else if (sel.type === 'media' || sel.type === 'video' || sel.type === 'audio') {
          const btn = document.createElement('button');
          btn.className = 'drawer-mini-btn active';
          btn.style.padding = '10px';
          btn.textContent = 'Add / Import More Media';
          btn.onclick = openAddMediaScreen;
          inspectorDrawer.appendChild(btn);
        } else if (sel.type === 'null') {
          const nameInp = document.createElement('input');
          nameInp.className = 'kf-input';
          nameInp.style.height = '38px';
          nameInp.value = sel.name;
          nameInp.placeholder = 'Null Object name';
          nameInp.addEventListener('input', () => {
            sel.name = nameInp.value.trim() || 'Null Object';
            edSelectedLayerName.textContent = sel.name;
            renderTimeline(); saveProjects();
          });
          const children = app.project.layers.filter(l => l.parentId === sel.id);
          const info = document.createElement('div');
          info.style.cssText = 'font-size:12px;color:#9ba1ac;display:flex;justify-content:space-between;align-items:center';
          info.innerHTML = `<span>Linked children: <strong style="color:#f4f6f8">${children.length}</strong></span>`;
          if (children.length) {
            const unBtn = document.createElement('button');
            unBtn.className = 'drawer-mini-btn';
            unBtn.textContent = 'Unlink All';
            unBtn.onclick = () => {
              pushHistory();
              children.forEach(c => { c.parentId = null; });
              syncHierarchyAndTransforms(); saveProjects(); renderInspectorDrawer();
              showToast('Unlinked all children');
            };
            info.appendChild(unBtn);
          }
          inspectorDrawer.append(nameInp, info);
        } else if (sel.type === 'light3d') {
          const chips = document.createElement('div');
          chips.className = 'chip-row';
          [['Point Light', 'point'], ['Directional', 'directional']].forEach(([lbl, val]) => {
            const b = document.createElement('button');
            b.className = 'chip-opt' + ((sel.lightKind || 'point') === val ? ' active' : '');
            b.textContent = lbl;
            b.onclick = () => { sel.lightKind = val; buildLayerVisual(sel); syncHierarchyAndTransforms(); saveProjects(); renderInspectorDrawer(); };
            chips.appendChild(b);
          });
          const col = document.createElement('div');
          col.className = 'color-box';
          col.innerHTML = `<span>Light Color</span><input type="color" value="${safeColor(sel.color, '#ffffff')}">`;
          col.querySelector('input').addEventListener('input', e => { sel.color = e.target.value; syncHierarchyAndTransforms(); saveProjects(); });
          inspectorDrawer.append(chips, col, makeCustomSlider('Intensity', sel.intensity ?? 1.4, 0, 4, 0.1, v => { sel.intensity = v; syncHierarchyAndTransforms(); saveProjects(); }));
        } else {
          const col = document.createElement('div');
          col.className = 'color-box';
          col.innerHTML = `<span>Color</span><input type="color" value="${safeColor(sel.color, '#8FE3C6')}">`;
          col.querySelector('input').addEventListener('input', e => {
            sel.color = e.target.value;
            if (sel.type !== 'adjustment') buildLayerVisual(sel);
            syncHierarchyAndTransforms(); saveProjects();
          });
          inspectorDrawer.appendChild(col);
        }

      } else if (t === 'move') {
        inspectorDrawer.append(
          makeSlider('Pos X', 'px', -8, 8, 0.05),
          makeSlider('Pos Y', 'py', -8, 8, 0.05)
        );
        if (sel.is3D || sel.type === 'cameraNull') {
          inspectorDrawer.append(
            makeSlider('Pos Z', 'pz', -10, 10, 0.05),
            makeSlider('Rot X', 'rx', -360, 360, 1, '°'),
            makeSlider('Rot Y', 'ry', -360, 360, 1, '°')
          );
        }
        inspectorDrawer.append(makeSlider('Rot Z', 'rz', -360, 360, 1, '°'));
        if (sel.type === 'cameraNull') {
          inspectorDrawer.append(
            makeSlider('Zoom', 'camDist', 1.5, 20, 0.1),
            makeSlider('FOV', 'fov', 20, 95, 1, '°')
          );
        } else {
          inspectorDrawer.append(makeSlider('Scale', 'scale', 0.1, 3.5, 0.02));
        }

        const easeSel = document.createElement('select');
        easeSel.className = 'kf-select';
        [['easeInOut', 'Ease: Smooth In-Out'], ['easeOut', 'Ease: Snappy Out'], ['backOut', 'Ease: Bounce'], ['linear', 'Ease: Linear']].forEach(([v, l]) => {
          const o = document.createElement('option'); o.value = v; o.textContent = l;
          if ((sel.ease || 'easeInOut') === v) o.selected = true;
          easeSel.appendChild(o);
        });
        easeSel.onchange = () => {
          sel.ease = easeSel.value;
          const pFilt = typeof getActiveParamFilter === 'function' ? getActiveParamFilter(sel) : null;
          const idx = findKfIndex(sel, app.time, pFilt);
          if (idx >= 0) sel.keyframes[idx].ease = easeSel.value;
          evaluateAll(); saveProjects();
        };
        inspectorDrawer.appendChild(easeSel);

      } else if (t === 'mask') {
        const chips = document.createElement('div');
        chips.className = 'chip-row';
        [['None', 0], ['Circle', 1], ['Rounded', 2], ['Diamond', 3]].forEach(([lbl, val]) => {
          const b = document.createElement('button');
          b.className = 'chip-opt' + ((sel.maskType || 0) === val ? ' active' : '');
          b.textContent = lbl;
          b.onclick = () => { sel.maskType = val; syncHierarchyAndTransforms(); saveProjects(); renderInspectorDrawer(); };
          chips.appendChild(b);
        });
        const invBtn = document.createElement('button');
        invBtn.className = 'chip-opt' + (sel.maskInvert ? ' active' : '');
        invBtn.textContent = 'Invert Mask';
        invBtn.onclick = () => { sel.maskInvert = !sel.maskInvert; syncHierarchyAndTransforms(); saveProjects(); renderInspectorDrawer(); };
        chips.appendChild(invBtn);
        inspectorDrawer.append(
          chips,
          makeCustomSlider('Feather', sel.maskFeather ?? 0.04, 0.005, 0.25, 0.005, v => { sel.maskFeather = v; syncHierarchyAndTransforms(); saveProjects(); })
        );

      } else if (t === 'puppet') {
        inspectorDrawer.append(
          makeCustomSlider('Bend X', sel.puppetBendX || 0, -2, 2, 0.05, v => { sel.puppetBendX = v; syncHierarchyAndTransforms(); saveProjects(); }),
          makeCustomSlider('Bend Y', sel.puppetBendY || 0, -2, 2, 0.05, v => { sel.puppetBendY = v; syncHierarchyAndTransforms(); saveProjects(); }),
          makeCustomSlider('Twist', sel.puppetTwist || 0, -2, 2, 0.05, v => { sel.puppetTwist = v; syncHierarchyAndTransforms(); saveProjects(); }),
          makeCustomSlider('Sway', sel.puppetSway || 0, 0, 2, 0.05, v => { sel.puppetSway = v; syncHierarchyAndTransforms(); saveProjects(); })
        );

      } else if (t === 'parameters' && sel.type === 'cameraNull' && typeof renderCameraParamsDrawer === 'function') {
        renderCameraParamsDrawer(inspectorDrawer, sel);
      } else if (t === 'parameters') {
        inspectorDrawer.append(
          makeSlider('Opacity', 'opacity', 0, 1, 0.02),
          makeCustomSlider('Bright', sel.brightness ?? 1, 0.2, 2.2, 0.05, v => { sel.brightness = v; syncHierarchyAndTransforms(); saveProjects(); }),
          makeCustomSlider('Contrast', sel.contrast ?? 1, 0.2, 2.2, 0.05, v => { sel.contrast = v; syncHierarchyAndTransforms(); saveProjects(); }),
          makeCustomSlider('Saturate', sel.saturation ?? 1, 0, 2.5, 0.05, v => { sel.saturation = v; syncHierarchyAndTransforms(); saveProjects(); })
        );

      } else if (t === 'warp') {
        inspectorDrawer.append(
          makeCustomSlider('Wave Amp', sel.warpWaveAmp || 0, 0, 2, 0.04, v => { sel.warpWaveAmp = v; syncHierarchyAndTransforms(); saveProjects(); }),
          makeCustomSlider('Wave Frq', sel.warpWaveFreq ?? 4, 1, 14, 0.5, v => { sel.warpWaveFreq = v; syncHierarchyAndTransforms(); saveProjects(); }),
          makeCustomSlider('Bulge', sel.warpBulge || 0, -1.2, 1.5, 0.05, v => { sel.warpBulge = v; syncHierarchyAndTransforms(); saveProjects(); })
        );

      } else if (t === 'effects') {
        inspectorDrawer.append(
          makeCustomSlider('RGB Split', sel.fxRgbSplit || 0, 0, 2, 0.04, v => { sel.fxRgbSplit = v; syncHierarchyAndTransforms(); saveProjects(); }),
          makeCustomSlider('Shake', sel.fxShake || 0, 0, 2, 0.05, v => { sel.fxShake = v; syncHierarchyAndTransforms(); saveProjects(); }),
          makeCustomSlider('Pixelate', sel.fxPixelate || 0, 0, 1, 0.02, v => { sel.fxPixelate = v; syncHierarchyAndTransforms(); saveProjects(); }),
          makeCustomSlider('Vignette', sel.fxVignette || 0, 0, 1, 0.03, v => { sel.fxVignette = v; syncHierarchyAndTransforms(); saveProjects(); })
        );

      } else if (t === 'blending') {
        const chips = document.createElement('div');
        chips.className = 'chip-row';
        [['Normal', 'normal'], ['Add / Glow', 'add'], ['Multiply', 'multiply']].forEach(([lbl, val]) => {
          const b = document.createElement('button');
          b.className = 'chip-opt' + ((sel.blendMode || 'normal') === val ? ' active' : '');
          b.textContent = lbl;
          b.onclick = () => { sel.blendMode = val; syncHierarchyAndTransforms(); saveProjects(); renderInspectorDrawer(); };
          chips.appendChild(b);
        });
        inspectorDrawer.appendChild(chips);

      } else if (t === 'speed') {
        inspectorDrawer.append(
          makeCustomSlider('Speed', sel.speed ?? 1, 0.25, 3, 0.05, v => {
            sel.speed = v; syncHierarchyAndTransforms(); saveProjects();
          }, 'x')
        );

      } else if (t === 'volume') {
        const muteBtn = document.createElement('button');
        muteBtn.className = 'chip-opt' + (sel.muted ? ' active' : '');
        muteBtn.textContent = sel.muted ? 'Unmute Audio' : 'Mute Audio';
        muteBtn.onclick = () => { sel.muted = !sel.muted; syncHierarchyAndTransforms(); saveProjects(); renderInspectorDrawer(); };
        const row = document.createElement('div');
        row.className = 'audio-mix-row';
        row.appendChild(muteBtn);
        inspectorDrawer.append(
          makeCustomSlider('Volume', Math.round((sel.volume ?? 1) * 100), 0, 100, 1, v => {
            sel.volume = v / 100; syncHierarchyAndTransforms(); saveProjects();
          }, '%'),
          row
        );
        if (sel.type === 'audio' && window.kfMix) {
          kfMix.defaults(sel);
          const upd = () => { kfMix.applyNow(sel); saveProjects(); };
          const compBtn = document.createElement('button');
          compBtn.className = 'chip-opt' + (sel.comp ? ' active' : '');
          compBtn.textContent = 'Compressor: ' + (sel.comp ? 'ON' : 'OFF');
          compBtn.onclick = () => { sel.comp = !sel.comp; upd(); renderInspectorDrawer(); };
          row.appendChild(compBtn);
          const head = document.createElement('div');
          head.className = 'audio-mix-head';
          head.textContent = 'Mix & EQ';
          inspectorDrawer.append(
            head,
            makeCustomSlider('Fade In', sel.fadeIn, 0, 5, 0.1, v => { sel.fadeIn = v; upd(); }, 's'),
            makeCustomSlider('Fade Out', sel.fadeOut, 0, 5, 0.1, v => { sel.fadeOut = v; upd(); }, 's'),
            makeCustomSlider('Pan', Math.round(sel.pan * 100), -100, 100, 5, v => { sel.pan = v / 100; upd(); }, '%'),
            makeCustomSlider('Bass EQ', sel.eqLow, -12, 12, 1, v => { sel.eqLow = v; upd(); }, 'dB'),
            makeCustomSlider('Mid EQ', sel.eqMid, -12, 12, 1, v => { sel.eqMid = v; upd(); }, 'dB'),
            makeCustomSlider('Treble EQ', sel.eqHigh, -12, 12, 1, v => { sel.eqHigh = v; upd(); }, 'dB')
          );
        }

      } else if (t === 'parent') {
        const nulls = app.project.layers.filter(l => l.type === 'null' && l.id !== sel.id && !parIsDescendant(l.id, sel.id));
        const pSel = document.createElement('select');
        pSel.className = 'kf-select';
        const none = document.createElement('option'); none.value = ''; none.textContent = 'None (Independent)';
        pSel.appendChild(none);
        nulls.forEach(n => {
          const o = document.createElement('option'); o.value = n.id; o.textContent = `Link to ${n.name}`;
          if (sel.parentId === n.id) o.selected = true;
          pSel.appendChild(o);
        });
        pSel.onchange = () => {
          pushHistory(); sel.parentId = pSel.value || null;
          syncHierarchyAndTransforms(); saveProjects();
          showToast(sel.parentId ? 'Linked to 3D Null' : 'Unlinked');
        };
        inspectorDrawer.appendChild(pSel);
      }
    }

    function makeSlider(label, prop, min, max, step, unit = '') {
      const sel = getSelectedLayer();
      const row = document.createElement('div');
      row.className = 'slider-row';
      row.innerHTML = `
        <div class="slider-lbl">${escapeHtml(label)}</div>
        <input type="range" min="${min}" max="${max}" step="${step}" value="${sel[prop] ?? 0}" data-prop="${prop}">
        <div class="slider-val" data-val="${prop}">${fmtVal(sel[prop] ?? 0, unit)}</div>
      `;
      const inp = row.querySelector('input');
      inp.addEventListener('pointerdown', () => pushHistory());
      inp.addEventListener('input', () => setProp(prop, parseFloat(inp.value), false));
      return row;
    }

    function makeCustomSlider(label, value, min, max, step, onChange, unit = '') {
      const row = document.createElement('div');
      row.className = 'slider-row';
      row.innerHTML = `
        <div class="slider-lbl">${label}</div>
        <input type="range" min="${min}" max="${max}" step="${step}" value="${value}">
        <div class="slider-val">${fmtVal(value, unit)}</div>
      `;
      const inp = row.querySelector('input');
      const val = row.querySelector('.slider-val');
      inp.addEventListener('input', () => {
        const v = parseFloat(inp.value);
        val.textContent = fmtVal(v, unit);
        onChange(v);
      });
      return row;
    }

    function fmtVal(v, unit) {
      return ((unit === '°' || unit === '%') ? Math.round(v) : Number(v).toFixed(2)) + unit;
    }

    function setProp(prop, value, syncInput) {
      const sel = getSelectedLayer();
      if (!sel) return;
      sel[prop] = value;

      if (app.autoKey && sel.keyframes && sel.keyframes.some(k => typeof kfHasProps === 'function' ? kfHasProps(k, [prop]) : true)) {
        upsertKeyframe(sel, app.time, [prop]);
        if (!window._dialDragging) renderTimeline();
      }
      syncHierarchyAndTransforms();
      if (!window._dialDragging) saveProjects();
      if (typeof refreshMovePanel === 'function') refreshMovePanel();
      if (typeof refreshFlowDials === 'function') refreshFlowDials();
      if (typeof refreshRangeDials === 'function') refreshRangeDials();

      const unit = (prop.startsWith('r') || prop === 'fov') ? '°' : '';
      const valEl = inspectorDrawer.querySelector(`[data-val="${prop}"]`);
      if (valEl) valEl.textContent = fmtVal(value, unit);
      if (syncInput) {
        const inp = inspectorDrawer.querySelector(`input[data-prop="${prop}"]`);
        if (inp) inp.value = value;
      }
    }

    function syncDrawerSliders() {
      if (typeof refreshMovePanel === 'function') refreshMovePanel();
      if (typeof refreshFlowDials === 'function') refreshFlowDials();
      if (typeof refreshLightPanel === 'function') refreshLightPanel();
      if (typeof refreshScene3DPanel === 'function') refreshScene3DPanel();
      if (typeof refreshBlendingPanel === 'function') refreshBlendingPanel();
      const sel = getSelectedLayer();
      if (!sel || !app.activeTool) return;
      inspectorDrawer.querySelectorAll('input[data-prop]').forEach(inp => {
        const p = inp.dataset.prop;
        if (sel[p] !== undefined) {
          inp.value = sel[p];
          const unit = (p.startsWith('r') || p === 'fov') ? '°' : '';
          const valEl = inspectorDrawer.querySelector(`[data-val="${p}"]`);
          if (valEl) valEl.textContent = fmtVal(sel[p], unit);
        }
      });
    }
