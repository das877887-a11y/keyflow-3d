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
  const P4 = () => window.kfPSP4 || {};
  let showSafeArea = false, showBeforeAfter = false, pendingConfirmAction = null;
  function findFreeSpot(nw = 320, nh = 120) {
    if (!proj) return { x: 0, y: 0 };
    const cv = document.getElementById("psCanvas") || document.createElement("canvas");
    const ctx = cv.getContext("2d");
    const pad = 18;
    const boxes = proj.layers
      .filter(l => l.visible && l.kind !== "base" && l.kind !== "gradient")
      .map(l => {
        const b = getLayerBox(ctx, l, proj.w, proj.h);
        const hw = (b.bw * (l.scale || 1)) / 2 + pad;
        const hh = (b.bh * (l.scale || 1)) / 2 + pad;
        const cx = l.x || 0, cy = l.y || 0;
        return { x1: cx - hw, y1: cy - hh, x2: cx + hw, y2: cy + hh, isText: l.kind === "text" || l.kind === "list" };
      });
    const hw = nw / 2, hh = nh / 2;
    const maxX = Math.max(40, proj.w / 2 - hw - 24);
    const maxY = Math.max(40, proj.h / 2 - hh - 24);
    const cands = [];
    for (let gy = -3; gy <= 3; gy++) {
      for (let gx = -3; gx <= 3; gx++) {
        const x = Math.round((gx / 3) * maxX), y = Math.round((gy / 3) * maxY);
        cands.push({ x, y, d: Math.hypot(x, y) });
      }
    }
    cands.sort((a, b) => a.d - b.d);
    const overlap = (x, y, b) => {
      const ox = Math.max(0, Math.min(x + hw, b.x2) - Math.max(x - hw, b.x1));
      const oy = Math.max(0, Math.min(y + hh, b.y2) - Math.max(y - hh, b.y1));
      return ox * oy;
    };
    let best = null, bestScore = Infinity;
    for (const c of cands) {
      let textOv = 0, otherOv = 0;
      for (const b of boxes) {
        const a = overlap(c.x, c.y, b);
        if (b.isText) textOv += a; else otherOv += a;
      }
      if (textOv === 0 && otherOv === 0) return { x: c.x, y: c.y };
      const score = textOv * 100 + otherOv + c.d * 0.01;
      if (score < bestScore) { bestScore = score; best = c; }
    }
    return best ? { x: best.x, y: best.y } : { x: 0, y: 0 };
  }
  let cutoutMode = "off", cutoutSize = 34, cutoutFeather = 30, autoSaveTimer = null;
  const maskCanvases = new Map();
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

  const TPL_CATS = ["All", "Gaming", "Tech", "Vlog", "Education", "Motivation", "Podcast"];

  function mkModernTpl(name, cat, cfg) {
    const sideX = cfg.side === "left" ? -355 : 355;
    const txtX = cfg.side === "left" ? 185 : -195;
    const listX = cfg.side === "left" ? 475 : -475;
    const headFont = "Anton, Barlow Condensed, Impact, sans-serif";
    return {
      name, cat, bg1: cfg.c1, bg2: cfg.c2,
      layers: [
        { name: "BG Gradient", kind: "gradient", c1: cfg.c1, c2: cfg.c2, tex: cfg.tex, scene: cfg.scene, accent: cfg.accent },
        { name: "Subject Cutout", kind: "photo", placeholder: true, dataUrl: "", x: sideX, y: 46, scale: 1, rimColor: cfg.accent, fx: { outline: true, outlineW: 10, outlineColor: "#ffffff", glow: true, glowBlur: 24, glowColor: cfg.accent, shadow: false, shadowBlur: 20 } },
        { name: "Headline Top", kind: "text", text: cfg.h1, x: txtX, y: -195, fontSize: cfg.h1Size || 116, font: headFont, color: "#ffffff", stroke: true, strokeColor: "#0b0f14", strokeWidth: 12, shadow: true, shadowColor: "#000000", shadowBlur: 18 },
        { name: "Highlight Word", kind: "text", text: cfg.h2, x: txtX, y: -58, fontSize: cfg.h2Size || 98, font: headFont, color: cfg.boxInk || "#0b0f14", box: true, boxColor: cfg.accent, boxPad: 20, boxRadius: 16, stroke: false, strokeColor: "#0b0f14", strokeWidth: 4, shadow: true, shadowColor: "#000000", shadowBlur: 14 },
        { name: "Sub Headline", kind: "text", text: cfg.h3, x: txtX, y: 68, fontSize: 52, font: "Barlow Condensed, Plus Jakarta Sans, sans-serif", color: "#f1f5f9", stroke: true, strokeColor: "#0b0f14", strokeWidth: 7, shadow: true, shadowColor: "#000000", shadowBlur: 10 },
        { name: "Side List", kind: "list", items: cfg.list, activeIdx: cfg.activeIdx ?? 1, accent: cfg.accent, x: listX, y: 215, scale: 0.92 }
      ]
    };
  }
  const YT_TEMPLATES = [
    mkModernTpl("Clutch Rank Up", "Gaming", { c1: "#1b0b2e", c2: "#7f1d1d", accent: "#facc15", boxInk: "#090d16", tex: "rays", scene: "glow", side: "right", h1: "IMPOSSIBLE", h2: "1v5 CLUTCH", h3: "ZERO HP LEFT", list: ["01 AIM", "02 IQ PLAY", "03 RANK UP"], activeIdx: 1 }),
    mkModernTpl("Broken Meta", "Gaming", { c1: "#071a2b", c2: "#0f3d5e", accent: "#38bdf8", boxInk: "#04121f", tex: "grid", scene: "rings", side: "left", h1: "NEW PATCH", h2: "META", h3: "INSTANT WINS", list: ["LOADOUT", "PERKS", "SETTINGS"], activeIdx: 0 }),
    mkModernTpl("2026 Desk Setup", "Tech", { c1: "#0b1320", c2: "#16302b", accent: "#8FE3C6", boxInk: "#042016", tex: "dots", scene: "rings", side: "right", h1: "ULTIMATE", h2: "2026 SETUP", h3: "MINIMAL & FAST", list: ["4K OLED", "PRO CHIP", "NO CABLES"], activeIdx: 1 }),
    mkModernTpl("Wait Before Buy", "Tech", { c1: "#18181b", c2: "#451a03", accent: "#fb923c", boxInk: "#1c0a00", tex: "noise", scene: "glow", side: "left", h1: "STOP!", h2: "DON'T BUY", h3: "WATCH THIS FIRST", list: ["BATTERY", "CAMERA", "REAL PRICE"], activeIdx: 2 }),
    mkModernTpl("24H Solo Trip", "Vlog", { c1: "#3b1d5a", c2: "#c2410c", accent: "#fde047", boxInk: "#1a1004", tex: "noise", scene: "horizon", side: "right", h1: "24 HOURS", h2: "SOLO TRIP", h3: "NO PLAN AT ALL", list: ["06:00 TRAIN", "13:00 FOOD", "22:00 VIEW"], activeIdx: 1 }),
    mkModernTpl("Moving Cities", "Vlog", { c1: "#1e1b4b", c2: "#9d174d", accent: "#f9a8d4", boxInk: "#28071a", tex: "dots", scene: "glow", side: "left", h1: "I MOVED", h2: "NEW CITY", h3: "DAY ONE VLOG", list: ["PACKING", "NEW ROOM", "FIRST NIGHT"], activeIdx: 0 }),
    mkModernTpl("Learn in 7 Days", "Education", { c1: "#0c1e4a", c2: "#1d4ed8", accent: "#fde047", boxInk: "#091126", tex: "grid", scene: "rings", side: "right", h1: "MASTER IT", h2: "IN 7 DAYS", h3: "FULL ROADMAP", list: ["DAY 1 BASICS", "DAY 4 BUILD", "DAY 7 SHIP"], activeIdx: 1 }),
    mkModernTpl("3 Big Mistakes", "Education", { c1: "#052e2b", c2: "#1e293b", accent: "#fb7185", boxInk: "#1f040b", tex: "dots", scene: "horizon", side: "left", h1: "STOP", h2: "3 MISTAKES", h3: "FIX THEM TODAY", list: ["MISTAKE #1", "MISTAKE #2", "MISTAKE #3"], activeIdx: 2 }),
    mkModernTpl("6 Month Lock In", "Motivation", { c1: "#09090b", c2: "#422006", accent: "#facc15", boxInk: "#110d02", tex: "rays", scene: "glow", side: "right", h1: "6 MONTHS", h2: "LOCK IN", h3: "DISAPPEAR & WIN", list: ["5AM WAKE", "DEEP WORK", "ZERO NOISE"], activeIdx: 1 }),
    mkModernTpl("Quiet Grind", "Motivation", { c1: "#140c29", c2: "#312e81", accent: "#8FE3C6", boxInk: "#042016", tex: "noise", scene: "rings", side: "left", h1: "BUILD IN", h2: "SILENCE", h3: "LET RESULTS TALK", list: ["FOCUS", "CONSISTENCY", "PATIENCE"], activeIdx: 0 }),
    mkModernTpl("Deep Talk Ep", "Podcast", { c1: "#1c1010", c2: "#7f1d1d", accent: "#ef4444", boxInk: "#ffffff", tex: "dots", scene: "rings", side: "right", h1: "THE TRUTH", h2: "EXPOSED", h3: "EPISODE 42", list: ["00:00 INTRO", "14:20 REALITY", "41:00 FUTURE"], activeIdx: 1 }),
    mkModernTpl("Unfiltered Show", "Podcast", { c1: "#042f2e", c2: "#0f172a", accent: "#fde047", boxInk: "#091112", tex: "grid", scene: "horizon", side: "left", h1: "WHY MOST", h2: "FAIL EARLY", h3: "RAW CONVERSATION", list: ["MINDSET", "MONEY", "HABITS"], activeIdx: 2 })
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
    exp: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>',
    tpl: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg>',
    elem: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="9" r="5"/><rect x="11" y="11" width="9" height="9" rx="2"/></svg>',
    replace: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>',
    crop: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6.13 1L6 16a2 2 0 0 0 2 2h15"/><path d="M1 6.13L16 6a2 2 0 0 1 2 2v15"/></svg>',
    cutout: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>',
    fx: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15 9 22 9.5 16.5 14 18.2 21 12 17.3 5.8 21 7.5 14 2 9.5 9 9 12 2"/></svg>',
    color: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="8" r="1.5"/><circle cx="8.5" cy="13.5" r="1.5"/><circle cx="15.5" cy="13.5" r="1.5"/></svg>',
    lock: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    unlock: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>',
    alignH: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="3" x2="12" y2="21"/><rect x="6" y="7" width="12" height="4" rx="1"/><rect x="8" y="13" width="8" height="4" rx="1"/></svg>',
    alignV: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="12" x2="21" y2="12"/><rect x="7" y="6" width="4" height="12" rx="1"/><rect x="13" y="8" width="4" height="8" rx="1"/></svg>',
    del: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>'
  };

  let proj = null, activeId = null, undo = [], redo = [], dirty = false;
  let syncContextBar = () => {};
  const primaryFont = f => String(f || "").split(",")[0].replace(/['"]/g, "").trim().toLowerCase();
  let fileInput = null, homeMode = 'video', historyPushed = false;
  let viewZoom = 1, viewX = 0, viewY = 0;
  const imgs = new Map();

  function defaultAdj() {
    return { brightness: 100, contrast: 100, saturation: 100, blur: 0, filter: 'none', strength: 100, temp: 0, highlights: 0, shadows: 0, sharpen: 0, vignette: 0, grain: 0 };
  }
  function makeLayer(overrides) {
    return Object.assign({
      id: 'pl_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      name: 'Layer', kind: 'base', dataUrl: '',
      visible: true, opacity: 1, blend: 'source-over',
      x: 0, y: 0, scale: 1, rot: 0,
      locked: false,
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
    const hasOpaqueBg = proj.layers.some(l => l.visible && isBgLayer(l) && (l.opacity ?? 1) >= 0.99);
    drawLayersToCtx(ctx, proj.w, proj.h, false, !hasOpaqueBg);
    try { return off.toDataURL('image/jpeg', 0.65); } catch (_) { return ''; }
  }
  function isBgLayer(l) {
    return !!l && (l.kind === 'base' || l.kind === 'gradient');
  }
  function isCanvasEmpty(p) {
    if (!p || !p.layers || !p.layers.length) return true;
    return !p.layers.some(l => {
      if (l.kind === 'photo') return !!l.dataUrl;
      if (l.kind === 'text' || l.kind === 'shape' || l.kind === 'sticker' || l.kind === 'list') return true;
      if (l.kind === 'gradient') return true;
      if (l.kind === 'base') return (l.color && l.color.toLowerCase() !== '#ffffff');
      return false;
    });
  }
  function uniqueProjectTitle(baseTitle, excludeId) {
    const clean = (baseTitle || 'Photo').replace(/\s+\d+$/, '').trim() || 'Photo';
    const names = new Set(loadSaved().filter(x => x.id !== excludeId).map(x => x.title));
    if (!names.has(baseTitle)) return baseTitle;
    let n = 2;
    while (names.has(clean + ' ' + n)) n++;
    return clean + ' ' + n;
  }
  function saveCurrent(silent) {
    if (!proj) return false;
    if (isCanvasEmpty(proj)) {
      if (!silent && typeof showToast === 'function') showToast('Add a photo, text, or element before saving');
      return false;
    }
    proj.title = uniqueProjectTitle(proj.title, proj.id);
    const tEl = document.getElementById('psTitle');
    if (tEl) tEl.textContent = proj.title + ' (' + proj.w + 'x' + proj.h + ')';
    proj.updatedAt = Date.now();
    proj.thumb = makeThumbDataUrl();
    const list = loadSaved().filter(x => x.id !== proj.id);
    list.unshift(proj);
    const ok = writeSaved(list);
    if (ok) {
      dirty = false;
      renderPhotoHome();
      if (!silent && typeof showToast === 'function') showToast('Photo project saved');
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
    clearTimeout(autoSaveTimer);
    autoSaveTimer = setTimeout(() => { if (proj && dirty) saveCurrent(true); }, 4000);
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
        const target = (replaceLayerId && proj.layers.find(x => x.id === replaceLayerId))
          || proj.layers.find(x => x.kind === 'photo' && x.placeholder && !x.dataUrl);
        replaceLayerId = null;
        if (target && target.kind === 'photo') {
          if (target.placeholder) {
            target.frameW = proj.w * 0.36;
            target.frameH = proj.h * 0.82;
          }
          target.dataUrl = dataUrl;
          target.placeholder = false;
          adjCache.delete(target.id);
          activeId = target.id;
        } else {
          const layer = makeLayer({ name: nextLayerName('Photo'), kind: 'photo', dataUrl });
          proj.layers.unshift(layer);
          activeId = layer.id;
        }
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
           !(adj.temp) && !(adj.highlights) && !(adj.shadows) &&
           !(adj.sharpen > 0) && !(adj.vignette > 0) && !(adj.grain > 0) &&
           (!adj.filter || adj.filter === "none" || (adj.strength ?? 100) === 0);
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
    const lutMap = Object.assign({}, FILTER_PARAMS, P4().LUT_PARAMS || {});
    const rawFp = lutMap[a.filter || "none"] || {};
    const str = Math.max(0, Math.min(1, (a.strength ?? 100) / 100));
    const lerp1 = v => 1 + ((v ?? 1) - 1) * str;
    const fp = {
      brightness: lerp1(rawFp.brightness),
      contrast: lerp1(rawFp.contrast),
      saturate: lerp1(rawFp.saturate),
      sepia: (rawFp.sepia || 0) * str,
      grayscale: (rawFp.grayscale || 0) * str,
      tint: rawFp.tint ? rawFp.tint.map(lerp1) : null,
      lift: rawFp.lift, split: rawFp.split
    };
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
    if (P4().applyExtendedPixels) P4().applyExtendedPixels(d, w, h, a, fp);
    ctx.putImageData(imgData, 0, 0);
  }

  function getMaskCanvas(l, w, h) {
    let mc = maskCanvases.get(l.id);
    if (!mc) {
      mc = document.createElement("canvas");
      mc.width = w; mc.height = h;
      const mctx = mc.getContext("2d");
      mctx.fillStyle = "#ffffff";
      mctx.fillRect(0, 0, w, h);
      if (l.maskDataUrl) {
        const mi = ensureImg(l.maskDataUrl, () => {
          mctx.clearRect(0, 0, w, h);
          mctx.drawImage(mi, 0, 0, w, h);
          adjCache.delete(l.id);
          renderCanvas();
        });
        if (mi && mi.naturalWidth > 0) { mctx.clearRect(0, 0, w, h); mctx.drawImage(mi, 0, 0, w, h); }
      }
      maskCanvases.set(l.id, mc);
    }
    return mc;
  }

  function getFilteredPhotoCanvas(l, im, maxDim) {
    if (!im || !im.naturalWidth) return im;
    const hasMask = !!(l.maskDataUrl || maskCanvases.has(l.id));
    if (showBeforeAfter || (adjIsIdentity(l.adj) && !hasMask)) return im;
    const a = l.adj || defaultAdj();
    const nw = im.naturalWidth, nh = im.naturalHeight;
    const scale = maxDim > 0 ? Math.min(1, maxDim / Math.max(nw, nh)) : 1;
    const cw = Math.max(1, Math.round(nw * scale));
    const ch = Math.max(1, Math.round(nh * scale));
    const key = [l.id, cw, ch, a.brightness, a.contrast, a.saturation, a.blur, a.filter || "none", a.strength ?? 100, a.temp || 0, a.highlights || 0, a.shadows || 0, a.sharpen || 0, a.vignette || 0, a.grain || 0, l.maskRev || 0].join("|");
    const cached = adjCache.get(l.id);
    if (cached && cached.key === key) return cached.canvas;
    const off = (cached && cached.canvas) || document.createElement("canvas");
    off.width = cw; off.height = ch;
    const octx = off.getContext("2d", { willReadFrequently: true });
    octx.clearRect(0, 0, cw, ch);
    octx.drawImage(im, 0, 0, cw, ch);
    if (!adjIsIdentity(a)) applyPixelFilters(octx, cw, ch, a);
    if (hasMask) {
      const mc = getMaskCanvas(l, nw, nh);
      octx.save();
      octx.globalCompositeOperation = "destination-in";
      octx.drawImage(mc, 0, 0, cw, ch);
      octx.restore();
    }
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

  let replaceLayerId = null;
  function isSelectable(l) {
    return !!l && l.visible && !l.locked && l.kind !== "base" && l.kind !== "gradient";
  }

  function getHandleUnit() {
    const c = document.getElementById("psCanvas");
    if (!c) return 1;
    const r = c.getBoundingClientRect();
    return r.width > 0 ? c.width / r.width : 1;
  }

  function getLayerBox(ctx, l, w, h) {
    if (l.kind === "photo" && l.dataUrl) {
      if (l.frameW && l.frameH) return { bw: l.frameW, bh: l.frameH };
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
      const pad = l.box ? (l.boxPad || 20) * 2 : 28;
      return { bw: Math.max(80, m.width + pad), bh: fs * 1.2 + (l.box ? (l.boxPad || 20) : 0) };
    }
    if (l.kind === "list") {
      return { bw: 260, bh: ((l.items && l.items.length) || 3) * 52 + 24 };
    }
    if (l.kind === "shape" || l.kind === "sticker") {
      return { bw: l.w || 220, bh: l.h || 220 };
    }
    if (l.kind === "photo" && l.placeholder && !l.dataUrl) {
      return { bw: w * 0.36, bh: h * 0.82 };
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
          const bw = l.frameW || (im.naturalWidth * fit), bh = l.frameH || (im.naturalHeight * fit);
          const src = getFilteredPhotoCanvas(l, im, (showSelection && isAdjustDragging) ? 512 : 0);
          if (!showBeforeAfter && P4().drawPhotoWithFX) P4().drawPhotoWithFX(ctx, src, bw, bh, l); else ctx.drawImage(src, -bw / 2, -bh / 2, bw, bh);
        }
      } else if (l.kind === "photo" && l.placeholder) {
        const pw = w * 0.36, ph = h * 0.82;
        const rim = (l.fx && l.fx.glowColor) || l.rimColor || "#8FE3C6";
        ctx.save();
        // Soft studio glow behind silhouette
        ctx.shadowColor = rim;
        ctx.shadowBlur = (l.fx && l.fx.glowBlur) || 28;
        const bodyG = ctx.createLinearGradient(-pw * 0.4, -ph * 0.45, pw * 0.4, ph * 0.48);
        bodyG.addColorStop(0, "rgba(255,255,255,0.28)");
        bodyG.addColorStop(1, "rgba(15,23,42,0.52)");
        ctx.fillStyle = bodyG;
        ctx.strokeStyle = (l.fx && l.fx.outlineColor) || "#ffffff";
        ctx.lineWidth = 5;
        ctx.lineJoin = "round";

        // Combined head + neck + shoulders bust silhouette
        ctx.beginPath();
        ctx.arc(0, -ph * 0.25, pw * 0.22, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(-pw * 0.1, -ph * 0.06);
        ctx.lineTo(pw * 0.1, -ph * 0.06);
        ctx.lineTo(pw * 0.13, ph * 0.04);
        ctx.quadraticCurveTo(pw * 0.44, ph * 0.08, pw * 0.46, ph * 0.48);
        ctx.lineTo(-pw * 0.46, ph * 0.48);
        ctx.quadraticCurveTo(-pw * 0.44, ph * 0.08, -pw * 0.13, ph * 0.04);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        // Subtle rim accent arc on shoulder
        ctx.shadowBlur = 0;
        ctx.strokeStyle = rim;
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 8]);
        ctx.strokeRect(-pw * 0.48, -ph * 0.48, pw * 0.96, ph * 0.96);
        ctx.setLineDash([]);

        if (showSelection) {
          const pillW = pw * 0.78, pillH = 44, pillY = ph * 0.18;
          ctx.fillStyle = "rgba(10,14,20,0.78)";
          ctx.beginPath();
          ctx.arc(-pillW / 2 + 22, pillY + 22, 22, Math.PI * 0.5, Math.PI * 1.5);
          ctx.arc(pillW / 2 - 22, pillY + 22, 22, -Math.PI * 0.5, Math.PI * 0.5);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = rim; ctx.lineWidth = 2; ctx.stroke();
          ctx.fillStyle = "#ffffff";
          ctx.font = "700 18px Plus Jakarta Sans";
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText("TAP TO ADD PHOTO", 0, pillY + 22);
        }
        ctx.restore();
      } else if (l.kind === "gradient") {
        const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
        g.addColorStop(0, l.c1 || "#0f172a");
        g.addColorStop(1, l.c2 || "#1e293b");
        ctx.fillStyle = g;
        ctx.fillRect(-w / 2, -h / 2, w, h);
        // Faded background scene
        ctx.save();
        if (l.scene === "glow") {
          const rg = ctx.createRadialGradient(w * 0.18, -h * 0.1, 20, w * 0.18, -h * 0.1, w * 0.52);
          rg.addColorStop(0, (l.accent || "#ffffff") + "44");
          rg.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = rg;
          ctx.fillRect(-w / 2, -h / 2, w, h);
        } else if (l.scene === "rings") {
          ctx.strokeStyle = "rgba(255,255,255,0.08)";
          ctx.lineWidth = 3;
          [160, 280, 410].forEach(r => { ctx.beginPath(); ctx.arc(w * 0.2, 0, r, 0, Math.PI * 2); ctx.stroke(); });
        } else if (l.scene === "horizon") {
          ctx.fillStyle = "rgba(0,0,0,0.22)";
          ctx.beginPath();
          ctx.moveTo(-w / 2, h * 0.18);
          ctx.quadraticCurveTo(-w * 0.1, -h * 0.04, w * 0.2, h * 0.12);
          ctx.quadraticCurveTo(w * 0.4, h * 0.22, w / 2, h * 0.06);
          ctx.lineTo(w / 2, h / 2); ctx.lineTo(-w / 2, h / 2); ctx.closePath(); ctx.fill();
        }
        // Subtle texture overlay
        if (l.tex === "grid") {
          ctx.strokeStyle = "rgba(255,255,255,0.06)"; ctx.lineWidth = 2;
          for (let gx = -w / 2; gx <= w / 2; gx += 64) { ctx.beginPath(); ctx.moveTo(gx, -h / 2); ctx.lineTo(gx, h / 2); ctx.stroke(); }
          for (let gy = -h / 2; gy <= h / 2; gy += 64) { ctx.beginPath(); ctx.moveTo(-w / 2, gy); ctx.lineTo(w / 2, gy); ctx.stroke(); }
        } else if (l.tex === "dots") {
          ctx.fillStyle = "rgba(255,255,255,0.09)";
          for (let gy = -h / 2 + 24; gy < h / 2; gy += 48) {
            for (let gx = -w / 2 + 24; gx < w / 2; gx += 48) { ctx.fillRect(gx, gy, 4, 4); }
          }
        } else if (l.tex === "rays") {
          ctx.fillStyle = "rgba(255,255,255,0.05)";
          for (let a = 0; a < 12; a++) {
            const ang = (a / 12) * Math.PI * 2;
            ctx.beginPath(); ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(ang) * w, Math.sin(ang) * w);
            ctx.lineTo(Math.cos(ang + 0.12) * w, Math.sin(ang + 0.12) * w);
            ctx.closePath(); ctx.fill();
          }
        } else if (l.tex === "noise") {
          ctx.fillStyle = "rgba(255,255,255,0.06)";
          for (let k = 0; k < 220; k++) {
            const rx = ((Math.sin(k * 78.233) * 43758.5453) % 1);
            const ry = ((Math.sin(k * 19.191) * 23421.631) % 1);
            ctx.fillRect((rx - 0.5) * w, (ry - 0.5) * h, 4, 4);
          }
        }
        ctx.restore();
      } else if (l.kind === "text") {
        const fs = l.fontSize || 96;
        ctx.font = `800 ${fs}px ${l.font || "Plus Jakarta Sans"}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const txt = l.text || "TEXT";
        if (l.box) {
          const pad = l.boxPad || 20, rad = l.boxRadius || 14;
          const m = ctx.measureText(txt);
          const bx = -(m.width / 2 + pad), by = -(fs * 0.58 + pad * 0.45);
          const bww = m.width + pad * 2, bhh = fs * 1.16 + pad * 0.9;
          ctx.save();
          if (l.shadow) { ctx.shadowColor = l.shadowColor || "#000000"; ctx.shadowBlur = l.shadowBlur || 14; ctx.shadowOffsetY = 6; }
          ctx.fillStyle = l.boxColor || "#facc15";
          ctx.beginPath();
          ctx.moveTo(bx + rad, by);
          ctx.arcTo(bx + bww, by, bx + bww, by + bhh, rad);
          ctx.arcTo(bx + bww, by + bhh, bx, by + bhh, rad);
          ctx.arcTo(bx, by + bhh, bx, by, rad);
          ctx.arcTo(bx, by, bx + bww, by, rad);
          ctx.closePath(); ctx.fill();
          ctx.restore();
        } else if (l.shadow) {
          ctx.shadowColor = l.shadowColor || "#000000";
          ctx.shadowBlur = l.shadowBlur || 14;
          ctx.shadowOffsetY = 4;
        }
        let fillStyle = l.color || "#ffffff";
        if (l.gradText) {
          const tg = ctx.createLinearGradient(-220, -fs / 2, 220, fs / 2);
          tg.addColorStop(0, l.color || "#ffffff");
          tg.addColorStop(1, l.color2 || "#8FE3C6");
          fillStyle = tg;
        }
        if (l.curve && Math.abs(l.curve) >= 5 && P4().drawCurvedText) {
          P4().drawCurvedText(ctx, l, fillStyle);
        } else {
          if (l.stroke) {
            ctx.lineWidth = l.strokeWidth || 8;
            ctx.strokeStyle = l.strokeColor || "#111111";
            ctx.lineJoin = "round";
            ctx.strokeText(txt, 0, 0);
          }
          ctx.fillStyle = fillStyle;
          ctx.fillText(txt, 0, 0);
        }
      } else if (l.kind === "list") {
        const items = l.items || ["ITEM 1", "ITEM 2", "ITEM 3"];
        const lw = 250, rowH = 48, lh = items.length * rowH + 18;
        ctx.fillStyle = "rgba(10,14,20,0.72)";
        ctx.fillRect(-lw / 2, -lh / 2, lw, lh);
        ctx.font = "800 22px Plus Jakarta Sans";
        ctx.textAlign = "left"; ctx.textBaseline = "middle";
        items.forEach((it, idx) => {
          const ry = -lh / 2 + 9 + idx * rowH;
          const active = idx === (l.activeIdx ?? 1);
          if (active) {
            ctx.fillStyle = l.accent || "#8FE3C6";
            ctx.fillRect(-lw / 2 + 8, ry + 3, lw - 16, rowH - 6);
          }
          ctx.fillStyle = active ? "#090d16" : "#e2e8f0";
          ctx.fillText(it, -lw / 2 + 20, ry + rowH / 2);
        });
      } else if ((l.kind === "shape" || l.kind === "sticker") && P4().drawShapeOrSticker) {
        P4().drawShapeOrSticker(ctx, l);
      } else {
        ctx.fillStyle = l.color || "#ffffff";
        ctx.fillRect(-w / 2, -h / 2, w, h);
      }
      ctx.restore();
    }

    if (showSelection && showSafeArea && P4().drawSafeAreaOverlay) P4().drawSafeAreaOverlay(ctx, w, h);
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
      row.className = 'ps-layer-item' + (l.id === activeId ? ' active' : '') + (l.locked ? ' locked' : '');
      row.onclick = () => { activeId = l.id; renderLayers(); renderCanvas(); syncLayerProps(); renderFilterPreviews(); };

      const thumb = document.createElement('canvas');
      thumb.className = 'ps-thumb';
      thumb.width = 48; thumb.height = 48;
      const tctx = thumb.getContext('2d');
      const drawMiniCheck = () => {
        tctx.fillStyle = '#e8ece9'; tctx.fillRect(0, 0, 48, 48);
        tctx.fillStyle = '#cfd6d2';
        for (let y = 0; y < 48; y += 8) for (let x = ((y / 8) % 2) * 8; x < 48; x += 16) tctx.fillRect(x, y, 8, 8);
      };
      if (l.kind === 'photo' && l.dataUrl) {
        drawMiniCheck();
        const im = ensureImg(l.dataUrl, renderLayers);
        if (im && im.naturalWidth > 0) {
          const sc = Math.max(48 / im.naturalWidth, 48 / im.naturalHeight);
          const dw = im.naturalWidth * sc, dh = im.naturalHeight * sc;
          const src = getFilteredPhotoCanvas(l, im, 96);
          tctx.drawImage(src, (48 - dw) / 2, (48 - dh) / 2, dw, dh);
        }
      } else if (l.kind === 'photo' && l.placeholder) {
        tctx.fillStyle = '#1e293b'; tctx.fillRect(0, 0, 48, 48);
        tctx.fillStyle = 'rgba(255,255,255,0.28)';
        tctx.strokeStyle = l.rimColor || '#8FE3C6'; tctx.lineWidth = 2;
        tctx.beginPath(); tctx.arc(24, 16, 7, 0, Math.PI * 2); tctx.fill(); tctx.stroke();
        tctx.beginPath(); tctx.moveTo(10, 44); tctx.quadraticCurveTo(12, 26, 24, 26); tctx.quadraticCurveTo(36, 26, 38, 44); tctx.closePath(); tctx.fill(); tctx.stroke();
      } else if (l.kind === 'gradient') {
        const g = tctx.createLinearGradient(0, 0, 48, 48);
        g.addColorStop(0, l.c1 || '#0f172a');
        g.addColorStop(1, l.c2 || '#1e293b');
        tctx.fillStyle = g; tctx.fillRect(0, 0, 48, 48);
        if (l.tex) {
          tctx.fillStyle = 'rgba(255,255,255,0.22)';
          for (let y = 8; y < 44; y += 12) for (let x = 8; x < 44; x += 12) tctx.fillRect(x, y, 2, 2);
        }
      } else if (l.kind === 'text') {
        tctx.fillStyle = l.box ? (l.boxColor || '#facc15') : '#1e293b';
        tctx.fillRect(0, 0, 48, 48);
        tctx.font = '800 18px Plus Jakarta Sans';
        tctx.textAlign = 'center'; tctx.textBaseline = 'middle';
        const ch = ((l.text || 'T').trim().slice(0, 2) || 'T').toUpperCase();
        if (l.stroke && !l.box) { tctx.lineWidth = 3; tctx.strokeStyle = l.strokeColor || '#111111'; tctx.strokeText(ch, 24, 25); }
        tctx.fillStyle = l.color || '#ffffff';
        tctx.fillText(ch, 24, 25);
      } else if (l.kind === 'list') {
        tctx.fillStyle = '#0f172a'; tctx.fillRect(0, 0, 48, 48);
        [0, 1, 2].forEach(idx => {
          tctx.fillStyle = idx === (l.activeIdx ?? 1) ? (l.accent || '#8FE3C6') : '#cbd5e1';
          tctx.fillRect(8, 10 + idx * 11, 32, 7);
        });
      } else if ((l.kind === 'shape' || l.kind === 'sticker') && P4().drawShapeOrSticker) {
        drawMiniCheck();
        tctx.save();
        tctx.translate(24, 24);
        const sc = 36 / Math.max(l.w || 220, l.h || 220);
        tctx.scale(sc, sc);
        P4().drawShapeOrSticker(tctx, l);
        tctx.restore();
      } else {
        tctx.fillStyle = l.color || '#ffffff';
        tctx.fillRect(0, 0, 48, 48);
        tctx.strokeStyle = 'rgba(0,0,0,0.12)';
        tctx.strokeRect(0.5, 0.5, 47, 47);
      }

      const name = document.createElement('span');
      name.className = 'ps-layer-name';
      name.textContent = l.name;

      const acts = document.createElement('div');
      acts.className = 'ps-layer-actions';
      acts.append(
        makeIconBtn(l.locked ? ICONS.lock : ICONS.unlock, 'Toggle lock', '', e => {
          e.stopPropagation(); snap(); l.locked = !l.locked; renderLayers(); renderCanvas();
        }),
        makeIconBtn(l.visible ? ICONS.eye : ICONS.eyeOff, 'Toggle visibility', '', e => {
          e.stopPropagation(); snap(); l.visible = !l.visible; renderLayers(); renderCanvas();
        }),
        makeIconBtn(ICONS.up, 'Move up', '', e => {
          e.stopPropagation(); if (i === 0 || isBgLayer(l)) return; snap();
          [proj.layers[i - 1], proj.layers[i]] = [proj.layers[i], proj.layers[i - 1]];
          renderLayers(); renderCanvas();
        }, i === 0 || isBgLayer(l)),
        makeIconBtn(ICONS.down, 'Move down', '', e => {
          e.stopPropagation();
          if (i >= proj.layers.length - 1 || isBgLayer(l) || isBgLayer(proj.layers[i + 1])) return;
          snap();
          [proj.layers[i + 1], proj.layers[i]] = [proj.layers[i], proj.layers[i + 1]];
          renderLayers(); renderCanvas();
        }, i >= proj.layers.length - 1 || isBgLayer(l) || isBgLayer(proj.layers[i + 1])),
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
    if (l.kind === 'list') { const ti = document.getElementById('psTextInput'); if (ti) ti.value = (l.items || []).join(' | '); }
    const txEd = document.getElementById('psTextEditor');
    if (txEd) txEd.style.display = isText ? 'flex' : 'none';
    if (isText) {
      document.getElementById('psTextInput').value = l.text || '';
      setRangeVal('psTextSizeRange', l.fontSize || 96);
      setRangeVal('psStrokeWRange', l.strokeWidth || 8);
      setRangeVal('psShadowBBlur', l.shadowBlur || 14);
      document.getElementById('psStrokeToggle').classList.toggle('active', !!l.stroke);
      document.getElementById('psShadowToggle').classList.toggle('active', !!l.shadow);
      document.querySelectorAll('#psFontRow button').forEach(b => b.classList.toggle('active', primaryFont(b.dataset.font) === primaryFont(l.font)));
      document.querySelectorAll('#psTextColorRow .ps-swatch').forEach(b => b.classList.toggle('active', b.dataset.col === l.color));
      document.querySelectorAll('#psStrokeColorRow .ps-swatch').forEach(b => b.classList.toggle('active', b.dataset.col === l.strokeColor));
    }
    syncingUi = false;
    if (typeof syncContextBar === "function") syncContextBar();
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
      if (typeof window._psOpenToolPane === "function") window._psOpenToolPane("tx-edit", true);
      syncLayerProps();
      const inp = document.getElementById("psTextInput");
      if (inp) { inp.focus(); inp.select(); }
    }

    wrap.addEventListener("pointerdown", e => {
      if (!proj) return;
      if (document.activeElement && document.activeElement.id === "psTextInput") document.activeElement.blur();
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
      const curCut = getActive();
      if (cutoutMode !== "off" && curCut && curCut.kind === "photo" && curCut.dataUrl) {
        const im = ensureImg(curCut.dataUrl);
        if (im && im.naturalWidth > 0) {
          const fit = Math.min(proj.w / im.naturalWidth, proj.h / im.naturalHeight);
          const bw = im.naturalWidth * fit, bh = im.naturalHeight * fit;
          const loc = toLayerSpace(curCut, pt.x, pt.y);
          const mx = (loc.x / (curCut.scale || 1) + bw / 2) * (im.naturalWidth / bw);
          const my = (loc.y / (curCut.scale || 1) + bh / 2) * (im.naturalHeight / bh);
          const mc = getMaskCanvas(curCut, im.naturalWidth, im.naturalHeight);
          snap();
          const bRad = cutoutSize * (im.naturalWidth / bw) / (curCut.scale || 1);
          if (P4().paintCutoutStroke) P4().paintCutoutStroke(mc, mx, my, mx, my, bRad, cutoutFeather, cutoutMode);
          curCut.maskRev = (curCut.maskRev || 0) + 1;
          adjCache.delete(curCut.id);
          renderCanvas();
          st = { mode: "cutout", lx: mx, ly: my, bw, bh, nw: im.naturalWidth, nh: im.naturalHeight, moved: true };
          return;
        }
      }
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

        if (typeof window._psClearMainOverride === "function") window._psClearMainOverride();
        if (activeId !== hit.id) {
          activeId = hit.id;
          renderLayers(); renderFilterPreviews();
        } else if (typeof syncContextBar === "function") {
          syncContextBar();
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
        if (typeof syncContextBar === "function") syncContextBar();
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

      if (st.mode === "cutout") {
        const loc = toLayerSpace(l, pt.x, pt.y);
        const mx = (loc.x / (l.scale || 1) + st.bw / 2) * (st.nw / st.bw);
        const my = (loc.y / (l.scale || 1) + st.bh / 2) * (st.nh / st.bh);
        const mc = getMaskCanvas(l, st.nw, st.nh);
        const bRad = cutoutSize * (st.nw / st.bw) / (l.scale || 1);
        if (P4().paintCutoutStroke) P4().paintCutoutStroke(mc, st.lx, st.ly, mx, my, bRad, cutoutFeather, cutoutMode);
        st.lx = mx; st.ly = my;
        l.maskRev = (l.maskRev || 0) + 1;
        adjCache.delete(l.id);
        renderCanvas();
        return;
      }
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
        if (st && st.mode === "cutout") {
          const l = getActive();
          if (l && maskCanvases.has(l.id)) {
            l.maskDataUrl = maskCanvases.get(l.id).toDataURL("image/png");
            renderLayers();
          }
        }
        if (st && st.mode === "move" && !st.moved) {
          const cur = getActive();
          if (cur && cur.kind === "photo" && cur.placeholder && !cur.dataUrl) {
            replaceLayerId = cur.id;
            fileInput.click();
          }
        }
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

  function askUnsaved(msg, onProceed) {
    const m = document.getElementById('psConfirmModal');
    const sub = m && m.querySelector('.ps-modal-sub');
    if (sub) sub.textContent = msg;
    pendingConfirmAction = onProceed;
    if (m) m.classList.add('open');
  }

  function requestCloseStudio() {
    const screen = document.getElementById('psScreen');
    if (!screen || !screen.classList.contains('open')) return;
    if (dirty) {
      askUnsaved('Save this photo project before returning to the Photo tab?', closeStudioToPhotoTab);
    } else {
      closeStudioToPhotoTab();
    }
  }

  function openStudio(newProj) {
    proj = JSON.parse(JSON.stringify(newProj));
    activeId = null;
    undo = []; redo = []; dirty = false;
    replaceLayerId = null;
    cutoutMode = "off"; showBeforeAfter = false; showSafeArea = false;
    adjCache.clear(); maskCanvases.clear();
    viewZoom = 1; viewX = 0; viewY = 0;
    applyStageTransform();
    syncUndoUi();
    document.getElementById('psTitle').textContent = proj.title + ' (' + proj.w + 'x' + proj.h + ')';
    document.getElementById('psScreen').classList.add('open');
    if (!historyPushed) {
      try { history.pushState({ psOpen: true }, ''); historyPushed = true; } catch (_) {}
    }
    if (typeof window._psResetStudioUi === "function") window._psResetStudioUi();
    renderLayers();
    renderCanvas();
    renderFilterPreviews();
  }

  function loadTemplateNow(tpl) {
    const layers = tpl.layers.map((def, idx) => makeLayer(Object.assign({ id: 'pl_t_' + idx + '_' + Date.now() }, def))).reverse();
    openStudio({
      id: 'pp_' + Date.now(),
      title: tpl.name + ' (YT)',
      w: 1280, h: 720, updatedAt: Date.now(),
      layers
    });
    dirty = true;
  }

  function openTemplate(tpl) {
    const sc = document.getElementById('psScreen');
    if (sc && sc.classList.contains('open') && proj && dirty) {
      askUnsaved('Save your current design before replacing it with this template?', () => loadTemplateNow(tpl));
    } else {
      loadTemplateNow(tpl);
    }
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
          <input id="psW" class="ps-num" type="number" inputmode="numeric" min="320" max="4096" value="1280" />
          <label class="k-label" for="psH">H</label>
          <input id="psH" class="ps-num" type="number" inputmode="numeric" min="320" max="4096" value="720" />
        </div>
        <div id="psDimMsg" class="ps-modal-sub" style="display:none;color:var(--danger);font-weight:600"></div>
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
    const exportModal = document.createElement('div');
    exportModal.id = 'psExportModal';
    exportModal.className = 'ps-modal';
    exportModal.innerHTML = `
      <div class="ps-modal-card">
        <div class="ps-modal-title">Export Image</div>
        <div class="ps-modal-sub">Exports all visible layers with active filters and adjustments.</div>
        <div class="ps-row">
          <button type="button" class="k-btn primary" id="psExportPngBtn" style="flex:1">Export PNG</button>
          <button type="button" class="k-btn" id="psExportJpgBtn" style="flex:1">Export JPG</button>
        </div>
        <div class="ps-modal-foot">
          <button type="button" class="k-btn" id="psExportCancelBtn">Close</button>
        </div>
      </div>
    `;

    screen.innerHTML = `
      <div class="ps-bar">
        <button type="button" class="ps-icon-btn" id="psStudioBackBtn" aria-label="Back">${ICONS.back}</button>
        <div class="ps-title" id="psTitle">Photo Studio</div>
        <button type="button" class="ps-icon-btn" id="psUndoBtn" aria-label="Undo" disabled>${ICONS.undo}</button>
        <button type="button" class="ps-icon-btn" id="psRedoBtn" aria-label="Redo" disabled>${ICONS.redo}</button>
        <button type="button" class="ps-icon-btn" id="psHeaderMoreBtn" aria-label="View options">&#8943;</button>
        <button type="button" class="ps-export-btn" id="psExportOpenBtn">Export</button>
        <div class="ps-hdr-menu" id="psHeaderMenu">
          <button type="button" class="ps-menu-item" id="psSaveBtn"><span>Save Project</span></button>
          <button type="button" class="ps-menu-item" id="psBeforeAfterBtn"><span>Before / After</span></button>
          <button type="button" class="ps-menu-item" id="psSafeBtn"><span>Safe Area</span></button>
          <button type="button" class="ps-menu-item" id="psZoomPill">100%</button>
        </div>
      </div>
      <div class="ps-stage-wrap" id="psStageWrap">
        <div id="psStageInner"><canvas id="psCanvas"></canvas></div>
      </div>
      <div class="ps-panel" id="psPanel">
        <div class="ps-sheet-head">
          <div class="ps-drag-handle" id="psPanelHandle" role="separator" aria-label="Resize panel"><span></span></div>
          <div class="ps-sheet-title-row">
            <div class="ps-sheet-title" id="psSheetTitle">Add</div>
            <div class="ps-sheet-actions" id="psSheetActions">
              <button type="button" class="ps-qbtn" id="psQMore" aria-label="Layer actions">&#8943;</button>
              <button type="button" class="ps-qbtn danger" id="psQDel" aria-label="Delete">${ICONS.del}</button>
              <button type="button" class="ps-qbtn" id="psQDone">Done</button>
            </div>
          </div>
        </div>
        <div class="ps-ctx-more" id="psMoreMenu">
          <button type="button" class="ps-qbtn" id="psQDup">${ICONS.dup}<span>Duplicate</span></button>
          <button type="button" class="ps-qbtn" id="psQUp">${ICONS.up}<span>Bring Forward</span></button>
          <button type="button" class="ps-qbtn" id="psQDown">${ICONS.down}<span>Send Backward</span></button>
          <button type="button" class="ps-qbtn" id="psQAlignH">${ICONS.alignH}<span>Center X</span></button>
          <button type="button" class="ps-qbtn" id="psQAlignV">${ICONS.alignV}<span>Center Y</span></button>
          <button type="button" class="ps-qbtn" id="psQLock">${ICONS.lock}<span>Lock</span></button>
        </div>
        <div class="ps-ctx-wrap" id="psCtxWrap">
          <div class="ps-ctx-row ps-ctx-tabs-row">
            <div class="ps-ctx-scroll" id="psCtxTools"></div>
          </div>
        </div>

        <div class="ps-tab-body" id="psTabBody">
          <!-- Main bar panes -->
          <div class="ps-tab-pane" data-pane="templates">
            <div class="ps-tpl-strip" id="psEditorTplStrip"></div>
          </div>

          <div class="ps-tab-pane active" data-pane="add">
            <div class="ps-row">
              <button type="button" class="k-btn primary" id="psImportPhotoBtn">Add Photo</button>
              <button type="button" class="k-btn" id="psAddBaseBtn">Add Solid BG</button>
              <button type="button" class="k-btn" id="psAddGradBtn">Add Gradient BG</button>
            </div>
          </div>

          <div class="ps-tab-pane" data-pane="text">
            <div class="ps-row">
              <button type="button" class="k-btn primary" id="psAddTextBtn">+ Add Text</button>
            </div>
          </div>

          <div class="ps-tab-pane" data-pane="elements">
            <div class="ps-el-tabs" id="psElTabs">
              <button type="button" class="ps-el-tab active" data-el="bg">Background</button>
              <button type="button" class="ps-el-tab" data-el="shapes">Shapes</button>
              <button type="button" class="ps-el-tab" data-el="stickers">Stickers</button>
            </div>
            <div class="ps-el-pane active" data-elpane="bg">
              <div class="ps-row">
                <button type="button" class="k-btn primary" id="psBgColorWheelBtn">BG Wheel</button>
                <button type="button" class="k-btn" id="psBgGrad2WheelBtn">Grad 2nd</button>
              </div>
              <div class="ps-swatches" id="psBgSwatchRow">
                ${SWATCHES.map(c => `<button type="button" class="ps-swatch" data-col="${c}" style="background:${c}"></button>`).join('')}
              </div>
              <div class="ps-tile-grid" id="psTexRow">
                <button type="button" class="ps-tile active" data-tex=""><span>None</span></button>
                <button type="button" class="ps-tile" data-tex="grid"><svg width="24" height="18" viewBox="0 0 24 18" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M8 0v18M16 0v18M0 6h24M0 12h24"/></svg><span>Grid</span></button>
                <button type="button" class="ps-tile" data-tex="dots"><svg width="24" height="18" viewBox="0 0 24 18" fill="currentColor"><circle cx="5" cy="5" r="1.5"/><circle cx="12" cy="5" r="1.5"/><circle cx="19" cy="5" r="1.5"/><circle cx="5" cy="13" r="1.5"/><circle cx="12" cy="13" r="1.5"/><circle cx="19" cy="13" r="1.5"/></svg><span>Dots</span></button>
                <button type="button" class="ps-tile" data-tex="rays"><svg width="24" height="18" viewBox="0 0 24 18" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 9L2 2M12 9L12 1M12 9L22 2M12 9L22 16M12 9L2 16"/></svg><span>Rays</span></button>
                <button type="button" class="ps-tile" data-tex="noise"><svg width="24" height="18" viewBox="0 0 24 18" fill="currentColor"><rect x="3" y="3" width="2" height="2"/><rect x="10" y="6" width="2" height="2"/><rect x="18" y="4" width="2" height="2"/><rect x="6" y="12" width="2" height="2"/><rect x="15" y="13" width="2" height="2"/></svg><span>Noise</span></button>
              </div>
            </div>
            <div class="ps-el-pane" data-elpane="shapes">
              <div class="ps-row">
                <button type="button" class="k-btn" id="psShapeColorWheelBtn">Shape Colour</button>
              </div>
              <div class="ps-tile-grid" id="psShapesRow"></div>
            </div>
            <div class="ps-el-pane" data-elpane="stickers">
              <div class="ps-tile-grid" id="psStickersRow"></div>
            </div>
          </div>

          <div class="ps-tab-pane" data-pane="layers">
            <div class="ps-layers" id="psLayersList"></div>
          </div>

          <!-- Photo contextual panes -->
          <div class="ps-tab-pane" data-pane="ph-replace">
            <div class="ps-row">
              <button type="button" class="k-btn primary" id="psReplacePhotoBtn">Choose New Photo</button>
            </div>
          </div>

          <div class="ps-tab-pane" data-pane="ph-crop">
            <div class="ps-row" id="psCropRatioRow">
              <button type="button" class="k-btn active" data-cr="free">Full</button>
              <button type="button" class="k-btn" data-cr="16:9">16:9</button>
              <button type="button" class="k-btn" data-cr="1:1">1:1</button>
              <button type="button" class="k-btn" data-cr="4:5">4:5</button>
              <button type="button" class="k-btn" data-cr="9:16">9:16</button>
            </div>
            <label class="ps-dial-label" for="psCropZoomRange">Crop Zoom</label>
            <input id="psCropZoomRange" type="range" min="100" max="250" value="100" />
          </div>

          <div class="ps-tab-pane" data-pane="ph-cutout">
            <div class="ps-row">
              <button type="button" class="k-btn" id="psCutEraseBtn">Erase</button>
              <button type="button" class="k-btn" id="psCutRestoreBtn">Restore</button>
              <button type="button" class="k-btn" id="psCutDoneBtn">Move Mode</button>
              <button type="button" class="k-btn danger" id="psCutResetBtn">Reset</button>
            </div>
            <label class="ps-dial-label" for="psCutSizeRange">Brush Size</label>
            <input id="psCutSizeRange" type="range" min="8" max="120" value="34" />
            <label class="ps-dial-label" for="psCutFeatherRange">Feather</label>
            <input id="psCutFeatherRange" type="range" min="0" max="90" value="30" />
          </div>

          <div class="ps-tab-pane" data-pane="ph-filters">
            <label class="ps-dial-label" for="psFilterStrRange">Strength</label>
            <input id="psFilterStrRange" type="range" min="0" max="100" value="100" />
            <div class="ps-filter-strip" id="psFilterStrip">
              ${FILTERS.map(f => `<button type="button" class="ps-filter-card" data-filter="${f.id}"><canvas width="58" height="42"></canvas><span>${f.label}</span></button>`).join('')}
            </div>
          </div>

          <div class="ps-tab-pane" data-pane="ph-adjust">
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
            <label class="ps-dial-label" for="psTempRange">Temp</label>
            <input id="psTempRange" type="range" min="-100" max="100" value="0" />
            <label class="ps-dial-label" for="psHiRange">Highlights</label>
            <input id="psHiRange" type="range" min="-100" max="100" value="0" />
            <label class="ps-dial-label" for="psShRange">Shadows</label>
            <input id="psShRange" type="range" min="-100" max="100" value="0" />
            <label class="ps-dial-label" for="psSharpRange">Sharpen</label>
            <input id="psSharpRange" type="range" min="0" max="100" value="0" />
            <label class="ps-dial-label" for="psVigRange">Vignette</label>
            <input id="psVigRange" type="range" min="0" max="100" value="0" />
            <label class="ps-dial-label" for="psGrainRange">Grain</label>
            <input id="psGrainRange" type="range" min="0" max="100" value="0" />
          </div>

          <div class="ps-tab-pane" data-pane="ph-effects">
            <div class="ps-row" id="psBlendRow">
              ${BLENDS.map(b => `<button type="button" class="k-btn" data-blend="${b.id}">${b.label}</button>`).join('')}
            </div>
            <div class="ps-row">
              <button type="button" class="k-btn" id="psSubOutToggle">Outline</button>
              <button type="button" class="k-btn" id="psSubOutColBtn">Out Colour</button>
              <button type="button" class="k-btn" id="psSubGlowToggle">Glow</button>
              <button type="button" class="k-btn" id="psSubGlowColBtn">Glow Colour</button>
              <button type="button" class="k-btn" id="psSubShadToggle">Shadow</button>
            </div>
            <label class="ps-dial-label" for="psSubOutWRange">Outline Width</label>
            <input id="psSubOutWRange" type="range" min="2" max="28" value="10" />
            <label class="ps-dial-label" for="psSubGlowRange">Glow / Shadow</label>
            <input id="psSubGlowRange" type="range" min="4" max="48" value="20" />
            <div class="ps-row">
              <button type="button" class="k-btn" id="psResetAdjBtn">Reset Filters &amp; Adjust</button>
            </div>
          </div>

          <!-- Text contextual panes -->
          <div class="ps-tab-pane" data-pane="tx-edit">
            <div class="ps-tx-input-row">
              <input id="psTextInput" class="ps-text-input" type="text" placeholder="Enter text..." />
              <button type="button" class="k-btn primary" id="psTextDoneBtn">Done</button>
            </div>
            <div class="ps-row">
              <button type="button" class="k-btn" id="psAddTextBtn2">+ New Text Layer</button>
            </div>
          </div>

          <div class="ps-tab-pane" data-pane="tx-font">
            <div class="ps-font-grid" id="psFontRow"></div>
          </div>

          <div class="ps-tab-pane" data-pane="tx-size">
            <div class="ps-dial-slot">
              <label class="ps-dial-label" for="psTextSizeRange">Size</label>
              <input id="psTextSizeRange" type="range" min="24" max="240" value="96" />
            </div>
          </div>

          <div class="ps-tab-pane" data-pane="tx-colour">
            <div class="ps-swatches" id="psTextColorRow">
              <button type="button" class="k-btn primary" id="psTextWheelBtn">Wheel</button>
              <button type="button" class="k-btn" id="psGradTextToggle">Gradient</button>
              <button type="button" class="k-btn" id="psGradTextCol2Btn">Grad 2nd</button>
              ${SWATCHES.map(c => `<button type="button" class="ps-swatch" data-col="${c}" style="background:${c}"></button>`).join('')}
            </div>
          </div>

          <div class="ps-tab-pane" data-pane="tx-stroke">
            <div class="ps-row">
              <button type="button" class="k-btn" id="psStrokeToggle">Stroke</button>
              <button type="button" class="k-btn" id="psStrokeWheelBtn">Stroke Colour</button>
            </div>
            <label class="ps-dial-label" for="psStrokeWRange">Stroke Width</label>
            <input id="psStrokeWRange" type="range" min="1" max="28" value="8" />
            <div class="ps-swatches" id="psStrokeColorRow">
              ${SWATCHES.map(c => `<button type="button" class="ps-swatch" data-col="${c}" style="background:${c}"></button>`).join('')}
            </div>
          </div>

          <div class="ps-tab-pane" data-pane="tx-shadow">
            <div class="ps-row">
              <button type="button" class="k-btn" id="psShadowToggle">Shadow</button>
              <button type="button" class="k-btn" id="psShadowWheelBtn">Shadow Colour</button>
            </div>
            <label class="ps-dial-label" for="psShadowBBlur">Shadow Blur</label>
            <input id="psShadowBBlur" type="range" min="0" max="40" value="14" />
          </div>

          <div class="ps-tab-pane" data-pane="tx-style">
            <label class="ps-dial-label" for="psTextCurveRange">Curve</label>
            <input id="psTextCurveRange" type="range" min="-100" max="100" value="0" />
            <div class="ps-row">
              <button type="button" class="k-btn" id="psTxBoxToggle">Highlight Box</button>
              <button type="button" class="k-btn" id="psTxBoxColBtn">Box Colour</button>
            </div>
          </div>
        </div>

        <div class="ps-toolbar" id="psToolbar"></div>
      </div>
    `;

    document.body.append(fileInput, modal, confirmModal, exportModal, screen);
    bindStageGestures(document.getElementById('psStageWrap'), document.getElementById('psCanvas'));

    /* Real-preview categorized Template Browser */
    function renderTemplatePreview(cv, tpl) {
      const prevProj = proj;
      proj = { w: 1280, h: 720, layers: tpl.layers.map((d, idx) => makeLayer(Object.assign({ id: "tp_" + idx }, d))).reverse() };
      const ctx = cv.getContext("2d");
      ctx.save();
      ctx.scale(cv.width / 1280, cv.height / 720);
      drawLayersToCtx(ctx, 1280, 720, false, false);
      ctx.restore();
      proj = prevProj;
    }

    function mountTemplateBrowser(stripEl) {
      if (!stripEl || !stripEl.parentNode) return;
      let activeCat = "All";
      const catRow = document.createElement("div");
      catRow.className = "ps-cat-row";
      stripEl.parentNode.insertBefore(catRow, stripEl);

      function drawCards() {
        stripEl.innerHTML = "";
        const list = activeCat === "All" ? YT_TEMPLATES : YT_TEMPLATES.filter(t => t.cat === activeCat);
        list.forEach(tpl => {
          const card = document.createElement("button");
          card.type = "button";
          card.className = "ps-tpl-card";
          const cv = document.createElement("canvas");
          cv.className = "ps-tpl-prev";
          cv.width = 240; cv.height = 135;
          const nm = document.createElement("div");
          nm.className = "ps-tpl-name";
          nm.textContent = tpl.name;
          const ct = document.createElement("div");
          ct.className = "ps-tpl-cat";
          ct.textContent = tpl.cat;
          card.append(cv, nm, ct);
          card.onclick = () => openTemplate(tpl);
          stripEl.appendChild(card);
          renderTemplatePreview(cv, tpl);
        });
      }

      TPL_CATS.forEach(cat => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "k-btn" + (cat === "All" ? " active" : "");
        b.textContent = cat;
        b.onclick = () => {
          activeCat = cat;
          catRow.querySelectorAll("button").forEach(x => x.classList.toggle("active", x === b));
          drawCards();
        };
        catRow.appendChild(b);
      });
      drawCards();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawCards);
    }

    mountTemplateBrowser(document.getElementById('psEditorTplStrip'));

    /* Fixed bottom bar + contextual layer tools panel above it */
    const MAIN_BAR = [
      { id: 'templates', label: 'Templates', icon: ICONS.tpl },
      { id: 'add',       label: 'Add',       icon: ICONS.add },
      { id: 'text',      label: 'Text',      icon: ICONS.text },
      { id: 'elements',  label: 'Elements',  icon: ICONS.elem },
      { id: 'layers',    label: 'Layers',    icon: ICONS.layers }
    ];
    const CTX_BARS = {
      photo: [
        { id: 'ph-replace', label: 'Replace' },
        { id: 'ph-crop',    label: 'Crop' },
        { id: 'ph-cutout',  label: 'Cutout' },
        { id: 'ph-filters', label: 'Filters' },
        { id: 'ph-adjust',  label: 'Adjust' },
        { id: 'ph-effects', label: 'Effects' }
      ],
      text: [
        { id: 'tx-edit',   label: 'Edit' },
        { id: 'tx-font',   label: 'Font' },
        { id: 'tx-colour', label: 'Colour' },
        { id: 'tx-stroke', label: 'Stroke' },
        { id: 'tx-shadow', label: 'Shadow' },
        { id: 'tx-size',   label: 'Size' }
      ],
      shape: [
        { id: 'elements',  label: 'Colour' },
        { id: 'ph-adjust', label: 'Adjust' }
      ],
      bg: [
        { id: 'elements',  label: 'Background' },
        { id: 'ph-adjust', label: 'Adjust' }
      ]
    };

    const mainBarEl = document.getElementById('psToolbar');
    mainBarEl.innerHTML = MAIN_BAR.map(it => `<button type="button" class="ps-tool-btn" data-tab="${it.id}">${it.icon}<span>${it.label}</span></button>`).join('');
    mainBarEl.querySelectorAll('.ps-tool-btn').forEach(btn => {
      btn.onclick = () => openToolPane(btn.dataset.tab, true);
    });

    document.getElementById('psElTabs').querySelectorAll('.ps-el-tab').forEach(btn => {
      btn.onclick = () => {
        const k = btn.dataset.el;
        document.querySelectorAll('#psElTabs .ps-el-tab').forEach(x => x.classList.toggle('active', x === btn));
        document.querySelectorAll('.ps-el-pane').forEach(p => p.classList.toggle('active', p.dataset.elpane === k));
      };
    });

    const MAIN_HIDE_CTX = new Set(['templates', 'add', 'elements', 'layers']);
    let currentBarMode = '', activeToolTab = 'add', mainPanelOverride = false;
    function updatePanelModes() {
      const l = getActive();
      const wrap = document.getElementById('psCtxWrap');
      const panel = screen.querySelector('.ps-panel');
      const showCtx = !!l && !mainPanelOverride;
      if (wrap) wrap.classList.toggle('open', showCtx);
      const actEl = document.getElementById('psSheetActions');
      if (actEl) actEl.classList.toggle('open', showCtx);
      const stEl = document.getElementById('psSheetTitle');
      if (stEl) {
        const tabMeta = MAIN_BAR.find(m => m.id === activeToolTab);
        stEl.textContent = showCtx && l ? (l.name || 'Layer') : (tabMeta ? tabMeta.label : 'Photo Studio');
      }
      if (!showCtx) { const mm = document.getElementById('psMoreMenu'); const mb = document.getElementById('psQMore'); if (mm) mm.classList.remove('open'); if (mb) mb.classList.remove('active'); }
      if (panel) panel.classList.toggle('ps-layers-open', activeToolTab === 'layers');
      const isTxOpen = showCtx && !!l && l.kind === 'text' && activeToolTab.startsWith('tx-');
      screen.classList.toggle('ps-text-tools-open', isTxOpen);
    }
    function openToolPane(tabId, fromMain) {
      const l = getActive();
      if (tabId.startsWith('tx-') && (!l || (l.kind !== 'text' && l.kind !== 'list'))) tabId = 'add';
      if (fromMain && MAIN_HIDE_CTX.has(tabId)) mainPanelOverride = true;
      else if (!fromMain) mainPanelOverride = false;
      activeToolTab = tabId;
      mainBarEl.querySelectorAll('.ps-tool-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tabId));
      document.querySelectorAll('#psCtxTools .ps-qbtn').forEach(b => b.classList.toggle('active', b.dataset.tab === tabId));
      screen.querySelectorAll('.ps-tab-pane').forEach(p => p.classList.toggle('active', p.dataset.pane === tabId));
      updatePanelModes();
      if (tabId === 'tx-size' && l && l.kind === 'text') {
        syncingUi = true; setRangeVal('psTextSizeRange', l.fontSize || 96); syncingUi = false;
      }
      if (tabId === 'ph-filters') renderFilterPreviews();
      if (tabId === 'layers') renderLayers();
    }
    window._psOpenToolPane = tabId => openToolPane(tabId, false);
    window._psClearMainOverride = () => { mainPanelOverride = false; };
    const hdrMoreBtn = document.getElementById('psHeaderMoreBtn');
    const hdrMenu = document.getElementById('psHeaderMenu');
    const closeHdrMenu = () => { if (hdrMenu) hdrMenu.classList.remove('open'); if (hdrMoreBtn) hdrMoreBtn.classList.remove('active'); };
    if (hdrMoreBtn && hdrMenu) {
      hdrMoreBtn.onclick = e => {
        e.stopPropagation();
        const open = hdrMenu.classList.toggle('open');
        hdrMoreBtn.classList.toggle('active', open);
      };
      hdrMenu.addEventListener('click', () => setTimeout(closeHdrMenu, 60));
      screen.addEventListener('pointerdown', e => {
        if (!hdrMenu.contains(e.target) && e.target !== hdrMoreBtn) closeHdrMenu();
      });
    }

    const panelEl = document.getElementById('psPanel');
    const handleEl = document.getElementById('psPanelHandle');
    const SNAPS = [0.30, 0.45, 0.65];
    const applySnap = frac => {
      if (!panelEl) return;
      const scH = screen.getBoundingClientRect().height || window.innerHeight;
      const px = Math.round(scH * frac);
      panelEl.style.height = px + 'px';
      panelEl.style.maxHeight = Math.round(scH * 0.68) + 'px';
    };
    if (panelEl && handleEl) {
      let drag = null;
      handleEl.addEventListener('pointerdown', e => {
        e.preventDefault();
        handleEl.setPointerCapture(e.pointerId);
        drag = { y0: e.clientY, h0: panelEl.getBoundingClientRect().height, moved: false };
        panelEl.classList.add('ps-resizing');
      });
      handleEl.addEventListener('pointermove', e => {
        if (!drag) return;
        const dy = drag.y0 - e.clientY;
        if (Math.abs(dy) > 4) drag.moved = true;
        const scH = screen.getBoundingClientRect().height || window.innerHeight;
        const minH = Math.round(scH * 0.26), maxH = Math.round(scH * 0.68);
        const nextH = Math.max(minH, Math.min(maxH, Math.round(drag.h0 + dy)));
        panelEl.style.height = nextH + 'px';
        panelEl.style.maxHeight = maxH + 'px';
      });
      const endDrag = () => {
        if (!drag) return;
        const wasMoved = drag.moved;
        drag = null;
        panelEl.classList.remove('ps-resizing');
        const scH = screen.getBoundingClientRect().height || window.innerHeight;
        const curFrac = panelEl.getBoundingClientRect().height / scH;
        if (!wasMoved) {
          const next = SNAPS.find(f => f > curFrac + 0.05) || SNAPS[0];
          applySnap(next);
        } else {
          let best = SNAPS[0], bestD = Infinity;
          SNAPS.forEach(f => { const d = Math.abs(f - curFrac); if (d < bestD) { bestD = d; best = f; } });
          applySnap(best);
        }
      };
      handleEl.addEventListener('pointerup', endDrag);
      handleEl.addEventListener('pointercancel', endDrag);
    }

    window._psResetStudioUi = () => {
      if (panelEl) { panelEl.style.height = ''; panelEl.style.maxHeight = ''; }
      currentBarMode = '';
      mainPanelOverride = false;
      ['psBeforeAfterBtn', 'psSafeBtn', 'psCutEraseBtn', 'psCutRestoreBtn', 'psCutDoneBtn'].forEach(id => {
        const el = document.getElementById(id); if (el) el.classList.remove('active');
      });
      openToolPane('add', true);
      syncContextBar();
    };

    syncContextBar = function () {
      const l = getActive();
      const wrap = document.getElementById('psCtxWrap');
      const toolsEl = document.getElementById('psCtxTools');
      if (!wrap || !toolsEl) return;
      const mode = !l ? 'main'
        : l.kind === 'photo' ? 'photo'
        : (l.kind === 'text' || l.kind === 'list') ? 'text'
        : (l.kind === 'shape' || l.kind === 'sticker') ? 'shape'
        : 'bg';
      if (l) {
        const lk = document.getElementById('psQLock');
        if (lk) {
          lk.classList.toggle('active', !!l.locked);
          lk.innerHTML = (l.locked ? ICONS.lock : ICONS.unlock) + '<span>' + (l.locked ? 'Locked' : 'Lock') + '</span>';
        }
        const i = proj ? proj.layers.indexOf(l) : -1;
        const upBtn = document.getElementById('psQUp');
        const dnBtn = document.getElementById('psQDown');
        if (upBtn) upBtn.disabled = isBgLayer(l) || i <= 0;
        if (dnBtn) dnBtn.disabled = isBgLayer(l) || i < 0 || i >= proj.layers.length - 1 || isBgLayer(proj.layers[i + 1]);
      }
      if (mode !== currentBarMode) {
        currentBarMode = mode;
        if (mode === 'main') {
          toolsEl.innerHTML = '';
          mainPanelOverride = false;
          if (!MAIN_BAR.some(m => m.id === activeToolTab)) openToolPane('add', true);
        } else {
          const items = CTX_BARS[mode] || [];
          toolsEl.innerHTML = items.map(it => `<button type="button" class="ps-qbtn" data-tab="${it.id}">${it.label}</button>`).join('');
          toolsEl.querySelectorAll('.ps-qbtn').forEach(btn => {
            btn.onclick = () => {
              if (btn.dataset.tab === 'ph-replace') {
                const cur = getActive();
                if (cur && cur.kind === 'photo') { replaceLayerId = cur.id; fileInput.click(); }
              }
              if (mode === 'shape' && btn.dataset.tab === 'elements') {
                const shTab = document.querySelector('#psElTabs .ps-el-tab[data-el="shapes"]');
                if (shTab) shTab.click();
              } else if (mode === 'bg' && btn.dataset.tab === 'elements') {
                const bgTab = document.querySelector('#psElTabs .ps-el-tab[data-el="bg"]');
                if (bgTab) bgTab.click();
              }
              openToolPane(btn.dataset.tab, false);
            };
          });
          if (!mainPanelOverride) {
            const defTab = mode === 'photo' ? 'ph-filters' : mode === 'text' ? 'tx-edit' : 'elements';
            openToolPane(defTab, false);
          }
        }
      } else if (mode !== 'main' && !mainPanelOverride) {
        const valid = (CTX_BARS[mode] || []).map(x => x.id);
        if (!valid.includes(activeToolTab)) {
          const defTab = mode === 'photo' ? 'ph-filters' : mode === 'text' ? 'tx-edit' : 'elements';
          openToolPane(defTab, false);
        }
      }
      const g2 = document.getElementById('psBgGrad2WheelBtn');
      const curBg = proj && proj.layers.find(isBgLayer);
      if (g2) g2.style.display = (curBg && curBg.kind === 'gradient') ? '' : 'none';
      updatePanelModes();
    };
    openToolPane('add', true);
    syncContextBar();
    /* Shared quick-action strip (All layers: duplicate, delete, order, align, lock) */
    const closeMore = () => {
      const m = document.getElementById('psMoreMenu');
      const b = document.getElementById('psQMore');
      if (m) m.classList.remove('open');
      if (b) b.classList.remove('active');
    };
    document.getElementById('psQMore').onclick = e => {
      const m = document.getElementById('psMoreMenu');
      if (!m) return;
      const open = m.classList.toggle('open');
      e.currentTarget.classList.toggle('active', open);
    };
    document.getElementById('psQDone').onclick = () => { closeMore(); activeId = null; renderLayers(); renderCanvas(); syncContextBar(); };
    document.getElementById('psQDup').onclick = () => {
      const l = getActive(); if (!l) return;
      const idx = proj.layers.indexOf(l);
      snap();
      const pfx = l.kind === 'photo' ? 'Photo' : l.kind === 'text' ? 'Text' : 'Base';
      const copy = JSON.parse(JSON.stringify(l));
      copy.id = 'pl_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      copy.name = nextLayerName(pfx);
      copy.x = (copy.x || 0) + 24; copy.y = (copy.y || 0) + 24;
      proj.layers.splice(idx, 0, copy);
      activeId = copy.id;
      renderLayers(); renderCanvas(); syncLayerProps();
    };
    document.getElementById('psQUp').onclick = () => {
      const l = getActive(); if (!l || isBgLayer(l)) return;
      const i = proj.layers.indexOf(l);
      if (i <= 0) return;
      snap();
      [proj.layers[i - 1], proj.layers[i]] = [proj.layers[i], proj.layers[i - 1]];
      renderLayers(); renderCanvas(); syncContextBar();
    };
    document.getElementById('psQDown').onclick = () => {
      const l = getActive(); if (!l || isBgLayer(l)) return;
      const i = proj.layers.indexOf(l);
      if (i < 0 || i >= proj.layers.length - 1 || isBgLayer(proj.layers[i + 1])) return;
      snap();
      [proj.layers[i + 1], proj.layers[i]] = [proj.layers[i], proj.layers[i + 1]];
      renderLayers(); renderCanvas(); syncContextBar();
    };
    document.getElementById('psQAlignH').onclick = () => {
      const l = getActive(); if (!l) return;
      snap(); l.x = 0; renderCanvas();
    };
    document.getElementById('psQAlignV').onclick = () => {
      const l = getActive(); if (!l) return;
      snap(); l.y = 0; renderCanvas();
    };
    document.getElementById('psQLock').onclick = () => {
      const l = getActive(); if (!l) return;
      snap(); l.locked = !l.locked; renderLayers(); renderCanvas(); syncContextBar();
    };
    document.getElementById('psQDel').onclick = () => {
      const l = getActive(); if (!l || proj.layers.length <= 1) return;
      const i = proj.layers.indexOf(l);
      snap();
      proj.layers.splice(i, 1);
      activeId = null;
      renderLayers(); renderCanvas(); syncContextBar();
    };

    /* Colour Wheel helper (js/49-color-wheel.js) */
    function openWheel(title, curHex, onPick) {
      if (window.kfColorPicker && typeof window.kfColorPicker.open === 'function') {
        window.kfColorPicker.open({
          value: curHex || '#ffffff',
          title,
          onInput: hex => { onPick(hex, false); },
          onChange: hex => { onPick(hex, true); }
        });
      }
    }

    document.getElementById('psTextWheelBtn').onclick = () => {
      const l = getActive(); if (!l || l.kind !== 'text') return;
      openWheel('Text Colour', l.color, (hex, done) => { if (done) snap(); l.color = hex; dirty = true; renderCanvas(); if (done) syncLayerProps(); });
    };
    document.getElementById('psStrokeWheelBtn').onclick = () => {
      const l = getActive(); if (!l || l.kind !== 'text') return;
      openWheel('Stroke Colour', l.strokeColor, (hex, done) => { if (done) snap(); l.stroke = true; l.strokeColor = hex; dirty = true; renderCanvas(); if (done) syncLayerProps(); });
    };
    document.getElementById('psShadowWheelBtn').onclick = () => {
      const l = getActive(); if (!l || l.kind !== 'text') return;
      openWheel('Shadow Colour', l.shadowColor, (hex, done) => { if (done) snap(); l.shadow = true; l.shadowColor = hex; dirty = true; renderCanvas(); if (done) syncLayerProps(); });
    };
    document.getElementById('psBgColorWheelBtn').onclick = () => {
      const bg = (getActive() && (getActive().kind === 'base' || getActive().kind === 'gradient')) ? getActive() : proj.layers.find(x => x.kind === 'base' || x.kind === 'gradient');
      if (!bg) return;
      openWheel('Background Colour', bg.kind === 'gradient' ? bg.c1 : bg.color, (hex, done) => {
        if (done) snap();
        if (bg.kind === 'gradient') bg.c1 = hex; else bg.color = hex;
        dirty = true; renderCanvas(); if (done) renderLayers();
      });
    };
    document.getElementById('psBgGrad2WheelBtn').onclick = () => {
      const bg = (getActive() && getActive().kind === 'gradient') ? getActive() : proj.layers.find(x => x.kind === 'gradient');
      if (!bg) { if (typeof showToast === 'function') showToast('Add a Gradient BG first'); return; }
      openWheel('Gradient 2nd Colour', bg.c2, (hex, done) => {
        if (done) snap();
        bg.c2 = hex; dirty = true; renderCanvas(); if (done) renderLayers();
      });
    };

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
      pendingConfirmAction = null;
      if (!historyPushed) { try { history.pushState({ psOpen: true }, ''); historyPushed = true; } catch (_) {} }
    };
    document.getElementById('psConfirmDiscard').onclick = () => {
      confirmModal.classList.remove('open');
      const fn = pendingConfirmAction || closeStudioToPhotoTab;
      pendingConfirmAction = null;
      fn();
    };
    document.getElementById('psConfirmSave').onclick = () => {
      confirmModal.classList.remove('open');
      saveCurrent();
      const fn = pendingConfirmAction || closeStudioToPhotoTab;
      pendingConfirmAction = null;
      fn();
    };
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && proj && dirty) saveCurrent(true);
    });

    /* Top bar Export modal */
    document.getElementById('psExportOpenBtn').onclick = () => exportModal.classList.add('open');
    document.getElementById('psExportCancelBtn').onclick = () => exportModal.classList.remove('open');
    document.getElementById('psExportPngBtn').onclick = () => { exportModal.classList.remove('open'); exportImage('image/png', 'png'); };
    document.getElementById('psExportJpgBtn').onclick = () => { exportModal.classList.remove('open'); exportImage('image/jpeg', 'jpg'); };

    document.getElementById('psZoomPill').onclick = () => { viewZoom = 1; viewX = 0; viewY = 0; applyStageTransform(); };
    document.getElementById('psUndoBtn').onclick = doUndo;
    document.getElementById('psRedoBtn').onclick = doRedo;
    document.getElementById('psSaveBtn').onclick = saveCurrent;
    document.getElementById('psImportPhotoBtn').onclick = () => { replaceLayerId = null; fileInput.click(); };
    document.getElementById('psReplacePhotoBtn').onclick = () => {
      const l = getActive();
      if (l && l.kind === 'photo') { replaceLayerId = l.id; fileInput.click(); }
    };
    function setBackgroundLayer(newBg) {
      snap();
      proj.layers = proj.layers.filter(x => !isBgLayer(x));
      proj.layers.push(newBg);
      activeId = newBg.id;
      mainPanelOverride = false;
      renderLayers(); renderCanvas(); syncContextBar();
      const bgTab = document.querySelector('#psElTabs .ps-el-tab[data-el="bg"]');
      if (bgTab) bgTab.click();
      openToolPane('elements', false);
    }
    document.getElementById('psAddBaseBtn').onclick = () => {
      const prev = proj && proj.layers.find(isBgLayer);
      const nextCol = (prev && prev.kind === 'base' && (prev.color || '').toLowerCase() === '#ffffff') ? '#1e293b' : '#0f172a';
      setBackgroundLayer(makeLayer({ name: 'Background', kind: 'base', color: nextCol }));
    };
    document.getElementById('psAddGradBtn').onclick = () => {
      setBackgroundLayer(makeLayer({ name: 'Gradient BG', kind: 'gradient', c1: '#0f172a', c2: '#38bdf8' }));
    };
    document.getElementById('psBgSwatchRow').querySelectorAll('.ps-swatch').forEach(b => {
      b.onclick = () => {
        const bg = proj && proj.layers.find(isBgLayer);
        if (!bg) return;
        snap();
        if (bg.kind === 'gradient') bg.c1 = b.dataset.col; else bg.color = b.dataset.col;
        dirty = true; renderCanvas(); renderLayers();
      };
    });
    document.getElementById('psResetAdjBtn').onclick = () => {
      const l = getAdjustTarget(); if (!l) return;
      snap(); l.adj = defaultAdj(); l.blend = 'source-over'; l.opacity = 1;
      adjCache.delete(l.id);
      renderCanvas(); renderLayers(); syncLayerProps();
    };

    const addTextLayer = () => {
      snap();
      const pos = findFreeSpot(480, 140);
      const l = makeLayer({
        name: nextLayerName('Text'), kind: 'text', text: 'YOUR TITLE', x: pos.x, y: pos.y,
        fontSize: 108, font: 'Plus Jakarta Sans', color: '#ffffff',
        stroke: true, strokeColor: '#111111', strokeWidth: 10,
        shadow: true, shadowColor: '#000000', shadowBlur: 14
      });
      proj.layers.unshift(l);
      activeId = l.id;
      mainPanelOverride = false;
      renderLayers(); renderCanvas(); syncLayerProps();
    };
    document.getElementById('psAddTextBtn').onclick = addTextLayer;
    document.getElementById('psAddTextBtn2').onclick = addTextLayer;

    const txInpEl = document.getElementById('psTextInput');
    txInpEl.addEventListener('focus', () => { closeMore(); screen.classList.add('ps-typing'); });
    txInpEl.addEventListener('blur', () => { screen.classList.remove('ps-typing'); });
    txInpEl.addEventListener('keydown', e => { if (e.key === 'Enter') txInpEl.blur(); });
    document.getElementById('psTextDoneBtn').onclick = () => txInpEl.blur();
    txInpEl.oninput = e => {
      const l = getActive(); if (!l) return;
      if (l.kind === 'text') { l.text = e.target.value; dirty = true; renderCanvas(); }
      else if (l.kind === 'list') { l.items = e.target.value.split('|').map(x => x.trim()).filter(Boolean); dirty = true; renderCanvas(); }
    };
    const frowEl = document.getElementById('psFontRow');
    const allFonts = FONTS.concat(P4().EXTRA_FONTS || []);
    allFonts.forEach(f => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ps-font-tile'; b.dataset.font = f.id;
      b.innerHTML = `<span class="ps-font-aa" style="font-family:${f.id}">Aa</span><span class="ps-font-nm">${f.label}</span>`;
      b.onclick = () => {
        const l = getActive(); if (!l || l.kind !== 'text') return;
        snap(); l.font = f.id; syncLayerProps(); renderCanvas();
      };
      frowEl.appendChild(b);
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

    /* Phase 4 wiring: extra fonts, LUTs, shapes, stickers, cutout, crop, subject FX, curved/grad text, B/A, Safe */

    if (P4().LUT_FILTERS) {
      const fstrip = document.getElementById("psFilterStrip");
      P4().LUT_FILTERS.forEach(f => {
        FILTERS.push(f);
        const card = document.createElement("button");
        card.type = "button"; card.className = "ps-filter-card"; card.dataset.filter = f.id;
        card.innerHTML = `<canvas width="58" height="42"></canvas><span>${f.label}</span>`;
        card.onclick = () => { const l = getAdjustTarget(); if (!l) return; snap(); (l.adj || (l.adj = defaultAdj())).filter = f.id; renderCanvas(); renderLayers(); syncLayerProps(); };
        fstrip.appendChild(card);
      });
    }
    const SHAPE_SVGS = {
      rect: "<svg width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"currentColor\"><rect x=\"4\" y=\"4\" width=\"16\" height=\"16\" rx=\"2\"/></svg>",
      circle: "<svg width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"currentColor\"><circle cx=\"12\" cy=\"12\" r=\"8\"/></svg>",
      pill: "<svg width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"currentColor\"><rect x=\"3\" y=\"7\" width=\"18\" height=\"10\" rx=\"5\"/></svg>",
      star: "<svg width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"currentColor\"><polygon points=\"12 2 15 9 22 9.5 16.5 14 18.2 21 12 17.3 5.8 21 7.5 14 2 9.5 9 9 12 2\"/></svg>",
      tri: "<svg width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"currentColor\"><polygon points=\"12 4 21 20 3 20\"/></svg>",
      arrow: "<svg width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"currentColor\"><polygon points=\"3 9 13 9 13 5 21 12 13 19 13 15 3 15\"/></svg>"
    };
    if (P4().SHAPES) {
      const srow = document.getElementById("psShapesRow");
      P4().SHAPES.forEach(sh => {
        const b = document.createElement("button");
        b.type = "button"; b.className = "ps-tile";
        b.innerHTML = (SHAPE_SVGS[sh.id] || "") + `<span>${sh.label}</span>`;
        b.onclick = () => {
          snap();
          const sw = sh.id === "pill" ? 300 : 220, shh = sh.id === "pill" ? 110 : 220;
          const pos = findFreeSpot(sw, shh);
          const l = makeLayer({ name: nextLayerName(sh.label), kind: "shape", shape: sh.id, x: pos.x, y: pos.y, w: sw, h: shh, color: "#8FE3C6" });
          proj.layers.unshift(l); activeId = l.id; renderLayers(); renderCanvas(); syncLayerProps();
        };
        srow.appendChild(b);
      });
    }
    if (P4().STICKERS) {
      const strow = document.getElementById("psStickersRow");
      P4().STICKERS.forEach(st => {
        const b = document.createElement("button");
        b.type = "button"; b.className = "ps-tile";
        b.innerHTML = `<span class="ps-st-pill" style="background:${st.bg};color:${st.fg}">${st.id}</span><span>${st.id}</span>`;
        b.onclick = () => {
          snap();
          const pos = findFreeSpot(220, 100);
          const l = makeLayer({ name: "Sticker " + st.id, kind: "sticker", text: st.id, x: pos.x, y: pos.y, w: 220, h: 100, color: st.bg, fg: st.fg });
          proj.layers.unshift(l); activeId = l.id; renderLayers(); renderCanvas(); syncLayerProps();
        };
        strow.appendChild(b);
      });
    }
    document.getElementById("psShapeColorWheelBtn").onclick = () => {
      const l = getActive(); if (!l || (l.kind !== "shape" && l.kind !== "sticker")) return;
      openWheel("Shape Colour", l.color, (hex, done) => { if (done) snap(); l.color = hex; dirty = true; renderCanvas(); if (done) renderLayers(); });
    };
    document.getElementById("psTexRow").querySelectorAll("button").forEach(b => {
      b.onclick = () => {
        const bg = proj && proj.layers.find(x => x.kind === "gradient" || x.kind === "base");
        if (!bg) return;
        snap();
        if (bg.kind === "base") { bg.kind = "gradient"; bg.c1 = bg.color || "#0f172a"; bg.c2 = "#1e293b"; }
        bg.tex = b.dataset.tex;
        renderCanvas();
      };
    });

    // Top bar B/A & Safe-area toggles
    document.getElementById("psBeforeAfterBtn").onclick = e => {
      showBeforeAfter = !showBeforeAfter;
      e.currentTarget.classList.toggle("active", showBeforeAfter);
      renderCanvas();
    };
    document.getElementById("psSafeBtn").onclick = e => {
      showSafeArea = !showSafeArea;
      e.currentTarget.classList.toggle("active", showSafeArea);
      renderCanvas();
    };

    // Cutout mode buttons & dials
    const setCutMode = m => {
      cutoutMode = m;
      document.getElementById("psCutEraseBtn").classList.toggle("active", m === "erase");
      document.getElementById("psCutRestoreBtn").classList.toggle("active", m === "restore");
      document.getElementById("psCutDoneBtn").classList.toggle("active", m === "off");
    };
    document.getElementById("psCutEraseBtn").onclick = () => setCutMode("erase");
    document.getElementById("psCutRestoreBtn").onclick = () => setCutMode("restore");
    document.getElementById("psCutDoneBtn").onclick = () => setCutMode("off");
    document.getElementById("psCutResetBtn").onclick = () => {
      const l = getActive(); if (!l || l.kind !== "photo") return;
      snap(); delete l.maskDataUrl; maskCanvases.delete(l.id); l.maskRev = (l.maskRev || 0) + 1;
      adjCache.delete(l.id); renderCanvas(); renderLayers();
    };
    document.getElementById("psCutSizeRange").oninput = e => { cutoutSize = parseFloat(e.target.value) || 34; };
    document.getElementById("psCutFeatherRange").oninput = e => { cutoutFeather = parseFloat(e.target.value) || 0; };

    // Crop ratio + zoom
    document.getElementById("psCropRatioRow").querySelectorAll("button").forEach(b => {
      b.onclick = () => {
        const l = getActive(); if (!l || l.kind !== "photo") return;
        snap(); l.crop = Object.assign({ ratio: "free", zoom: 1, ox: 0, oy: 0 }, l.crop || {}, { ratio: b.dataset.cr });
        document.getElementById("psCropRatioRow").querySelectorAll("button").forEach(x => x.classList.toggle("active", x === b));
        renderCanvas();
      };
    });
    bindRange("psCropZoomRange", (l, v) => { if (l.kind === "photo") l.crop = Object.assign({ ratio: "free", zoom: 1, ox: 0, oy: 0 }, l.crop || {}, { zoom: v / 100 }); });

    // Extended Adjust & Filter Strength dials
    bindRange("psFilterStrRange", (l, v) => { (l.adj || (l.adj = defaultAdj())).strength = v; });
    bindRange("psTempRange", (l, v) => { (l.adj || (l.adj = defaultAdj())).temp = v; });
    bindRange("psHiRange", (l, v) => { (l.adj || (l.adj = defaultAdj())).highlights = v; });
    bindRange("psShRange", (l, v) => { (l.adj || (l.adj = defaultAdj())).shadows = v; });
    bindRange("psSharpRange", (l, v) => { (l.adj || (l.adj = defaultAdj())).sharpen = v; });
    bindRange("psVigRange", (l, v) => { (l.adj || (l.adj = defaultAdj())).vignette = v; });
    bindRange("psGrainRange", (l, v) => { (l.adj || (l.adj = defaultAdj())).grain = v; });

    // Subject Outline / Glow / Shadow
    const ensureFx = l => (l.fx || (l.fx = { outline: false, outlineW: 10, outlineColor: "#ffffff", glow: false, glowBlur: 20, glowColor: "#8FE3C6", shadow: false, shadowBlur: 20 }));
    document.getElementById("psSubOutToggle").onclick = e => {
      const l = getActive(); if (!l || l.kind !== "photo") return;
      snap(); const fx = ensureFx(l); fx.outline = !fx.outline; e.currentTarget.classList.toggle("active", fx.outline); renderCanvas();
    };
    document.getElementById("psSubOutColBtn").onclick = () => {
      const l = getActive(); if (!l || l.kind !== "photo") return;
      const fx = ensureFx(l);
      openWheel("Outline Colour", fx.outlineColor, (hex, done) => { if (done) snap(); fx.outline = true; fx.outlineColor = hex; dirty = true; renderCanvas(); });
    };
    document.getElementById("psSubGlowToggle").onclick = e => {
      const l = getActive(); if (!l || l.kind !== "photo") return;
      snap(); const fx = ensureFx(l); fx.glow = !fx.glow; e.currentTarget.classList.toggle("active", fx.glow); renderCanvas();
    };
    document.getElementById("psSubGlowColBtn").onclick = () => {
      const l = getActive(); if (!l || l.kind !== "photo") return;
      const fx = ensureFx(l);
      openWheel("Glow Colour", fx.glowColor, (hex, done) => { if (done) snap(); fx.glow = true; fx.glowColor = hex; dirty = true; renderCanvas(); });
    };
    document.getElementById("psSubShadToggle").onclick = e => {
      const l = getActive(); if (!l || l.kind !== "photo") return;
      snap(); const fx = ensureFx(l); fx.shadow = !fx.shadow; e.currentTarget.classList.toggle("active", fx.shadow); renderCanvas();
    };
    bindRange("psSubOutWRange", (l, v) => { if (l.kind === "photo") ensureFx(l).outlineW = v; });
    bindRange("psSubGlowRange", (l, v) => { if (l.kind === "photo") { const fx = ensureFx(l); fx.glowBlur = v; fx.shadowBlur = v; } });

    // Curved text, Highlight Box, Gradient Text
    bindRange("psTextCurveRange", (l, v) => { if (l.kind === "text") l.curve = v; });
    document.getElementById("psTxBoxToggle").onclick = e => {
      const l = getActive(); if (!l || l.kind !== "text") return;
      snap(); l.box = !l.box; if (!l.boxColor) l.boxColor = "#facc15"; e.currentTarget.classList.toggle("active", !!l.box); renderCanvas();
    };
    document.getElementById("psTxBoxColBtn").onclick = () => {
      const l = getActive(); if (!l || l.kind !== "text") return;
      openWheel("Highlight Box Colour", l.boxColor || "#facc15", (hex, done) => { if (done) snap(); l.box = true; l.boxColor = hex; dirty = true; renderCanvas(); });
    };
    document.getElementById("psGradTextToggle").onclick = e => {
      const l = getActive(); if (!l || l.kind !== "text") return;
      snap(); l.gradText = !l.gradText; if (!l.color2) l.color2 = "#8FE3C6"; e.currentTarget.classList.toggle("active", !!l.gradText); renderCanvas();
    };
    document.getElementById("psGradTextCol2Btn").onclick = () => {
      const l = getActive(); if (!l || l.kind !== "text") return;
      openWheel("Gradient 2nd Colour", l.color2 || "#8FE3C6", (hex, done) => { if (done) snap(); l.gradText = true; l.color2 = hex; dirty = true; renderCanvas(); });
    };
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
    const dimMsg = document.getElementById('psDimMsg');
    const clearDimMsg = () => { if (dimMsg) { dimMsg.style.display = 'none'; dimMsg.textContent = ''; } };
    document.getElementById('psW').addEventListener('input', clearDimMsg);
    document.getElementById('psH').addEventListener('input', clearDimMsg);
    modal.querySelectorAll('#psPresetChips button').forEach(b => b.addEventListener('click', clearDimMsg));

    document.getElementById('psCreatePreset').onclick = () => {
      const w = parseInt(document.getElementById('psW').value, 10);
      const h = parseInt(document.getElementById('psH').value, 10);
      if (!Number.isFinite(w) || !Number.isFinite(h) || w < 320 || w > 4096 || h < 320 || h > 4096) {
        const msg = 'Canvas width and height must be between 320 and 4096 px.';
        if (dimMsg) { dimMsg.textContent = msg; dimMsg.style.display = 'block'; }
        return;
      }
      clearDimMsg();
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

      mountTemplateBrowser(document.getElementById('psTplStrip'));
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', buildUi, { once: true });
  } else {
    buildUi();
  }
})();
