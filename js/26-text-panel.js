/* ===== 26. TEXT EDITOR PANEL & HIGH-DPI STYLED TEXT RENDERER ===== */
const textPanel = document.getElementById('textPanel');
const TX_CUSTOM_FONTS_KEY = 'keyflow_imported_fonts_v1';
const TX_STYLE_PRESETS_KEY = 'keyflow_text_presets_v1';

const SYSTEM_FONTS = [
  { name: 'Default', family: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif', kind: 'System' },
  { name: 'Impact', family: 'Impact, "Arial Black", sans-serif', kind: 'System' },
  { name: 'Helvetica', family: '"Helvetica Neue", Helvetica, Arial, sans-serif', kind: 'System' },
  { name: 'Georgia', family: 'Georgia, "Times New Roman", serif', kind: 'System' },
  { name: 'Courier Mono', family: '"Courier New", Courier, monospace', kind: 'System' },
  { name: 'Trebuchet', family: '"Trebuchet MS", sans-serif', kind: 'System' }
];

const TX_WEIGHTS = [
  { label: 'Thin', val: 100 },
  { label: 'ExtraLight', val: 200 },
  { label: 'Light', val: 300 },
  { label: 'Regular', val: 400 },
  { label: 'Medium', val: 500 },
  { label: 'SemiBold', val: 600 },
  { label: 'Bold', val: 700 },
  { label: 'Black', val: 900 }
];

const TX_BUILTIN_PRESETS = [
  { id: 'clean', name: 'Clean', previewBg: 'transparent', previewCol: '#ffffff', previewBorder: 'none', apply: l => { l.color = '#ffffff'; l.italic = false; l.strokeColor = ''; l.strokeWidth = 0; l.bgColor = ''; l.glowColor = '#000000'; l.gradient = false; } },
  { id: 'outline', name: 'Outline', previewBg: 'transparent', previewCol: '#facc15', previewBorder: '1.5px solid #facc15', apply: l => { l.color = '#facc15'; l.italic = false; l.strokeColor = '#090b0e'; l.strokeWidth = 6; l.bgColor = ''; l.glowColor = '#000000'; l.gradient = false; } },
  { id: 'caption', name: 'Caption', previewBg: '#facc15', previewCol: '#090b0e', previewBorder: 'none', apply: l => { l.color = '#090b0e'; l.italic = false; l.strokeColor = ''; l.strokeWidth = 0; l.bgColor = '#facc15'; l.glowColor = '#000000'; l.gradient = false; } },
  { id: 'elegant', name: 'Elegant', previewBg: 'transparent', previewCol: '#f4f6f8', previewBorder: 'none', italic: true, apply: l => { l.color = '#f4f6f8'; l.italic = true; l.strokeColor = ''; l.strokeWidth = 0; l.bgColor = ''; l.glowColor = '#94a3b8'; l.gradient = false; } },
  { id: 'neon', name: 'Neon', previewBg: 'transparent', previewCol: '#38bdf8', previewBorder: 'none', italic: true, apply: l => { l.color = '#38bdf8'; l.strokeColor = '#0284c7'; l.strokeWidth = 3; l.bgColor = ''; l.glowColor = '#38bdf8'; l.gradient = false; } }
];

const TX_SWATCHES = ['#ffffff', '#111316', '#facc15', '#ef4444', '#7EE8C4', '#2563eb'];

const txState = {
  tab: 'text',
  pickingFont: false,
  pickingAnimator: false,
  pickingRangeAdd: false,
  editingAnimIdx: null,
  colorPick: null,
  fontFilter: 'All',
  fontQuery: '',
  importedFonts: (() => { try { return JSON.parse(localStorage.getItem(TX_CUSTOM_FONTS_KEY) || '[]'); } catch { return []; } })(),
  customPresets: (() => { try { return JSON.parse(localStorage.getItem(TX_STYLE_PRESETS_KEY) || '[]'); } catch { return []; } })()
};

(function restoreImportedFonts() {
  txState.importedFonts.forEach(f => {
    if (!f.dataUrl) return;
    try {
      const face = new FontFace(f.name, `url(${f.dataUrl})`);
      face.load().then(loaded => document.fonts.add(loaded)).catch(() => {});
    } catch {}
  });
})();

function txSaveImportedFonts() {
  try { localStorage.setItem(TX_CUSTOM_FONTS_KEY, JSON.stringify(txState.importedFonts)); } catch { showToast('Storage full - remove unused fonts'); }
}
function txSaveCustomPresets() {
  try { localStorage.setItem(TX_STYLE_PRESETS_KEY, JSON.stringify(txState.customPresets)); } catch {}
}

function txApplyCase(str, mode) {
  if (mode === 'upper') return str.toUpperCase();
  if (mode === 'lower') return str.toLowerCase();
  if (mode === 'cap') return str.replace(/\b\w/g, c => c.toUpperCase());
  return str;
}

function txMeasureSpaced(ctx, text, spacingPx) {
  if (!text) return 0;
  let w = 0;
  for (let i = 0; i < text.length; i++) {
    w += ctx.measureText(text[i]).width + (i < text.length - 1 ? spacingPx : 0);
  }
  return w;
}

function buildStyledTextTexture(layer, isBack) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);

  const rawText = txApplyCase(layer.text || 'Luma Text', layer.textCase || 'none');
  const weight = layer.fontWeight || 400;
  const italic = layer.italic ? 'italic ' : '';
  const family = layer.font || SYSTEM_FONTS[0].family;
  const sizeScale = (layer.fontSize || 48) / 48;
  const baseFontSize = Math.round(clamp(92 * sizeScale, 28, 210));
  const spacingPx = (layer.letterSpacing || 0) * 1.4;
  const lineMult = layer.lineHeight || 1.2;
  const align = layer.align || 'center';

  ctx.font = `${italic}${weight} ${baseFontSize}px ${family}`;
  ctx.textBaseline = 'middle';

  let lines = rawText.split('\n');
  if (layer.paragraphBox) {
    const maxBoxW = clamp((layer.boxWidth || 720), 260, 920);
    const wrapped = [];
    lines.forEach(para => {
      const words = para.split(' ');
      let cur = '';
      words.forEach(w => {
        const test = cur ? cur + ' ' + w : w;
        if (txMeasureSpaced(ctx, test, spacingPx) > maxBoxW && cur) {
          wrapped.push(cur);
          cur = w;
        } else {
          cur = test;
        }
      });
      wrapped.push(cur);
    });
    lines = wrapped;
  }

  const lh = baseFontSize * lineMult;
  const totalH = lines.length * lh;
  const startY = c.height / 2 - ((lines.length - 1) * lh) / 2;

  let bgRect = null;
  if (!isBack && layer.bgColor) {
    const maxLineW = Math.max(80, ...lines.map(l => txMeasureSpaced(ctx, l, spacingPx)));
    const padX = 34, padY = 18, rad = 22;
    const bw = Math.min(c.width - 40, maxLineW + padX * 2);
    const bh = Math.min(c.height - 30, totalH + padY * 2);
    const bx = align === 'left' ? 70 : (align === 'right' ? c.width - 70 - bw : (c.width - bw) / 2);
    const by = (c.height - bh) / 2;
    bgRect = [bx, by, bx + bw, by + bh];
    ctx.save();
    ctx.fillStyle = layer.bgColor;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, rad);
    else ctx.rect(bx, by, bw, bh);
    ctx.fill();
    ctx.restore();
  }

  let textBounds = null;
  if (!isBack) {
    let bMinX = Infinity, bMaxX = -Infinity, bMinY = Infinity, bMaxY = -Infinity;
    const pathMode = layer.textPath || 'none';
    lines.forEach((line, lIdx) => {
      const yBase = startY + lIdx * lh;
      const lineW = txMeasureSpaced(ctx, line, spacingPx);
      let xCur = align === 'left' ? 96 : (align === 'right' ? c.width - 96 - lineW : (c.width - lineW) / 2);
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        const m = ctx.measureText(ch);
        const cw = m.width;
        if (/\S/.test(ch)) {
          const normX = (xCur + cw * 0.5 - c.width * 0.5) / (c.width * 0.42);
          let pathY = 0;
          if (pathMode === 'arcUp') pathY = -(1 - normX * normX) * 65 + 32;
          else if (pathMode === 'arcDown') pathY = (1 - normX * normX) * 65 - 32;
          else if (pathMode === 'wave') pathY = Math.sin(normX * Math.PI * 1.4) * 34;
          const hasX = Number.isFinite(m.actualBoundingBoxLeft) && Number.isFinite(m.actualBoundingBoxRight) && (m.actualBoundingBoxLeft !== 0 || m.actualBoundingBoxRight !== 0);
          const hasY = Number.isFinite(m.actualBoundingBoxAscent) && Number.isFinite(m.actualBoundingBoxDescent);
          const gl = hasX ? xCur - m.actualBoundingBoxLeft : xCur;
          const gr = hasX ? xCur + m.actualBoundingBoxRight : xCur + cw;
          const gt = yBase + pathY - (hasY ? m.actualBoundingBoxAscent : baseFontSize * 0.45);
          const gb = yBase + pathY + (hasY ? m.actualBoundingBoxDescent : baseFontSize * 0.45);
          if (gl < bMinX) bMinX = gl;
          if (gr > bMaxX) bMaxX = gr;
          if (gt < bMinY) bMinY = gt;
          if (gb > bMaxY) bMaxY = gb;
        }
        xCur += cw + spacingPx;
      }
    });
    if (!Number.isFinite(bMinX)) {
      bMinX = c.width * 0.5 - baseFontSize * 0.5;
      bMaxX = c.width * 0.5 + baseFontSize * 0.5;
      bMinY = startY - baseFontSize * 0.45;
      bMaxY = startY + (lines.length - 1) * lh + baseFontSize * 0.45;
    }
    const sPad = (layer.strokeColor && (layer.strokeWidth || 0) > 0) ? layer.strokeWidth * 0.5 : 0;
    bMinX -= sPad; bMaxX += sPad; bMinY -= sPad; bMaxY += sPad;
    if (bgRect) {
      bMinX = Math.min(bMinX, bgRect[0]); bMinY = Math.min(bMinY, bgRect[1]);
      bMaxX = Math.max(bMaxX, bgRect[2]); bMaxY = Math.max(bMaxY, bgRect[3]);
    }
    bMinX = clamp(bMinX, 0, c.width); bMaxX = clamp(bMaxX, 0, c.width);
    bMinY = clamp(bMinY, 0, c.height); bMaxY = clamp(bMaxY, 0, c.height);
    textBounds = {
      minX: (bMinX / c.width - 0.5) * 5.0,
      maxX: (bMaxX / c.width - 0.5) * 5.0,
      minY: (0.5 - bMaxY / c.height) * 2.5,
      maxY: (0.5 - bMinY / c.height) * 2.5
    };
  }

  let fillStyle = layer.color || '#ffffff';
  if (!isBack && layer.gradient) {
    const grad = ctx.createLinearGradient(c.width * 0.2, 0, c.width * 0.8, 0);
    grad.addColorStop(0, layer.color || '#7EE8C4');
    grad.addColorStop(1, layer.gradientColor2 || '#38bdf8');
    fillStyle = grad;
  } else if (isBack) {
    const sideCol = new THREE.Color(layer.color || '#ffffff').multiplyScalar(0.4);
    fillStyle = '#' + sideCol.getHexString();
  }

  const anims = layer.animators || [];
  const localT = Math.max(0, (app.time || 0) - (layer.start || 0));
  let globalCharIdx = 0;

  if (anims.some(a => (a.type === 'flow' || a.type === 'range') && a.enabled !== false)) {
    txDrawFlowText(ctx, c, layer, isBack, { lines, lh, startY, spacingPx, align, fillStyle, anims, localT, rawText });
    const tex = configureNpotTexture(new THREE.CanvasTexture(c)); tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; if (typeof renderer !== 'undefined' && renderer.capabilities) tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); tex.needsUpdate = true; if (textBounds) { if (!tex.userData) tex.userData = {}; tex.userData.textBounds = textBounds; } return tex;
  }

  lines.forEach((line, lIdx) => {
    const yBase = startY + lIdx * lh;
    const lineW = txMeasureSpaced(ctx, line, spacingPx);
    let xCursor = align === 'left' ? 96 : (align === 'right' ? c.width - 96 - lineW : (c.width - lineW) / 2);

    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      const cw = ctx.measureText(ch).width;
      const charCenter = xCursor + cw * 0.5;
      const normX = (charCenter - c.width * 0.5) / (c.width * 0.42);

      let charAlpha = 1, charOffY = 0, charScale = 1, charExtraTrack = 0;
      anims.forEach(a => {
        const delay = globalCharIdx * 0.045;
        const p = clamp((localT - delay) / 0.38, 0, 1);
        const ease = 1 - Math.pow(1 - p, 3);
        if (a.type === 'typewriter') {
          charAlpha *= localT >= delay ? 1 : 0;
        } else if (a.type === 'fadeUp') {
          charAlpha *= ease;
          charOffY += (1 - ease) * 34;
        } else if (a.type === 'pop') {
          charAlpha *= ease;
          charScale *= 0.2 + 0.8 * ease;
        } else if (a.type === 'tracking') {
          charExtraTrack += (1 - ease) * 28;
        } else if (a.type === 'wave') {
          charOffY += Math.sin(localT * 5 + globalCharIdx * 0.55) * 16;
        } else if (a.type === 'flow') {
          const fDelay = globalCharIdx * (a.delay ?? 0.045);
          const fp = clamp((localT - fDelay) / 0.38, 0, 1);
          const fe = 1 - Math.pow(1 - fp, 3);
          const str = (a.strength ?? 100) / 100;
          charAlpha *= 1 - (1 - fe) * str;
          charOffY += (1 - fe) * (a.fromY ?? 36) * str;
        } else if (a.type === 'range') {
          const totalC = Math.max(1, rawText.replace(/\n/g, '').length);
          const posPct = (globalCharIdx / totalC) * 100;
          const rStart = a.start ?? 0, rEnd = a.end ?? 100;
          const prog = clamp((localT / 1.2) * 100, 0, 100);
          const inRange = posPct >= rStart && posPct <= Math.min(rEnd, prog);
          const amt = inRange ? 1 : 0;
          charAlpha *= amt;
          charOffY += (1 - amt) * (a.offY ?? -24);
        }
      });

      let pathY = 0, pathRot = 0;
      const pathMode = layer.textPath || 'none';
      if (pathMode === 'arcUp') {
        pathY = -(1 - normX * normX) * 65 + 32;
        pathRot = normX * 0.32;
      } else if (pathMode === 'arcDown') {
        pathY = (1 - normX * normX) * 65 - 32;
        pathRot = -normX * 0.32;
      } else if (pathMode === 'wave') {
        pathY = Math.sin(normX * Math.PI * 1.4) * 34;
        pathRot = Math.cos(normX * Math.PI * 1.4) * 0.22;
      }

      if (charAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = charAlpha;
        ctx.translate(charCenter + (normX * charExtraTrack), yBase + charOffY + pathY);
        if (pathRot !== 0) ctx.rotate(pathRot);
        if (charScale !== 1) ctx.scale(charScale, charScale);

        if (!isBack && layer.glowColor && layer.glowColor !== '#000000') {
          ctx.shadowColor = layer.glowColor;
          ctx.shadowBlur = 22;
        }
        if (!isBack && layer.strokeColor && (layer.strokeWidth || 0) > 0) {
          ctx.strokeStyle = layer.strokeColor;
          ctx.lineWidth = layer.strokeWidth;
          ctx.lineJoin = 'round';
          ctx.strokeText(ch, -cw * 0.5, 0);
        }
        ctx.fillStyle = fillStyle;
        ctx.fillText(ch, -cw * 0.5, 0);
        ctx.restore();
      }

      xCursor += cw + spacingPx;
      globalCharIdx++;
    }
  });

  const tex = configureNpotTexture(new THREE.CanvasTexture(c)); tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; if (typeof renderer !== 'undefined' && renderer.capabilities) tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); tex.needsUpdate = true; if (textBounds) { if (!tex.userData) tex.userData = {}; tex.userData.textBounds = textBounds; } return tex;
}

