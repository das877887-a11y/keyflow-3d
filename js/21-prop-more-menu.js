/* ===== 21. BOTTOM-LEFT PROPERTY MORE POPOVER & EXPRESSIONS ===== */
const propMoreMenu = document.getElementById('propMoreMenu');

const pmState = {
  separateDims: false,
  moveMode: 'direct',
  anchorEl: null
};

function closePropMoreMenu() {
  if (propMoreMenu) propMoreMenu.classList.remove('open');
  pmState.anchorEl = null;
}

function pmActivePropInfo(sel) {
  const tp = document.getElementById('textPanel');
  if (tp && tp.classList.contains('open') && sel.type === 'text') {
    return {
      title: 'Text Style',
      keys: ['fontSize'],
      reset: () => {
        sel.fontSize = 48; sel.fontWeight = 400; sel.italic = false; sel.textCase = 'none';
        sel.letterSpacing = 0; sel.lineHeight = 1.2; sel.strokeWidth = 0; sel.bgColor = '';
        sel.gradient = false; sel.textPath = 'none';
        buildLayerVisual(sel);
        if (typeof refreshTextPanel === 'function') refreshTextPanel();
      }
    };
  }
  const f = (typeof mvState !== 'undefined' && mvState.focused) || 'pos';
  if (f === 'px' || f === 'py' || f === 'pz') {
    const lbl = f === 'px' ? 'Position X' : (f === 'py' ? 'Position Y' : 'Position Z');
    return { title: lbl, keys: [f], reset: () => { sel[f] = 0; } };
  }
  if (f === 'scale') return { title: 'Scale', keys: ['scale'], reset: () => { sel.scale = 1; } };
  if (f === 'rot') {
    const k = (typeof mvState !== 'undefined' && mvState.rotAxis) || 'rz';
    return { title: 'Rotation', keys: [k], reset: () => { sel[k] = 0; } };
  }
  if (f === 'opacity') return { title: 'Opacity', keys: ['opacity'], reset: () => { sel.opacity = 1; } };
  if (f === 'zoom') return { title: 'Zoom', keys: ['camDist'], reset: () => { sel.camDist = 7.5; } };
  if (f === 'fov') return { title: 'FOV', keys: ['fov'], reset: () => { sel.fov = 50; } };
  if (f === 'ax') return { title: 'Anchor X', keys: ['ax'], reset: () => { sel.ax = 50; } };
  if (f === 'ay') return { title: 'Anchor Y', keys: ['ay'], reset: () => { sel.ay = 50; } };
  const ax = (typeof mvState !== 'undefined' && mvState.posAxis) || 'px';
  return {
    title: 'Position',
    keys: pmState.separateDims ? [ax] : ['px', 'py', 'pz'],
    reset: () => {
      if (pmState.separateDims) sel[ax] = 0;
      else { sel.px = 0; sel.py = 0; sel.pz = 0; }
    }
  };
}

function evalExprString(expr, t, baseVal, seed = 0) {
  if (!expr || !expr.trim()) return baseVal;
  const s = expr.trim();
  const wMatch = s.match(/^wiggle\s*\(\s*([\d.]+)\s*,\s*([-\d.]+)\s*\)$/i);
  if (wMatch) {
    const freq = parseFloat(wMatch[1]) || 2;
    const amp = parseFloat(wMatch[2]) || 0;
    const n1 = Math.sin(t * freq * 6.28318 + 0.7 + seed) * 0.6 + Math.cos(t * freq * 11.13 + 2.1 + seed * 1.7) * 0.4;
    return baseVal + n1 * amp;
  }
  if (/^loop\s*\(\s*\)$/i.test(s)) {
    const dur = Math.max(0.2, (app.project && app.project.duration) || 5);
    return baseVal + Math.sin((t / dur) * Math.PI * 2 + seed) * 25;
  }
  const tMatch = s.match(/^time\s*\*\s*([-\d.]+)$/i);
  if (tMatch) return baseVal + t * (parseFloat(tMatch[1]) || 0);
  const num = Number(s);
  if (Number.isFinite(num)) return baseVal + num;
  return baseVal;
}

function getExprVal(layer, key, fallback = 0) {
  const base = layer[key] ?? fallback;
  const expr = layer && layer.expressions && layer.expressions[key];
  if (!expr) return base;
  const t = app.time || 0;
  const seed = key === 'py' ? 1.9 : (key === 'pz' ? 3.7 : 0);
  if (key === 'px' || key === 'py' || key === 'pz') {
    const pxScale = typeof mvPxScale === 'function' ? mvPxScale() : 100;
    return evalExprString(expr, t, base * pxScale, seed) / pxScale;
  }
  if (key === 'scale' || key === 'opacity') {
    return evalExprString(expr, t, base * 100, seed) / 100;
  }
  return evalExprString(expr, t, base, seed);
}

