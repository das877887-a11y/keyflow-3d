    /* =====================================================
       8. FIXED ADD MEDIA SCREEN & ROBUST ANDROID FILE LOADER
    ===================================================== */
    const addMediaScreen = document.getElementById('addMediaScreen');
    const amChooseInput = document.getElementById('amChooseInput');
    const amBrowseInput = document.getElementById('amBrowseInput');
    const amModeDesc = document.getElementById('amModeDesc');

    function openAddMediaScreen() {
      syncMediaInputAccept();
      addMediaScreen.classList.add('open');
    }
    document.getElementById('closeAddMediaBtn').onclick = () => addMediaScreen.classList.remove('open');

    function syncMediaInputAccept() {
      const acceptMap = { photos: 'image/*', videos: 'video/*', audio: 'audio/*' };
      amChooseInput.setAttribute('accept', acceptMap[app.addMediaKind] || 'image/*');
      // Keep Browse All Folders free of accept & multiple so Android's folder picker never loops back
      amBrowseInput.removeAttribute('accept');
    }

    document.querySelectorAll('#amMediaTypePills .am-pill').forEach(btn => {
      btn.onclick = () => {
        app.addMediaKind = btn.dataset.kind;
        document.querySelectorAll('#amMediaTypePills .am-pill').forEach(b => b.classList.toggle('active', b === btn));
        syncMediaInputAccept();
      };
    });

    document.querySelectorAll('#amPlacementGrid .am-mode-card').forEach(card => {
      card.onclick = () => {
        app.addMediaPlace = card.dataset.place;
        document.querySelectorAll('#amPlacementGrid .am-mode-card').forEach(c => c.classList.toggle('active', c === card));
        amModeDesc.textContent = app.addMediaPlace === 'sequence'
          ? 'Each file starts where the previous one ends.'
          : 'All files start together at the current playhead.';
      };
    });

    function makeSmallThumb(img) {
      const iw = img.naturalWidth || img.width || 100;
      const ih = img.naturalHeight || img.height || 100;
      const c = document.createElement('canvas');
      const h = 64;
      const w = Math.max(24, Math.round((iw / Math.max(1, ih)) * h));
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, w, h);
      return c.toDataURL('image/jpeg', 0.65);
    }

    function loadPhotoFromFile(file) {
      return new Promise((resolve, reject) => {
        const tryDataUrlFallback = () => {
          const reader = new FileReader();
          reader.onload = () => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error('Image decode failed'));
            img.src = reader.result;
          };
          reader.onerror = () => reject(new Error('File read blocked by browser'));
          reader.readAsDataURL(file);
        };

        try {
          const objUrl = URL.createObjectURL(file);
          const img = new Image();
          img.onload = () => {
            setTimeout(() => URL.revokeObjectURL(objUrl), 3000);
            resolve(img);
          };
          img.onerror = () => {
            URL.revokeObjectURL(objUrl);
            tryDataUrlFallback();
          };
          img.src = objUrl;
        } catch {
          tryDataUrlFallback();
        }
      });
    }

    async function handlePickedMediaFiles(fileList, inputEl) {
      const files = Array.from(fileList || []);
      if (!files.length) {
        showToast('No file returned — try opening in Chrome browser');
        return;
      }
      if (!app.project) return;

      showToast(`Loading ${files.length} file${files.length > 1 ? 's' : ''}...`);
      addMediaScreen.classList.remove('open');

      try {
        pushHistory();
        let cursor = Number(app.time.toFixed(2));
        let firstStart = cursor;
        let lastAddedId = null;
        let addedCount = 0;

        for (const file of files) {
          const name = file.name || `media_${Date.now()}`;
          const mime = (file.type || '').toLowerCase();
          const isAudio = mime.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(name);
          const isVideo = mime.startsWith('video/') || /\.(mp4|webm|mov|mkv|3gp)$/i.test(name);

          if (isAudio) {
            const url = URL.createObjectURL(file);
            const dur = await probeMediaDuration(url, 'audio', 4);
            const start = app.addMediaPlace === 'sequence' ? cursor : app.time;
            const end = Number((start + dur).toFixed(2));
            if (app.addMediaPlace === 'sequence') cursor = end;
            ensureProjectDuration(end);

            const id = 'aud-' + app.project.nextLayerId++;
            const layer = defaultLayerProps({
              id, type: 'audio', name, mediaSrc: url, mediaKey: saveMediaBlob(file),
              start, end, waveSeed: Math.random() * 100
            });
            app.project.layers.push(layer);
            buildLayerVisual(layer);
            lastAddedId = id;
            addedCount++;

          } else if (isVideo) {
            const url = URL.createObjectURL(file);
            const info = await probeVideoInfo(url);
            const start = app.addMediaPlace === 'sequence' ? cursor : app.time;
            const end = Number((start + info.duration).toFixed(2));
            if (app.addMediaPlace === 'sequence') cursor = end;
            ensureProjectDuration(end);

            const id = 'vid-' + app.project.nextLayerId++;
            const layer = defaultLayerProps({
              id, type: 'video', name, mediaSrc: url, mediaKey: saveMediaBlob(file),
              thumbSrc: info.thumb, mediaAspect: info.aspect,
              start, end
            });
            app.project.layers.push(layer);
            buildLayerVisual(layer);
            lastAddedId = id;
            addedCount++;

          } else {
            // Photo / Image (even if Android folder picker returns empty MIME)
            const img = await loadPhotoFromFile(file);
            const iw = img.naturalWidth || img.width || 512;
            const ih = img.naturalHeight || img.height || 512;
            const isPng = mime.includes('png') || /\.png$/i.test(name);

            const clipLen = 3.0;
            const start = app.addMediaPlace === 'sequence' ? cursor : app.time;
            const end = Number((start + clipLen).toFixed(2));
            if (app.addMediaPlace === 'sequence') cursor = end;
            ensureProjectDuration(end);

            const id = 'img-' + app.project.nextLayerId++;
            const gpuTex = createResizedPhotoTexture(img, 1440);
            runtimeMedia.set(id, { texture: gpuTex });

            const layer = defaultLayerProps({
              id,
              type: 'media',
              name,
              mediaSrc: makeCompressedPhotoDataUrl(img, 720, isPng),
              mediaKey: saveMediaBlob(file),
              thumbSrc: makeSmallThumb(img),
              mediaAspect: iw / Math.max(1, ih),
              start,
              end
            });

            app.project.layers.push(layer);
            buildLayerVisual(layer);
            lastAddedId = id;
            addedCount++;
          }
        }

        if (lastAddedId) {
          const addedLayer = app.project.layers.find(l => l.id === lastAddedId);
          app.selectedId = lastAddedId;
          app.activeTool = null;
          // Ensure playhead sits inside the added layer so it's immediately visible
          if (addedLayer && (app.time < addedLayer.start || app.time > addedLayer.end)) {
            app.time = addedLayer.start;
          } else if (addedCount > 1) {
            app.time = firstStart;
          }
        }

        saveProjects();
        evaluateAll();
        renderEditor();
        showToast(addedCount > 0 ? `Added ${addedCount} file${addedCount > 1 ? 's' : ''}` : 'Could not load file');
      } catch (err) {
        console.error(err);
        showToast('Failed to load photo: ' + (err?.message || 'unsupported file'));
      } finally {
        // Clear input ONLY after all files are completely processed
        if (inputEl) inputEl.value = '';
      }
    }

    amChooseInput.addEventListener('change', e => handlePickedMediaFiles(e.target.files, amChooseInput));
    amBrowseInput.addEventListener('change', e => handlePickedMediaFiles(e.target.files, amBrowseInput));

    function ensureProjectDuration(endSec) {
      if (endSec > (app.project.duration || 0)) {
        app.project.duration = Number(endSec.toFixed(2));
        edTimeTotal.textContent = formatTimecode(app.project.duration, app.project.fps || 30);
      }
    }

    function probeMediaDuration(url, tag, fallback) {
      return new Promise(res => {
        const el = document.createElement(tag);
        el.preload = 'metadata';
        const fin = v => { el.onloadedmetadata = el.onerror = null; try { el.removeAttribute('src'); el.load(); } catch (e) {} res(v); };
        el.onloadedmetadata = () => fin(isFinite(el.duration) && el.duration > 0 ? Math.min(60, el.duration) : fallback);
        el.onerror = () => fin(fallback);
        el.src = url;
      });
    }

    function probeVideoInfo(url) {
      return new Promise(res => {
        const v = document.createElement('video');
        v.muted = true;
        v.playsInline = true;
        v.preload = 'auto';
        let done = false;
        const finish = (thumb = '') => {
          if (done) return;
          done = true;
          res({
            duration: isFinite(v.duration) && v.duration > 0 ? Math.min(60, v.duration) : 4,
            aspect: (v.videoWidth || 16) / Math.max(1, v.videoHeight || 9),
            thumb
          });
          v.onloadeddata = v.onerror = null;
          try { v.removeAttribute('src'); v.load(); } catch (e) {}
        };
        v.onloadeddata = () => {
          try {
            const c = document.createElement('canvas');
            c.height = 64;
            c.width = Math.max(24, Math.round(((v.videoWidth || 16) / Math.max(1, v.videoHeight || 9)) * 64));
            c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
            finish(c.toDataURL('image/jpeg', 0.6));
          } catch { finish(''); }
        };
        v.onerror = () => finish('');
        setTimeout(() => finish(''), 2500);
        v.src = url;
      });
    }