function updateAnimatedTextLayer(group, layer) {
  if (!layer.animators || !layer.animators.length) return;
  const qTime = Math.round((app.time || 0) * 60);
  if (group.userData.lastAnimFrame === qTime) return;
  group.userData.lastAnimFrame = qTime;
  const newTex = buildStyledTextTexture(layer, false);
  let hasBack = false;
  group.traverse(c => { if (c.userData && c.userData.isBack) hasBack = true; });
  const newBack = hasBack ? buildStyledTextTexture(layer, true) : null;
  const disposed = new Set();
  group.traverse(child => {
    if (child.material && child.material.uniforms && child.material.uniforms.uMap) {
      const old = child.material.uniforms.uMap.value;
      const nt = (child.userData && child.userData.isBack && newBack) ? newBack : newTex;
      child.material.uniforms.uMap.value = nt;
      if (old && old !== nt && old.dispose && !disposed.has(old.uuid)) { disposed.add(old.uuid); old.dispose(); }
    }
  });
}

function txSyncKfBtn() {
  const btn = textPanel.querySelector('#txKfBtn');
  if (!btn) return;
  if (txSyncFlowKfBtn(btn)) return;
  if (txSyncRangeKfBtn(btn)) return;
  kfSyncBtn(btn);
}

function closeTextPanel() {
  if (textPanel) textPanel.classList.remove('open');
  txState.pickingFont = false;
  txState.pickingAnimator = false;
  txState.pickingRangeAdd = false;
  txState.editingAnimIdx = null;
  txState.colorPick = null;
  closePropMoreMenu();
}

