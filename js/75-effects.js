/* ===== 75. EFFECTS REGISTRY + STACK (window.kfFX) =====
   ADD AN EFFECT = ONE ENTRY IN EFFECTS. apply(layer, v) returns shader channels:
   brightness/contrast multiply; blur glow shadow shX shY shBlur tintAmt glitch rgbSplit vignette pixelate add; tint=[r,g,b] last wins. */
(function () {
  const hue = h => { const f = n => { const k = (n + h / 60) % 6; return 1 - Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5), f(3), f(1)]; };
  const EFFECTS = [
    { id: 'blur', name: 'Blur', icon: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8" stroke-dasharray="2 3"/>',
      params: [{ key: 'amount', label: 'Amount', min: 0, max: 40, default: 8 }],
      apply: (l, v) => ({ blur: v.amount / 800 }) },
    { id: 'glow', name: 'Glow', icon: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
      params: [{ key: 'amount', label: 'Amount', min: 0, max: 2, default: 0.6 }],
      apply: (l, v) => ({ glow: v.amount }) },
    { id: 'shadow', name: 'Drop Shadow', icon: '<rect x="4" y="4" width="11" height="11" rx="2.5"/><path d="M9 19h8a3 3 0 0 0 3-3V8"/>',
      params: [{ key: 'opacity', label: 'Opacity', min: 0, max: 1, default: 0.6 },
               { key: 'distance', label: 'Distance', min: 0, max: 60, default: 14 },
               { key: 'angle', label: 'Angle', min: -180, max: 180, default: -60 },
               { key: 'soft', label: 'Softness', min: 0, max: 30, default: 8 }],
      apply: (l, v) => { const a = v.angle * Math.PI / 180, d = v.distance / 600; return { shadow: v.opacity, shX: Math.cos(a) * d, shY: Math.sin(a) * d, shBlur: v.soft / 600 }; } },
    { id: 'tint', name: 'Color Tint', icon: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
      params: [{ key: 'hue', label: 'Hue', min: 0, max: 360, default: 200 },
               { key: 'amount', label: 'Amount', min: 0, max: 1, default: 0.5 }],
      apply: (l, v) => ({ tint: hue(v.hue), tintAmt: v.amount }) },
    { id: 'bc', name: 'Brightness / Contrast', icon: '<circle cx="12" cy="12" r="8"/><path d="M12 4v16"/>',
      params: [{ key: 'brightness', label: 'Brightness', min: 0.2, max: 2.2, default: 1.15 },
               { key: 'contrast', label: 'Contrast', min: 0.2, max: 2.2, default: 1.1 }],
      apply: (l, v) => ({ brightness: v.brightness, contrast: v.contrast }) },
    { id: 'glitch', name: 'Glitch', icon: '<path d="M4 8h10M10 12h10M4 16h8"/>',
      params: [{ key: 'amount', label: 'Amount', min: 0, max: 1, default: 0.5 }],
      apply: (l, v) => ({ glitch: v.amount, rgbSplit: v.amount * 0.6 }) },
    { id: 'pixelate', name: 'Pixelate', icon: '<rect x="4" y="4" width="7" height="7"/><rect x="13" y="13" width="7" height="7"/>',
      params: [{ key: 'amount', label: 'Blocks', min: 0, max: 1, default: 0.35 }],
      apply: (l, v) => ({ pixelate: v.amount }) },
    { id: 'vignette', name: 'Vignette', icon: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>',
      params: [{ key: 'amount', label: 'Amount', min: 0, max: 1, default: 0.55 }],
      apply: (l, v) => ({ vignette: v.amount }) }
  ];
  const REG = {}; EFFECTS.forEach(d => REG[d.id] = d);
  const MUL = { brightness: 1, contrast: 1 };
  const key = (fx, p) => 'fx_' + fx.uid + '_' + p.key;
  const svg = (p, s) => '<svg width="' + (s || 20) + '" height="' + (s || 20) + '" viewBox="0 0 24 24">' + p + '</svg>';

  function evalFx(layer) {
    const o = { brightness: 1, contrast: 1, blur: 0, glow: 0, shadow: 0, shX: 0, shY: 0, shBlur: 0, tint: [1, 1, 1], tintAmt: 0, glitch: 0, rgbSplit: 0, vignette: 0, pixelate: 0 };
    (layer.fxStack || []).forEach(fx => {
      const def = REG[fx.id]; if (!def || fx.on === false) return;
      const v = {}; def.params.forEach(p => { const x = layer[key(fx, p)]; v[p.key] = x !== undefined ? x : p.default; });
      const r = def.apply(layer, v) || {};
      Object.keys(r).forEach(k => { if (k in MUL) o[k] *= r[k]; else if (k === 'tint') o.tint = r[k]; else o[k] += r[k]; });
    });
    return o;
  }
  function setU(m, f) {
    const u = m.uniforms; if (!u.uFxBlur) return;
    u.uFxBlur.value = f.blur; u.uFxGlow.value = f.glow; u.uFxShOp.value = f.shadow;
    u.uFxShOff.value.set(f.shX, f.shY); u.uFxShBlur.value = f.shBlur;
    u.uFxTint.value.set(f.tint[0], f.tint[1], f.tint[2]); u.uFxTintAmt.value = f.tintAmt;
    u.uFxGlitch.value = f.glitch; u.uFxT.value = app.time;
  }
  function strip(sel, keys) {
    keys.forEach(k => { delete sel[k]; });
    if (!Array.isArray(sel.keyframes)) return;
    sel.keyframes.forEach(kf => { keys.forEach(k => { delete kf[k]; }); if (Array.isArray(kf.keys)) kf.keys = kf.keys.filter(k => keys.indexOf(k) < 0); });
    sel.keyframes = sel.keyframes.filter(kf => !Array.isArray(kf.keys) || kf.keys.length);
  }
  const keysOf = (fx) => (REG[fx.id] ? REG[fx.id].params.map(p => key(fx, p)) : []);
  let lastSig = '';
  const sigOf = sel => (sel.fxStack || []).map(fx => fx.uid + fx.on + keysOf(fx).map(k => sel[k]).join(',')).join('|');

  function openAdd(sel) {
    openSheetModal('Add Effect', []);
    sheetModalBody.innerHTML = '';
    const g = document.createElement('div'); g.className = 'fxg-grid';
    EFFECTS.forEach(def => {
      const b = document.createElement('button'); b.className = 'fxg-card';
      b.innerHTML = svg(def.icon, 26) + '<span>' + escapeHtml(def.name) + '</span>';
      b.onclick = () => {
        sheetModal.classList.remove('open');
        pushHistory();
        const fx = { uid: 'e' + Math.random().toString(36).slice(2, 7), id: def.id, on: true };
        sel.fxStack.push(fx);
        def.params.forEach(p => { sel[key(fx, p)] = p.default; });
        syncHierarchyAndTransforms(); saveProjects(); render();
        showToast('Added ' + def.name);
      };
      g.appendChild(b);
    });
    sheetModalBody.appendChild(g);
  }

  function dragInit(grip, card, stack, sel) {
    grip.addEventListener('pointerdown', e => {
      e.preventDefault(); grip.setPointerCapture(e.pointerId);
      const cards = [].slice.call(stack.children).filter(c => c.classList.contains('fxs-card'));
      const from = cards.indexOf(card), y0 = e.clientY; let to = from;
      card.classList.add('fxs-lift');
      const mv = ev => {
        card.style.transform = 'translateY(' + (ev.clientY - y0) + 'px)'; to = from;
        cards.forEach((c, i) => {
          if (i === from) return;
          const r = c.getBoundingClientRect(), mid = r.top + r.height / 2;
          if (i < from && ev.clientY < mid) to = Math.min(to, i);
          if (i > from && ev.clientY > mid) to = Math.max(to, i);
        });
      };
      const up = () => {
        grip.removeEventListener('pointermove', mv); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up);
        if (to !== from) { pushHistory(); const m = sel.fxStack.splice(from, 1)[0]; sel.fxStack.splice(to, 0, m); syncHierarchyAndTransforms(); saveProjects(); }
        render();
      };
      grip.addEventListener('pointermove', mv); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
    });
  }

  function render() {
    const sel = getSelectedLayer();
    if (!sel) { closeEffectsPanel(); return; }
    sel.fxStack = sel.fxStack || []; sel.effectsList = sel.effectsList || [];
    effectsPanel.classList.add('open');
    const empty = !sel.fxStack.length && !sel.effectsList.length;
    effectsPanel.innerHTML = '<div class="mv-rail"><div class="mv-rail-top"><button class="mv-rail-btn" id="fxCloseBtn" title="Close"><svg width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg></button></div><div></div></div>' +
      '<div class="fx-main"><div class="fx-body' + (empty ? ' empty' : '') + '">' +
      (empty ? '<div class="fx-empty-txt">No effects.<br>Tap + to add.</div>' : '<div class="fx-stack" id="fxStack"></div>') +
      '<button class="fx-add-btn" id="fxAddBtn">+ Add Effect</button></div></div>';
    effectsPanel.querySelector('#fxCloseBtn').onclick = () => { app.activeTool = null; renderEditor(); };
    effectsPanel.querySelector('#fxAddBtn').onclick = () => openAdd(sel);
    const stack = effectsPanel.querySelector('#fxStack');
    if (stack) {
      sel.fxStack.forEach(fx => {
        const def = REG[fx.id]; if (!def) return;
        const keys = keysOf(fx), card = document.createElement('div');
        card.className = 'fx-card fxs-card' + (fx.on === false ? ' fxs-off' : '');
        card.innerHTML = '<div class="fxs-head"><button class="fxs-grip" title="Reorder"><svg width="16" height="16" viewBox="0 0 24 24"><path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/></svg></button>' +
          '<strong class="fxs-name">' + svg(def.icon, 18) + escapeHtml(def.name) + '</strong>' +
          '<button class="fxs-kf" title="Keyframe">' + svg('<polygon points="12 3 21 12 12 21 3 12"/>', 16) + '</button>' +
          '<button class="mini-switch' + (fx.on === false ? '' : ' on') + '" title="On / Off"></button>' +
          '<button class="pr-del" title="Remove">✕</button></div><div class="fxs-body"></div>';
        const body = card.querySelector('.fxs-body');
        def.params.forEach(p => {
          const cur = sel[key(fx, p)] !== undefined ? sel[key(fx, p)] : p.default;
          body.appendChild(makeCustomSlider(p.label, cur, p.min, p.max, p.step || (p.max - p.min) / 100, v => { setProp(key(fx, p), v); lastSig = sigOf(sel); }));
        });
        const kf = card.querySelector('.fxs-kf'), syncKf = () => kf.classList.toggle('active', findKfIndex(sel, app.time, keys) >= 0);
        syncKf();
        kf.onclick = () => { toggleKeyframeAtPlayhead(keys, def.name); syncKf(); };
        card.querySelector('.mini-switch').onclick = e => { fx.on = fx.on === false; e.currentTarget.classList.toggle('on', fx.on); card.classList.toggle('fxs-off', !fx.on); syncHierarchyAndTransforms(); saveProjects(); };
        card.querySelector('.pr-del').onclick = () => { pushHistory(); strip(sel, keys); sel.fxStack.splice(sel.fxStack.indexOf(fx), 1); syncHierarchyAndTransforms(); saveProjects(); renderTimeline(); render(); };
        dragInit(card.querySelector('.fxs-grip'), card, stack, sel);
        stack.appendChild(card);
      });
      if (sel.effectsList.length) {
        const lb = document.createElement('div'); lb.className = 'fxs-sub'; lb.textContent = 'Older effects'; stack.appendChild(lb);
      }
    }
    if (sel.effectsList.length) {
      const host = stack || effectsPanel.querySelector('.fx-body');
      sel.effectsList.forEach((id, i) => {
        const d = FX_CATALOG.find(x => x.id === id); if (!d) return;
        const c = document.createElement('div'); c.className = 'fx-card';
        c.innerHTML = '<div class="fxs-head"><strong class="fxs-name">' + escapeHtml(d.name) + '</strong><button class="pr-del" title="Remove">✕</button></div>';
        c.querySelector('.pr-del').onclick = () => { pushHistory(); Object.assign(sel, d.reset); sel.effectsList.splice(i, 1); syncHierarchyAndTransforms(); saveProjects(); render(); };
        host.insertBefore(c, host.querySelector('.fx-add-btn'));
      });
    }
    lastSig = sigOf(sel);
  }
  function refresh() {
    if (!effectsPanel || !effectsPanel.classList.contains('open') || window._dialDragging) return;
    const sel = getSelectedLayer(); if (!sel || sigOf(sel) === lastSig) return;
    render();
  }
  window.openEffectsPanel = render;
  function registerPack(packId, list) {
    unregisterPack(packId);
    (list || []).forEach(def => {
      if (!def || !def.id || EFFECTS.some(e => e.id === def.id)) return;
      const ch = def.channels || {};
      EFFECTS.push({
        id: def.id, name: def.name || def.id, icon: def.icon || '<circle cx="12" cy="12" r="6"/>',
        _packId: packId, params: Array.isArray(def.params) ? def.params : [],
        apply: (l, v) => {
          const out = {};
          Object.entries(ch).forEach(([k, spec]) => {
            if (Array.isArray(spec)) out[k] = spec.slice();
            else if (typeof spec === 'number') out[k] = spec;
            else if (spec && typeof spec === 'object') {
              const pv = spec.param ? Number(v[spec.param] || 0) : 0;
              out[k] = (spec.base || 0) + pv * (spec.mul ?? 1);
            }
          });
          return out;
        }
      });
    });
    if (effectsPanel && effectsPanel.classList.contains('open')) render();
  }
  function unregisterPack(packId) {
    for (let i = EFFECTS.length - 1; i >= 0; i--) {
      if (EFFECTS[i]._packId === packId) EFFECTS.splice(i, 1);
    }
    if (effectsPanel && effectsPanel.classList.contains('open')) render();
  }
  window.kfFX = { EFFECTS, eval: evalFx, setU, refresh, registerPack, unregisterPack };
})();
