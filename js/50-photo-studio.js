(() => {
  const STORE_KEY = 'kf_photo_projects_v1';
  const PRESETS = {
    '16:9': { label: '16:9 YouTube', w: 1280, h: 720 },
    '1:1':  { label: '1:1 Square',   w: 1080, h: 1080 },
    '9:16': { label: '9:16 Story',   w: 1080, h: 1920 }
  };
  const BLENDS = [
    { id: 'source-over', label: 'Normal' },
    { id: 'multiply',    label: 'Multiply' },
    { id: 'screen',      label: 'Screen' },
    { id: 'overlay',     label: 'Overlay' },
    { id: 'darken',      label: 'Darken' },
    { id: 'lighten',     label: 'Lighten' }
  ];
  const FONTS = [
    { id: 'Plus Jakarta Sans', label: 'Jakarta' },
    { id: 'Impact, sans-serif', label: 'Bold' },
    { id: 'Georgia, serif', label: 'Serif' },
    { id: 'monospace', label: 'Mono' }
  ];
  const SWATCHES = ['#ffffff', '#111111', '#ffdf3b', '#ff4d4f', '#8FE3C6', '#38bdf8', '#a855f7', '#fb923c'];
  const FILTERS = [
    { id: 'none',     label: 'Normal',   css: '' },
    { id: 'vivid',    label: 'Vivid',    css: 'contrast(1.18) saturate(1.4)' },
    { id: 'warm',     label: 'Warm',     css: 'sepia(0.28) saturate(1.25) brightness(1.04)' },
    { id: 'cool',     label: 'Cool',     css: 'hue-rotate(185deg) saturate(0.85) brightness(1.05)' },
    { id: 'bw',       label: 'B&W',      css: 'grayscale(1) contrast(1.2)' },
    { id: 'dramatic', label: 'Drama',    css: 'contrast(1.35) brightness(0.92) saturate(1.15)' },
    { id: 'vintage',  label: 'Vintage',  css: 'sepia(0.45) contrast(0.95) brightness(1.05)' },
    { id: 'fade',     label: 'Fade',     css: 'contrast(0.85) brightness(1.1) saturate(0.85)' }
  ];

  const YT_TEMPLATES = [
    {
      name: 'Bold Pop', bg1: '#ff512f', bg2: '#dd2476',
      layers: [
        { name: 'Base 1', kind: 'gradient', c1: '#ff512f', c2: '#dd2476' },
        { name: 'Text 1', kind: 'text', text: 'BIG REVEAL!', y: -40, fontSize: 132, color: '#ffdf3b', stroke: true, strokeColor: '#111111', strokeWidth: 14, shadow: true, shadowColor: '#111111', shadowBlur: 18, font: 'Impact, sans-serif' },
        { name: 'Text 2', kind: 'text', text: 'WATCH TILL THE END', y: 110, fontSize: 56, color: '#ffffff', stroke: true, strokeColor: '#111111', strokeWidth: 8, shadow: true, shadowColor: '#111111', shadowBlur: 12, font: 'Plus Jakarta Sans' }
      ]
    },
    {
      name: 'Clean Tech', bg1: '#0f172a', bg2: '#1e293b',
      layers: [
        { name: 'Base 1', kind: 'gradient', c1: '#0f172a', c2: '#1e293b' },
        { name: 'Text 1', kind: 'text', text: '2026 SETUP', y: -50, fontSize: 118, color: '#8FE3C6', stroke: false, strokeColor: '#111111', strokeWidth: 6, shadow: true, shadowColor: '#000000', shadowBlur: 20, font: 'Plus Jakarta Sans' },
        { name: 'Text 2', kind: 'text', text: 'FULL REVIEW', y: 95, fontSize: 64, color: '#ffffff', stroke: false, strokeColor: '#111111', strokeWidth: 4, shadow: false, shadowColor: '#000000', shadowBlur: 10, font: 'Plus Jakarta Sans' }
      ]
    },
    {
      name: 'Vlog Glow', bg1: '#f59e0b', bg2: '#ef4444',
      layers: [
        { name: 'Base 1', kind: 'gradient', c1: '#f59e0b', c2: '#ef4444' },
        { name: 'Text 1', kind: 'text', text: 'DAY IN MY LIFE', y: 0, fontSize: 112, color: '#ffffff', stroke: true, strokeColor: '#111111', strokeWidth: 12, shadow: true, shadowColor: '#111111', shadowBlur: 16, font: 'Impact, sans-serif' }
      ]
    },
    {
      name: 'Minimal', bg1: '#f4f6f4', bg2: '#dce7e2',
      layers: [
        { name: 'Base 1', kind: 'gradient', c1: '#f4f6f4', c2: '#dce7e2' },
        { name: 'Text 1', kind: 'text', text: 'HOW I EDIT', y: -35, fontSize: 116, color: '#111111', stroke: false, strokeColor: '#ffffff', strokeWidth: 6, shadow: false, shadowColor: '#000000', shadowBlur: 10, font: 'Plus Jakarta Sans' },
        { name: 'Text 2', kind: 'text', text: 'STEP BY STEP', y: 85, fontSize: 52, color: '#334155', stroke: false, strokeColor: '#ffffff', strokeWidth: 4, shadow: false, shadowColor: '#000000', shadowBlur: 8, font: 'Plus Jakarta Sans' }
      ]
    }
  ];

  const ICONS = {
    back: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
    undo: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
    redo: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg>',
    save: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>',
    add: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="4"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>',
    text: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/></svg>',
    filters: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="5"/><circle cx="8" cy="15" r="5"/><circle cx="16" cy="15" r="5"/></svg>',
    adjust: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>',
    layers: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
    eye: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
    eyeOff: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><line x1="1" y1="1" x2="23" y2="23"/></svg>',
    up: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>',
    down: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>',
    dup: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    del: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>'
  };

  let proj = null, activeId = null, undo = [], redo = [], dirty = false;
  let fileInput = null, homeMode = 'video', historyPushed = false;
  let viewZoom = 1, viewX = 0, viewY = 0;
  const imgs = new Map();

  function defaultAdj() {
    return { brightness: 100, contrast: 100, saturation: 100, blur: 0, filter: 'none' };
  }
  function makeLayer(overrides) {
    return Object.assign({
      id: 'pl_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      name: 'Layer', kind: 'base', dataUrl: '',
      visible: true, opacity: 1, blend: 'source-over',
      x: 0, y: 0, scale: 1, rot: 0,
      adj: defaultAdj()
    }, overrides || {});
  }

  function loadSaved() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || '[]'); } catch (_) { return []; }
  }
  function writeSaved(list) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(list.slice(0, 16))); return true; }
    catch (_) { if (typeof showToast === 'function') showToast('Storage full — delete old photo projects'); return false; }
  }
  function makeThumbDataUrl() {
    if (!proj) return '';
    const off = document.createElement('canvas');
    const tw = 320, th = Math.max(120, Math.round(320 * (proj.h / (proj.w || 1))));
    off.width = tw; off.height = th;
    const ctx = off.getContext('2d');
    ctx.scale(tw / proj.w, th / proj.h);
    drawLayersToCtx(ctx, proj.w, proj.h, false, false);
    try { return off.toDataURL('image/jpeg', 0.65); } catch (_) { return ''; }
  }
  function saveCurrent() {
    if (!proj) return false;
    proj.updatedAt = Date.now();
    proj.thumb = makeThumbDataUrl();
    const list = loadSaved().filter(x => x.id !== proj.id);
    list.unshift(proj);
    const ok = writeSaved(list);
    if (ok) {
      dirty = false;
      renderPhotoHome();
      if (typeof showToast === 'function') showToast('Photo project saved');
    }
    return ok;
  }

  function snap() {
    if (!proj) return;
    undo.push(JSON.stringify({ layers: proj.layers, activeId }));
    if (undo.length > 25) undo.shift();
    redo = [];
    dirty = true;
    syncUndoUi();
  }
  function applySnap(raw) {
    const d = JSON.parse(raw);
    proj.layers = d.layers;
    activeId = d.activeId;
    dirty = true;
    renderLayers();
    renderCanvas();
    syncUndoUi();
  }
  function doUndo() {
    if (!undo.length || !proj) return;
    redo.push(JSON.stringify({ layers: proj.layers, activeId }));
    applySnap(undo.pop());
  }
  function doRedo() {
    if (!redo.length || !proj) return;
    undo.push(JSON.stringify({ layers: proj.layers, activeId }));
    applySnap(redo.pop());
  }
  function syncUndoUi() {
    const u = document.getElementById('psUndoBtn'), r = document.getElementById('psRedoBtn');
    if (u) u.disabled = !undo.length;
    if (r) r.disabled = !redo.length;
  }

  function getActive() {
    return proj && proj.layers.find(l => l.id === activeId) || null;
  }
  function nextLayerName(prefix) {
    const count = (proj ? proj.layers.filter(l => l.name.startsWith(prefix)).length : 0) + 1;
    return prefix + ' ' + count;
  }

  function ensureImg(dataUrl, onload) {
    if (!dataUrl) return null;
    const cached = imgs.get(dataUrl);
    if (cached && cached.complete && cached.naturalWidth > 0) return cached;
    if (cached) {
      if (onload) cached.addEventListener('load', onload, { once: true });
      return null;
    }
    const im = new Image();
    im.onload = () => { if (onload) onload(); };
    im.src = dataUrl;
    imgs.set(dataUrl, im);
    return im.complete && im.naturalWidth > 0 ? im : null;
  }

  function importPhotoFile(file) {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      const maxDim = 1600;
      const s = Math.min(1, maxDim / Math.max(im.naturalWidth || 1, im.naturalHeight || 1));
      const cw = Math.max(1, Math.round(im.naturalWidth * s));
      const ch = Math.max(1, Math.round(im.naturalHeight * s));
      const off = document.createElement('canvas');
      off.width = cw; off.height = ch;
      off.getContext('2d').drawImage(im, 0, 0, cw, ch);
      URL.revokeObjectURL(url);
      const dataUrl = off.toDataURL('image/png');
      const readyImg = new Image();
      readyImg.onload = () => {
        imgs.set(dataUrl, readyImg);
        snap();
        const layer = makeLayer({ name: nextLayerName('Photo'), kind: 'photo', dataUrl });
        proj.layers.unshift(layer);
        activeId = layer.id;
        renderLayers();
        renderCanvas();
        renderFilterPreviews();
      };
      readyImg.src = dataUrl;
    };
    im.onerror = () => {
      URL.revokeObjectURL(url);
      if (typeof showToast === 'function') showToast('Could not load photo');
    };
    im.src = url;
  }

  const FILTER_PARAMS = {
    none:     {},
    vivid:    { contrast: 1.18, saturate: 1.4 },
    warm:     { sepia: 0.26, saturate: 1.22, brightness: 1.04, tint: [1.05, 1.01, 0.93] },
    cool:     { saturate: 0.92, brightness: 1.04, tint: [0.91, 0.99, 1.12] },
    bw:       { grayscale: 1, contrast: 1.2 },
    dramatic: { contrast: 1.35, brightness: 0.92, saturate: 1.15 },
    vintage:  { sepia: 0.45, contrast: 0.95, brightness: 1.05 },
    fade:     { contrast: 0.85, brightness: 1.1, saturate: 0.85 }
  };
  let isAdjustDragging = false, syncingUi = false;
  const adjCache = new Map();

  function adjIsIdentity(adj) {
    if (!adj) return true;
    return (adj.brightness ?? 100) === 100 &&
           (adj.contrast ?? 100) === 100 &&
           (adj.saturation ?? 100) === 100 &&
           !(adj.blur > 0) &&
           (!adj.filter || adj.filter === "none");
  }

  function boxBlurRGBA(data, w, h, radius) {
    const r = Math.min(36, Math.max(1, radius | 0));
    const tmp = new Uint8ClampedArray(data.length);
    const win = r * 2 + 1;
    for (let pass = 0; pass < 2; pass++) {
      // Horizontal
      for (let y = 0; y < h; y++) {
        const row = y * w;
        let sr = 0, sg = 0, sb = 0, sa = 0;
        for (let k = -r; k <= r; k++) {
          const x = Math.max(0, Math.min(w - 1, k));
          const idx = (row + x) * 4;
          sr += data[idx]; sg += data[idx + 1]; sb += data[idx + 2]; sa += data[idx + 3];
        }
        for (let x = 0; x < w; x++) {
          const o = (row + x) * 4;
          tmp[o] = sr / win; tmp[o + 1] = sg / win; tmp[o + 2] = sb / win; tmp[o + 3] = sa / win;
          const xOut = Math.max(0, x - r), xIn = Math.min(w - 1, x + r + 1);
          const iOut = (row + xOut) * 4, iIn = (row + xIn) * 4;
          sr += data[iIn] - data[iOut]; sg += data[iIn + 1] - data[iOut + 1];
          sb += data[iIn + 2] - data[iOut + 2]; sa += data[iIn + 3] - data[iOut + 3];
        }
      }
      // Vertical
      for (let x = 0; x < w; x++) {
        let sr = 0, sg = 0, sb = 0, sa = 0;
        for (let k = -r; k <= r; k++) {
          const y = Math.max(0, Math.min(h - 1, k));
          const idx = (y * w + x) * 4;
          sr += tmp[idx]; sg += tmp[idx + 1]; sb += tmp[idx + 2]; sa += tmp[idx + 3];
        }
        for (let y = 0; y < h; y++) {
          const o = (y * w + x) * 4;
          data[o] = sr / win; data[o + 1] = sg / win; data[o + 2] = sb / win; data[o + 3] = sa / win;
          const yOut = Math.max(0, y - r), yIn = Math.min(h - 1, y + r + 1);
          const iOut = (yOut * w + x) * 4, iIn = (yIn * w + x) * 4;
          sr += tmp[iIn] - tmp[iOut]; sg += tmp[iIn + 1] - tmp[iOut + 1];
          sb += tmp[iIn + 2] - tmp[iOut + 2]; sa += tmp[iIn + 3] - tmp[iOut + 3];
        }
      }
    }
  }

  function applyPixelFilters(ctx, w, h, adj) {
    if (adjIsIdentity(adj)) return;
    const a = adj || defaultAdj();
    const fp = FILTER_PARAMS[a.filter || "none"] || {};
    const bright = ((a.brightness ?? 100) / 100) * (fp.brightness || 1);
    const cont = ((a.contrast ?? 100) / 100) * (fp.contrast || 1);
    const sat = ((a.saturation ?? 100) / 100) * (fp.saturate || 1);
    const sepia = fp.sepia || 0;
    const gray = fp.grayscale || 0;
    const tint = fp.tint || null;
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    const doColor = bright !== 1 || cont !== 1 || sat !== 1 || sepia > 0 || gray > 0 || tint;
    if (doColor) {
      for (let i = 0; i < d.length; i += 4) {
        let r = d[i], g = d[i + 1], b = d[i + 2];
        if (bright !== 1) { r *= bright; g *= bright; b *= bright; }
        if (cont !== 1) {
          r = (r - 128) * cont + 128;
          g = (g - 128) * cont + 128;
          b = (b - 128) * cont + 128;
        }
        if (sat !== 1) {
          const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          r = lum + (r - lum) * sat;
          g = lum + (g - lum) * sat;
          b = lum + (b - lum) * sat;
        }
        if (sepia > 0) {
          const sr = 0.393 * r + 0.769 * g + 0.189 * b;
          const sg = 0.349 * r + 0.686 * g + 0.168 * b;
          const sb = 0.272 * r + 0.534 * g + 0.131 * b;
          r = r + (sr - r) * sepia;
          g = g + (sg - g) * sepia;
          b = b + (sb - b) * sepia;
        }
        if (gray > 0) {
          const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          r = r + (lum - r) * gray;
          g = g + (lum - g) * gray;
          b = b + (lum - b) * gray;
        }
        if (tint) { r *= tint[0]; g *= tint[1]; b *= tint[2]; }
        d[i] = r; d[i + 1] = g; d[i + 2] = b;
      }
    }
    if ((a.blur || 0) > 0) {
      const rad = Math.max(1, Math.round(a.blur * (Math.max(w, h) / 600)));
      boxBlurRGBA(d, w, h, rad);
    }
    ctx.putImageData(imgData, 0, 0);
  }

  function getFilteredPhotoCanvas(l, im, maxDim) {
    if (!im || !im.naturalWidth) return im;
    if (adjIsIdentity(l.adj)) return im;
    const a = l.adj;
    const nw = im.naturalWidth, nh = im.naturalHeight;
    const scale = maxDim > 0 ? Math.min(1, maxDim / Math.max(nw, nh)) : 1;
    const cw = Math.max(1, Math.round(nw * scale));
    const ch = Math.max(1, Math.round(nh * scale));
    const key = [l.id, cw, ch, a.brightness, a.contrast, a.saturation, a.blur, a.filter || "none"].join("|");
    const cached = adjCache.get(l.id);
    if (cached && cached.key === key) return cached.canvas;
    const off = (cached && cached.canvas) || document.createElement("canvas");
    off.width = cw; off.height = ch;
    const octx = off.getContext("2d", { willReadFrequently: true });
    octx.clearRect(0, 0, cw, ch);
    octx.drawImage(im, 0, 0, cw, ch);
    applyPixelFilters(octx, cw, ch, a);
    adjCache.set(l.id, { key, canvas: off });
    return off;
  }

  function buildFilterCss(adj) { return "none"; }
  function drawCheckerboard(ctx, w, h) {
    const sz = Math.max(16, Math.round(Math.min(w, h) / 28));
    const c1 = '#e8ece9', c2 = '#cfd6d2';
    ctx.fillStyle = c1;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = c2;
    for (let y = 0; y < h; y += sz) {
      for (let x = ((y / sz) % 2) * sz; x < w; x += sz * 2) {
        ctx.fillRect(x, y, sz, sz);
      }
    }
  }

  let snapGuide = { x: false, y: false };

  function isSelectable(l) {
    return !!l && l.visible && l.kind !== "base" && l.kind !== "gradient";
  }

  function getHandleUnit() {
    const c = document.getElementById("psCanvas");
    if (!c) return 1;
    const r = c.getBoundingClientRect();
    return r.width > 0 ? c.width / r.width : 1;
  }

  function getLayerBox(ctx, l, w, h) {
    if (l.kind === "photo" && l.dataUrl) {
      const im = ensureImg(l.dataUrl);
      if (im && im.naturalWidth > 0) {
        const fit = Math.min(w / im.naturalWidth, h / im.naturalHeight);
        return { bw: im.naturalWidth * fit, bh: im.naturalHeight * fit };
      }
      return { bw: w * 0.6, bh: h * 0.6 };
    }
    if (l.kind === "text") {
      const fs = l.fontSize || 96;
      ctx.save();
      ctx.font = `800 ${fs}px ${l.font || "Plus Jakarta Sans"}`;
      const m = ctx.measureText(l.text || "TEXT");
      ctx.restore();
      return { bw: Math.max(80, m.width + 28), bh: fs * 1.25 };
    }
    return { bw: w, bh: h };
  }

  function drawSelectionOverlay(ctx, w, h) {
    const u = getHandleUnit();
    const mint = getComputedStyle(document.documentElement).getPropertyValue("--green").trim() || "#8FE3C6";
    const elev = getComputedStyle(document.documentElement).getPropertyValue("--bg-elev").trim() || "#ffffff";
    const ink = getComputedStyle(document.documentElement).getPropertyValue("--mint-ink").trim() || "#062b1c";

    if (snapGuide.x || snapGuide.y) {
      ctx.save();
      ctx.strokeStyle = mint;
      ctx.lineWidth = Math.max(1.5, 2 * u);
      ctx.setLineDash([8 * u, 6 * u]);
      if (snapGuide.x) {
        ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.stroke();
      }
      if (snapGuide.y) {
        ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
      }
      ctx.restore();
    }

    const l = getActive();
    if (!isSelectable(l)) return;
    const { bw, bh } = getLayerBox(ctx, l, w, h);
    const hw = (bw * (l.scale || 1)) / 2;
    const hh = (bh * (l.scale || 1)) / 2;
    const hr = 7 * u;
    const rotOff = 28 * u;

    ctx.save();
    ctx.translate(w / 2 + (l.x || 0), h / 2 + (l.y || 0));
    ctx.rotate(l.rot || 0);

    ctx.strokeStyle = mint;
    ctx.lineWidth = Math.max(2, 2.2 * u);
    ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);

    // 4 corner resize handles
    [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].forEach(([cx, cy]) => {
      ctx.beginPath();
      ctx.arc(cx, cy, hr, 0, Math.PI * 2);
      ctx.fillStyle = elev;
      ctx.fill();
      ctx.lineWidth = 2.4 * u;
      ctx.strokeStyle = mint;
      ctx.stroke();
    });

    // Bottom rotate handle
    ctx.beginPath();
    ctx.moveTo(0, hh);
    ctx.lineTo(0, hh + rotOff);
    ctx.lineWidth = 2 * u;
    ctx.strokeStyle = mint;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, hh + rotOff, hr * 1.15, 0, Math.PI * 2);
    ctx.fillStyle = mint;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, hh + rotOff, hr * 0.48, 0.3, Math.PI * 1.65);
    ctx.lineWidth = 2 * u;
    ctx.strokeStyle = ink;
    ctx.stroke();

    ctx.restore();
  }

  function drawLayersToCtx(ctx, w, h, showSelection, showChecker) {
    ctx.clearRect(0, 0, w, h);
    if (showChecker) drawCheckerboard(ctx, w, h);

    for (let i = proj.layers.length - 1; i >= 0; i--) {
      const l = proj.layers[i];
      if (!l.visible) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, l.opacity));
      ctx.globalCompositeOperation = l.blend || "source-over";
      ctx.translate(w / 2 + (l.x || 0), h / 2 + (l.y || 0));
      ctx.rotate(l.rot || 0);
      ctx.scale(l.scale || 1, l.scale || 1);

      if (l.kind === "photo" && l.dataUrl) {
        const im = ensureImg(l.dataUrl, () => { renderCanvas(); renderLayers(); renderFilterPreviews(); });
        if (im && im.naturalWidth > 0) {
          const fit = Math.min(w / im.naturalWidth, h / im.naturalHeight);
          const bw = im.naturalWidth * fit, bh = im.naturalHeight * fit;
          const src = getFilteredPhotoCanvas(l, im, (showSelection && isAdjustDragging) ? 512 : 0);
          ctx.drawImage(src, -bw / 2, -bh / 2, bw, bh);
        }
      } else if (l.kind === "gradient") {
        const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
        g.addColorStop(0, l.c1 || "#0f172a");
        g.addColorStop(1, l.c2 || "#1e293b");
        ctx.fillStyle = g;
        ctx.fillRect(-w / 2, -h / 2, w, h);
      } else if (l.kind === "text") {
        const fs = l.fontSize || 96;
        ctx.font = `800 ${fs}px ${l.font || "Plus Jakarta Sans"}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const txt = l.text || "TEXT";
        if (l.shadow) {
          ctx.shadowColor = l.shadowColor || "#000000";
          ctx.shadowBlur = l.shadowBlur || 14;
          ctx.shadowOffsetY = 4;
        }
        if (l.stroke) {
          ctx.lineWidth = l.strokeWidth || 8;
          ctx.strokeStyle = l.strokeColor || "#111111";
          ctx.lineJoin = "round";
          ctx.strokeText(txt, 0, 0);
        }
        ctx.fillStyle = l.color || "#ffffff";
        ctx.fillText(txt, 0, 0);
      } else {
        ctx.fillStyle = l.color || "#ffffff";
        ctx.fillRect(-w / 2, -h / 2, w, h);
      }
      ctx.restore();
    }

    if (showSelection) drawSelectionOverlay(ctx, w, h);
  }
  function renderCanvas() {
    const c = document.getElementById('psCanvas');
    if (!c || !proj) return;
    if (c.width !== proj.w) c.width = proj.w;
    if (c.height !== proj.h) c.height = proj.h;
    drawLayersToCtx(c.getContext('2d'), proj.w, proj.h, true, true);
  }

  function applyStageTransform() {
    const inner = document.getElementById('psStageInner');
    const pill = document.getElementById('psZoomPill');
    if (inner) inner.style.transform = `translate(${viewX}px, ${viewY}px) scale(${viewZoom})`;
    if (pill) pill.textContent = Math.round(viewZoom * 100) + '%';
  }

  function exportImage(mime, ext) {
    if (!proj) return;
    const off = document.createElement('canvas');
    off.width = proj.w; off.height = proj.h;
    const ctx = off.getContext('2d');
    if (mime === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, off.width, off.height);
    }
    drawLayersToCtx(ctx, off.width, off.height, false, false);
    const a = document.createElement('a');
    a.download = (proj.title || 'keyflow-photo').replace(/[^a-z0-9_-]+/gi, '-') + '.' + ext;
    a.href = off.toDataURL(mime, 0.92);
    a.click();
    if (typeof showToast === 'function') showToast('Exported ' + ext.toUpperCase());
  }

  function makeIconBtn(svg, label, cls, onClick, disabled) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ps-icon-btn sm' + (cls ? ' ' + cls : '');
    b.setAttribute('aria-label', label);
    b.innerHTML = svg;
    b.disabled = !!disabled;
    b.onclick = onClick;
    return b;
  }

  function renderLayers() {
    const box = document.getElementById('psLayersList');
    if (!box || !proj) return;
    box.innerHTML = '';
    for (let i = 0; i < proj.layers.length; i++) {
      const l = proj.layers[i];
      const row = document.createElement('div');
      row.className = 'ps-layer-item' + (l.id === activeId ? ' active' : '');
      row.onclick = () => { activeId = l.id; renderLayers(); renderCanvas(); syncLayerProps(); renderFilterPreviews(); };

      const thumb = document.createElement('canvas');
      thumb.className = 'ps-thumb';
      thumb.width = 48; thumb.height = 48;
      const tctx = thumb.getContext('2d');
      if (l.kind === 'photo' && l.dataUrl) {
        const im = ensureImg(l.dataUrl, renderLayers);
        if (im && im.naturalWidth > 0) {
          const sc = Math.max(48 / im.naturalWidth, 48 / im.naturalHeight);
          const dw = im.naturalWidth * sc, dh = im.naturalHeight * sc;
          const src = getFilteredPhotoCanvas(l, im, 96);
          tctx.drawImage(src, (48 - dw) / 2, (48 - dh) / 2, dw, dh);
        }
      } else if (l.kind === 'gradient') {
        const g = tctx.createLinearGradient(0, 0, 48, 48);
        g.addColorStop(0, l.c1 || '#0f172a');
        g.addColorStop(1, l.c2 || '#1e293b');
        tctx.fillStyle = g;
        tctx.fillRect(0, 0, 48, 48);
      } else if (l.kind === 'text') {
        tctx.fillStyle = '#1e293b';
        tctx.fillRect(0, 0, 48, 48);
        tctx.fillStyle = l.color || '#ffffff';
        tctx.font = '800 22px Plus Jakarta Sans';
        tctx.textAlign = 'center'; tctx.textBaseline = 'middle';
        tctx.fillText('T', 24, 25);
      } else {
        tctx.fillStyle = l.color || '#ffffff';
        tctx.fillRect(0, 0, 48, 48);
      }

      const name = document.createElement('span');
      name.className = 'ps-layer-name';
      name.textContent = l.name;

      const acts = document.createElement('div');
      acts.className = 'ps-layer-actions';
      acts.append(
        makeIconBtn(l.visible ? ICONS.eye : ICONS.eyeOff, 'Toggle visibility', '', e => {
          e.stopPropagation(); snap(); l.visible = !l.visible; renderLayers(); renderCanvas();
        }),
        makeIconBtn(ICONS.up, 'Move up', '', e => {
          e.stopPropagation(); if (i === 0) return; snap();
          [proj.layers[i - 1], proj.layers[i]] = [proj.layers[i], proj.layers[i - 1]];
          renderLayers(); renderCanvas();
        }, i === 0),
        makeIconBtn(ICONS.down, 'Move down', '', e => {
          e.stopPropagation(); if (i >= proj.layers.length - 1) return; snap();
          [proj.layers[i + 1], proj.layers[i]] = [proj.layers[i], proj.layers[i + 1]];
          renderLayers(); renderCanvas();
        }, i === proj.layers.length - 1),
        makeIconBtn(ICONS.dup, 'Duplicate', '', e => {
          e.stopPropagation(); snap();
          const pfx = l.kind === 'photo' ? 'Photo' : l.kind === 'text' ? 'Text' : 'Base';
          const copy = JSON.parse(JSON.stringify(l));
          copy.id = 'pl_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
          copy.name = nextLayerName(pfx);
          proj.layers.splice(i, 0, copy);
          activeId = copy.id;
          renderLayers(); renderCanvas(); syncLayerProps();
        }),
        makeIconBtn(ICONS.del, 'Delete', 'danger', e => {
          e.stopPropagation(); if (proj.layers.length <= 1) return; snap();
          proj.layers.splice(i, 1);
          if (activeId === l.id) activeId = (proj.layers[i] || proj.layers[i - 1]).id;
          renderLayers(); renderCanvas(); syncLayerProps();
        }, proj.layers.length <= 1)
      );

      row.append(thumb, name, acts);
      box.appendChild(row);
    }
    syncLayerProps();
  }

  function setRangeVal(id, val) {
    const el = document.getElementById(id);
    if (!el) return;
    el.value = val;
    el.dispatchEvent(new Event('change'));
  }

  function getAdjustTarget() {
    let l = getActive();
    if (!l && proj) {
      l = proj.layers.find(x => x.visible && x.kind === "photo") || proj.layers[0] || null;
      if (l) activeId = l.id;
    }
    return l;
  }

  function syncLayerProps() {
    const l = getActive();
    if (!l) return;
    if (!l.adj) l.adj = defaultAdj();
    syncingUi = true;
    setRangeVal('psOpacityRange', Math.round((l.opacity ?? 1) * 100));
    setRangeVal('psBrightRange', l.adj.brightness);
    setRangeVal('psContrastRange', l.adj.contrast);
    setRangeVal('psSatRange', l.adj.saturation);
    setRangeVal('psBlurRange', l.adj.blur);
    setRangeVal('psScaleRange', Math.round((l.scale || 1) * 100));
    setRangeVal('psRotRange', Math.round((l.rot || 0) * 180 / Math.PI));

    document.querySelectorAll('#psBlendRow button').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.blend === (l.blend || 'source-over'));
    });
    document.querySelectorAll('#psFilterStrip .ps-filter-card').forEach(card => {
      card.classList.toggle('active', card.dataset.filter === (l.adj.filter || 'none'));
    });

    const isText = l.kind === 'text';
    const txEd = document.getElementById('psTextEditor');
    if (txEd) txEd.style.display = isText ? 'flex' : 'none';
    if (isText) {
      document.getElementById('psTextInput').value = l.text || '';
      setRangeVal('psTextSizeRange', l.fontSize || 96);
      setRangeVal('psStrokeWRange', l.strokeWidth || 8);
      setRangeVal('psShadowBBlur', l.shadowBlur || 14);
      document.getElementById('psStrokeToggle').classList.toggle('active', !!l.stroke);
      document.getElementById('psShadowToggle').classList.toggle('active', !!l.shadow);
      document.querySelectorAll('#psFontRow button').forEach(b => b.classList.toggle('active', b.dataset.font === l.font));
      document.querySelectorAll('#psTextColorRow .ps-swatch').forEach(b => b.classList.toggle('active', b.dataset.col === l.color));
      document.querySelectorAll('#psStrokeColorRow .ps-swatch').forEach(b => b.classList.toggle('active', b.dataset.col === l.strokeColor));
    }
    syncingUi = false;
  }

  function renderFilterPreviews() {
    const strip = document.getElementById('psFilterStrip');
    const l = getActive();
    if (!strip || !proj) return;
    const srcImg = l && l.kind === 'photo' && l.dataUrl ? ensureImg(l.dataUrl) : null;
    strip.querySelectorAll('.ps-filter-card').forEach(card => {
      const f = FILTERS.find(x => x.id === card.dataset.filter);
      const cv = card.querySelector('canvas');
      if (!cv || !f) return;
      const ctx = cv.getContext('2d');
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.save();
      if (srcImg && srcImg.naturalWidth > 0) {
        const sc = Math.max(cv.width / srcImg.naturalWidth, cv.height / srcImg.naturalHeight);
        const dw = srcImg.naturalWidth * sc, dh = srcImg.naturalHeight * sc;
        ctx.drawImage(srcImg, (cv.width - dw) / 2, (cv.height - dh) / 2, dw, dh);
      } else {
        const g = ctx.createLinearGradient(0, 0, cv.width, cv.height);
        g.addColorStop(0, '#ff512f'); g.addColorStop(1, '#38bdf8');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, cv.width, cv.height);
      }
      applyPixelFilters(ctx, cv.width, cv.height, { brightness: 100, contrast: 100, saturation: 100, blur: 0, filter: f.id });
      ctx.restore();
    });
  }

  /* 1-finger move selected layer; 2-finger pinch-zoom & pan canvas */
  function bindStageGestures(wrap, canvas) {
    const ptrs = new Map();
    let st = null;
    let lastTap = { t: 0, id: null, x: 0, y: 0 };

    function canvasScale() {
      const r = canvas.getBoundingClientRect();
      return r.width > 0 ? canvas.width / r.width : 1;
    }
    function clientToCanvas(cx, cy) {
      const r = canvas.getBoundingClientRect();
      const s = r.width > 0 ? canvas.width / r.width : 1;
      return { x: (cx - r.left) * s, y: (cy - r.top) * s, s };
    }
    function toLayerSpace(l, px, py) {
      const dx = px - (proj.w / 2 + (l.x || 0));
      const dy = py - (proj.h / 2 + (l.y || 0));
      const c = Math.cos(-(l.rot || 0)), sn = Math.sin(-(l.rot || 0));
      return { x: dx * c - dy * sn, y: dx * sn + dy * c };
    }
    function twoInfo() {
      const [a, b] = Array.from(ptrs.values());
      return { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, dist: Math.hypot(b.x - a.x, b.y - a.y) || 1 };
    }
    function openTextEdit() {
      const btn = document.querySelector("#psToolbar .ps-tool-btn[data-tab=\"text\"]");
      if (btn) btn.click();
      syncLayerProps();
      const inp = document.getElementById("psTextInput");
      if (inp) { inp.focus(); inp.select(); }
    }

    wrap.addEventListener("pointerdown", e => {
      if (!proj) return;
      wrap.setPointerCapture(e.pointerId);
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (ptrs.size === 2) {
        snapGuide.x = false; snapGuide.y = false;
        const t = twoInfo();
        st = { mode: "zoom", cx0: t.cx, cy0: t.cy, d0: t.dist, vx0: viewX, vy0: viewY, vz0: viewZoom };
        return;
      }
      if (ptrs.size !== 1) return;

      const pt = clientToCanvas(e.clientX, e.clientY);
      const ctx = canvas.getContext("2d");
      const hitR = 26 * pt.s;

      // 1. Check active layer handles first (rotate & 4 corners)
      const cur = getActive();
      if (isSelectable(cur)) {
        const { bw, bh } = getLayerBox(ctx, cur, proj.w, proj.h);
        const hw = (bw * (cur.scale || 1)) / 2;
        const hh = (bh * (cur.scale || 1)) / 2;
        const loc = toLayerSpace(cur, pt.x, pt.y);
        const rotY = hh + 28 * pt.s;

        if (Math.hypot(loc.x, loc.y - rotY) <= hitR) {
          const cx = proj.w / 2 + (cur.x || 0), cy = proj.h / 2 + (cur.y || 0);
          st = { mode: "rotate", a0: Math.atan2(pt.y - cy, pt.x - cx), r0: cur.rot || 0, moved: false };
          return;
        }
        const corners = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
        if (corners.some(([kx, ky]) => Math.hypot(loc.x - kx, loc.y - ky) <= hitR)) {
          const cx = proj.w / 2 + (cur.x || 0), cy = proj.h / 2 + (cur.y || 0);
          st = { mode: "resize", d0: Math.hypot(pt.x - cx, pt.y - cy) || 1, s0: cur.scale || 1, moved: false };
          return;
        }
      }

      // 2. Hit-test selectable layers top-to-bottom
      let hit = null;
      for (let i = 0; i < proj.layers.length; i++) {
        const l = proj.layers[i];
        if (!isSelectable(l)) continue;
        const { bw, bh } = getLayerBox(ctx, l, proj.w, proj.h);
        const hw = (bw * (l.scale || 1)) / 2 + 10 * pt.s;
        const hh = (bh * (l.scale || 1)) / 2 + 10 * pt.s;
        const loc = toLayerSpace(l, pt.x, pt.y);
        if (Math.abs(loc.x) <= hw && Math.abs(loc.y) <= hh) { hit = l; break; }
      }

      if (hit) {
        const now = Date.now();
        const isDouble = lastTap.id === hit.id && (now - lastTap.t) < 340 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 28;
        lastTap = { t: now, id: hit.id, x: e.clientX, y: e.clientY };

        if (activeId !== hit.id) {
          activeId = hit.id;
          renderLayers(); renderFilterPreviews();
        }
        renderCanvas();
        if (isDouble && hit.kind === "text") {
          st = null;
          openTextEdit();
          return;
        }
        st = { mode: "move", x0: e.clientX, y0: e.clientY, lx: hit.x || 0, ly: hit.y || 0, moved: false };
      } else {
        activeId = null;
        renderLayers(); renderCanvas();
        st = null;
      }
    });

    wrap.addEventListener("pointermove", e => {
      if (!ptrs.has(e.pointerId) || !st || !proj) return;
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (st.mode === "zoom" && ptrs.size >= 2) {
        const t = twoInfo();
        viewZoom = Math.max(0.5, Math.min(4, st.vz0 * (t.dist / st.d0)));
        viewX = st.vx0 + (t.cx - st.cx0);
        viewY = st.vy0 + (t.cy - st.cy0);
        applyStageTransform();
        return;
      }

      const l = getActive();
      if (!l || ptrs.size !== 1) return;
      const pt = clientToCanvas(e.clientX, e.clientY);

      if (st.mode === "move") {
        const dx = (e.clientX - st.x0) * pt.s;
        const dy = (e.clientY - st.y0) * pt.s;
        if (!st.moved && Math.hypot(dx, dy) > 2) { snap(); st.moved = true; }
        let nx = st.lx + dx, ny = st.ly + dy;
        const tol = 14 * pt.s;
        snapGuide.x = Math.abs(nx) < tol;
        snapGuide.y = Math.abs(ny) < tol;
        if (snapGuide.x) nx = 0;
        if (snapGuide.y) ny = 0;
        l.x = nx; l.y = ny;
        renderCanvas();
      } else if (st.mode === "resize") {
        const cx = proj.w / 2 + (l.x || 0), cy = proj.h / 2 + (l.y || 0);
        const d = Math.hypot(pt.x - cx, pt.y - cy) || 1;
        if (!st.moved && Math.abs(d - st.d0) > 2) { snap(); st.moved = true; }
        l.scale = Math.max(0.15, Math.min(8, st.s0 * (d / st.d0)));
        renderCanvas();
      } else if (st.mode === "rotate") {
        const cx = proj.w / 2 + (l.x || 0), cy = proj.h / 2 + (l.y || 0);
        const a = Math.atan2(pt.y - cy, pt.x - cx);
        if (!st.moved) { snap(); st.moved = true; }
        let r = st.r0 + (a - st.a0);
        const deg = r * 180 / Math.PI;
        const snapDeg = Math.round(deg / 90) * 90;
        if (Math.abs(deg - snapDeg) < 4) r = snapDeg * Math.PI / 180;
        l.rot = r;
        renderCanvas();
      }
    });

    const endPtr = e => {
      ptrs.delete(e.pointerId);
      if (ptrs.size === 0) {
        if (snapGuide.x || snapGuide.y) { snapGuide.x = false; snapGuide.y = false; renderCanvas(); }
        if (st && st.moved) syncLayerProps();
        st = null;
      }
    };
    wrap.addEventListener("pointerup", endPtr);
    wrap.addEventListener("pointercancel", endPtr);

    // Keep canvas visible when Android soft keyboard opens
    if (window.visualViewport) {
      const syncKb = () => {
        const sc = document.getElementById("psScreen");
        if (!sc || !sc.classList.contains("open")) return;
        const vh = window.visualViewport.height;
        const kbOpen = vh < window.innerHeight * 0.78;
        sc.style.height = kbOpen ? vh + "px" : "";
        sc.classList.toggle("ps-kb-open", kbOpen);
      };
      window.visualViewport.addEventListener("resize", syncKb);
    }
  }
  function closeStudioToPhotoTab() {
    document.getElementById('psScreen').classList.remove('open');
    document.getElementById('psConfirmModal').classList.remove('open');
    historyPushed = false;
    setHomeTab('photo');
    renderPhotoHome();
  }

  function requestCloseStudio() {
    const screen = document.getElementById('psScreen');
    if (!screen || !screen.classList.contains('open')) return;
    if (dirty) {
      document.getElementById('psConfirmModal').classList.add('open');
    } else {
      closeStudioToPhotoTab();
    }
  }

  function openStudio(newProj) {
    proj = JSON.parse(JSON.stringify(newProj));
    activeId = proj.layers[0] ? proj.layers[0].id : null;
    undo = []; redo = []; dirty = false;
    viewZoom = 1; viewX = 0; viewY = 0;
    applyStageTransform();
    syncUndoUi();
    document.getElementById('psTitle').textContent = proj.title + ' (' + proj.w + 'x' + proj.h + ')';
    document.getElementById('psScreen').classList.add('open');
    if (!historyPushed) {
      try { history.pushState({ psOpen: true }, ''); historyPushed = true; } catch (_) {}
    }
    renderLayers();
    renderCanvas();
    renderFilterPreviews();
  }

  function openTemplate(tpl) {
    const layers = tpl.layers.map((def, idx) => makeLayer(Object.assign({ id: 'pl_t_' + idx + '_' + Date.now() }, def))).reverse();
    openStudio({
      id: 'pp_' + Date.now(),
      title: tpl.name + ' (YT)',
      w: 1280, h: 720, updatedAt: Date.now(),
      layers
    });
    dirty = true;
  }

  function renderPhotoHome() {
    const grid = document.getElementById('psProjGrid');
    if (!grid) return;
    const list = loadSaved();
    grid.innerHTML = '';
    if (!list.length) {
      grid.innerHTML = '<div class="ps-empty" style="grid-column:1/-1">No saved photo projects yet. Tap New Canvas or a YouTube template above.</div>';
      return;
    }
    list.forEach(item => {
      const card = document.createElement('div');
      card.className = 'ps-proj-card';
      card.onclick = () => openStudio(item);

      const img = document.createElement('img');
      img.className = 'ps-proj-thumb';
      img.alt = item.title;
      if (item.thumb) img.src = item.thumb;

      const meta = document.createElement('div');
      meta.className = 'ps-proj-meta';
      const txt = document.createElement('div');
      txt.style.minWidth = '0';
      txt.innerHTML = `<div class="ps-proj-title">${item.title}</div><div class="ps-proj-sub">${item.w}x${item.h}</div>`;
      const delBtn = makeIconBtn(ICONS.del, 'Delete project', 'danger', e => {
        e.stopPropagation();
        writeSaved(loadSaved().filter(x => x.id !== item.id));
        renderPhotoHome();
      });
      meta.append(txt, delBtn);
      card.append(img, meta);
      grid.appendChild(card);
    });
  }

  function setHomeTab(mode) {
    homeMode = mode;
    const bar = document.getElementById('psHomeTabs');
    const home = document.getElementById('homeScreen');
    const photoView = document.getElementById('psHomeView');
    if (bar) {
      bar.querySelectorAll('.ps-tab-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
    }
    if (!home || !photoView) return;
    Array.from(home.children).forEach(ch => {
      if (ch.id === 'psHomeTabs' || ch.id === 'psHomeView' || ch.matches('header, .home-header, .top-bar')) return;
      if (mode === 'photo') {
        if (ch.dataset.psPrevDisp === undefined) ch.dataset.psPrevDisp = ch.style.display || '';
        ch.style.display = 'none';
      } else if (ch.dataset.psPrevDisp !== undefined) {
        ch.style.display = ch.dataset.psPrevDisp;
        delete ch.dataset.psPrevDisp;
      }
    });
    photoView.classList.toggle('active', mode === 'photo');
    if (mode === 'photo') renderPhotoHome();
  }

  function buildUi() {
    if (document.getElementById('psScreen')) return;

    fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;';
    fileInput.onchange = () => {
      const f = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      if (f) importPhotoFile(f);
    };

    const modal = document.createElement('div');
    modal.id = 'psPresetModal';
    modal.className = 'ps-modal';
    modal.innerHTML = `
      <div class="ps-modal-card">
        <div class="ps-modal-title">New Photo Canvas</div>
        <div class="ps-row" id="psPresetChips">
          <button type="button" class="k-btn active" data-p="16:9">16:9 YouTube</button>
          <button type="button" class="k-btn" data-p="1:1">1:1</button>
          <button type="button" class="k-btn" data-p="9:16">9:16</button>
          <button type="button" class="k-btn" data-p="custom">Custom</button>
        </div>
        <div class="ps-num-group">
          <label class="k-label" for="psW">W</label>
          <input id="psW" class="ps-num" type="number" inputmode="numeric" min="64" max="4096" value="1280" />
          <label class="k-label" for="psH">H</label>
          <input id="psH" class="ps-num" type="number" inputmode="numeric" min="64" max="4096" value="720" />
        </div>
        <div class="ps-modal-foot">
          <button type="button" class="k-btn" id="psCancelPreset">Cancel</button>
          <button type="button" class="k-btn primary" id="psCreatePreset">Create</button>
        </div>
      </div>
    `;

    const confirmModal = document.createElement('div');
    confirmModal.id = 'psConfirmModal';
    confirmModal.className = 'ps-modal';
    confirmModal.innerHTML = `
      <div class="ps-modal-card">
        <div class="ps-modal-title">Unsaved Changes</div>
        <div class="ps-modal-sub">Save this photo project before returning to the Photo tab?</div>
        <div class="ps-modal-foot">
          <button type="button" class="k-btn" id="psConfirmCancel">Cancel</button>
          <button type="button" class="k-btn danger" id="psConfirmDiscard">Discard</button>
          <button type="button" class="k-btn primary" id="psConfirmSave">Save</button>
        </div>
      </div>
    `;

    const screen = document.createElement('section');
    screen.id = 'psScreen';
    screen.innerHTML = `
      <div class="ps-bar">
        <button type="button" class="ps-icon-btn" id="psStudioBackBtn" aria-label="Back">${ICONS.back}</button>
        <div class="ps-title" id="psTitle">Photo Studio</div>
        <button type="button" class="ps-zoom-pill" id="psZoomPill">100%</button>
        <button type="button" class="ps-icon-btn" id="psUndoBtn" aria-label="Undo" disabled>${ICONS.undo}</button>
        <button type="button" class="ps-icon-btn" id="psRedoBtn" aria-label="Redo" disabled>${ICONS.redo}</button>
        <button type="button" class="ps-icon-btn primary" id="psSaveBtn" aria-label="Save">${ICONS.save}</button>
      </div>
      <div class="ps-stage-wrap" id="psStageWrap">
        <div id="psStageInner"><canvas id="psCanvas"></canvas></div>
      </div>
      <div class="ps-panel">
        <div class="ps-tab-body">
          <div class="ps-tab-pane active" data-pane="add">
            <div class="ps-row">
              <button type="button" class="k-btn primary" id="psImportPhotoBtn">Add Photo</button>
              <button type="button" class="k-btn" id="psAddBaseBtn">Add Base</button>
              <button type="button" class="k-btn" id="psExportPngBtn">Export PNG</button>
              <button type="button" class="k-btn" id="psExportJpgBtn">Export JPG</button>
            </div>
          </div>

          <div class="ps-tab-pane" data-pane="text">
            <div class="ps-row">
              <button type="button" class="k-btn primary" id="psAddTextBtn">+ Add Text</button>
            </div>
            <div id="psTextEditor" style="display:none;flex-direction:column;gap:10px;">
              <input id="psTextInput" class="ps-text-input" type="text" placeholder="Enter text..." />
              <div class="ps-row" id="psFontRow">
                ${FONTS.map(f => `<button type="button" class="k-btn" data-font="${f.id}">${f.label}</button>`).join('')}
              </div>
              <label class="ps-dial-label" for="psTextSizeRange">Size</label>
              <input id="psTextSizeRange" type="range" min="24" max="240" value="96" />
              <div class="ps-swatches" id="psTextColorRow">
                ${SWATCHES.map(c => `<button type="button" class="ps-swatch" data-col="${c}" style="background:${c}"></button>`).join('')}
              </div>
              <div class="ps-row">
                <button type="button" class="k-btn" id="psStrokeToggle">Stroke</button>
                <button type="button" class="k-btn" id="psShadowToggle">Shadow</button>
              </div>
              <label class="ps-dial-label" for="psStrokeWRange">Stroke Width</label>
              <input id="psStrokeWRange" type="range" min="1" max="28" value="8" />
              <div class="ps-swatches" id="psStrokeColorRow">
                ${SWATCHES.map(c => `<button type="button" class="ps-swatch" data-col="${c}" style="background:${c}"></button>`).join('')}
              </div>
              <label class="ps-dial-label" for="psShadowBBlur">Shadow Blur</label>
              <input id="psShadowBBlur" type="range" min="0" max="40" value="14" />
            </div>
          </div>

          <div class="ps-tab-pane" data-pane="filters">
            <div class="ps-filter-strip" id="psFilterStrip">
              ${FILTERS.map(f => `<button type="button" class="ps-filter-card" data-filter="${f.id}"><canvas width="58" height="42"></canvas><span>${f.label}</span></button>`).join('')}
            </div>
          </div>

          <div class="ps-tab-pane" data-pane="adjust">
            <label class="ps-dial-label" for="psOpacityRange">Opacity</label>
            <input id="psOpacityRange" type="range" min="0" max="100" value="100" />
            <label class="ps-dial-label" for="psBrightRange">Brightness</label>
            <input id="psBrightRange" type="range" min="20" max="200" value="100" />
            <label class="ps-dial-label" for="psContrastRange">Contrast</label>
            <input id="psContrastRange" type="range" min="20" max="200" value="100" />
            <label class="ps-dial-label" for="psSatRange">Saturation</label>
            <input id="psSatRange" type="range" min="0" max="220" value="100" />
            <label class="ps-dial-label" for="psBlurRange">Blur</label>
            <input id="psBlurRange" type="range" min="0" max="20" value="0" />
            <label class="ps-dial-label" for="psScaleRange">Scale %</label>
            <input id="psScaleRange" type="range" min="20" max="300" value="100" />
            <label class="ps-dial-label" for="psRotRange">Rotate</label>
            <input id="psRotRange" type="range" min="-180" max="180" value="0" />
            <div class="ps-row" id="psBlendRow">
              ${BLENDS.map(b => `<button type="button" class="k-btn" data-blend="${b.id}">${b.label}</button>`).join('')}
            </div>
          </div>

          <div class="ps-tab-pane" data-pane="layers">
            <div class="ps-layers" id="psLayersList"></div>
          </div>
        </div>

        <div class="ps-toolbar" id="psToolbar">
          <button type="button" class="ps-tool-btn active" data-tab="add">${ICONS.add}<span>Add</span></button>
          <button type="button" class="ps-tool-btn" data-tab="text">${ICONS.text}<span>Text</span></button>
          <button type="button" class="ps-tool-btn hidden" data-tab="shapes"><span>Shapes</span></button>
          <button type="button" class="ps-tool-btn hidden" data-tab="crop"><span>Crop</span></button>
          <button type="button" class="ps-tool-btn hidden" data-tab="brush"><span>Brush</span></button>
          <button type="button" class="ps-tool-btn" data-tab="filters">${ICONS.filters}<span>Filters</span></button>
          <button type="button" class="ps-tool-btn" data-tab="adjust">${ICONS.adjust}<span>Adjust</span></button>
          <button type="button" class="ps-tool-btn" data-tab="layers">${ICONS.layers}<span>Layers</span></button>
        </div>
      </div>
    `;

    document.body.append(fileInput, modal, confirmModal, screen);
    bindStageGestures(document.getElementById('psStageWrap'), document.getElementById('psCanvas'));

    /* Toolbar tabs */
    screen.querySelectorAll('#psToolbar .ps-tool-btn').forEach(btn => {
      btn.onclick = () => {
        const t = btn.dataset.tab;
        screen.querySelectorAll('#psToolbar .ps-tool-btn').forEach(x => x.classList.toggle('active', x === btn));
        screen.querySelectorAll('.ps-tab-pane').forEach(p => p.classList.toggle('active', p.dataset.pane === t));
        if (t === 'filters') renderFilterPreviews();
      };
    });

    /* Back + Android hardware back */
    document.getElementById('psStudioBackBtn').onclick = requestCloseStudio;
    window.addEventListener('popstate', () => {
      if (screen.classList.contains('open')) {
        historyPushed = false;
        requestCloseStudio();
      }
    });
    document.getElementById('psConfirmCancel').onclick = () => {
      confirmModal.classList.remove('open');
      if (!historyPushed) { try { history.pushState({ psOpen: true }, ''); historyPushed = true; } catch (_) {} }
    };
    document.getElementById('psConfirmDiscard').onclick = closeStudioToPhotoTab;
    document.getElementById('psConfirmSave').onclick = () => { saveCurrent(); closeStudioToPhotoTab(); };

    document.getElementById('psZoomPill').onclick = () => { viewZoom = 1; viewX = 0; viewY = 0; applyStageTransform(); };
    document.getElementById('psUndoBtn').onclick = doUndo;
    document.getElementById('psRedoBtn').onclick = doRedo;
    document.getElementById('psSaveBtn').onclick = saveCurrent;
    document.getElementById('psImportPhotoBtn').onclick = () => fileInput.click();
    document.getElementById('psAddBaseBtn').onclick = () => {
      snap();
      const l = makeLayer({ name: nextLayerName('Base'), kind: 'base', color: '#ffffff' });
      proj.layers.push(l);
      activeId = l.id;
      renderLayers(); renderCanvas();
    };
    document.getElementById('psExportPngBtn').onclick = () => exportImage('image/png', 'png');
    document.getElementById('psExportJpgBtn').onclick = () => exportImage('image/jpeg', 'jpg');

    /* Text tool */
    document.getElementById('psAddTextBtn').onclick = () => {
      snap();
      const l = makeLayer({
        name: nextLayerName('Text'), kind: 'text', text: 'YOUR TITLE',
        fontSize: 108, font: 'Plus Jakarta Sans', color: '#ffffff',
        stroke: true, strokeColor: '#111111', strokeWidth: 10,
        shadow: true, shadowColor: '#000000', shadowBlur: 14
      });
      proj.layers.unshift(l);
      activeId = l.id;
      renderLayers(); renderCanvas(); syncLayerProps();
    };
    document.getElementById('psTextInput').oninput = e => {
      const l = getActive(); if (!l || l.kind !== 'text') return;
      l.text = e.target.value; dirty = true; renderCanvas();
    };
    document.getElementById('psFontRow').querySelectorAll('button').forEach(b => {
      b.onclick = () => {
        const l = getActive(); if (!l || l.kind !== 'text') return;
        snap(); l.font = b.dataset.font; syncLayerProps(); renderCanvas();
      };
    });
    document.getElementById('psTextColorRow').querySelectorAll('.ps-swatch').forEach(b => {
      b.onclick = () => {
        const l = getActive(); if (!l || l.kind !== 'text') return;
        snap(); l.color = b.dataset.col; syncLayerProps(); renderCanvas();
      };
    });
    document.getElementById('psStrokeColorRow').querySelectorAll('.ps-swatch').forEach(b => {
      b.onclick = () => {
        const l = getActive(); if (!l || l.kind !== 'text') return;
        snap(); l.strokeColor = b.dataset.col; syncLayerProps(); renderCanvas();
      };
    });
    document.getElementById('psStrokeToggle').onclick = () => {
      const l = getActive(); if (!l || l.kind !== 'text') return;
      snap(); l.stroke = !l.stroke; syncLayerProps(); renderCanvas();
    };
    document.getElementById('psShadowToggle').onclick = () => {
      const l = getActive(); if (!l || l.kind !== 'text') return;
      snap(); l.shadow = !l.shadow; syncLayerProps(); renderCanvas();
    };
    const bindRange = (id, fn) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.oninput = e => {
        if (syncingUi) return;
        const l = getAdjustTarget(); if (!l) return;
        isAdjustDragging = true;
        fn(l, parseFloat(e.target.value));
        dirty = true;
        renderCanvas();
      };
      el.onchange = () => {
        if (syncingUi) return;
        isAdjustDragging = false;
        snap();
        renderCanvas();
        renderLayers();
      };
    };
    bindRange('psTextSizeRange', (l, v) => { if (l.kind === 'text') l.fontSize = v; });
    bindRange('psStrokeWRange', (l, v) => { if (l.kind === 'text') l.strokeWidth = v; });
    bindRange('psShadowBBlur', (l, v) => { if (l.kind === 'text') l.shadowBlur = v; });
    bindRange('psOpacityRange', (l, v) => { l.opacity = v / 100; });
    bindRange('psBrightRange', (l, v) => { (l.adj || (l.adj = defaultAdj())).brightness = v; });
    bindRange('psContrastRange', (l, v) => { (l.adj || (l.adj = defaultAdj())).contrast = v; });
    bindRange('psSatRange', (l, v) => { (l.adj || (l.adj = defaultAdj())).saturation = v; });
    bindRange('psBlurRange', (l, v) => { (l.adj || (l.adj = defaultAdj())).blur = v; });
    bindRange('psScaleRange', (l, v) => { l.scale = v / 100; });
    bindRange('psRotRange', (l, v) => { l.rot = v * Math.PI / 180; });

    document.getElementById('psFilterStrip').querySelectorAll('.ps-filter-card').forEach(card => {
      card.onclick = () => {
        const l = getAdjustTarget(); if (!l) return;
        snap();
        (l.adj || (l.adj = defaultAdj())).filter = card.dataset.filter;
        renderCanvas(); renderLayers(); syncLayerProps();
      };
    });
    document.getElementById('psBlendRow').querySelectorAll('button').forEach(btn => {
      btn.onclick = () => {
        const l = getActive(); if (!l) return;
        snap(); l.blend = btn.dataset.blend; syncLayerProps(); renderCanvas();
      };
    });

    /* New Canvas Modal */
    let selPreset = '16:9';
    modal.querySelectorAll('#psPresetChips button').forEach(btn => {
      btn.onclick = () => {
        selPreset = btn.dataset.p;
        modal.querySelectorAll('#psPresetChips button').forEach(x => x.classList.toggle('active', x === btn));
        if (PRESETS[selPreset]) {
          document.getElementById('psW').value = PRESETS[selPreset].w;
          document.getElementById('psH').value = PRESETS[selPreset].h;
        }
      };
    });
    document.getElementById('psCancelPreset').onclick = () => modal.classList.remove('open');
    document.getElementById('psCreatePreset').onclick = () => {
      const w = Math.max(64, Math.min(4096, parseInt(document.getElementById('psW').value, 10) || 1280));
      const h = Math.max(64, Math.min(4096, parseInt(document.getElementById('psH').value, 10) || 720));
      modal.classList.remove('open');
      openStudio({
        id: 'pp_' + Date.now(),
        title: PRESETS[selPreset] ? PRESETS[selPreset].label : 'Custom',
        w, h, updatedAt: Date.now(),
        layers: [makeLayer({ name: 'Base 1', kind: 'base', color: '#ffffff' })]
      });
    };

    /* Home Video | Photo tabs + Photo Home View */
    const home = document.getElementById('homeScreen');
    if (home && !document.getElementById('psHomeTabs')) {
      const tabs = document.createElement('div');
      tabs.id = 'psHomeTabs';
      tabs.className = 'ps-home-tabs';
      tabs.innerHTML = `
        <button type="button" class="ps-tab-btn active" data-mode="video">Video</button>
        <button type="button" class="ps-tab-btn" data-mode="photo">Photo</button>
      `;
      tabs.querySelector('[data-mode="video"]').onclick = () => setHomeTab('video');
      tabs.querySelector('[data-mode="photo"]').onclick = () => setHomeTab('photo');

      const photoView = document.createElement('div');
      photoView.id = 'psHomeView';
      photoView.innerHTML = `
        <div class="ps-row">
          <button type="button" class="k-btn primary" id="psNewCanvasBtn" style="flex:1;padding:12px;">+ New Photo Canvas</button>
        </div>
        <div class="ps-sec-head"><span>YouTube Thumbnail Templates</span></div>
        <div class="ps-tpl-strip" id="psTplStrip"></div>
        <div class="ps-sec-head"><span>Saved Photo Projects</span></div>
        <div class="ps-proj-grid" id="psProjGrid"></div>
      `;

      const header = home.querySelector('header, .home-header, .top-bar');
      if (header && header.parentNode) {
        header.insertAdjacentElement('afterend', tabs);
        tabs.insertAdjacentElement('afterend', photoView);
      } else {
        home.prepend(photoView);
        home.prepend(tabs);
      }

      document.getElementById('psNewCanvasBtn').onclick = () => modal.classList.add('open');

      const strip = document.getElementById('psTplStrip');
      YT_TEMPLATES.forEach(tpl => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'ps-tpl-card';
        card.innerHTML = `<div class="ps-tpl-prev" style="background:linear-gradient(135deg,${tpl.bg1},${tpl.bg2});display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:12px;">${tpl.name}</div><div class="ps-tpl-name">${tpl.name}</div>`;
        card.onclick = () => openTemplate(tpl);
        strip.appendChild(card);
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', buildUi, { once: true });
  } else {
    buildUi();
  }
})();