function txRebuild(sel) {
  buildLayerVisual(sel);
  syncHierarchyAndTransforms();
  updateBoundingBoxOverlay();
  saveProjects();
}

function txUpdateLive(sel) {
  const obj = typeof objectMap !== 'undefined' && objectMap.get(sel.id);
  if (!obj) { buildLayerVisual(sel); syncHierarchyAndTransforms(); return; }
  const tex = buildStyledTextTexture(sel, false);
  const disposed = new Set();
  obj.traverse(ch => {
    const u = ch.material && ch.material.uniforms;
    if (u && u.uMap) {
      const old = u.uMap.value;
      u.uMap.value = tex;
      if (old && old !== tex && old.dispose && !disposed.has(old.uuid)) { disposed.add(old.uuid); old.dispose(); }
    }
  });
  obj.userData.textBounds = tex && tex.userData ? (tex.userData.textBounds || null) : null;
  syncHierarchyAndTransforms();
}

function txSyncSliderFill(inp) {
  if (!inp) return;
  const min = Number.isFinite(parseFloat(inp.min)) ? parseFloat(inp.min) : 0;
  const max = Number.isFinite(parseFloat(inp.max)) ? parseFloat(inp.max) : 100;
  const val = Number.isFinite(parseFloat(inp.value)) ? parseFloat(inp.value) : min;
  const pct = max > min ? clamp(((val - min) / (max - min)) * 100, 0, 100) : 0;
  inp.style.setProperty('--p', pct.toFixed(2) + '%');
}

function refreshTextPanel() {
  if (textPanel.classList.contains('open')) openTextPanel();
}

