    /* =====================================================
       1. CONSTANTS, DEFAULTS & SAFE STORAGE
    ===================================================== */
    const STORAGE_KEY = 'keyflow_3d_workbench_v2';
    function safeColor(c, fb = '#ffffff') {
      const s = String(c || '').trim();
      return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(s) ? s : fb;
    }
    function safeImgUrl(u) {
      const s = String(u || '').trim();
      return /^(data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=]+|blob:[^"\'\s()<>]+)$/.test(s) ? s : '';
    }
    let PX_PER_SEC = 74;
    const RATIO_PRESETS = {
      '16:9': [16, 9], '9:16': [9, 16], '1:1': [1, 1], '4:5': [4, 5],
      '4:3': [4, 3], '3:4': [3, 4], '3:2': [3, 2], '21:9': [21, 9]
    };
    const RES_BASE = { '720p': 720, '1080p': 1080, '4K': 2160 };

    function defaultLayerProps(extra = {}) {
      return {
        visible: true,
        is3D: false,
        parentId: null,
        start: 0,
        end: 5,
        mediaOffset: 0,
        px: 0, py: 0, pz: 0, ax: 50, ay: 50,
        rx: 0, ry: 0, rz: 0,
        scale: 1, flipX: false, flipY: false, labelColor: null,
        opacity: 1,
        brightness: 1,
        contrast: 1,
        saturation: 1,
        maskType: 0,
        maskFeather: 0.04,
        maskInvert: false,
        puppetBendX: 0,
        puppetBendY: 0,
        puppetTwist: 0,
        puppetSway: 0,
        warpWaveAmp: 0,
        warpWaveFreq: 4,
        warpBulge: 0,
        fxRgbSplit: 0,
        fxVignette: 0,
        fxPixelate: 0,
        fxShake: 0,
        blendMode: 'normal',
        speed: 1,
        volume: 1,
        muted: false,
        ease: 'easeInOut',
        keyframes: [],
        ...extra
      };
    }

    const STARTER_PROJECT = {
      id: 'proj-starter',
      name: 'text animation',
      ratioLabel: '9:16',
      ratioW: 9,
      ratioH: 16,
      resolution: '1080p',
      fps: 30,
      duration: 5,
      bg: '#090b0e',
      nextLayerId: 3,
      layers: [
        defaultLayerProps({
          id: 'cam-1', type: 'cameraNull', name: 'Camera Null', is3D: true,
          camDist: 7.4, fov: 50,
          keyframes: [
            { time: 0.0, px: 0, py: 0, pz: 0, rx: 8, ry: -22, rz: 0, scale: 1, camDist: 8.5, fov: 50, ease: 'easeInOut' },
            { time: 2.5, px: 0, py: 0.15, pz: 0, rx: -5, ry: 22, rz: 4, scale: 1, camDist: 6.2, fov: 50, ease: 'easeInOut' },
            { time: 5.0, px: 0, py: 0, pz: 0, rx: 8, ry: -22, rz: 0, scale: 1, camDist: 8.5, fov: 50, ease: 'easeInOut' }
          ]
        }),
        defaultLayerProps({
          id: 'text-2', type: 'text', name: 'KEYFLOW 3D', is3D: true,
          text: 'KEYFLOW\n3D', color: '#8FE3C6', glowColor: '#A8EBD3',
          font: 'Impact, "Arial Black", sans-serif', depth: 9,
          keyframes: [
            { time: 0.0, px: 0, py: -0.4, pz: -1.4, rx: 32, ry: -40, rz: -6, scale: 0.8, ease: 'easeOut' },
            { time: 1.4, px: 0, py: 0, pz: 0, rx: 0, ry: 0, rz: 0, scale: 1.04, ease: 'easeInOut' },
            { time: 5.0, px: 0, py: 0, pz: 0, rx: -10, ry: 18, rz: 3, scale: 1.0, ease: 'easeInOut' }
          ]
        })
      ]
    };

    function sanitizeParentLinks(layers) {
      if (!Array.isArray(layers)) return;
      const byId = new Map(layers.filter(Boolean).map(l => [l.id, l]));
      layers.forEach(l => {
        if (l && l.parentId && (l.parentId === l.id || !byId.has(l.parentId))) l.parentId = null;
      });
      layers.forEach(l => {
        if (!l || !l.parentId) return;
        const seen = new Set();
        for (let p = byId.get(l.parentId); p; p = p.parentId ? byId.get(p.parentId) : null) {
          if (p.id === l.id) { l.parentId = null; break; }
          if (seen.has(p.id)) break;
          seen.add(p.id);
        }
      });
    }

    function shiftSubKfs(l, delta) {
      const seen = new Set();
      const sh = k => { if (k && typeof k.time === 'number') k.time = Math.max(0, Number((k.time + delta).toFixed(3))); };
      const run = arr => { if (Array.isArray(arr) && !seen.has(arr)) { seen.add(arr); arr.forEach(sh); } };
      (l.animators || []).forEach(a => {
        if (!a) return;
        run(a.strengthKfs);
        if (a.propKfs && typeof a.propKfs === 'object') Object.values(a.propKfs).forEach(run);
      });
      (l.masks || []).forEach(m => { if (m) run(m.kf); });
    }

    function loadProjects() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const arr = JSON.parse(raw);
          if (Array.isArray(arr)) { arr.forEach(p => p && sanitizeParentLinks(p.layers)); return arr; }
        }
      } catch (e) {}
      return [JSON.parse(JSON.stringify(STARTER_PROJECT))];
    }

    /* Persistent media store: blob: URLs die on reload, so keep the real files in IndexedDB */
    const mediaDB = (() => {
      let dbp = null;
      function open() {
        return dbp || (dbp = new Promise((res, rej) => {
          try {
            const r = indexedDB.open('keyflow-media', 1);
            r.onupgradeneeded = () => r.result.createObjectStore('blobs');
            r.onsuccess = () => res(r.result);
            r.onerror = () => rej(r.error);
          } catch (e) { rej(e); }
        }));
      }
      function tx(mode, fn) {
        return open().then(db => new Promise((res, rej) => {
          const t = db.transaction('blobs', mode);
          const rq = fn(t.objectStore('blobs'));
          t.oncomplete = () => res(rq ? rq.result : null);
          t.onerror = () => rej(t.error);
          t.onabort = () => rej(t.error);
        }));
      }
      return {
        put: (k, b) => tx('readwrite', st => st.put(b, k)).catch(() => {
          (window._kfMediaFailed = window._kfMediaFailed || new Set()).add(k);
          if (Date.now() - (window._mediaFailAt || 0) > 8000) {
            window._mediaFailAt = Date.now();
            showToast('Could not save media (storage full?). It will be missing after reload.');
          }
        }),
        get: k => tx('readonly', st => st.get(k)).catch(() => null),
        del: k => tx('readwrite', st => st.delete(k)).catch(() => {})
      };
    })();
    function saveMediaBlob(file) {
      const k = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      try { mediaDB.put(k, file); } catch (e) {}
      try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
      return k;
    }
    async function restoreProjectMedia(p) {
      const urls = {};
      for (const l of p.layers) {
        if (!l.mediaKey || l.mediaSrc) continue;
        if (!urls[l.mediaKey]) {
          const b = await mediaDB.get(l.mediaKey);
          if (b) urls[l.mediaKey] = URL.createObjectURL(b);
        }
        if (urls[l.mediaKey]) l.mediaSrc = urls[l.mediaKey];
      }
    }

    function kfLoadPalette() {
      try { const a = JSON.parse(localStorage.getItem('keyflow_solid_palette_v1') || 'null'); if (Array.isArray(a) && a.length) return a; } catch {}
      return ['#8FE3C6', '#0b0c0e'];
    }
    function kfSavePalette(a) {
      try { localStorage.setItem('keyflow_solid_palette_v1', JSON.stringify(a)); } catch {}
    }

    /* debounced save (max wait ~2s); flushSaveProjects() is called when the app hides */
    let _svTimer = 0, _svFirst = 0;
    function saveProjects() {
      const now = Date.now();
      if (!_svTimer) _svFirst = now;
      clearTimeout(_svTimer);
      _svTimer = setTimeout(flushSaveProjects, now - _svFirst > 1600 ? 0 : 400);
    }
    function flushSaveProjects() {
      if (!_svTimer) return;
      clearTimeout(_svTimer); _svTimer = 0; _svFirst = 0;
      try { saveProjectsNow(); } catch (e) { console.warn(e); }
    }
    function saveProjectsNow() {
      try {
        const clean = app.projects.map(p => ({
          ...p,
          layers: p.layers.map(l => {
            const copy = { ...l };
            if (copy.mediaSrc && copy.mediaSrc.startsWith('blob:')) copy.mediaSrc = '';
            if (copy.mediaSrc && copy.mediaSrc.length > 450000) copy.mediaSrc = '';
            if (copy.thumbSrc && copy.thumbSrc.length > 90000) copy.thumbSrc = '';
            return copy;
          })
        }));
        localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
      } catch (e) {
        if (Date.now() - (window._quotaToastAt || 0) > 8000) { window._quotaToastAt = Date.now(); showToast('Storage full - remove unused media/fonts'); }
      }
    }