function pmOpenExpressionModal(sel, info) {
  sel.expressions = sel.expressions || {};
  const primaryKey = info.keys[0];
  const currentExpr = sel.expressions[primaryKey] || '';
  const presets = [
    ['', 'None (Keyframes only)', 'Use timeline & graph'],
    ['wiggle(3, 18)', 'wiggle(3, 18)', 'Organic motion jitter'],
    ['wiggle(6, 35)', 'wiggle(6, 35)', 'Fast camera/layer shake'],
    ['time * 45', 'time * 45', 'Continuous spin / drift'],
    ['loop()', 'loop()', 'Smooth cycle over duration']
  ];

  const applyExpr = val => {
    pushHistory();
    if (!val) info.keys.forEach(k => { delete sel.expressions[k]; });
    else info.keys.forEach(k => { sel.expressions[k] = val; });
    evaluateAll();
    saveProjects();
    if (typeof refreshMovePanel === 'function') refreshMovePanel();
    showToast(val ? `Expression: ${val}` : 'Expression cleared');
  };

  openSheetModal(`${info.title} Expression`, [
    ...presets.map(([val, label, sub]) => ({
      label,
      sub: currentExpr === val ? 'Active' : sub,
      fn: () => applyExpr(val)
    })),
    {
      label: 'Custom Expression...',
      sub: currentExpr || 'wiggle(freq, amp) / time * speed',
      fn: () => {
        const typed = window.prompt(`Expression for ${info.title} (e.g. wiggle(3, 20) or time * 30):`, currentExpr);
        if (typed === null) return;
        applyExpr(typed.trim());
      }
    }
  ]);
}

function renderPropMoreMenu() {
  const sel = getSelectedLayer();
  if (!sel) { closePropMoreMenu(); return; }
  const info = pmActivePropInfo(sel);
  const hasExpr = Boolean(sel.expressions && info.keys.some(k => sel.expressions[k]));

  const gearSvg = '<svg width="21" height="21" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01A1.65 1.65 0 0 0 10 3.09V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
  const exprSvg = '<svg width="21" height="21" viewBox="0 0 24 24"><path d="M8 5c-1.5 0-2 1-2 2.5v2c0 1.2-.8 2-2 2.5 1.2.5 2 1.3 2 2.5v2C6 18 6.5 19 8 19"/><path d="M16 5c1.5 0 2 1 2 2.5v2c0 1.2.8 2 2 2.5-1.2.5-2 1.3-2 2.5v2c0 1.5-.5 2.5-2 2.5"/><line x1="10" y1="12" x2="14" y2="12"/></svg>';

  propMoreMenu.innerHTML = `
    <div class="pm-title">${escapeHtml(info.title)}</div>
    <button class="pm-item ${pmState.separateDims ? 'active' : ''}" data-pm-act="sep">
      <span class="pm-item-left">${gearSvg}<span>Separate dimensions</span></span>
      <span class="pm-tag">${pmState.separateDims ? 'ON' : ''}</span>
    </button>
    <button class="pm-item ${pmState.moveMode === 'step' ? 'active' : ''}" data-pm-act="mode">
      <span class="pm-item-left">${gearSvg}<span>Move mode</span></span>
      <span class="pm-tag">${pmState.moveMode === 'step' ? 'STEP' : ''}</span>
    </button>
    <button class="pm-item" data-pm-act="reset">
      <span class="pm-item-left">${gearSvg}<span>Reset to default</span></span>
    </button>
    <button class="pm-item ${hasExpr ? 'active' : ''}" data-pm-act="expr">
      <span class="pm-item-left">${exprSvg}<span>Expression...</span></span>
      <span class="pm-tag">${hasExpr ? 'FX' : ''}</span>
    </button>
  `;

  propMoreMenu.querySelectorAll('[data-pm-act]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation();
      const act = btn.dataset.pmAct;
      closePropMoreMenu();
      if (act === 'sep') {
        pmState.separateDims = !pmState.separateDims;
        if (typeof openMovePanel === 'function') openMovePanel();
        showToast(pmState.separateDims ? 'Separate dimensions ON' : 'Separate dimensions OFF');
      } else if (act === 'mode') {
        pmState.moveMode = pmState.moveMode === 'direct' ? 'step' : 'direct';
        showToast(pmState.moveMode === 'step' ? 'Move mode: Step / Snap' : 'Move mode: Direct');
      } else if (act === 'reset') {
        pushHistory();
        info.reset();
        if (app.autoKey && sel.keyframes && sel.keyframes.length > 0) upsertKeyframe(sel, app.time);
        syncHierarchyAndTransforms();
        saveProjects();
        if (typeof refreshMovePanel === 'function') refreshMovePanel();
        showToast(`${info.title} reset to default`);
      } else if (act === 'expr') {
        pmOpenExpressionModal(sel, info);
      }
    };
  });
}

function togglePropMoreMenu(e, anchorEl) {
  e.stopPropagation();
  if (propMoreMenu.classList.contains('open') && pmState.anchorEl === anchorEl) {
    closePropMoreMenu();
    return;
  }
  pmState.anchorEl = anchorEl;
  renderPropMoreMenu();
  propMoreMenu.classList.add('open');
}

document.addEventListener('click', e => {
  if (
    propMoreMenu &&
    propMoreMenu.classList.contains('open') &&
    !propMoreMenu.contains(e.target) &&
    !(pmState.anchorEl && pmState.anchorEl.contains(e.target))
  ) {
    closePropMoreMenu();
  }
});