function openTextPanel() {
  const sel = getSelectedLayer();
  if (!sel || sel.type !== 'text') { closeTextPanel(); return; }
  textPanel.classList.add('open');

  if (txState.pickingFont) {
    renderFontPickerView(sel);
    return;
  }
  if (txState.pickingAnimator) {
    renderAnimatorPickerView(sel);
    return;
  }
  if (txState.pickingRangeAdd && typeof renderRangeAddPickerView === 'function') {
    renderRangeAddPickerView(sel);
    return;
  }
  if (txState.colorPick) {
    renderTextColorPickerView(sel, txState.colorPick);
    return;
  }

  textPanel.innerHTML = `
    <div class="mv-rail">
      <div class="mv-rail-top">
        <button class="mv-rail-btn" id="txCloseBtn" title="Close">
          <svg width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg>
        </button>
        <div class="mv-rail-sep"></div>
        <button class="mv-rail-btn" id="txKfBtn" title="Toggle Keyframe">
          <svg width="22" height="22" viewBox="0 0 24 24"><polygon points="12 3 21 12 12 21 3 12"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/></svg>
        </button>
        <button class="mv-rail-btn" id="txEaseBtn" title="Easing Curve">
          <svg width="21" height="21" viewBox="0 0 24 24"><path d="M4 19V5M4 19h16"/><path d="M5 17c4 0 5-10 14-10"/></svg>
        </button>
      </div>
      <button class="mv-rail-btn" id="txMoreBtn" title="More Options">
        <svg width="20" height="20" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="19" r="1.6" fill="currentColor"/></svg>
      </button>
    </div>
    <div class="tx-main">
      <div class="tx-tabs" data-claytabs="text" data-claytabs-panel="#txBody">
        <button class="tx-tab ${txState.tab === 'text' ? 'active' : ''}" data-tx-tab="text">Text</button>
        <button class="tx-tab ${txState.tab === 'style' ? 'active' : ''}" data-tx-tab="style">Style</button>
        <button class="tx-tab ${txState.tab === 'layout' ? 'active' : ''}" data-tx-tab="layout">Layout</button>
        <button class="tx-tab ${txState.tab === 'animator' ? 'active' : ''}" data-tx-tab="animator">Animator</button>
      </div>
      <div class="tx-body" id="txBody"></div>
    </div>
  `;

  textPanel.querySelector('#txCloseBtn').onclick = () => { app.activeTool = null; renderEditor(); };
  textPanel.querySelector('#txKfBtn').onclick = () => { if (txHandleFlowKfBtn()) { txSyncKfBtn(); return; } if (txHandleRangeKfBtn()) { txSyncKfBtn(); return; } toggleKeyframeAtPlayhead(); txSyncKfBtn(); };
  textPanel.querySelector('#txEaseBtn').onclick = () => { openGraphEditor(); };
  const txMoreBtn = textPanel.querySelector('#txMoreBtn');
  txMoreBtn.onclick = e => { togglePropMoreMenu(e, txMoreBtn); };

  textPanel.querySelectorAll('[data-tx-tab]').forEach(b => b.onclick = () => {
    txState.tab = b.dataset.txTab;
    txState.editingAnimIdx = null;
    openTextPanel();
  });

  const body = textPanel.querySelector('#txBody');
  if (txState.tab === 'text') renderTextTab(body, sel);
  else if (txState.tab === 'style') renderStyleTab(body, sel);
  else if (txState.tab === 'layout') renderLayoutTab(body, sel);
  else renderAnimatorTab(body, sel);

  txSyncKfBtn();
}

function renderTextTab(body, sel) {
  const curFontName = sel.fontName || 'Default';
  const curFontKind = sel.fontKind || 'System';
  const curWeight = sel.fontWeight || 400;
  const curCase = sel.textCase || 'none';
  const curSize = sel.fontSize || 48;

  body.innerHTML = `
    <div class="tx-input-box">
      <textarea id="txTextArea" rows="1" placeholder="Enter text...">${escapeHtml(sel.text || '')}</textarea>
      <svg width="16" height="16" viewBox="0 0 24 24"><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>
    </div>

    <button class="tx-font-card" id="txOpenFontsBtn">
      <div class="tx-font-left">
        <div class="tx-aa-badge" style="font-family:${escapeHtml(sel.font || SYSTEM_FONTS[0].family)}">Aa</div>
        <div class="tx-font-meta">
          <small>Font</small>
          <strong>${escapeHtml(curFontName)}</strong>
        </div>
      </div>
      <div class="tx-font-right">
        <span>${escapeHtml(curFontKind)}</span>
        <svg width="15" height="15" viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg>
      </div>
    </button>

    <div class="tx-weights">
      <button class="tx-w-btn italic ${sel.italic ? 'active' : ''}" id="txItalicBtn">I</button>
      ${TX_WEIGHTS.map(w => `<button class="tx-w-btn ${curWeight === w.val ? 'active' : ''}" data-tx-w="${w.val}">${w.label}</button>`).join('')}
    </div>

    <div class="tx-inline-row">
      <div class="tx-row-lbl">Case</div>
      <div class="tx-case-bar">
        ${[['none', 'As typed'], ['upper', 'AB'], ['lower', 'ab'], ['cap', 'Ab']].map(([k, lbl]) => `
          <button class="tx-case-btn ${curCase === k ? 'active' : ''}" data-tx-case="${k}">${lbl}</button>
        `).join('')}
      </div>
    </div>

    <div class="tx-inline-row">
      <div class="tx-row-lbl">Size</div>
      <input type="range" class="tx-slider" id="txSizeSlider" min="16" max="120" step="1" value="${curSize}">
      <div class="tx-num-box" id="txSizeVal">${curSize}</div>
    </div>
  `;

  const ta = body.querySelector('#txTextArea');
  ta.addEventListener('input', () => {
    sel.text = ta.value;
    sel.name = (ta.value.replace(/\n/g, ' ').trim() || 'Luma Text').slice(0, 18);
    edSelectedLayerName.textContent = sel.name;
    txRebuild(sel);
    renderTimeline();
  });

  body.querySelector('#txOpenFontsBtn').onclick = () => {
    txState.pickingFont = true;
    openTextPanel();
  };

  body.querySelector('#txItalicBtn').onclick = () => {
    pushHistory();
    sel.italic = !sel.italic;
    txRebuild(sel);
    openTextPanel();
  };

  body.querySelectorAll('[data-tx-w]').forEach(btn => btn.onclick = () => {
    pushHistory();
    sel.fontWeight = Number(btn.dataset.txW);
    txRebuild(sel);
    openTextPanel();
  });

  body.querySelectorAll('[data-tx-case]').forEach(btn => btn.onclick = () => {
    pushHistory();
    sel.textCase = btn.dataset.txCase;
    txRebuild(sel);
    openTextPanel();
  });

  const sizeInp = body.querySelector('#txSizeSlider');
  const sizeVal = body.querySelector('#txSizeVal');
  txSyncSliderFill(sizeInp);
  sizeInp.addEventListener('pointerdown', () => pushHistory());
  sizeInp.addEventListener('input', () => {
    sel.fontSize = parseInt(sizeInp.value, 10);
    sizeVal.textContent = sel.fontSize;
    txSyncSliderFill(sizeInp);
    txUpdateLive(sel);
  });
  sizeInp.addEventListener('change', () => saveProjects());
}

