    /* =====================================================
       4. THREE.JS SCENE ENGINE
    ===================================================== */
    const viewportStage = document.getElementById('viewportStage');
    const canvasShell = document.getElementById('canvasShell');
    const canvasClip = document.getElementById('canvasClip');
    const bboxOverlay = document.getElementById('bboxOverlay');

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#090b0e');

    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    canvasClip.appendChild(renderer.domElement);

    const cameraNullRig = new THREE.Group();
    cameraNullRig.rotation.order = 'YXZ';
    scene.add(cameraNullRig);

    const mainCamera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 160);
    mainCamera.position.set(0, 0, 7.5);
    cameraNullRig.add(mainCamera);

    const orbitCamera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 200);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(ambientLight);
    const keyLight = new THREE.DirectionalLight(0xd1fae5, 1.15);
    keyLight.position.set(5, 8, 10);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x8FE3C6, 0.55);
    rimLight.position.set(-6, -4, -6);
    scene.add(rimLight);

    const guides = new THREE.Group();
    const grid = new THREE.GridHelper(18, 18, 0x8FE3C6, 0x1c2126);
    grid.position.y = -2.2;
    guides.add(grid);

    const camGizmo = new THREE.Group();
    camGizmo.add(new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true })
    ));
    const frustum = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 0.85, 4),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true })
    );
    frustum.rotation.x = Math.PI / 2;
    frustum.position.z = -0.45;
    camGizmo.add(frustum);
    guides.add(camGizmo);
    scene.add(guides);

    const objectMap = new Map();

    function disposeGroup(group) {
      const ownedIds = new Set();
      runtimeMedia.forEach(entry => { if (entry && entry.texture) ownedIds.add(entry.texture.uuid); });
      group.traverse(c => {
        if (c.userData && c.userData.sharedAsset) return;
        if (c.geometry) c.geometry.dispose();
        if (c.material) {
          (Array.isArray(c.material) ? c.material : [c.material]).forEach(m => {
            if (!m) return;
            const tex = m.uniforms && m.uniforms.uMap && m.uniforms.uMap.value;
            if (tex && tex.dispose && !ownedIds.has(tex.uuid)) tex.dispose();
            if (m.dispose) m.dispose();
          });
        }
      });
    }

    function clearSceneObjects() {
      objectMap.forEach(g => {
        if (g.parent) g.parent.remove(g);
        disposeGroup(g);
      });
      objectMap.clear();
      stopAllMediaPlayback();
    }

    function stopAllMediaPlayback() {
      runtimeMedia.forEach(m => { if (m.el) try { m.el.pause(); } catch {} });
    }

    function disposeRuntimeEntry(m, disposedTex) {
      if (!m) return;
      clearTimeout(m.seekPaintT); clearTimeout(m.seekChaseT); clearTimeout(m.holdT);
      m.optCancel = true;
      ['el', 'optEl', 'warmEl', 'aEl'].forEach(k => {
        const el = m[k];
        if (!el) return;
        if (k === 'warmEl' || k === 'aEl') m[k] = null;
        try { el.pause(); el.removeAttribute('src'); el.load(); } catch {}
      });
      if (m.fc) { m.fc.forEach(f => { try { f.b.close(); } catch {} }); m.fc.clear(); }
      if (m.cacheTex && m.cacheTex.dispose) m.cacheTex.dispose();
      if (m.cacheFrames) {
        m.cacheFrames.forEach(f => { if (f && f.bmp && f.bmp.close) try { f.bmp.close(); } catch {} });
        m.cacheFrames.length = 0;
      }
      if (m.texture && m.texture.dispose) {
        if (disposedTex) {
          if (!disposedTex.has(m.texture.uuid)) { disposedTex.add(m.texture.uuid); m.texture.dispose(); }
        } else {
          let shared = false;
          runtimeMedia.forEach(other => { if (other && other.texture === m.texture) shared = true; });
          if (!shared) m.texture.dispose();
        }
      }
      if (m.model && typeof disposeGroup === 'function') disposeGroup(m.model);
    }

    function clearRuntimeMedia() {
      const disposedTex = new Set();
      runtimeMedia.forEach(m => disposeRuntimeEntry(m, disposedTex));
      runtimeMedia.clear();
    if (typeof updateVidOptPill === 'function') updateVidOptPill(null);
      if (typeof disposeAllMaskTextures === 'function') disposeAllMaskTextures();
    }

    function createTextTexture(text, font, fillColor, glowColor, isBack) {
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = 512;
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, c.width, c.height);

      const lines = (text || 'TEXT').split('\n');
      let size = lines.length > 1 ? 145 : 185;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      while (size > 40) {
        ctx.font = `900 ${size}px ${font}`;
        const maxW = Math.max(...lines.map(l => ctx.measureText(l).width));
        if (maxW < c.width - 110 && lines.length * size * 1.12 < c.height - 60) break;
        size -= 8;
      }

      const lh = size * 1.08;
      const startY = c.height / 2 - ((lines.length - 1) * lh) / 2;

      lines.forEach((line, idx) => {
        const y = startY + idx * lh;
        if (!isBack) {
          ctx.shadowColor = glowColor;
          ctx.shadowBlur = 26;
          ctx.fillStyle = fillColor;
          ctx.fillText(line, c.width / 2, y);
          ctx.shadowBlur = 0;
          ctx.strokeStyle = 'rgba(255,255,255,0.22)';
          ctx.lineWidth = 4;
          ctx.strokeText(line, c.width / 2, y);
        } else {
          ctx.shadowBlur = 0;
          ctx.fillStyle = fillColor;
          ctx.fillText(line, c.width / 2, y);
        }
      });

      return configureNpotTexture(new THREE.CanvasTexture(c));
    }

    function ensureMediaElement(layer) {
      if ((layer.type !== 'video' && layer.type !== 'audio') || !layer.mediaSrc) return null;
      let entry = runtimeMedia.get(layer.id);
      if (entry && entry.src === layer.mediaSrc && entry.el) return entry;
      if (entry) { runtimeMedia.delete(layer.id); disposeRuntimeEntry(entry); }

      const el = document.createElement(layer.type === 'video' ? 'video' : 'audio');
      el.src = layer.mediaSrc;
      el.playsInline = true;
      el.crossOrigin = 'anonymous';
      el.preload = 'auto';

      entry = { el, src: layer.mediaSrc, dirtyFrame: false, unlocked: false, fc: new Map() };
      if (layer.type === 'video') {
        entry.texture = configureNpotTexture(new THREE.VideoTexture(el));
      }
      runtimeMedia.set(layer.id, entry);
      if (entry.texture) {
        // Upload whenever a real decoded frame lands (playing OR paused scrub), never while seeking
        entry.texture.update = function () {
          const v = this.image;
          if (!v || v.readyState < 2 || v.seeking) return;
          if (entry.dirtyFrame) {
            entry.dirtyFrame = false;
            this.needsUpdate = true;
          } else if (app.playing && !el.requestVideoFrameCallback) {
            const now = performance.now();
            if (now - (entry.lastUpload || 0) >= 32) {
              entry.lastUpload = now;
              this.needsUpdate = true;
            }
          }
        };
        if (el.requestVideoFrameCallback) {
          const onVidFrame = (now, meta) => {
            entry.dirtyFrame = true;
            if (meta && !el.seeking && now - (entry.fcLast || 0) > 90) { entry.fcLast = now; kfCapFrame(entry, meta.mediaTime); }
            try { el.requestVideoFrameCallback(onVidFrame); } catch {}
          };
          try { el.requestVideoFrameCallback(onVidFrame); } catch {}
        }
      }
      const onSeeked = () => {
        entry.dirtyFrame = true;
        if (layer.type === 'video' && el.readyState >= 2) kfCapFrame(entry, el.currentTime);
        if (app.playing) {
          if (!app._waitingMediaSeek && el.paused && !el.seeking) el.play().catch(() => {});
          return;
        }
        clearTimeout(entry.seekPaintT);
        entry.seekPaintT = setTimeout(() => {
          if (!app.playing && !el.seeking) entry.dirtyFrame = true;
        }, 50);
        clearTimeout(entry.seekChaseT);
        entry.seekChaseT = setTimeout(() => {
          if (app.playing || el.seeking) return;
          if (entry.pendingTgt !== undefined && Math.abs(el.currentTime - entry.pendingTgt) > 0.06) {
            try { el.currentTime = entry.pendingTgt; } catch {}
          }
        }, 20);
      };
      el.addEventListener('seeked', onSeeked);
      el.addEventListener('playing', () => { entry.dirtyFrame = true; entry.unlocked = true; });
      el.addEventListener('loadeddata', () => {
        entry.dirtyFrame = true;
        if (layer.type === 'video') setTimeout(() => kfWarmCache(entry), 250);
        if (entry.texture && el.readyState >= 2 && !el.seeking) {
          entry.texture.image = el;
          entry.texture.needsUpdate = true;
        }
        if (!app.playing && typeof evaluateAll === 'function') evaluateAll();
      });
      return entry;
    }

    /* scrub frame store: small frames saved while you play/scrub, shown instantly while the real seek catches up */
    function kfCapFrame(entry, t) {
      const el = entry.el;
      if (!entry.fc || entry.fcOff || entry.fcBusy || typeof createImageBitmap !== 'function' || !el.videoWidth) return;
      const step = Math.max(0.1, (el.duration || 10) / 160), k = Math.round(t / step);
      if (entry.fc.has(k)) return;
      entry.fcBusy = true;
      const sc = Math.min(1, 320 / Math.max(el.videoWidth, el.videoHeight));
      createImageBitmap(el, { resizeWidth: Math.max(2, Math.round(el.videoWidth * sc)), resizeHeight: Math.max(2, Math.round(el.videoHeight * sc)), resizeQuality: 'low', imageOrientation: 'flipY' }).then(b => {
        entry.fcBusy = false;
        if (entry.fc.has(k)) { try { b.close(); } catch {} return; }
        entry.fc.set(k, { t, b });
        if (entry.fc.size > 160) {
          for (const [kk, v] of entry.fc) { if (v.b !== entry.shownBmp) { try { v.b.close(); } catch {} entry.fc.delete(kk); break; } }
        }
      }).catch(() => { entry.fcBusy = false; entry.fcFails = (entry.fcFails || 0) + 1; if (entry.fcFails > 3) entry.fcOff = true; });
    }
    function kfNearestFrame(entry, t) {
      if (!entry.fc || !entry.fc.size) return null;
      const step = Math.max(0.1, ((entry.el && entry.el.duration) || 10) / 160), k = Math.round(t / step);
      let best = null, bd = step * 1.6 + 0.05;
      for (let i = -2; i <= 2; i++) {
        const f = entry.fc.get(k + i);
        if (f && Math.abs(f.t - t) < bd) { bd = Math.abs(f.t - t); best = f; }
      }
      return best;
    }
    function kfBind(entry, tex) {
      const A = entry.texture, B = entry.cacheTex;
      scene.traverse(o => {
        const u = o.material && o.material.uniforms;
        if (u && u.uMap && (u.uMap.value === A || u.uMap.value === B)) u.uMap.value = tex;
      });
    }
    function kfShowLive(entry, el) {
      if (!entry.showingCache) return;
      entry.texture.image = el; entry.texture.needsUpdate = true;
      kfBind(entry, entry.texture);
      entry.showingCache = false; entry.shownBmp = null; entry.lastPausedT = el.currentTime;
    }
    function kfScrubPaint(entry, el, tgt) {
      if (el.readyState >= 2 && !el.seeking && Math.abs(el.currentTime - tgt) <= 0.06) { kfShowLive(entry, el); return; }
      const hit = kfNearestFrame(entry, tgt);
      if (!hit) return;
      if (!entry.cacheTex) entry.cacheTex = configureNpotTexture(new THREE.Texture(hit.b));
      if (entry.shownBmp !== hit.b) { entry.cacheTex.image = hit.b; entry.cacheTex.needsUpdate = true; entry.shownBmp = hit.b; }
      kfBind(entry, entry.cacheTex);
      entry.showingCache = true;
    }

    function kfPillRender(p) {
      if (!p || p._ready || !p.classList.contains('show')) return;
      const n = Math.min(99, Math.max(0, Math.round(p._pct || 0)));
      const msg = Math.floor(performance.now() / 4000) % 2 === 1;
      p.classList.toggle('msg', msg);
      p.querySelector('.vop-txt').textContent = msg ? `Please wait a little, we're working to give you the best experience · ${n}%` : `Preparing smooth preview · ${n}%`;
    }
    function kfPillReady() {
      const p = document.getElementById('vidOptPill');
      if (!p) return;
      p._ready = true; p.classList.remove('msg');
      p.querySelector('.vop-txt').textContent = 'Smooth preview ready';
      p.style.setProperty('--p', '100%');
      setTimeout(() => p.classList.remove('show'), 1500);
    }
    /* quiet background pass: decodes the clip once at 4x on a hidden muted video (only while you are idle) and saves small frames */
    function kfWarmCache(entry) {
      if (!entry || !entry.src || entry.warmRunning || entry.warmDone || entry.fcOff || !entry.fc) return;
      if (typeof HTMLVideoElement === 'undefined' || !HTMLVideoElement.prototype.requestVideoFrameCallback || typeof createImageBitmap !== 'function') { entry.warmDone = true; return; }
      entry.warmRunning = true;
      const v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous'; v.src = entry.src;
      entry.warmEl = v;
      let wd = 0, last = performance.now();
      const stop = kind => {
        clearInterval(wd);
        try { v.pause(); v.removeAttribute('src'); v.load(); } catch {}
        if (entry.warmEl === v) entry.warmEl = null;
        entry.warmRunning = false;
        if (kind === 'done') { entry.warmDone = true; kfPillReady(); } else updateVidOptPill(null);
        if (kind === 'fail') { entry.warmFails = (entry.warmFails || 0) + 1; if (entry.warmFails >= 2) entry.warmDone = true; }
      };
      const busy = () => app.playing || performance.now() - (entry.lastSeekAt || 0) < 400;
      (async () => {
        if (v.readyState < 1) await new Promise(r => { const t = setTimeout(r, 4000); v.addEventListener('loadedmetadata', () => { clearTimeout(t); r(); }, { once: true }); });
        const dur = v.duration;
        if (entry.warmEl !== v || !isFinite(dur) || !dur || !v.videoWidth) { stop('fail'); return; }
        const step = Math.max(0.1, dur / 160), sc = Math.min(1, 320 / Math.max(v.videoWidth, v.videoHeight));
        const rw = Math.max(2, Math.round(v.videoWidth * sc)), rh = Math.max(2, Math.round(v.videoHeight * sc));
        let next = entry.warmNext || 0, pending = 0;
        if (next > 0.05) { try { v.currentTime = next; } catch {} }
        v.playbackRate = 8;
        updateVidOptPill((next / dur) * 100);
        wd = setInterval(() => {
          if (entry.warmEl !== v) { clearInterval(wd); return; }
          if (busy()) { if (!v.paused) v.pause(); last = performance.now(); }
          else if (v.paused && !v.ended) v.play().catch(() => {});
          else if (performance.now() - last > 6000) stop('fail');
        }, 400);
        const onFrame = (now, meta) => {
          if (entry.warmEl !== v) return;
          last = performance.now();
          const t = meta.mediaTime;
          if (t >= next - 0.001 && pending < 3) {
            next = t + step; entry.warmNext = next; pending++;
            updateVidOptPill((t / dur) * 100);
            const k = Math.round(t / step);
            createImageBitmap(v, { resizeWidth: rw, resizeHeight: rh, resizeQuality: 'low', imageOrientation: 'flipY' }).then(b => {
              pending--;
              if (entry.warmEl !== v) { try { b.close(); } catch {} return; }
              if (entry.fc.has(k)) { try { b.close(); } catch {} } else entry.fc.set(k, { t, b });
            }).catch(() => { pending--; });
          }
          if (v.ended || t >= dur - 0.06) { stop('done'); return; }
          v.requestVideoFrameCallback(onFrame);
        };
        v.addEventListener('ended', () => { if (entry.warmEl === v) stop('done'); }, { once: true });
        v.requestVideoFrameCallback(onFrame);
        if (busy()) v.pause(); else { try { await v.play(); } catch { if (entry.warmEl === v) stop('fail'); } }
      })();
    }

    function updateVidOptPill(pct) {
      let pill = document.getElementById('vidOptPill');
      if (pct === null || pct >= 100) {
        if (pill) pill.classList.remove('show');
        return;
      }
      if (!pill) {
        const host = document.getElementById('viewportStage') || document.body;
        pill = document.createElement('div');
        pill.id = 'vidOptPill';
        pill.className = 'vid-opt-pill';
        pill.innerHTML = '<span class="vop-dot"></span><span class="vop-txt"></span>';
        host.appendChild(pill);
        setInterval(() => kfPillRender(pill), 1000);
      }
      pill._ready = false; pill._pct = pct;
      pill.classList.add('show');
      kfPillRender(pill);
      pill.style.setProperty('--p', Math.min(100, Math.max(0, pct)) + '%');
    }

    function startVideoPreviewCache(entry) {
      if (typeof VIDEO_PREVIEW_CACHE !== 'undefined' && !VIDEO_PREVIEW_CACHE) return;
      if (!entry || !entry.src || entry.optStarted) return;
      entry.optStarted = true;
      entry.optCancel = false;
      entry.cacheFrames = [];
      entry.cacheDuration = 0;

      const v = document.createElement('video');
      entry.optEl = v;
      v.src = entry.src;
      v.muted = true;
      v.playsInline = true;
      v.crossOrigin = 'anonymous';
      v.preload = 'auto';

      const finish = () => {
        try { v.pause(); v.src = ''; } catch {}
        entry.optEl = null;
        updateVidOptPill(100);
      };

      const waitEv = (ev, ms) => new Promise(res => {
        let done = false;
        const ok = () => { if (done) return; done = true; v.removeEventListener(ev, ok); clearTimeout(t); res(); };
        const t = setTimeout(ok, ms || 1200);
        v.addEventListener(ev, ok, { once: true });
      });

      (async () => {
        if (v.readyState < 1) await waitEv('loadedmetadata', 4000);
        if (entry.optCancel || !v.duration || !isFinite(v.duration) || !v.videoWidth) { finish(); return; }

        const dur = v.duration;
        entry.cacheDuration = dur;
        const total = Math.max(10, Math.min(60, Math.round(dur * 8)));
        const sc = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight));
        const c = document.createElement('canvas');
        c.width = Math.max(2, Math.round(v.videoWidth * sc));
        c.height = Math.max(2, Math.round(v.videoHeight * sc));
        const ctx = c.getContext('2d');

        updateVidOptPill(0);
        for (let i = 0; i < total; i++) {
          if (entry.optCancel) break;
          const t = Math.min(dur - 0.02, (i / Math.max(1, total - 1)) * dur);
          while (app.playing && !entry.optCancel) await new Promise(r => setTimeout(r, 300));
          if (entry.optCancel) break;
          try { v.currentTime = Math.max(0, t); } catch { break; }
          await waitEv('seeked', 900);
          if (entry.optCancel) break;
          try {
            ctx.drawImage(v, 0, 0, c.width, c.height);
            let bmp = null;
          if (typeof createImageBitmap === 'function') {
            try { bmp = await createImageBitmap(c, { imageOrientation: 'flipY' }); }
            catch { bmp = await createImageBitmap(c); }
          }
            if (bmp) entry.cacheFrames.push({ t, bmp });
          } catch {}
          updateVidOptPill(((i + 1) / total) * 100);
          await new Promise(r => setTimeout(r, 0));
        }
        finish();
      })();
    }

    function startScrubCache(entry) {
      if (!entry || !entry.src || entry.scrubRunning || entry.scrubDone || entry.optCancel) return;
      if (typeof HTMLVideoElement === 'undefined' || !HTMLVideoElement.prototype.requestVideoFrameCallback) { entry.scrubDone = true; return; }
      entry.scrubRunning = true;
      entry.scrubAbort = false;
      entry.cacheFrames = entry.cacheFrames || [];
      const v = document.createElement('video');
      entry.optEl = v;
      v.muted = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous';
      v.src = entry.src;
      let watchdog = null;
      const stop = (kind) => {
        if (watchdog) { clearInterval(watchdog); watchdog = null; }
        try { v.pause(); } catch {}
        try { v.removeAttribute('src'); v.load(); } catch {}
        if (entry.optEl === v) entry.optEl = null;
        entry.scrubRunning = false;
        if (kind === 'done') entry.scrubDone = true;
        if (kind === 'fail') { entry.scrubFails = (entry.scrubFails || 0) + 1; if (entry.scrubFails >= 3) entry.scrubDone = true; }
        if (typeof updateVidOptPill === 'function') updateVidOptPill(100);
      };
      (async () => {
        if (v.readyState < 1) {
          await new Promise(r => { const t = setTimeout(r, 4000); v.addEventListener('loadedmetadata', () => { clearTimeout(t); r(); }, { once: true }); });
        }
        const dur = v.duration;
        if (entry.optCancel || !isFinite(dur) || !dur || !v.videoWidth) { stop('fail'); return; }
        entry.cacheDuration = dur;
        const step = Math.max(0.1, dur / 100);
        const sc = Math.min(1, 480 / Math.max(v.videoWidth, v.videoHeight));
        const c = document.createElement('canvas');
        c.width = Math.max(2, Math.round(v.videoWidth * sc));
        c.height = Math.max(2, Math.round(v.videoHeight * sc));
        const ctx = c.getContext('2d');
        let next = entry.scrubNext || 0;
        if (next > 0.05) {
          try { v.currentTime = next; } catch {}
          await new Promise(r => { const t = setTimeout(r, 3000); v.addEventListener('seeked', () => { clearTimeout(t); r(); }, { once: true }); });
        }
        if (entry.optEl !== v) return;
        v.playbackRate = 4;
        let lastProgress = performance.now();
        watchdog = setInterval(() => {
          if (entry.optEl !== v) { clearInterval(watchdog); watchdog = null; return; }
          if (performance.now() - lastProgress > 4000) stop('fail');
        }, 1000);
        const onFrame = async (now, meta) => {
          if (entry.optEl !== v) return;
          if (entry.scrubAbort || entry.optCancel) { stop('abort'); return; }
          const t = meta.mediaTime;
          lastProgress = performance.now();
          if (t >= next - 0.001) {
            try {
              ctx.drawImage(v, 0, 0, c.width, c.height);
              let bmp = null;
              try { bmp = await createImageBitmap(c, { imageOrientation: 'flipY' }); }
              catch { bmp = await createImageBitmap(c); }
              if (bmp) {
                if (entry.optCancel) { try { bmp.close(); } catch {} }
                else entry.cacheFrames.push({ t, bmp });
              }
            } catch {}
            next = t + step;
            entry.scrubNext = next;
            if (typeof updateVidOptPill === 'function') updateVidOptPill((t / dur) * 100);
          }
          if (entry.optEl !== v) return;
          if (v.ended || t >= dur - 0.06) { stop('done'); return; }
          v.requestVideoFrameCallback(onFrame);
        };
        v.addEventListener('ended', () => { if (entry.optEl === v) stop('done'); }, { once: true });
        v.requestVideoFrameCallback(onFrame);
        try { await v.play(); } catch { if (entry.optEl === v) stop('fail'); }
      })();
    }

    function buildLayerVisual(layer) {
      if (layer.type === 'cameraNull' || layer.type === 'adjustment' || layer.type === 'audio') {
        if (layer.type === 'audio') ensureMediaElement(layer);
        return;
      }

      let group = objectMap.get(layer.id);
      if (group) {
        disposeGroup(group);
        while (group.children.length) group.remove(group.children[0]);
        group.userData.anchorInit = false;
      } else {
        group = new THREE.Group();
        group.rotation.order = 'YXZ';
        scene.add(group);
        objectMap.set(layer.id, group);
      }

      if (layer.type === 'text') {
        const geo = new THREE.PlaneGeometry(5.0, 2.5, 20, 12);
        const frontTex = typeof buildStyledTextTexture === 'function'
          ? buildStyledTextTexture(layer, false)
          : createTextTexture(layer.text, layer.font, layer.color, layer.glowColor, false);
        const sideCol = new THREE.Color(layer.color || '#ffffff').multiplyScalar(0.4);
        const backTex = typeof buildStyledTextTexture === 'function'
          ? buildStyledTextTexture(layer, true)
          : createTextTexture(layer.text, layer.font, '#' + sideCol.getHexString(), '#000', true);

        const slices = layer.is3D ? Math.max(2, Math.round(layer.depth || 7)) : 1;
        const step = 0.036;
        const startZ = ((slices - 1) * step) / 2;

        if (slices > 1) {
          const backMat = makeFxShaderMaterial(backTex, '#ffffff');
          for (let i = 1; i < slices; i++) {
            const m = new THREE.Mesh(geo, backMat);
            m.userData.isBack = true;
            m.position.z = startZ - i * step;
            group.add(m);
          }
        }
        const frontMat = makeFxShaderMaterial(frontTex, '#ffffff');
        const front = new THREE.Mesh(geo, frontMat);
        front.position.z = startZ;
        group.add(front);

      } else if (layer.type === 'media') {
        const aspect = layer.mediaAspect || 1;
        const h = 3.8;
        const w = h * aspect;
        const geo = new THREE.PlaneGeometry(w, h, 24, 24);
        const cached = runtimeMedia.get(layer.id);
        const mat = makeFxShaderMaterial(cached?.texture || null, '#232730');

        if (!cached?.texture && layer.mediaSrc) {
          const img = new Image();
          const reqSrc = layer.mediaSrc;
          img.onload = () => {
            if (objectMap.get(layer.id) !== group || layer.mediaSrc !== reqSrc || mat.uniforms.uHasMap.value) return;
            const tex = createResizedPhotoTexture(img);
            runtimeMedia.set(layer.id, { texture: tex });
            mat.uniforms.uMap.value = tex;
            mat.uniforms.uHasMap.value = 1;
          };
          img.src = layer.mediaSrc;
        }
        group.add(new THREE.Mesh(geo, mat));

      } else if (layer.type === 'video') {
        const aspect = layer.mediaAspect || (16 / 9);
        const h = 3.8;
        const w = h * aspect;
        const geo = new THREE.PlaneGeometry(w, h, 24, 24);
        const entry = ensureMediaElement(layer);
        const mat = makeFxShaderMaterial(entry ? entry.texture : null, '#1e293b');
        group.add(new THREE.Mesh(geo, mat));

      } else if (layer.type === 'solid') {
        const p = app.project || {};
        const dims = typeof computeResolutionDims === 'function'
          ? computeResolutionDims(p.ratioW || 16, p.ratioH || 9, p.resolution || '1080p')
          : { w: 1920, h: 1080 };
        const pxScale = typeof mvPxScale === 'function' ? mvPxScale() : (dims.h / (2 * 7.5 * Math.tan(25 * DEG)));
        const sw = Math.max(10, layer.solidW || dims.w) / pxScale;
        const sh = Math.max(10, layer.solidH || dims.h) / pxScale;
        const geo = new THREE.PlaneGeometry(sw, sh, 20, 20);
        const mat = makeFxShaderMaterial(null, layer.color || '#1A1A2E');
        group.add(new THREE.Mesh(geo, mat));

      } else if (layer.type === 'light3d' && typeof buildLight3DVisual === 'function') {
        buildLight3DVisual(group, layer);

      } else if (layer.type === 'scene3d' && typeof buildScene3DVisual === 'function') {
        buildScene3DVisual(group, layer);

      } else if (layer.type === '3d' && (layer.modelKind === 'text3d' || layer.modelKind === 'imported') && typeof buildStudio3DLayerVisual === 'function') {
        buildStudio3DLayerVisual(group, layer);

      } else if (layer.type === '3d') {
        let geo;
        if (layer.primitive === 'sphere') geo = new THREE.SphereGeometry(1.0, 28, 20);
        else if (layer.primitive === 'torus') geo = new THREE.TorusGeometry(0.85, 0.3, 18, 42);
        else if (layer.primitive === 'pyramid') geo = new THREE.ConeGeometry(1.1, 1.7, 4);
        else geo = new THREE.BoxGeometry(1.45, 1.45, 1.45);
        const mat = new THREE.MeshStandardMaterial({ color: layer.color || '#a855f7', roughness: 0.25, metalness: 0.35, transparent: true });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true; mesh.receiveShadow = true;
        if (layer.primitive !== 'sphere') {
          mesh.add(new THREE.LineSegments(
            new THREE.EdgesGeometry(geo),
            new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28 })
          ));
        }
        group.add(mesh);

      } else if (layer.type === 'shape') {
        const geo = new THREE.PlaneGeometry(2.6, 2.6, 20, 20);
        const tex = typeof buildShapeTexture === 'function' ? buildShapeTexture(layer) : null;
        const mat = makeFxShaderMaterial(tex, layer.color || '#ffffff');
        group.add(new THREE.Mesh(geo, mat));

      } else if (layer.type === 'vector') {
        const p = app.project || {};
        const dims = typeof computeResolutionDims === 'function'
          ? computeResolutionDims(p.ratioW || 16, p.ratioH || 9, p.resolution || '1080p')
          : { w: 1920, h: 1080 };
        const pxScale = typeof mvPxScale === 'function' ? mvPxScale() : (dims.h / (2 * 7.5 * Math.tan(25 * DEG)));
        const vw = dims.w / pxScale;
        const vh = dims.h / pxScale;
        const geo = new THREE.PlaneGeometry(vw, vh, 20, 12);
        const tex = typeof buildVectorTexture === 'function' ? buildVectorTexture(layer) : null;
        const mat = makeFxShaderMaterial(tex, '#ffffff');
        group.add(new THREE.Mesh(geo, mat));

      } else if (layer.type === 'null') {
        const wire = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 0.45, 0.45),
          new THREE.MeshBasicMaterial({ color: 0xfacc15, wireframe: true })
        );
        wire.name = 'nullVisual';
        group.add(wire);
      }
    }

    function createResizedPhotoTexture(img, maxDim = 1440) {
      const iw = img.naturalWidth || img.width || 512;
      const ih = img.naturalHeight || img.height || 512;
      const scale = Math.min(1, maxDim / Math.max(iw, ih));
      const c = document.createElement('canvas');
      c.width = Math.max(2, Math.round(iw * scale));
      c.height = Math.max(2, Math.round(ih * scale));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return configureNpotTexture(new THREE.CanvasTexture(c));
    }

    function makeCompressedPhotoDataUrl(img, maxDim = 720, isPng = false) {
      const iw = img.naturalWidth || img.width || 256;
      const ih = img.naturalHeight || img.height || 256;
      const scale = Math.min(1, maxDim / Math.max(iw, ih));
      const c = document.createElement('canvas');
      c.width = Math.max(2, Math.round(iw * scale));
      c.height = Math.max(2, Math.round(ih * scale));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return isPng ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.8);
    }

    function rebuildEntireScene() {
      clearSceneObjects();
      if (!app.project) return;
      app.project.layers.forEach(buildLayerVisual);
      syncHierarchyAndTransforms();
    }

    function syncShaderUniforms(group, layer) {
      const rawOpacity = typeof getExprVal === 'function'
        ? clamp(getExprVal(layer, 'opacity', 1), 0, 1)
        : (layer.opacity ?? 1);
      const bStr = (layer.blendMode && layer.blendMode !== 'normal') ? clamp(layer.blendStrength ?? 1, 0, 1) : 1;
      const effOpacity = rawOpacity * bStr;
      const adjMods = typeof getStackedAdjMods === 'function'
        ? getStackedAdjMods(layer)
        : { brightness: 1, contrast: 1, saturation: 1, rgbSplit: 0, vignette: 0, pixelate: 0 };
      group.traverse(child => {
        if (!child.material) return;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach(m => {
        applyBlendMode(m, layer.blendMode || 'normal');
        if (m.uniforms) {
          m.uniforms.uTime.value = app.time * (layer.speed || 1);
          m.uniforms.uOpacity.value = effOpacity;
          m.uniforms.uBrightness.value = (layer.brightness ?? 1) * adjMods.brightness;
          m.uniforms.uContrast.value = (layer.contrast ?? 1) * adjMods.contrast;
          m.uniforms.uSaturation.value = (layer.saturation ?? 1) * adjMods.saturation;
          m.uniforms.uMaskType.value = layer.maskType || 0;
          m.uniforms.uMaskFeather.value = layer.maskFeather ?? 0.04;
          m.uniforms.uMaskInvert.value = layer.maskInvert ? 1 : 0;
          if (typeof syncLayerMaskUniforms === 'function') syncLayerMaskUniforms(layer, m);
          m.uniforms.uBendX.value = layer.puppetBendX || 0;
          m.uniforms.uBendY.value = layer.puppetBendY || 0;
          m.uniforms.uTwist.value = layer.puppetTwist || 0;
          m.uniforms.uSway.value = layer.puppetSway || 0;
          m.uniforms.uWaveAmp.value = layer.warpWaveAmp || 0;
          m.uniforms.uWaveFreq.value = layer.warpWaveFreq ?? 4;
          m.uniforms.uBulge.value = layer.warpBulge || 0;
          m.uniforms.uRgbSplit.value = (layer.fxRgbSplit || 0) + adjMods.rgbSplit;
          m.uniforms.uVignette.value = Math.min(1, (layer.fxVignette || 0) + adjMods.vignette);
          m.uniforms.uPixelate.value = Math.min(1, (layer.fxPixelate || 0) + adjMods.pixelate);
          if (layer.type === 'solid') m.uniforms.uColor.value.set(layer.color || '#18221d');
        } else if (m.opacity !== undefined) {
          m.opacity = effOpacity;
        }
        });
      });
    }

    function primeActiveMediaPlayback() {
      if (!app.project) return;
      if (window._kfAudioBus && window._kfAudioBus.ctx.state !== 'running') window._kfAudioBus.ctx.resume().catch(() => {});
      (app.project.layers || []).forEach(layer => {
        if (layer.type !== 'video' && layer.type !== 'audio') return;
        const entry = runtimeMedia.get(layer.id);
        if (!entry || !entry.el) return;
        const el = entry.el;
        const start = layer.start || 0;
        const end = layer.end != null ? layer.end : (start + (layer.duration || app.project.duration || 5));
        const active = layer.visible !== false && app.time >= start && app.time < end;
        if (active) {
          const localT = Math.max(0, (app.time - start) * (layer.speed || 1) + (layer.mediaOffset || 0));
          el.muted = false;
          el.volume = (layer.muted || app.kfMute) ? 0 : clamp(layer.volume ?? 1, 0, 1);
          el.playbackRate = clamp(layer.speed || 1, 0.25, 3);
          if (el.readyState >= 1 && !el.seeking && Math.abs(el.currentTime - localT) > 0.06) {
            try { el.currentTime = Math.min(localT, Math.max(0, (el.duration || localT) - 0.05)); } catch {}
          }
          entry.dirtyFrame = true;
          entry.unlocked = true;
          entry.lastPlaySeek = performance.now();
          entry.lastPlayTry = 0;
          el.play().catch(() => {});
        } else if (!entry.unlocked) {
          el.muted = true;
          const pr = el.play();
          if (pr && pr.then) {
            pr.then(() => {
              el.pause();
              el.muted = false;
              entry.unlocked = true;
            }).catch(() => { el.muted = false; });
          } else {
            el.muted = false;
          }
        }
      });
    }

    function isAnyActiveMediaSeeking(now) {
      if (!app.project || !app.playing) {
        app._seekWaitStart = 0;
        app._waitingMediaSeek = false;
        return false;
      }
      let seeking = false;
      const layers = app.project.layers || [];
      for (let i = 0; i < layers.length; i++) {
        const l = layers[i];
        if ((l.type !== 'video' && l.type !== 'audio') || l.visible === false) continue;
        const st = l.start || 0;
        const en = l.end != null ? l.end : (st + (l.duration || app.project.duration || 5));
        if (app.time < st || app.time >= en) continue;
        const e = runtimeMedia.get(l.id);
        if (e && e.el && e.el.seeking) { seeking = true; break; }
      }
      if (!seeking) {
        app._seekWaitStart = 0;
        app._waitingMediaSeek = false;
        return false;
      }
      if (!app._seekWaitStart) app._seekWaitStart = now || performance.now();
      // Safety cap so a stalled decoder never freezes playback forever
      if ((now || performance.now()) - app._seekWaitStart > 900) {
        app._waitingMediaSeek = false;
        return false;
      }
      app._waitingMediaSeek = true;
      return true;
    }

    function syncMediaTime(layer, isActiveInTimeline) {
      if (layer.type !== 'video' && layer.type !== 'audio') return;
      const entry = runtimeMedia.get(layer.id);
      if (!entry || !entry.el) return;
      const el = entry.el;
      const baseRate = clamp(layer.speed || 1, 0.25, 3);
      el.muted = false;
      el.volume = (layer.muted || app.kfMute) ? 0 : clamp(layer.volume ?? 1, 0, 1);

      const localT = Math.max(0, (app.time - (layer.start || 0)) * baseRate + (layer.mediaOffset || 0));
      if (!isActiveInTimeline || layer.visible === false) {
        if (entry.aEl && !entry.aEl.paused) entry.aEl.pause();
        if (!el.paused) el.pause();
        el.playbackRate = baseRate;
        // Pre-park clip at its start frame before playhead arrives so entry has no seek delay
        const startOff = Math.max(0, layer.mediaOffset || 0);
        if (app.time < (layer.start || 0) && el.readyState >= 1 && !el.seeking && Math.abs(el.currentTime - startOff) > 0.1) {
          try { el.currentTime = startOff; } catch {}
        }
        return;
      }

      if (app.playing) {
        if (window.kfPR && kfPR.cached && kfPR.audioOnly(layer, entry, el, localT, baseRate)) return;
        if (entry.showingCache) kfShowLive(entry, el);
        const mdur = el.duration || 0;
        if (mdur > 0 && localT >= mdur - 0.05) {
          if (!el.paused) el.pause();
          return;
        }
        const nowP = performance.now();
        const drift = localT - el.currentTime;
        const isWrap = localT < 0.35 && el.currentTime > 0.8;
        const hugeDrift = !isWrap && Math.abs(drift) > 1.8 && nowP - (entry.lastPlaySeek || 0) > 3000;
        if ((isWrap || hugeDrift) && el.readyState >= 1 && !el.seeking) {
          entry.lastPlaySeek = nowP;
          entry.lastPlayTry = 0;
          el.playbackRate = baseRate;
          try { el.currentTime = localT; } catch {}
        } else if (Math.abs(drift) > 0.07) {
          // Proportional catch-up closes startup/loop delay quickly without seeking
          const adj = clamp(1 + drift * 0.45, 0.8, 1.25);
          el.playbackRate = clamp(baseRate * adj, 0.25, 3);
        } else {
          el.playbackRate = baseRate;
        }
        if (app._waitingMediaSeek) {
          if (!el.paused) el.pause();
          entry.lastPlayTry = 0;
        } else if (el.paused && !el.seeking && nowP - (entry.lastPlayTry || 0) > 250) {
          entry.lastPlayTry = nowP;
          el.play().catch(() => {});
        }
        if (window.kfPR && kfPR.clock() < 1) el.playbackRate = Math.max(0.0625, el.playbackRate * kfPR.clock());
      } else {
        if (!el.paused) el.pause();
        el.playbackRate = baseRate;
        const tgt = Math.min(localT, Math.max(0, (el.duration || 10) - 0.05));
        entry.pendingTgt = tgt;
        const nowS = performance.now();
        entry.lastSeekAt = nowS;
        if (Math.abs(tgt - (entry.lastTgt === undefined ? -9 : entry.lastTgt)) > 0.02) { entry.lastTgt = tgt; entry.tgtAt = nowS; }
        const holdSeek = layer.type === 'video' && nowS - (entry.tgtAt || 0) < 140 && Boolean(kfNearestFrame(entry, tgt));
        if (holdSeek) { clearTimeout(entry.holdT); entry.holdT = setTimeout(() => { if (!app.playing && typeof evaluateAll === 'function') evaluateAll(); }, 170); }
        if (!holdSeek && el.readyState >= 1 && !el.seeking && Math.abs(el.currentTime - tgt) > 0.05) {
          try { el.currentTime = tgt; } catch {}
        } else if (!holdSeek && layer.type === 'video' && entry.texture && el.readyState >= 2 && !el.seeking && entry.lastPausedT !== el.currentTime) {
          entry.texture.image = el;
          entry.texture.needsUpdate = true;
          entry.lastPausedT = el.currentTime;
        }
        if (layer.type === 'video' && entry.texture) kfScrubPaint(entry, el, tgt);
      }
    }

    function syncHierarchyAndTransforms() {
      if (!app.project) return;
      guides.visible = Boolean(app.showGrid && app.free3DMode);
      scene.background.set(app.project.bg || '#000000');

      const adj = app.project.layers.find(l => l.type === 'adjustment' && l.visible !== false);
      if (adj) {
        ambientLight.intensity = adj.brightness ?? 0.85;
        keyLight.color.set(adj.color || '#d1fae5');
      } else {
        ambientLight.intensity = 0.85;
        keyLight.color.set('#d1fae5');
      }

      const camLayer = app.project.layers.find(l => l.type === 'cameraNull' && l.visible !== false);
      if (camLayer) {
        const cev = typeof getExprVal === 'function' ? (k, d) => getExprVal(camLayer, k, d) : (k, d) => (camLayer[k] ?? d);
        cameraNullRig.position.set(cev('px', 0), cev('py', 0), cev('pz', 0));
        cameraNullRig.rotation.set(cev('rx', 0) * DEG, cev('ry', 0) * DEG, cev('rz', 0) * DEG);
        const zoomPct = Math.max(10, cev('camZoom', 100));
        mainCamera.position.set(0, 0, cev('camDist', 7.5) / (zoomPct / 100));
        const effFov = cev('fov', 60);
        if (Math.abs(mainCamera.fov - effFov) > 0.05) {
          mainCamera.fov = effFov;
          mainCamera.updateProjectionMatrix();
        }
        camGizmo.visible = app.showGrid && (app.free3DMode || app.selectedId === camLayer.id);
        camGizmo.position.copy(cameraNullRig.position);
        camGizmo.rotation.copy(cameraNullRig.rotation);
      } else {
        cameraNullRig.position.set(0, 0, 0);
        cameraNullRig.rotation.set(0, 0, 0);
        mainCamera.position.set(0, 0, 7.5);
        if (mainCamera.fov !== 50) { mainCamera.fov = 50; mainCamera.updateProjectionMatrix(); }
        camGizmo.visible = false;
      }

      app.project.layers.forEach(layer => {
        const inRange = app.time >= (layer.start || 0) - 0.001 && app.time <= (layer.end ?? app.project.duration) + 0.001;
        syncMediaTime(layer, inRange);

        const obj = objectMap.get(layer.id);
        if (!obj) return;

        let targetParent = (layer.parentId && layer.parentId !== layer.id && objectMap.get(layer.parentId)) || scene;
        for (let p = targetParent; p; p = p.parent) {
          if (p === obj) { targetParent = scene; layer.parentId = null; break; }
        }
        if (obj.parent !== targetParent) targetParent.add(obj);

        obj.visible = typeof isClippedLayerVisible === "function" ? isClippedLayerVisible(layer, inRange) : ((layer.visible !== false) && inRange);
        const ownVis = obj.visible;
        if (layer.type === 'null') obj.visible = true;

        const shakeAmt = layer.fxShake || 0;
        const sx = shakeAmt ? Math.sin(app.time * 47.0 + 1.1) * shakeAmt * 0.25 : 0;
        const sy = shakeAmt ? Math.cos(app.time * 53.0 + 2.3) * shakeAmt * 0.25 : 0;
        const srz = shakeAmt ? Math.sin(app.time * 39.0) * shakeAmt * 4.5 : 0;

        const ev = typeof getExprVal === 'function' ? (k, d) => getExprVal(layer, k, d) : (k, d) => (layer[k] ?? d);
        const epx = ev('px', 0), epy = ev('py', 0), epz = ev('pz', 0);
        const erx = ev('rx', 0), ery = ev('ry', 0), erz = ev('rz', 0);
        obj.position.set(epx + sx, epy + sy, layer.is3D ? epz : epz * 0.001);
        obj.rotation.set(
          (layer.is3D ? erx : 0) * DEG,
          (layer.is3D ? ery : 0) * DEG,
          (erz + srz) * DEG
        );
        const sc = Math.max(0.05, ev('scale', 1));
        obj.scale.set(sc * (layer.flipX ? -1 : 1), sc * (layer.flipY ? -1 : 1), sc);
        if (typeof applyAnchorOffset === 'function') applyAnchorOffset(obj, layer);

        if (layer.type === 'text' && typeof updateAnimatedTextLayer === 'function') updateAnimatedTextLayer(obj, layer);
        if (layer.type === 'vector' && typeof updateAnimatedVectorLayer === 'function') updateAnimatedVectorLayer(obj, layer);
        syncShaderUniforms(obj, layer);
        if (camLayer && camLayer.dofEnabled && (camLayer.dofAperture || 0) > 0 && !app.free3DMode) {
          const pxScale = typeof mvPxScale === 'function' ? mvPxScale() : 140;
          let targetZ = 0;
          if (camLayer.dofTargetLayerId) {
            const tObj = objectMap.get(camLayer.dofTargetLayerId);
            if (tObj) targetZ = tObj.position.z;
          } else {
            const camWorldZ = (camLayer.pz || 0) + (camLayer.camDist ?? 7.5);
            targetZ = camWorldZ - ((camLayer.dofFocusDist ?? 1404) / pxScale);
          }
          const coc = Math.min(1, (Math.abs(obj.position.z - targetZ) / 3.5) * ((camLayer.dofAperture || 0) / 100));
          if (coc > 0.01) {
            obj.traverse(ch => {
              if (ch.material && ch.material.uniforms) {
                ch.material.uniforms.uOpacity.value *= (1 - coc * 0.45);
                if (camLayer.dofBoost > 0) ch.material.uniforms.uBrightness.value *= (1 + (camLayer.dofBoost / 100) * 0.35);
              }
            });
          }
        }

        if (layer.type === 'null') {
          const vis = obj.getObjectByName('nullVisual');
          if (vis) vis.visible = ownVis && (app.showGrid || app.selectedId === layer.id);
        }
        if (layer.type === 'light3d' && typeof syncLight3DObject === 'function') {
          syncLight3DObject(obj, layer, inRange);
        }
      });

      const o = app.freeOrbit;
      orbitCamera.position.set(
        Math.sin(o.yaw) * Math.cos(o.pitch) * o.dist,
        Math.sin(o.pitch) * o.dist,
        Math.cos(o.yaw) * Math.cos(o.pitch) * o.dist
      );
      orbitCamera.lookAt(0, 0, 0);

      if (typeof syncScene3DEnvironments === "function") syncScene3DEnvironments();
      if (typeof syncAdjustmentCanvasFilter === "function") syncAdjustmentCanvasFilter();
      updateBoundingBoxOverlay();
    }