function renderFontPickerView(sel) {
  const allFonts = [
    ...txState.importedFonts.map((f, idx) => ({ name: f.name, family: `"${f.name}", sans-serif`, kind: 'Imported', impIdx: idx })),
    ...SYSTEM_FONTS
  ];
  const filtered = allFonts.filter(f => {
    if (txState.fontFilter !== 'All' && f.kind !== txState.fontFilter) return false;
    if (txState.fontQuery && !f.name.toLowerCase().includes(txState.fontQuery.toLowerCase())) return false;
    return true;
  });

  textPanel.innerHTML = `
    <button class="tx-fp-rail" id="txFpBackBtn" title="Back">
      <svg width="22" height="22" viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>
    </button>
    <div class="tx-fp-main">
      <div class="tx-fp-top">
        <div class="tx-fp-search">
          <svg width="15" height="15" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.2" y2="16.2"/></svg>
          <input type="text" id="txFpSearchInp" placeholder="Search fonts" value="${escapeHtml(txState.fontQuery)}">
        </div>
        <label class="tx-fp-import">
          + Import
          <input type="file" id="txFpImportInp" accept=".ttf,.otf,.woff,.woff2,font/*">
        </label>
      </div>
      <div class="tx-fp-pills">
        ${['All', 'Imported', 'System'].map(p => `
          <button class="tx-fp-pill ${txState.fontFilter === p ? 'active' : ''}" data-fp-filter="${p}">${p}</button>
        `).join('')}
      </div>
      <div class="tx-fp-list">
        ${filtered.map((f, i) => `
          <div class="tx-fp-row ${(sel.fontName || 'Default') === f.name ? 'active' : ''}" data-fp-idx="${i}">
            <div class="tx-fp-name" style="font-family:${escapeHtml(f.family)}">${escapeHtml(f.name)}</div>
            <div class="tx-fp-right">
              <span>${f.kind}</span>
              ${f.kind === 'Imported' ? `<button class="tx-fp-del" data-fp-del="${f.impIdx}" title="Remove"><svg width="15" height="15" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/></svg></button>` : ''}
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  textPanel.querySelector('#txFpBackBtn').onclick = () => {
    txState.pickingFont = false;
    openTextPanel();
  };

  const sInp = textPanel.querySelector('#txFpSearchInp');
  sInp.addEventListener('input', () => {
    txState.fontQuery = sInp.value;
    openTextPanel();
    const nextInp = textPanel.querySelector('#txFpSearchInp');
    if (nextInp) { nextInp.focus(); nextInp.setSelectionRange(nextInp.value.length, nextInp.value.length); }
  });

  textPanel.querySelectorAll('[data-fp-filter]').forEach(b => b.onclick = () => {
    txState.fontFilter = b.dataset.fpFilter;
    openTextPanel();
  });

  textPanel.querySelector('#txFpImportInp').addEventListener('change', e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const fontName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const face = new FontFace(fontName, `url(${reader.result})`);
        const loaded = await face.load();
        document.fonts.add(loaded);
        txState.importedFonts.unshift({ name: fontName, dataUrl: reader.result });
        txSaveImportedFonts();
        pushHistory();
        sel.fontName = fontName;
        sel.font = `"${fontName}", sans-serif`;
        sel.fontKind = 'Imported';
        txRebuild(sel);
        openTextPanel();
        showToast(`Imported ${fontName}`);
      } catch {
        showToast('Could not load font file');
      }
    };
    reader.readAsDataURL(file);
  });

  textPanel.querySelectorAll('[data-fp-idx]').forEach(row => row.onclick = e => {
    if (e.target.closest('[data-fp-del]')) return;
    const f = filtered[Number(row.dataset.fpIdx)];
    if (!f) return;
    pushHistory();
    sel.fontName = f.name;
    sel.font = f.family;
    sel.fontKind = f.kind;
    txState.pickingFont = false;
    txRebuild(sel);
    openTextPanel();
  });

  textPanel.querySelectorAll('[data-fp-del]').forEach(btn => btn.onclick = e => {
    e.stopPropagation();
    const idx = Number(btn.dataset.fpDel);
    txState.importedFonts.splice(idx, 1);
    txSaveImportedFonts();
    openTextPanel();
  });
}

function renderStyleTab(body, sel) {
  const fillCol = (sel.color || '#ffffff').toLowerCase();
  const strokeCol = (sel.strokeColor || '').toLowerCase();
  const bgCol = (sel.bgColor || '').toLowerCase();

  body.innerHTML = `
    <div class="tx-presets">
      <button class="tx-pre-card save" id="txSaveStyleBtn">
        <strong style="font-size:16px">+</strong>
        <span class="tx-pre-lbl" style="color:var(--green)">Save</span>
      </button>
      ${TX_BUILTIN_PRESETS.map(p => `
        <button class="tx-pre-card ${sel.stylePreset === p.id ? 'active' : ''}" data-tx-pre="${p.id}">
          <span class="tx-pre-aa" style="background:${p.previewBg};color:${p.previewCol};border:${p.previewBorder};font-style:${p.italic ? 'italic' : 'normal'}">Aa</span>
          <span class="tx-pre-lbl">${p.name}</span>
        </button>
      `).join('')}
      ${txState.customPresets.map((cp, i) => `
        <button class="tx-pre-card" data-tx-cpre="${i}">
          <span class="tx-pre-aa" style="background:${cp.bgColor || 'transparent'};color:${cp.color || '#fff'}">Aa</span>
          <span class="tx-pre-lbl">${escapeHtml(cp.name)}</span>
        </button>
      `).join('')}
    </div>

    <div class="tx-color-row">
      <div class="tx-row-lbl" style="width:96px">Fill</div>
      <div class="tx-swatches">
        ${TX_SWATCHES.map(hex => `<button class="tx-sw ${fillCol === hex ? 'active' : ''}" data-tx-fill="${hex}" style="background:${hex}"></button>`).join('')}
        <button class="tx-sw more" id="txFillPick" type="button">•••</button>
      </div>
    </div>

    <div class="tx-color-row">
      <div class="tx-color-pill">
        <svg width="13" height="13" viewBox="0 0 24 24"><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>
        <span>Stroke</span>
      </div>
      <div class="tx-swatches">
        ${TX_SWATCHES.map(hex => `<button class="tx-sw ${strokeCol === hex ? 'active' : ''}" data-tx-stroke="${hex}" style="background:${hex}"></button>`).join('')}
        <button class="tx-sw more" id="txStrokePick" type="button">•••</button>
        <button class="tx-sw none ${!strokeCol ? 'active' : ''}" id="txClearStroke" title="No Stroke">╱</button>
      </div>
    </div>

    <div class="tx-color-row">
      <div class="tx-color-pill">
        <svg width="13" height="13" viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" rx="3"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
        <span>Background</span>
      </div>
      <div class="tx-swatches">
        ${TX_SWATCHES.map(hex => `<button class="tx-sw ${bgCol === hex ? 'active' : ''}" data-tx-bg="${hex}" style="background:${hex}"></button>`).join('')}
        <button class="tx-sw more" id="txBgPick" type="button">•••</button>
      </div>
    </div>

    <div class="tx-switch-row">
      <div class="tx-switch-txt"><strong>Gradient</strong></div>
      <button class="mini-switch ${sel.gradient ? 'on' : ''}" id="txGradSw"></button>
    </div>
  `;

  body.querySelector('#txSaveStyleBtn').onclick = () => {
    const name = window.prompt('Style preset name:', 'Style ' + (txState.customPresets.length + 1));
    if (!name || !name.trim()) return;
    txState.customPresets.unshift({
      name: name.trim().slice(0, 10),
      color: sel.color,
      strokeColor: sel.strokeColor || '',
      strokeWidth: sel.strokeWidth || 0,
      bgColor: sel.bgColor || '',
      glowColor: sel.glowColor || '#000000',
      gradient: Boolean(sel.gradient)
    });
    txSaveCustomPresets();
    openTextPanel();
    showToast('Style saved');
  };

  body.querySelectorAll('[data-tx-pre]').forEach(btn => btn.onclick = () => {
    const p = TX_BUILTIN_PRESETS.find(x => x.id === btn.dataset.txPre);
    if (!p) return;
    pushHistory();
    sel.stylePreset = p.id;
    p.apply(sel);
    txRebuild(sel);
    openTextPanel();
  });

  body.querySelectorAll('[data-tx-cpre]').forEach(btn => btn.onclick = () => {
    const cp = txState.customPresets[Number(btn.dataset.txCpre)];
    if (!cp) return;
    pushHistory();
    Object.assign(sel, { color: cp.color, strokeColor: cp.strokeColor, strokeWidth: cp.strokeWidth, bgColor: cp.bgColor, glowColor: cp.glowColor, gradient: cp.gradient });
    txRebuild(sel);
    openTextPanel();
  });

  body.querySelectorAll('[data-tx-fill]').forEach(b => b.onclick = () => {
    pushHistory();
    sel.color = b.dataset.txFill;
    txRebuild(sel);
    openTextPanel();
  });
  body.querySelector('#txFillPick').onclick = () => { txState.colorPick = 'fill'; openTextPanel(); };
  body.querySelector('#txStrokePick').onclick = () => { txState.colorPick = 'stroke'; openTextPanel(); };

  body.querySelectorAll('[data-tx-stroke]').forEach(b => b.onclick = () => {
    pushHistory();
    sel.strokeColor = b.dataset.txStroke;
    if (!sel.strokeWidth) sel.strokeWidth = 6;
    txRebuild(sel);
    openTextPanel();
  });
  body.querySelector('#txClearStroke').onclick = () => {
    pushHistory();
    sel.strokeColor = '';
    sel.strokeWidth = 0;
    txRebuild(sel);
    openTextPanel();
  };

  body.querySelectorAll('[data-tx-bg]').forEach(b => b.onclick = () => {
    pushHistory();
    sel.bgColor = sel.bgColor === b.dataset.txBg ? '' : b.dataset.txBg;
    txRebuild(sel);
    openTextPanel();
  });
  body.querySelector('#txBgPick').onclick = () => { txState.colorPick = 'bg'; openTextPanel(); };

  body.querySelector('#txGradSw').onclick = () => {
    pushHistory();
    sel.gradient = !sel.gradient;
    if (sel.gradient && !sel.gradientColor2) sel.gradientColor2 = '#38bdf8';
    txRebuild(sel);
    openTextPanel();
  };
}

function renderLayoutTab(body, sel) {
  const align = sel.align || 'center';
  const spacing = sel.letterSpacing || 0;
  const line = sel.lineHeight || 1.2;
  const pathNames = { none: 'None', arcUp: 'Arc Up', arcDown: 'Arc Down', wave: 'Wave' };
  const curPath = sel.textPath || 'none';

  body.innerHTML = `
    <div class="tx-inline-row">
      <div class="tx-row-lbl">Align</div>
      <div class="tx-align-grp">
        <button class="tx-align-btn ${align === 'left' ? 'active' : ''}" data-tx-align="left">
          <svg width="16" height="16" viewBox="0 0 24 24"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="14" y2="12"/><line x1="4" y1="18" x2="18" y2="18"/></svg>
        </button>
        <button class="tx-align-btn ${align === 'center' ? 'active' : ''}" data-tx-align="center">
          <svg width="16" height="16" viewBox="0 0 24 24"><line x1="4" y1="6" x2="20" y2="6"/><line x1="7" y1="12" x2="17" y2="12"/><line x1="5" y1="18" x2="19" y2="18"/></svg>
        </button>
        <button class="tx-align-btn ${align === 'right' ? 'active' : ''}" data-tx-align="right">
          <svg width="16" height="16" viewBox="0 0 24 24"><line x1="4" y1="6" x2="20" y2="6"/><line x1="10" y1="12" x2="20" y2="12"/><line x1="6" y1="18" x2="20" y2="18"/></svg>
        </button>
      </div>
    </div>

    <div class="tx-switch-row" style="border-top:none;padding-top:0">
      <div class="tx-switch-txt">
        <strong>Paragraph box</strong>
        <small>Wrap lines at the box edge</small>
      </div>
      <button class="mini-switch ${sel.paragraphBox ? 'on' : ''}" id="txParaSw"></button>
    </div>

    <div class="tx-inline-row">
      <div class="tx-row-lbl">Spacing</div>
      <input type="range" class="tx-slider" id="txSpaceSlider" min="-10" max="40" step="1" value="${spacing}">
      <div class="tx-num-box" id="txSpaceVal">${spacing}</div>
    </div>

    <div class="tx-inline-row">
      <div class="tx-row-lbl">Line</div>
      <input type="range" class="tx-slider" id="txLineSlider" min="0.7" max="2.4" step="0.1" value="${line}">
      <div class="tx-num-box" id="txLineVal">${Number(line).toFixed(1)}</div>
    </div>

    <div class="tx-switch-row">
      <div class="tx-switch-txt">
        <small style="margin-bottom:4px">Path Options</small>
        <strong>Path</strong>
      </div>
      <button class="tx-select-pill" id="txPathBtn">${pathNames[curPath] || 'None'} ▾</button>
    </div>
  `;

  body.querySelectorAll('[data-tx-align]').forEach(b => b.onclick = () => {
    pushHistory();
    sel.align = b.dataset.txAlign;
    txRebuild(sel);
    openTextPanel();
  });

  body.querySelector('#txParaSw').onclick = () => {
    pushHistory();
    sel.paragraphBox = !sel.paragraphBox;
    txRebuild(sel);
    openTextPanel();
  };

  const spInp = body.querySelector('#txSpaceSlider');
  const spVal = body.querySelector('#txSpaceVal');
  txSyncSliderFill(spInp);
  spInp.addEventListener('pointerdown', () => pushHistory());
  spInp.addEventListener('input', () => {
    sel.letterSpacing = parseInt(spInp.value, 10);
    spVal.textContent = sel.letterSpacing;
    txSyncSliderFill(spInp);
    txUpdateLive(sel);
  });
  spInp.addEventListener('change', () => saveProjects());

  const lnInp = body.querySelector('#txLineSlider');
  const lnVal = body.querySelector('#txLineVal');
  txSyncSliderFill(lnInp);
  lnInp.addEventListener('pointerdown', () => pushHistory());
  lnInp.addEventListener('input', () => {
    sel.lineHeight = parseFloat(lnInp.value);
    lnVal.textContent = sel.lineHeight.toFixed(1);
    txSyncSliderFill(lnInp);
    txUpdateLive(sel);
  });
  lnInp.addEventListener('change', () => saveProjects());

  body.querySelector('#txPathBtn').onclick = () => {
    openSheetModal('Text Path', [
      ['none', 'None', 'Straight baseline'],
      ['arcUp', 'Arc Up', 'Curve upward'],
      ['arcDown', 'Arc Down', 'Curve downward'],
      ['wave', 'Wave', 'Sine wave baseline']
    ].map(([k, label, sub]) => ({
      label, sub,
      fn: () => {
        pushHistory();
        sel.textPath = k;
        txRebuild(sel);
        openTextPanel();
      }
    })));
  };
}

function renderAnimatorTab(body, sel) {
  const anims = sel.animators || [];
  if (txState.editingAnimIdx !== null && anims[txState.editingAnimIdx]) {
    if (anims[txState.editingAnimIdx].type === 'flow' && typeof renderFlowAnimatorEditor === 'function') {
      renderFlowAnimatorEditor(body, sel, txState.editingAnimIdx);
      return;
    }
    if (anims[txState.editingAnimIdx].type === 'range' && typeof renderRangeAnimatorEditor === 'function') {
      renderRangeAnimatorEditor(body, sel, txState.editingAnimIdx);
      return;
    }
  }
  txState.editingAnimIdx = null;

  let html = '';
  if (!anims.length) {
    html += `<div class="tx-anim-empty">No animators yet.</div>`;
  } else {
    anims.forEach((a, i) => {
      const isCard = a.type === 'flow' || a.type === 'range';
      const en = a.enabled !== false;
      const tagLbl = a.type === 'range' ? 'Range' : 'Flow';
      html += isCard ? `
        <div class="tx-fl-head tx-fl-card-list" data-tx-openanim="${i}">
          <div class="tx-fl-hl">
            <span class="tx-fl-grip"><svg width="14" height="14" viewBox="0 0 24 24"><line x1="5" y1="9" x2="19" y2="9"/><line x1="5" y1="15" x2="19" y2="15"/></svg></span>
            <span class="tx-fl-tag">${tagLbl}</span>
            <span class="tx-fl-name editable" data-tx-renanim="${i}" title="Tap to rename">${escapeHtml(a.name)}</span>
          </div>
          <div class="tx-fl-hr">
            <button class="tx-fl-ibtn ${en ? 'on' : 'off'}" data-tx-eyeanim="${i}">
              ${en
                ? '<svg width="18" height="18" viewBox="0 0 24 24"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg>'
                : '<svg width="18" height="18" viewBox="0 0 24 24"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M1 1l22 22"/></svg>'}
            </button>
            <span class="tx-fl-ibtn"><svg width="16" height="16" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></span>
            <button class="tx-fl-ibtn del" data-tx-delanim="${i}">
              <svg width="17" height="17" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>
            </button>
          </div>
        </div>
      ` : `
        <div class="tx-anim-card" data-tx-openanim="${i}">
          <div><strong>${escapeHtml(a.name)}</strong><small>${escapeHtml(a.desc || '')}</small></div>
          <button class="drawer-mini-btn" data-tx-delanim="${i}" style="color:var(--danger)">Remove</button>
        </div>
      `;
    });
  }
  html += `<button class="tx-anim-add" id="txAddAnimBtn">+ Add Animator</button>`;
  body.innerHTML = html;

  body.querySelectorAll('[data-tx-eyeanim]').forEach(b => b.onclick = e => {
    e.stopPropagation();
    const a = sel.animators[Number(b.dataset.txEyeanim)];
    if (!a) return;
    pushHistory();
    a.enabled = a.enabled === false;
    txRebuild(sel);
    openTextPanel();
  });

  body.querySelectorAll('[data-tx-renanim]').forEach(el => el.onclick = e => {
    e.stopPropagation();
    const a = anims[Number(el.dataset.txRenanim)];
    if (a && typeof txStartInlineAnimRename === 'function') txStartInlineAnimRename(el, a);
  });

  body.querySelectorAll('[data-tx-openanim]').forEach(card => card.onclick = e => {
    if (e.target.closest('[data-tx-delanim]') || e.target.closest('[data-tx-eyeanim]') || e.target.closest('[data-tx-renanim]')) return;
    const idx = Number(card.dataset.txOpenanim);
    if (anims[idx] && (anims[idx].type === 'flow' || anims[idx].type === 'range')) {
      txState.editingAnimIdx = idx;
      openTextPanel();
    }
  });

  body.querySelectorAll('[data-tx-delanim]').forEach(b => b.onclick = e => {
    e.stopPropagation();
    pushHistory();
    sel.animators.splice(Number(b.dataset.txDelanim), 1);
    txRebuild(sel);
    openTextPanel();
  });

  body.querySelector('#txAddAnimBtn').onclick = () => {
    txState.pickingAnimator = true;
    openTextPanel();
  };
}

function renderAnimatorPickerView(sel) {

  textPanel.innerHTML = `
    <button class="tx-fp-rail" id="txApBackBtn" title="Back">
      <svg width="22" height="22" viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>
    </button>
    <div class="tx-ap-main">
      <div class="tx-ap-head">Add Animator</div>
      <div class="tx-ap-grid">
        <button class="tx-ap-card" id="txApFlow">
          <div class="tx-ap-prev flow"><span>A</span><span>b</span><span>c</span></div>
          <strong>Flow</strong>
          <small>Entrance in one go: Strength, Delay, FROM values</small>
        </button>
        <button class="tx-ap-card" id="txApRange">
          <div class="tx-ap-prev range"><span>A</span><span>b</span><span>c</span></div>
          <strong>Range</strong>
          <small>Properties driven by Range and Wiggly selectors</small>
        </button>
      </div>
      <button class="tx-ap-presets" id="txApPresetsBtn">
        <span>Presets</span>
        <svg width="16" height="16" viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg>
      </button>
    </div>
  `;

  textPanel.querySelector('#txApBackBtn').onclick = () => {
    txState.pickingAnimator = false;
    openTextPanel();
  };

  textPanel.querySelector('#txApFlow').onclick = () => {
    pushHistory();
    sel.animators = sel.animators || [];
    const fl = typeof createFlowAnimator === 'function' ? createFlowAnimator(sel) : { type: 'flow', name: 'Animation ' + (sel.animators.length + 1), strength: 100, delay: 50 };
    sel.animators.push(fl);
    txState.pickingAnimator = false;
    txState.editingAnimIdx = sel.animators.length - 1;
    txRebuild(sel);
    openTextPanel();
    showToast('Added ' + fl.name);
  };

  textPanel.querySelector('#txApRange').onclick = () => {
    pushHistory();
    sel.animators = sel.animators || [];
    const rg = typeof createRangeAnimator === 'function' ? createRangeAnimator(sel) : { type: 'range', name: 'Animator ' + (sel.animators.length + 1), props: {}, selectors: [] };
    sel.animators.push(rg);
    txState.pickingAnimator = false;
    txState.editingAnimIdx = sel.animators.length - 1;
    txRebuild(sel);
    openTextPanel();
    showToast('Added ' + rg.name);
  };

  textPanel.querySelector('#txApPresetsBtn').onclick = () => {
    if (typeof openTxPresetBrowser === 'function') { openTxPresetBrowser(sel); return; }
    openSheetModal('Animator Presets', FLOW_PRESETS.map(ap => ({
      label: ap.name,
      sub: ap.desc,
      fn: () => {
        pushHistory();
        sel.animators = sel.animators || [];
        sel.animators.push(createFlowFromPreset(sel, ap));
        txState.pickingAnimator = false;
        txRebuild(sel);
        openTextPanel();
        showToast(`Added ${ap.name}`);
      }
    })));
  };
}

function renderTextColorPickerView(sel, target) {
  const meta = target === 'stroke'
    ? { title: 'Stroke Color', key: 'strokeColor', def: '#facc15' }
    : (target === 'bg'
      ? { title: 'Background Color', key: 'bgColor', def: '#facc15' }
      : { title: 'Fill Color', key: 'color', def: '#ffffff' });
  const initHex = safeColor(sel[meta.key], meta.def);
  const hsv = typeof hexToHsv === 'function' ? hexToHsv(initHex) : { h: 0, s: 0, v: 1 };
  const loadPal = kfLoadPalette, savePal = kfSavePalette;
  let palette = loadPal();

  textPanel.innerHTML = `
    <button class="tx-fp-rail" id="txCpBack" title="Back">
      <svg width="22" height="22" viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>
    </button>
    <div class="tx-fp-main" style="padding:10px 12px;overflow-y:auto">
      <div class="sl-col-lbl">${meta.title}</div>
      <div class="sl-picker-grid" style="grid-template-columns:1fr 24px">
        <div class="sl-sv-box" id="txSvBox">
          <div class="sl-sv-white"></div>
          <div class="sl-sv-black"></div>
          <div class="sl-sv-thumb" id="txSvThumb"></div>
        </div>
        <div class="sl-vbar sl-hue-bar" id="txHueBar"><div class="sl-vbar-thumb" id="txHueThumb"></div></div>
      </div>
      <div class="sl-hex-row">
        <div class="sl-hex-swatch" id="txHexSw"></div>
        <input class="sl-hex-inp" id="txHexInp" type="text" maxlength="7" value="${initHex.toUpperCase()}">
      </div>
      <div class="sl-pal-row" id="txPalRow"></div>
    </div>
  `;

  textPanel.querySelector('#txCpBack').onclick = () => { txState.colorPick = null; openTextPanel(); };
  const svBox = textPanel.querySelector('#txSvBox'), svThumb = textPanel.querySelector('#txSvThumb');
  const hueBar = textPanel.querySelector('#txHueBar'), hueThumb = textPanel.querySelector('#txHueThumb');
  const hexSw = textPanel.querySelector('#txHexSw'), hexInp = textPanel.querySelector('#txHexInp');
  const palRow = textPanel.querySelector('#txPalRow');

  const sync = (apply = true) => {
    const hex = typeof hsvToHex === 'function' ? hsvToHex(hsv.h, hsv.s, hsv.v) : initHex;
    const pure = typeof hsvToHex === 'function' ? hsvToHex(hsv.h, 1, 1) : '#ff0000';
    svBox.style.background = pure;
    svThumb.style.left = (hsv.s * 100) + '%';
    svThumb.style.top = ((1 - hsv.v) * 100) + '%';
    hueThumb.style.top = ((hsv.h / 360) * 100) + '%';
    hexSw.style.background = hex;
    if (document.activeElement !== hexInp) hexInp.value = hex;
    if (apply) {
      sel[meta.key] = hex;
      if (target === 'stroke' && !sel.strokeWidth) sel.strokeWidth = 6;
      buildLayerVisual(sel);
      syncHierarchyAndTransforms();
    }
  };

  const bindDrag = (el, onPt) => {
    let down = false;
    const move = e => {
      const r = el.getBoundingClientRect();
      onPt(clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1), clamp((e.clientY - r.top) / Math.max(1, r.height), 0, 1));
      sync(true);
    };
    el.addEventListener('pointerdown', e => { down = true; pushHistory(); el.setPointerCapture(e.pointerId); move(e); });
    el.addEventListener('pointermove', e => { if (down) move(e); });
    const end = () => { if (down) { down = false; saveProjects(); } };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  };
  bindDrag(svBox, (x, y) => { hsv.s = x; hsv.v = 1 - y; });
  bindDrag(hueBar, (_, y) => { hsv.h = y * 359.9; });

  hexInp.addEventListener('input', () => {
    const v = hexInp.value.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(v) && typeof hexToHsv === 'function') {
      Object.assign(hsv, hexToHsv(v));
      sync(true);
      saveProjects();
    }
  });

  const renderPal = () => {
    palRow.innerHTML = `<div class="sl-pal-lbl">Saved<br>Palette</div><button class="sl-pal-add" id="txPalAdd" type="button">+</button>` +
      palette.map((c, i) => `<button class="sl-pal-dot" data-tp="${i}" style="background:${safeColor(c, '#ffffff')}" type="button"></button>`).join('') +
      `<span class="sl-pal-hint">Long-press to delete</span>`;
    palRow.querySelector('#txPalAdd').onclick = () => {
      const h = safeColor(sel[meta.key], meta.def).toUpperCase();
      if (!palette.includes(h)) { palette.unshift(h); if (palette.length > 12) palette.pop(); savePal(palette); renderPal(); showToast('Saved to palette'); }
    };
    palRow.querySelectorAll('[data-tp]').forEach(b => {
      let t = 0, held = false;
      b.addEventListener('pointerdown', () => { held = false; t = setTimeout(() => { held = true; palette.splice(+b.dataset.tp, 1); savePal(palette); renderPal(); showToast('Removed color'); }, 450); });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => b.addEventListener(ev, () => clearTimeout(t)));
      b.onclick = () => { if (held) return; pushHistory(); Object.assign(hsv, hexToHsv(palette[+b.dataset.tp])); sync(true); saveProjects(); };
    });
  };
  renderPal();
  sync(false);
}
