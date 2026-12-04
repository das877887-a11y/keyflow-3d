/* ===== 38. TEXT RANGE ANIMATOR (SHELL + ADD PICKER + ENGINE) ===== */
const rangePanelState = {
  dials: [],
  scrollTop: 0,
  focusedKey: null,
  dragging: false,
  colorPick: null,
  scrollToProp: null
};
const RG_PALETTE_KEY = 'keyflow_solid_palette_v1';

const RANGE_PROP_DEFS = [
  { id: 'anchor',      label: 'Anchor Point', icon: '<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>', defaults: { ax: 0, ay: 0 } },
  { id: 'position',    label: 'Position',     icon: '<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>', defaults: { x: 0, y: 0, z: 0 } },
  { id: 'scale',       label: 'Scale',        icon: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>', defaults: { val: 100, x: 100, y: 100, separate: false } },
  { id: 'skew',        label: 'Skew',         icon: '<path d="M10 4h8M6 20h8M14 4l-4 16"/>', defaults: { angle: 0, axis: 0 } },
  { id: 'rotation',    label: 'Rotation',     icon: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>', defaults: { z: 0, x: 0, y: 0 } },
  { id: 'opacity',     label: 'Opacity',      icon: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" stroke="none"/>', defaults: { val: 0 } },
  { id: 'fillColor',   label: 'Fill Color',   icon: '<circle cx="12" cy="12" r="7" fill="currentColor" stroke="none"/>', defaults: { color: '#ff0000', alpha: 1, opacity: 100, rgbOpen: false } },
  { id: 'fillHsb',     label: 'Fill HSB',     icon: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/>', defaults: { h: 0, s: 0, b: 0 } },
  { id: 'strokeColor', label: 'Stroke Color', icon: '<circle cx="12" cy="12" r="7" stroke-width="2.4"/>', defaults: { color: '#ff0000', alpha: 1, opacity: 100, width: 4, rgbOpen: false } },
  { id: 'strokeHsb',   label: 'Stroke HSB',   icon: '<circle cx="12" cy="12" r="7" stroke-dasharray="3 2"/><circle cx="12" cy="12" r="2.5"/>', defaults: { h: 0, s: 0, b: 0 } },
  { id: 'tracking',    label: 'Tracking',     icon: '<path d="M5 17h14M8 14l-3 3 3 3M16 14l3 3-3 3M7 11l3-7 3 7M8.2 8.5h3.6M15 4l2.5 7L20 4"/>', defaults: { val: 0, type: 'beforeAfter' } },
  { id: 'charOffset',  label: 'Char Offset',  icon: '<path d="M4 7h10M9 7v11M15 11h5M17.5 8.5L20 11l-2.5 2.5"/>', defaults: { val: 0, range: 'preserveCase' } },
  { id: 'blur',        label: 'Blur',         icon: '<circle cx="12" cy="12" r="2.2" fill="currentColor"/><circle cx="12" cy="12" r="6" stroke-dasharray="2 3"/><circle cx="12" cy="12" r="9.5" stroke-dasharray="1.5 3.5"/>', defaults: { x: 0, y: 0 } }
];

const RANGE_SELECTOR_DEFS = [
  { id: 'range',      label: 'Range Selector',      icon: '<path d="M7 5H4v14h3M17 5h3v14h-3M9 12h6"/>' },
  { id: 'wiggly',     label: 'Wiggly Selector',     icon: '<path d="M3 13c2-6 4 6 6 0s4 6 6 0 4 6 6 0"/>' },
  { id: 'expression', label: 'Expression Selector', icon: '<path d="M8 7l-4 5 4 5M16 7l4 5-4 5M13 5l-2 14"/>' }
];

function createRangeAnimator(sel) {
  const count = (sel && Array.isArray(sel.animators) ? sel.animators.length : 0) + 1;
  return {
    id: 'rg-' + Date.now() + '-' + Math.floor(Math.random() * 999),
    type: 'range',
    name: 'Animator ' + count,
    desc: 'Properties driven by Range and Wiggly selectors',
    enabled: true,
    perChar3D: false,
    customName: false,
    anchorGrouping: 'char',
    groupAlignX: 0,
    groupAlignY: 0,
    props: {},
    selectors: [],
    propKfs: {}
  };
}

function normalizeRangeAnim(a, idx = 0) {
  if (!a) return createRangeAnimator(null);
  if (!a.id) a.id = 'rg-' + idx + '-' + Date.now();
  if (!a.name || a.name === 'Range') a.name = 'Animator ' + (idx + 1);
  if (a.enabled === undefined) a.enabled = true;
  if (a.perChar3D === undefined) a.perChar3D = false;
  if (a.customName === undefined) {
    a.customName = Boolean(a.name && !/^Animator \d+$/.test(a.name) && a.name !== 'Range');
  }
  if (!a.customName && a.props && Object.keys(a.props).length && typeof txAutoRangeName === 'function') {
    a.name = txAutoRangeName(a, idx);
  }
  if (!a.anchorGrouping) a.anchorGrouping = 'char';
  if (a.groupAlignX === undefined) a.groupAlignX = 0;
  if (a.groupAlignY === undefined) a.groupAlignY = 0;
  if (!a.props || typeof a.props !== 'object') a.props = {};
  if (!Array.isArray(a.selectors)) a.selectors = [];
  a.selectors.forEach(s => {
    if (s && s.kind === 'range') {
      if (!s.units) s.units = 'percentage';
      if (!s.basedOn) s.basedOn = 'chars';
      if (!s.mode) s.mode = 'add';
      if (s.amount === undefined) s.amount = 100;
      if (s.amountExpr === undefined) s.amountExpr = '';
      if (!s.shape) s.shape = 'square';
      if (s.smoothness === undefined) s.smoothness = 100;
      if (s.easeHigh === undefined) s.easeHigh = 0;
      if (s.easeLow === undefined) s.easeLow = 0;
      if (s.randomizeOrder === undefined) s.randomizeOrder = false;
      if (s.randomSeed === undefined) s.randomSeed = 0;
      if (s.advOpen === undefined) s.advOpen = false;
    } else if (s && s.kind === 'wiggly') {
      if (!s.mode) s.mode = 'intersect';
      if (!s.basedOn) s.basedOn = 'chars';
      if (s.maxAmt === undefined) s.maxAmt = 100;
      if (s.minAmt === undefined) s.minAmt = -100;
      if (s.wigglesPerSec === undefined) s.wigglesPerSec = 2;
      if (s.correlation === undefined) s.correlation = 50;
      if (s.temporalPhase === undefined) s.temporalPhase = 0;
      if (s.spatialPhase === undefined) s.spatialPhase = 0;
      if (s.lockDimensions === undefined) s.lockDimensions = false;
      if (s.randomSeed === undefined) s.randomSeed = s.seed ?? 0;
    } else if (s && s.kind === 'expression') {
      if (!s.mode) s.mode = 'add';
      if (!s.basedOn) s.basedOn = 'chars';
      if (s.amount === undefined) s.amount = 100;
      if (s.expr === undefined) s.expr = '';
    }
  });
  if (!a.propKfs || typeof a.propKfs !== 'object') a.propKfs = {};
  return a;
}

function txAutoRangeName(a, idx = 0) {
  const keys = Object.keys((a && a.props) || {});
  if (keys.length) {
    const labels = keys.map(k => {
      const d = RANGE_PROP_DEFS.find(x => x.id === k);
      return d ? d.label : k;
    });
    if (labels.length === 1) return labels[0];
    if (labels.length === 2) return labels[0] + ', ' + labels[1];
    return labels[0] + ' +' + (labels.length - 1);
  }
  if (a && Array.isArray(a.selectors) && a.selectors.length) {
    return a.selectors[0].name || ('Animator ' + (idx + 1));
  }
  return 'Animator ' + (idx + 1);
}

function txStartInlineAnimRename(nameEl, anim) {
  if (!nameEl || !anim || nameEl.querySelector('input')) return;
  const origText = anim.name || nameEl.textContent || '';
  const inp = document.createElement('input');
  inp.type = 'text';
  inp.className = 'tx-fl-name-inp';
  inp.value = origText;
  inp.maxLength = 32;
  nameEl.textContent = '';
  nameEl.appendChild(inp);
  inp.focus();
  inp.select();

  let finished = false;
  const finish = save => {
    if (finished) return;
    finished = true;
    const clean = inp.value.trim();
    if (save && clean && clean !== anim.name) {
      pushHistory();
      anim.name = clean;
      anim.customName = true;
      saveProjects();
      showToast('Renamed to ' + clean);
    }
    nameEl.textContent = anim.name || origText;
  };
  inp.addEventListener('click', e => e.stopPropagation());
  inp.addEventListener('pointerdown', e => e.stopPropagation());
  inp.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); finish(true); }
    else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
  });
  inp.addEventListener('blur', () => finish(true));
}

function createRangeSelectorItem(kind, existing) {
  const n = (existing || []).filter(s => s.kind === kind).length + 1;
  if (kind === 'wiggly') {
    return {
      id: 'ws-' + Date.now(), kind: 'wiggly', name: 'Wiggly Selector ' + n, enabled: true,
      mode: 'intersect', basedOn: 'chars', maxAmt: 100, minAmt: -100,
      wigglesPerSec: 2, correlation: 50, temporalPhase: 0, spatialPhase: 0,
      lockDimensions: false, randomSeed: 0
    };
  }
  if (kind === 'expression') {
    return {
      id: 'es-' + Date.now(), kind: 'expression', name: 'Expression Selector ' + n, enabled: true,
      mode: 'add', basedOn: 'chars', amount: 100, expr: 'Math.sin(time * 4 + textIndex * 0.6)'
    };
  }
  return {
    id: 'rs-' + Date.now(), kind: 'range', name: 'Range Selector ' + n, enabled: true,
    start: 0, end: 100, offset: 0, units: 'percentage', basedOn: 'chars', mode: 'add',
    amount: 100, amountExpr: '', shape: 'square', smoothness: 100, easeHigh: 0, easeLow: 0,
    randomizeOrder: false, randomSeed: 0, advOpen: false
  };
}

let _rgDropMenu = null;
function openRangeDropdown(anchorBtn, options, currentVal, onPick) {
  if (!_rgDropMenu) {
    _rgDropMenu = document.createElement('div');
    _rgDropMenu.className = 'tx-rg-pop';
    document.body.appendChild(_rgDropMenu);
    document.addEventListener('click', e => {
      if (_rgDropMenu.classList.contains('open') && !_rgDropMenu.contains(e.target) && _rgDropMenu._anchor !== e.target && !(_rgDropMenu._anchor && _rgDropMenu._anchor.contains(e.target))) {
        _rgDropMenu.classList.remove('open');
      }
    });
  }
  if (_rgDropMenu.classList.contains('open') && _rgDropMenu._anchor === anchorBtn) {
    _rgDropMenu.classList.remove('open');
    return;
  }
  _rgDropMenu._anchor = anchorBtn;
  _rgDropMenu.innerHTML = options.map(([val, lbl]) =>
    `<button class="tx-rg-pop-it ${val === currentVal ? 'active' : ''}" data-v="${val}">${lbl}</button>`
  ).join('');
  _rgDropMenu.querySelectorAll('[data-v]').forEach(b => b.onclick = e => {
    e.stopPropagation();
    _rgDropMenu.classList.remove('open');
    onPick(b.dataset.v);
  });
  _rgDropMenu.classList.add('open');
  const r = anchorBtn.getBoundingClientRect();
  const mw = Math.max(150, _rgDropMenu.offsetWidth || 168);
  const mh = _rgDropMenu.offsetHeight || (options.length * 42 + 12);
  let left = clamp(r.right - mw, 10, window.innerWidth - mw - 10);
  let top = r.top - mh - 6;
  if (top < 54) top = Math.min(window.innerHeight - mh - 10, r.bottom + 6);
  _rgDropMenu.style.left = Math.round(left) + 'px';
  _rgDropMenu.style.top = Math.round(top) + 'px';
}

function txEvalRangePropVal(a, key, fallback) {
  if (!a || !a.propKfs || !Array.isArray(a.propKfs[key]) || !a.propKfs[key].length) return fallback;
  const kfs = a.propKfs[key];
  kfs.sort((x, y) => x.time - y.time);
  const t = app.time || 0;
  if (t <= kfs[0].time) return kfs[0].value;
  if (t >= kfs[kfs.length - 1].time) return kfs[kfs.length - 1].value;
  for (let i = 0; i < kfs.length - 1; i++) {
    const k0 = kfs[i], k1 = kfs[i + 1];
    if (t >= k0.time && t <= k1.time) {
      const raw = (t - k0.time) / Math.max(0.0001, k1.time - k0.time);
      const e = typeof evalSegmentEase === 'function' ? evalSegmentEase(k0, raw) : raw;
      return k0.value + (k1.value - k0.value) * e;
    }
  }
  return fallback;
}

function txRangeShuffledIdx(uIdx, uCnt, seed) {
  if (uCnt <= 1) return 0;
  const order = [];
  for (let i = 0; i < uCnt; i++) {
    const h = Math.sin(((seed ?? 0) + 1) * 91.7 + i * 269.5) * 43758.5453;
    order.push({ i, k: h - Math.floor(h) });
  }
  order.sort((x, y) => x.k - y.k);
  return order.findIndex(o => o.i === uIdx);
}

function txRangeApplyEase(w, easeHigh, easeLow) {
  if (w <= 0 || w >= 1 || (!easeHigh && !easeLow)) return w;
  const eh = clamp((easeHigh || 0) / 100, -1, 1);
  const el = clamp((easeLow || 0) / 100, -1, 1);
  const x1 = clamp(0.33 + el * 0.33, 0, 1);
  const y1 = clamp(0.33 - el * 0.33, 0, 1);
  const x2 = clamp(0.67 - eh * 0.33, 0, 1);
  const y2 = clamp(0.67 + eh * 0.33, 0, 1);
  return typeof solveCubicBezier === 'function' ? solveCubicBezier(w, x1, y1, x2, y2) : w;
}

function txRangeCombine(hasPrev, total, w, mode) {
  if (!hasPrev) return mode === 'subtract' ? -w : w;
  if (mode === 'subtract') return total - w;
  if (mode === 'intersect') return total * w;
  if (mode === 'min') return Math.min(total, w);
  if (mode === 'max') return Math.max(total, w);
  if (mode === 'difference') return Math.abs(total - w);
  return total + w;
}

function txWiggleHash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return (s - Math.floor(s)) * 2 - 1;
}

function txWiggle1D(x, seed) {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return txWiggleHash(i + seed * 19.37) * (1 - u) + txWiggleHash(i + 1 + seed * 19.37) * u;
}

// shortcut: math-only parser for range expressions; blocks arbitrary JS execution
function txSafeEvalExpr(expr, vars) {
  const s = String(expr || "").trim();
  if (!s || s.length > 200) return NaN;
  const toks = s.match(/Math\.[a-zA-Z]+|[a-zA-Z_]\w*|\d*\.?\d+|[()+\-*/%,]/g);
  if (!toks || toks.join("") !== s.replace(/\s+/g, "")) return NaN;
  const FNS = { sin: Math.sin, cos: Math.cos, tan: Math.tan, abs: Math.abs, min: Math.min, max: Math.max, pow: Math.pow, sqrt: Math.sqrt, floor: Math.floor, ceil: Math.ceil, round: Math.round, sign: Math.sign, exp: Math.exp, log: Math.log };
  let i = 0;
  const peek = () => toks[i], next = () => toks[i++];
  function parseAdd() {
    let v = parseMul();
    while (peek() === "+" || peek() === "-") { const op = next(), r = parseMul(); v = op === "+" ? v + r : v - r; }
    return v;
  }
  function parseMul() {
    let v = parseUnary();
    while (peek() === "*" || peek() === "/" || peek() === "%") { const op = next(), r = parseUnary(); v = op === "*" ? v * r : (op === "/" ? v / r : v % r); }
    return v;
  }
  function parseUnary() {
    if (peek() === "-") { next(); return -parseUnary(); }
    if (peek() === "+") { next(); return parseUnary(); }
    return parseAtom();
  }
  function parseAtom() {
    const t = next();
    if (t === undefined) return NaN;
    if (t === "(") { const v = parseAdd(); return next() === ")" ? v : NaN; }
    if (/^\d|^\./.test(t)) return parseFloat(t);
    if (t === "Math.PI" || t === "PI") return Math.PI;
    if (Object.prototype.hasOwnProperty.call(vars, t)) return vars[t];
    const fnName = t.startsWith("Math.") ? t.slice(5) : t;
    if (Object.prototype.hasOwnProperty.call(FNS, fnName) && peek() === "(") {
      next();
      const args = [];
      if (peek() !== ")") { args.push(parseAdd()); while (peek() === ",") { next(); args.push(parseAdd()); } }
      return next() === ")" ? FNS[fnName](...args) : NaN;
    }
    return NaN;
  }
  const out = parseAdd();
  return (i === toks.length && Number.isFinite(out)) ? out : NaN;
}

function txRangeEvalWeight(a, item, counts, axisSalt = 0) {
  const sels = (a.selectors || []).filter(s => s && s.enabled !== false);
  if (!sels.length) return 1;
  let total = 0;
  let hasPrev = false;
  const nowT = app.time || 0;

  sels.forEach((s, si) => {
    let uIdx = item.allCharIdx ?? item.charUnitIdx;
    let uCnt = Math.max(1, counts.allChars || counts.chars);
    if (s.basedOn === 'charsNoSpace') { uIdx = item.charUnitIdx; uCnt = Math.max(1, counts.chars); }
    else if (s.basedOn === 'words') { uIdx = item.wordIdx; uCnt = Math.max(1, counts.words); }
    else if (s.basedOn === 'lines') { uIdx = item.lIdx; uCnt = Math.max(1, counts.lines); }

    if (s.kind === 'range') {
      const rSeed = txEvalRangePropVal(a, `sel_${si}_randomSeed`, s.randomSeed ?? 0);
      const effIdx = s.randomizeOrder ? txRangeShuffledIdx(uIdx, uCnt, rSeed) : uIdx;
      const st = txEvalRangePropVal(a, `sel_${si}_start`, s.start ?? 0);
      const en = txEvalRangePropVal(a, `sel_${si}_end`, s.end ?? 100);
      const off = txEvalRangePropVal(a, `sel_${si}_offset`, s.offset ?? 0);
      const isIdx = s.units === 'index';
      const pos = isIdx ? (effIdx + 0.5) : (((effIdx + 0.5) / uCnt) * 100);
      const inv = st > en;
      const lo = Math.min(st, en) + off;
      const hi = Math.max(st, en) + off;
      const shape = s.shape || 'square';

      let w = 0;
      if (shape === 'square') {
        w = (pos >= lo && pos <= hi) ? 1 : 0;
      } else if (shape === 'rampUp' || shape === 'rampDown') {
        const up = (shape === 'rampUp') !== inv;
        const t = pos <= lo ? 0 : (pos >= hi ? 1 : (pos - lo) / Math.max(0.0001, hi - lo));
        w = up ? t : (1 - t);
      } else if (pos >= lo && pos <= hi) {
        const u = (pos - lo) / Math.max(0.0001, hi - lo);
        if (shape === 'triangle') w = 1 - Math.abs(u * 2 - 1);
        else if (shape === 'round') w = Math.sin(u * Math.PI);
        else if (shape === 'smooth') w = 0.5 - 0.5 * Math.cos(u * Math.PI * 2);
      }

      const sm = clamp(txEvalRangePropVal(a, `sel_${si}_smoothness`, s.smoothness ?? 100) / 100, 0, 1);
      if (sm < 0.999) w = (w >= 0.5 ? 1 : 0) * (1 - sm) + w * sm;

      const eh = txEvalRangePropVal(a, `sel_${si}_easeHigh`, s.easeHigh ?? 0);
      const el = txEvalRangePropVal(a, `sel_${si}_easeLow`, s.easeLow ?? 0);
      w = txRangeApplyEase(w, eh, el);

      let amt = txEvalRangePropVal(a, `sel_${si}_amount`, s.amount ?? 100);
      const expr = (s.amountExpr || '').trim();
      if (expr) {
        const res = txSafeEvalExpr(expr, { value: amt, time: nowT, textIndex: uIdx + 1, textTotal: uCnt });
        if (Number.isFinite(res)) amt = res;
      }
      w *= amt / 100;
      total = txRangeCombine(hasPrev, total, w, s.mode || 'add');
      hasPrev = true;
    } else if (s.kind === 'wiggly') {
      const spd = txEvalRangePropVal(a, `sel_${si}_wigglesPerSec`, s.wigglesPerSec ?? 2);
      const maxA = txEvalRangePropVal(a, `sel_${si}_maxAmt`, s.maxAmt ?? 100) / 100;
      const minA = txEvalRangePropVal(a, `sel_${si}_minAmt`, s.minAmt ?? -100) / 100;
      const corr = clamp(txEvalRangePropVal(a, `sel_${si}_correlation`, s.correlation ?? 50) / 100, 0, 1);
      const tPhase = txEvalRangePropVal(a, `sel_${si}_temporalPhase`, s.temporalPhase ?? 0) / 360;
      const sPhase = txEvalRangePropVal(a, `sel_${si}_spatialPhase`, s.spatialPhase ?? 0) / 360;
      const rSeed = txEvalRangePropVal(a, `sel_${si}_randomSeed`, s.randomSeed ?? s.seed ?? 0);
      const axisOff = s.lockDimensions ? 0 : (axisSalt * 73.19);
      const tSample = nowT * spd + tPhase;
      const sharedN = txWiggle1D(tSample, (rSeed + 1) * 13.7 + axisOff);
      const unitN = txWiggle1D(tSample + sPhase * 2.5 + uIdx * 0.73, (rSeed + 1) * 29.3 + uIdx * 17.9 + axisOff);
      const n = sharedN * corr + unitN * (1 - corr);
      const w = minA + ((n + 1) * 0.5) * (maxA - minA);
      total = txRangeCombine(hasPrev, total, w, s.mode || 'intersect');
      hasPrev = true;
    } else if (s.kind === 'expression') {
      const amt = txEvalRangePropVal(a, `sel_${si}_amount`, s.amount ?? 100);
      let w = amt / 100;
      const expr = (s.expr || '').trim();
      if (expr) {
        const res = txSafeEvalExpr(expr, { value: amt, time: nowT, textIndex: uIdx + 1, textTotal: uCnt });
        if (Number.isFinite(res)) w = res / 100;
      }
      total = txRangeCombine(hasPrev, total, w, s.mode || 'add');
      hasPrev = true;
    }
  });
  return clamp(total, -2, 2);
}

function txApplyRangeAnim(rawA, aIdx, item, counts, st) {
  const a = normalizeRangeAnim(rawA, aIdx);
  const p = a.props;
  if (!p || !Object.keys(p).length) return;
  const hasUnlockedWiggly = (a.selectors || []).some(s => s && s.enabled !== false && s.kind === 'wiggly' && !s.lockDimensions);
  const w = txRangeEvalWeight(a, item, counts, 0);
  const wy = hasUnlockedWiggly ? txRangeEvalWeight(a, item, counts, 1) : w;
  const wz = hasUnlockedWiggly ? txRangeEvalWeight(a, item, counts, 2) : w;
  if (Math.abs(w) < 0.0005 && Math.abs(wy) < 0.0005 && Math.abs(wz) < 0.0005) return;

  const gx = txEvalRangePropVal(a, 'more_alignX', a.groupAlignX || 0) / 100;
  const gy = txEvalRangePropVal(a, 'more_alignY', a.groupAlignY || 0) / 100;
  const lh = item.lh || 60;
  if (a.anchorGrouping === 'word') {
    st.pivX = item.wordCenterX + gx * (item.wordW || item.cw) * 0.5;
    st.pivY = item.yBase + gy * lh * 0.5;
  } else if (a.anchorGrouping === 'line') {
    st.pivX = item.lineCenterX + gx * (item.lineW || item.cw) * 0.5;
    st.pivY = item.yBase + gy * lh * 0.5;
  } else if (a.anchorGrouping === 'all') {
    st.pivX = (counts.canvasW || 1024) * 0.5 + gx * (counts.blockW || 200) * 0.5;
    st.pivY = (counts.canvasH || 512) * 0.5 + gy * (counts.blockH || lh) * 0.5;
  } else {
    st.pivX = item.charCenter + gx * item.cw * 0.5;
    st.pivY = item.yBase + gy * lh * 0.5;
  }

  if (p.anchor) {
    st.pivX += txEvalRangePropVal(a, 'anchor_ax', p.anchor.ax || 0) * w;
    st.pivY += txEvalRangePropVal(a, 'anchor_ay', p.anchor.ay || 0) * wy;
  }
  if (p.position) {
    st.offX += txEvalRangePropVal(a, 'position_x', p.position.x || 0) * w;
    st.offY += txEvalRangePropVal(a, 'position_y', p.position.y || 0) * wy;
    if (a.perChar3D) {
      const pz = txEvalRangePropVal(a, 'position_z', p.position.z || 0) * wz;
      const persp = clamp(1 + pz * 0.0025, 0.15, 3);
      st.scaleX *= persp; st.scaleY *= persp;
    }
  }
  if (p.scale) {
    const useSep = Boolean(p.scale.separate);
    const sx = (useSep ? txEvalRangePropVal(a, 'scale_x', p.scale.x ?? 100) : txEvalRangePropVal(a, 'scale_val', p.scale.val ?? p.scale.x ?? 100)) / 100;
    const sy = (useSep ? txEvalRangePropVal(a, 'scale_y', p.scale.y ?? 100) : txEvalRangePropVal(a, 'scale_val', p.scale.val ?? p.scale.y ?? 100)) / 100;
    st.scaleX *= Math.max(0.01, 1 + (sx - 1) * w);
    st.scaleY *= Math.max(0.01, 1 + (sy - 1) * (useSep ? wy : w));
  }
  if (p.skew) {
    st.skewDeg += txEvalRangePropVal(a, 'skew_angle', p.skew.angle || 0) * w;
    st.skewAxis += txEvalRangePropVal(a, 'skew_axis', p.skew.axis || 0);
  }
  if (p.rotation) {
    st.rotDeg += txEvalRangePropVal(a, 'rotation_z', p.rotation.z || 0) * w;
    if (a.perChar3D) {
      st.rotX3D += txEvalRangePropVal(a, 'rotation_x', p.rotation.x || 0) * w;
      st.rotY3D += txEvalRangePropVal(a, 'rotation_y', p.rotation.y || 0) * w;
    }
  }
  if (p.opacity) {
    const op = clamp(txEvalRangePropVal(a, 'opacity_val', p.opacity.val ?? 0) / 100, 0, 1);
    st.alpha *= 1 + (op - 1) * clamp(w, 0, 1);
  }
  if (p.tracking) {
    const tVal = txEvalRangePropVal(a, 'tracking_val', p.tracking.val || 0) * w;
    const tType = p.tracking.type || 'beforeAfter';
    const len = item.lineLen || 1;
    if (tType === 'before') st.offX += (item.i - (len - 1)) * tVal;
    else if (tType === 'after') st.offX += item.i * tVal;
    else st.offX += (item.i - (len - 1) * 0.5) * tVal;
  }
  if (p.charOffset) {
    st.charShift += Math.round(txEvalRangePropVal(a, 'charOffset_val', p.charOffset.val || 0) * w);
    st.charRange = p.charOffset.range || 'preserveCase';
  }
  if (p.blur) {
    st.blurX += Math.max(0, txEvalRangePropVal(a, 'blur_x', p.blur.x ?? p.blur.val ?? 0) * Math.abs(w));
    st.blurY += Math.max(0, txEvalRangePropVal(a, 'blur_y', p.blur.y ?? p.blur.val ?? 0) * Math.abs(wy));
  }
  if (p.fillColor) {
    const fc = p.fillColor;
    const baseRgb = rgHexToRgb(st.fillOverride || counts.baseColor || '#ffffff');
    const defRgb = rgHexToRgb(fc.color || '#ff0000');
    const tr = clamp(Math.round(txEvalRangePropVal(a, 'fillColor_r', defRgb.r)), 0, 255);
    const tg = clamp(Math.round(txEvalRangePropVal(a, 'fillColor_g', defRgb.g)), 0, 255);
    const tb = clamp(Math.round(txEvalRangePropVal(a, 'fillColor_b', defRgb.b)), 0, 255);
    const fOp = clamp(txEvalRangePropVal(a, 'fillColor_op', fc.opacity ?? 100) / 100, 0, 1);
    const cw = clamp(w, 0, 1);
    const mix = cw * clamp(fc.alpha ?? 1, 0, 1);
    if (mix > 0.005) st.fillOverride = rgRgbToHex(baseRgb.r + (tr - baseRgb.r) * mix, baseRgb.g + (tg - baseRgb.g) * mix, baseRgb.b + (tb - baseRgb.b) * mix);
    st.fillAlpha *= 1 + (fOp - 1) * cw;
  }
  if (p.fillHsb) {
    const h = txEvalRangePropVal(a, 'fillHsb_h', p.fillHsb.h || 0) * w;
    const s = txEvalRangePropVal(a, 'fillHsb_s', p.fillHsb.s || 0) * w;
    const b = txEvalRangePropVal(a, 'fillHsb_b', p.fillHsb.b || 0) * w;
    if (Math.abs(h) > 0.5 || Math.abs(s) > 0.5 || Math.abs(b) > 0.5) {
      st.fillOverride = rgShiftHsb(st.fillOverride || counts.baseColor || '#ffffff', h, s, b);
    }
  }
  if (p.strokeColor) {
    const sc = p.strokeColor;
    const baseRgb = rgHexToRgb(st.strokeOverride || counts.baseStroke || '#000000');
    const defRgb = rgHexToRgb(sc.color || '#ff0000');
    const tr = clamp(Math.round(txEvalRangePropVal(a, 'strokeColor_r', defRgb.r)), 0, 255);
    const tg = clamp(Math.round(txEvalRangePropVal(a, 'strokeColor_g', defRgb.g)), 0, 255);
    const tb = clamp(Math.round(txEvalRangePropVal(a, 'strokeColor_b', defRgb.b)), 0, 255);
    const sOp = clamp(txEvalRangePropVal(a, 'strokeColor_op', sc.opacity ?? 100) / 100, 0, 1);
    const cw = clamp(w, 0, 1);
    const mix = cw * clamp(sc.alpha ?? 1, 0, 1);
    if (mix > 0.005) {
      st.strokeOverride = rgRgbToHex(baseRgb.r + (tr - baseRgb.r) * mix, baseRgb.g + (tg - baseRgb.g) * mix, baseRgb.b + (tb - baseRgb.b) * mix);
    }
    st.strokeAlpha *= 1 + (sOp - 1) * cw;
  }
  if (p.strokeHsb) {
    const h = txEvalRangePropVal(a, 'strokeHsb_h', p.strokeHsb.h || 0) * w;
    const s = txEvalRangePropVal(a, 'strokeHsb_s', p.strokeHsb.s || 0) * w;
    const b = txEvalRangePropVal(a, 'strokeHsb_b', p.strokeHsb.b || 0) * w;
    if (Math.abs(h) > 0.5 || Math.abs(s) > 0.5 || Math.abs(b) > 0.5) {
      st.strokeOverride = rgShiftHsb(st.strokeOverride || counts.baseStroke || '#ffffff', h, s, b);
    }
  }
}

function rgHexToRgb(hex) {
  const s = String(hex || '#ffffff').replace('#', '');
  const f = s.length === 3 ? s.split('').map(c => c + c).join('') : s.padEnd(6, '0');
  const n = parseInt(f.slice(0, 6), 16) || 0;
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgRgbToHex(r, g, b) {
  const h = v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
  return '#' + h(r) + h(g) + h(b);
}

function rgHexToHsv(hex) {
  if (typeof hexToHsv === 'function') return hexToHsv(hex);
  const { r, g, b } = rgHexToRgb(hex);
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn), d = max - min;
  let h = 0;
  if (d) {
    if (max === rn) h = 60 * (((gn - bn) / d) % 6);
    else if (max === gn) h = 60 * ((bn - rn) / d + 2);
    else h = 60 * ((rn - gn) / d + 4);
  }
  if (h < 0) h += 360;
  return { h, s: max ? d / max : 0, v: max };
}

function rgHsvToHex(h, s, v) {
  if (typeof hsvToHex === 'function') return hsvToHex(h, s, v);
  const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return rgRgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

function txShiftRangeChar(ch, shift, mode) {
  if (!ch || !shift || /\s/.test(ch)) return ch;
  const code = ch.codePointAt(0);
  if (mode === 'fullUnicode') {
    let next = code + shift;
    if (next < 33) next = 33 + (((next - 33) % 94) + 94) % 94;
    if (next >= 127 && next <= 160) next += (shift > 0 ? 34 : -34);
    if (next > 0xFFEF) next = 0xFFEF;
    try { return String.fromCodePoint(next); } catch { return ch; }
  }
  if (code >= 65 && code <= 90) return String.fromCharCode(65 + (((code - 65 + shift) % 26) + 26) % 26);
  if (code >= 97 && code <= 122) return String.fromCharCode(97 + (((code - 97 + shift) % 26) + 26) % 26);
  if (code >= 48 && code <= 57) return String.fromCharCode(48 + (((code - 48 + shift) % 10) + 10) % 10);
  return ch;
}

function rgShiftHsb(hex, dh, ds, db) {
  const hsv = rgHexToHsv(hex);
  const nh = ((hsv.h + dh) % 360 + 360) % 360;
  const ns = clamp(hsv.s + ds / 100, 0, 1);
  const nv = clamp(hsv.v + db / 100, 0, 1);
  return rgHsvToHex(nh, ns, nv);
}

function rgLoadPalette() {
  try {
    const arr = JSON.parse(localStorage.getItem(RG_PALETTE_KEY) || 'null');
    if (Array.isArray(arr) && arr.length) return arr;
  } catch {}
  return ['#8FE3C6', '#ef4444'];
}

function rgSavePalette(arr) {
  try { localStorage.setItem(RG_PALETTE_KEY, JSON.stringify(arr)); } catch {}
}

function renderRangeColorPicker(main, body, sel, a, propId) {
  const pv = a.props && a.props[propId];
  if (!pv) { rangePanelState.colorPick = null; openTextPanel(); return; }
  const tabs = main.querySelector('.tx-tabs');
  if (tabs) tabs.style.display = 'none';
  const oldHead = main.querySelector('.tx-fl-head, .tx-rg-cphead');
  if (oldHead) oldHead.remove();

  const title = propId === 'strokeColor' ? 'Stroke Color' : 'Fill Color';
  const head = document.createElement('div');
  head.className = 'tx-rg-cphead';
  head.innerHTML = `<button class="tx-rg-cpback" id="txRgCpBack" type="button"><svg width="19" height="19" viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg></button><span>${title}</span>`;
  main.insertBefore(head, body);
  head.querySelector('#txRgCpBack').onclick = () => {
    rangePanelState.colorPick = null;
    openTextPanel();
  };

  const hsv = rgHexToHsv(pv.color || '#ff0000');
  let alpha = clamp(pv.alpha ?? 1, 0, 1);
  let palette = rgLoadPalette();

  body.classList.add('tx-fl-body');
  body.innerHTML = `
    <div class="sl-picker-grid">
      <div class="sl-sv-box" id="rgSvBox">
        <div class="sl-sv-white"></div>
        <div class="sl-sv-black"></div>
        <div class="sl-sv-thumb" id="rgSvThumb"></div>
      </div>
      <div class="sl-vbar sl-hue-bar" id="rgHueBar"><div class="sl-vbar-thumb" id="rgHueThumb"></div></div>
      <div class="sl-vbar sl-alpha-bar" id="rgAlphaBar"><div class="sl-alpha-fill" id="rgAlphaFill"></div><div class="sl-vbar-thumb" id="rgAlphaThumb"></div></div>
    </div>
    <div class="sl-hex-row">
      <div class="sl-hex-swatch" id="rgHexSw"></div>
      <input class="sl-hex-inp" id="rgHexInp" type="text" maxlength="7" value="${safeColor(pv.color, '#ff0000').toUpperCase()}">
      <span class="sl-alpha-txt" id="rgAlphaTxt">${Math.round(alpha * 100)}%</span>
      <label class="sl-drop-btn" title="Pick color">
        <svg width="18" height="18" viewBox="0 0 24 24"><path d="M19 5a2.83 2.83 0 0 0-4 0l-9 9-2 5 5-2 9-9a2.83 2.83 0 0 0 0-4z"/><path d="M13 7l4 4"/></svg>
        <input type="color" id="rgNativeCol" value="${safeColor(pv.color, '#ff0000')}">
      </label>
    </div>
    <div class="sl-pal-row" id="rgPalRow"></div>
  `;

  const svBox = body.querySelector('#rgSvBox');
  const svThumb = body.querySelector('#rgSvThumb');
  const hueBar = body.querySelector('#rgHueBar');
  const hueThumb = body.querySelector('#rgHueThumb');
  const alphaBar = body.querySelector('#rgAlphaBar');
  const alphaFill = body.querySelector('#rgAlphaFill');
  const alphaThumb = body.querySelector('#rgAlphaThumb');
  const hexSw = body.querySelector('#rgHexSw');
  const hexInp = body.querySelector('#rgHexInp');
  const alphaTxt = body.querySelector('#rgAlphaTxt');
  const nativeCol = body.querySelector('#rgNativeCol');
  const palRow = body.querySelector('#rgPalRow');

  const syncUI = (commit = true) => {
    const hex = rgHsvToHex(hsv.h, hsv.s, hsv.v);
    const pureHue = rgHsvToHex(hsv.h, 1, 1);
    pv.color = hex;
    pv.alpha = alpha;
    svBox.style.background = pureHue;
    svThumb.style.left = (hsv.s * 100) + '%';
    svThumb.style.top = ((1 - hsv.v) * 100) + '%';
    hueThumb.style.top = ((hsv.h / 360) * 100) + '%';
    alphaFill.style.background = `linear-gradient(to bottom, ${hex}, transparent)`;
    alphaThumb.style.top = ((1 - alpha) * 100) + '%';
    hexSw.style.background = hex;
    hexSw.style.opacity = String(alpha);
    if (document.activeElement !== hexInp) hexInp.value = hex.toUpperCase();
    nativeCol.value = hex;
    alphaTxt.textContent = Math.round(alpha * 100) + '%';
    if (commit && typeof txRefreshAnimTexture === 'function') txRefreshAnimTexture(sel);
  };

  const renderPal = () => {
    palRow.innerHTML = `<span class="sl-pal-lbl">Saved<br>Palette</span><button class="sl-pal-add" id="rgPalAdd" type="button">+</button>` +
      palette.map((c, idx) => `<button class="sl-pal-dot" data-pidx="${idx}" style="background:${c}" type="button"></button>`).join('') +
      `<span class="sl-pal-hint">Long-press to delete</span>`;
    palRow.querySelector('#rgPalAdd').onclick = () => {
      const hex = (pv.color || '#ff0000').toLowerCase();
      if (!palette.includes(hex)) { palette.push(hex); rgSavePalette(palette); renderPal(); }
      showToast('Saved to palette');
    };
    palRow.querySelectorAll('[data-pidx]').forEach(dot => {
      let ht = 0, held = false;
      dot.addEventListener('pointerdown', () => {
        held = false;
        ht = setTimeout(() => {
          held = true;
          palette.splice(Number(dot.dataset.pidx), 1);
          rgSavePalette(palette);
          renderPal();
          showToast('Removed swatch');
        }, 450);
      });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => dot.addEventListener(ev, () => clearTimeout(ht)));
      dot.onclick = () => {
        if (held) return;
        pushHistory();
        Object.assign(hsv, rgHexToHsv(palette[Number(dot.dataset.pidx)]));
        syncUI(true);
        saveProjects();
      };
    });
  };

  const bindDrag = (el, onPt) => {
    let active = false;
    const handle = e => {
      const r = el.getBoundingClientRect();
      onPt(clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1), clamp((e.clientY - r.top) / Math.max(1, r.height), 0, 1));
      syncUI(true);
    };
    el.addEventListener('pointerdown', e => { active = true; pushHistory(); el.setPointerCapture(e.pointerId); handle(e); });
    el.addEventListener('pointermove', e => { if (active) handle(e); });
    const end = () => { if (active) { active = false; saveProjects(); } };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  };

  bindDrag(svBox, (fx, fy) => { hsv.s = fx; hsv.v = 1 - fy; });
  bindDrag(hueBar, (_fx, fy) => { hsv.h = fy * 360; });
  bindDrag(alphaBar, (_fx, fy) => { alpha = Number((1 - fy).toFixed(2)); });

  hexInp.addEventListener('input', () => {
    const v = hexInp.value.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(v)) {
      Object.assign(hsv, rgHexToHsv(v));
      syncUI(true);
      saveProjects();
    }
  });
  nativeCol.addEventListener('input', e => {
    Object.assign(hsv, rgHexToHsv(e.target.value));
    syncUI(true);
    saveProjects();
  });

  renderPal();
  syncUI(false);
}

function txMeasureTextNormBounds(layer) {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  const rawText = typeof txApplyCase === 'function' ? txApplyCase(layer.text || 'Keyflow Text', layer.textCase || 'none') : (layer.text || 'Keyflow Text');
  const weight = layer.fontWeight || 400;
  const italic = layer.italic ? 'italic ' : '';
  const family = layer.font || '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const baseFontSize = Math.round(clamp(92 * ((layer.fontSize || 48) / 48), 28, 210));
  const spacingPx = (layer.letterSpacing || 0) * 1.4;
  const lineMult = layer.lineHeight || 1.2;
  const align = layer.align || 'center';
  ctx.font = `${italic}${weight} ${baseFontSize}px ${family}`;
  const lines = rawText.split('\n');
  const maxW = Math.min(980, Math.max(40, ...lines.map(l => typeof txMeasureSpaced === 'function' ? txMeasureSpaced(ctx, l, spacingPx) : ctx.measureText(l).width)));
  const totalH = Math.min(480, Math.max(baseFontSize * 0.9, lines.length * baseFontSize * lineMult));
  const leftPx = align === 'left' ? 96 : (align === 'right' ? 1024 - 96 - maxW : (1024 - maxW) * 0.5);
  const topPx = (512 - totalH) * 0.5;
  return {
    uL: clamp((leftPx - 14) / 1024, 0.02, 0.96),
    uR: clamp((leftPx + maxW + 14) / 1024, 0.04, 0.98),
    vT: clamp((topPx - 10) / 512, 0.04, 0.94),
    vB: clamp((topPx + totalH + 10) / 512, 0.06, 0.96)
  };
}

function updateRangeViewportOverlay(sel, a) {
  let svg = document.getElementById('rangeOverlaySvg');
  if (!svg && typeof canvasShell !== 'undefined' && canvasShell) {
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'rangeOverlaySvg';
    svg.setAttribute('class', 'range-overlay-svg');
    canvasShell.appendChild(svg);
  }
  if (!svg) return;
  if (!rangePanelState.dragging || !sel || !a || app.free3DMode) {
    svg.innerHTML = '';
    return;
  }
  const rs = (a.selectors || []).find(s => s && s.kind === 'range' && s.enabled !== false);
  const obj = objectMap.get(sel.id);
  if (!rs || !obj || !obj.visible) { svg.innerHTML = ''; return; }

  scene.updateMatrixWorld(true);
  mainCamera.updateMatrixWorld(true);
  const w = canvasShell.clientWidth, h = canvasShell.clientHeight;
  if (w <= 0 || h <= 0) return;

  const nb = txMeasureTextNormBounds(sel);
  const si = a.selectors.indexOf(rs);
  const st = txEvalRangePropVal(a, `sel_${si}_start`, rs.start ?? 0);
  const en = txEvalRangePropVal(a, `sel_${si}_end`, rs.end ?? 100);
  const off = txEvalRangePropVal(a, `sel_${si}_offset`, rs.offset ?? 0);
  const denom = rs.units === 'index' ? Math.max(1, (sel.text || 'Text').replace(/\n/g, '').length) : 100;
  const f1 = clamp((st + off) / denom, 0, 1);
  const f2 = clamp((en + off) / denom, 0, 1);
  const u1 = nb.uL + (nb.uR - nb.uL) * f1;
  const u2 = nb.uL + (nb.uR - nb.uL) * f2;

  const front = obj.children[obj.children.length - 1] || obj;
  const planeW = 5.0, planeH = 2.5;
  const projUV = (u, v) => {
    const pt = new THREE.Vector3((u - 0.5) * planeW, (0.5 - v) * planeH, 0);
    pt.applyMatrix4(front.matrixWorld).project(mainCamera);
    return [(pt.x * 0.5 + 0.5) * w, (-pt.y * 0.5 + 0.5) * h];
  };

  const drawBracket = (u, dir) => {
    const [tx, ty] = projUV(u, nb.vT);
    const [bx, by] = projUV(u, nb.vB);
    const cap = dir * 10;
    return `<path d="M ${(tx + cap).toFixed(1)} ${ty.toFixed(1)} L ${tx.toFixed(1)} ${ty.toFixed(1)} L ${bx.toFixed(1)} ${by.toFixed(1)} L ${(bx + cap).toFixed(1)} ${by.toFixed(1)}" fill="none" stroke="#8FE3C6" stroke-width="2.2" stroke-linecap="square" stroke-linejoin="miter"/>`;
  };

  svg.innerHTML = Math.abs(u1 - u2) < 0.005
    ? drawBracket(u1, 1) + drawBracket(u1, -1)
    : drawBracket(u1, 1) + drawBracket(u2, -1);
}

function txSyncRangeKfBtn(btn) {
  const sel = getSelectedLayer();
  if (!sel || txState.tab !== 'animator' || txState.editingAnimIdx === null) return false;
  const a = sel.animators && sel.animators[txState.editingAnimIdx];
  if (!a || a.type !== 'range') return false;
  const k = rangePanelState.focusedKey;
  const kfs = (k && a.propKfs && Array.isArray(a.propKfs[k])) ? a.propKfs[k] : [];
  const onKf = kfs.some(x => Math.abs(x.time - app.time) <= 0.06);
  btn.classList.toggle('kf-remove', onKf);
  btn.classList.toggle('kf-add', Boolean(k && !onKf));
  return true;
}

function txHandleRangeKfBtn() {
  const sel = getSelectedLayer();
  if (!sel || txState.tab !== 'animator' || txState.editingAnimIdx === null) return false;
  const a = sel.animators && sel.animators[txState.editingAnimIdx];
  if (!a || a.type !== 'range') return false;
  const k = rangePanelState.focusedKey;
  if (!k) { showToast('Tap a Range property dial first'); return true; }
  normalizeRangeAnim(a, txState.editingAnimIdx);
  if (!Array.isArray(a.propKfs[k])) a.propKfs[k] = [];
  const kfs = a.propKfs[k];
  const curVal = rangePanelState.getFocusedVal ? rangePanelState.getFocusedVal() : 0;
  pushHistory();
  const idx = kfs.findIndex(x => Math.abs(x.time - app.time) <= 0.06);
  if (idx >= 0) {
    kfs.splice(idx, 1);
    showToast('Keyframe removed');
  } else {
    kfs.push({ time: Number(app.time.toFixed(2)), value: curVal });
    kfs.sort((x, y) => x.time - y.time);
    showToast('Keyframe added');
  }
  if (typeof txRefreshAnimTexture === 'function') txRefreshAnimTexture(sel);
  saveProjects();
  renderTimeline();
  refreshRangeDials();
  return true;
}

function refreshRangeDials() {
  if (!rangePanelState.dials.length) return;
  const sel = getSelectedLayer();
  if (!sel || txState.tab !== 'animator' || txState.editingAnimIdx === null) return;
  const a = sel.animators && sel.animators[txState.editingAnimIdx];
  if (!a || a.type !== 'range') return;
  rangePanelState.dials.forEach(d => d.render());
  textPanel.querySelectorAll('.tx-fl-kfi[data-rg-kfi]').forEach(el => {
    const kfs = (a.propKfs && a.propKfs[el.dataset.rgKfi]) || [];
    el.classList.toggle('show', kfs.length > 0);
    el.classList.toggle('on', kfs.some(k => Math.abs(k.time - app.time) <= 0.06));
  });
  textPanel.querySelectorAll('.tx-rg-dot[data-rg-dot]').forEach(dot => {
    const id = dot.dataset.rgDot;
    const pv = a.props && a.props[id];
    if (!pv) return;
    const base = rgHexToRgb(pv.color || '#ff0000');
    const r = txEvalRangePropVal(a, id + '_r', base.r);
    const g = txEvalRangePropVal(a, id + '_g', base.g);
    const b = txEvalRangePropVal(a, id + '_b', base.b);
    dot.style.background = rgRgbToHex(r, g, b);
  });
}

function renderRangeAddPickerView(sel) {
  const animIdx = txState.editingAnimIdx;
  const a = sel.animators && sel.animators[animIdx];
  if (!a || a.type !== 'range') { txState.pickingRangeAdd = false; openTextPanel(); return; }
  normalizeRangeAnim(a, animIdx);

  textPanel.innerHTML = `
    <button class="tx-fp-rail" id="txRaBackBtn" title="Back">
      <svg width="22" height="22" viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>
    </button>
    <div class="tx-ra-main">
      <div class="tx-ra-sec">Property</div>
      <div class="tx-ra-grid">
        ${RANGE_PROP_DEFS.map(d => `
          <button class="tx-ra-tile ${a.props[d.id] ? 'added' : ''}" data-ra-prop="${d.id}">
            <svg width="17" height="17" viewBox="0 0 24 24">${d.icon}</svg>
            <span>${d.label}</span>
          </button>
        `).join('')}
        <div class="tx-ra-tile tx-ra-3d" id="txRaPerChar3D">
          <div class="tx-ra-3dl">
            <svg width="17" height="17" viewBox="0 0 24 24"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 21v-9m8-4.5L12 12 4 7.5"/></svg>
            <span>Per-char 3D</span>
          </div>
          <button class="mini-switch ${a.perChar3D ? 'on' : ''}" id="txRa3DSw" type="button"></button>
        </div>
      </div>

      <div class="tx-ra-sec" style="margin-top:6px">Selector</div>
      <div class="tx-ra-grid">
        ${RANGE_SELECTOR_DEFS.map(s => {
          const has = a.selectors.some(x => x && x.kind === s.id);
          return `
          <button class="tx-ra-tile ${has ? 'added' : ''}" data-ra-sel="${s.id}">
            <svg width="17" height="17" viewBox="0 0 24 24">${s.icon}</svg>
            <span style="flex:1">${s.label}</span>
            ${has ? '<svg width="15" height="15" viewBox="0 0 24 24" style="color:var(--green)"><polyline points="20 6 9 17 4 12"/></svg>' : ''}
          </button>`;
        }).join('')}
      </div>
    </div>
  `;

  textPanel.querySelector('#txRaBackBtn').onclick = () => {
    txState.pickingRangeAdd = false;
    openTextPanel();
  };

  textPanel.querySelectorAll('[data-ra-prop]').forEach(btn => btn.onclick = () => {
    const def = RANGE_PROP_DEFS.find(x => x.id === btn.dataset.raProp);
    if (!def) return;
    pushHistory();
    if (!a.props[def.id]) {
      a.props[def.id] = JSON.parse(JSON.stringify(def.defaults));
      if (!a.selectors.length) a.selectors.push(createRangeSelectorItem('range', a.selectors));
      if (!a.customName) a.name = txAutoRangeName(a, animIdx);
      showToast('Added ' + def.label);
    } else {
      showToast(def.label + ' already added');
    }
    txState.pickingRangeAdd = false;
    rangePanelState.scrollToProp = def.id;
    if (typeof txRefreshAnimTexture === 'function') txRefreshAnimTexture(sel);
    saveProjects();
    openTextPanel();
  });

  const toggle3D = () => {
    pushHistory();
    a.perChar3D = !a.perChar3D;
    if (typeof txRefreshAnimTexture === 'function') txRefreshAnimTexture(sel);
    saveProjects();
    renderRangeAddPickerView(sel);
    showToast(a.perChar3D ? 'Per-char 3D ON' : 'Per-char 3D OFF');
  };
  textPanel.querySelector('#txRa3DSw').onclick = e => { e.stopPropagation(); toggle3D(); };
  textPanel.querySelector('#txRaPerChar3D').onclick = toggle3D;

  textPanel.querySelectorAll('[data-ra-sel]').forEach(btn => btn.onclick = () => {
    const kind = btn.dataset.raSel;
    pushHistory();
    const item = createRangeSelectorItem(kind, a.selectors);
    a.selectors.push(item);
    if (!a.customName) a.name = txAutoRangeName(a, animIdx);
    txState.pickingRangeAdd = false;
    if (typeof txRefreshAnimTexture === 'function') txRefreshAnimTexture(sel);
    saveProjects();
    openTextPanel();
    showToast('Added ' + item.name);
  });
}

function renderRangeAnimatorEditor(body, sel, animIdx) {
  const a = normalizeRangeAnim(sel.animators[animIdx], animIdx);
  rangePanelState.dials = [];
  const main = body.parentElement;
  const tabsEl = main.querySelector('.tx-tabs');
  if (tabsEl) tabsEl.style.display = '';
  const oldHead = main.querySelector('.tx-fl-head, .tx-rg-cphead');
  if (oldHead) oldHead.remove();
  if (rangePanelState.colorPick && a.props[rangePanelState.colorPick]) {
    renderRangeColorPicker(main, body, sel, a, rangePanelState.colorPick);
    return;
  }
  rangePanelState.colorPick = null;

  const head = document.createElement('div');
  head.className = 'tx-fl-head';
  head.innerHTML = `
    <div class="tx-fl-hl">
      <span class="tx-fl-grip"><svg width="14" height="14" viewBox="0 0 24 24"><line x1="5" y1="9" x2="19" y2="9"/><line x1="5" y1="15" x2="19" y2="15"/></svg></span>
      <span class="tx-fl-tag">Range</span>
      <span class="tx-fl-name editable" id="txRgName" title="Tap to rename">${escapeHtml(a.name)}</span>
      ${a.perChar3D ? '<span class="tx-fl-pill">3D</span>' : ''}
    </div>
    <div class="tx-fl-hr">
      <button class="tx-fl-ibtn ${a.enabled ? 'on' : 'off'}" id="txRgEye" title="Toggle animator">
        ${a.enabled
          ? '<svg width="18" height="18" viewBox="0 0 24 24"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg>'
          : '<svg width="18" height="18" viewBox="0 0 24 24"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M1 1l22 22"/></svg>'}
      </button>
      <button class="tx-fl-ibtn" id="txRgBack" title="Collapse">
        <svg width="16" height="16" viewBox="0 0 24 24"><path d="M18 15l-6-6-6 6"/></svg>
      </button>
      <button class="tx-fl-ibtn del" id="txRgDel" title="Delete animator">
        <svg width="17" height="17" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>
      </button>
      <button class="tx-fl-ibtn" id="txRgMore" title="More Options">
        <svg width="17" height="17" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="19" r="1.6" fill="currentColor"/></svg>
      </button>
    </div>
  `;
  main.insertBefore(head, body);

  head.querySelector('#txRgName').onclick = e => {
    e.stopPropagation();
    txStartInlineAnimRename(e.currentTarget, a);
  };
  head.querySelector('#txRgBack').onclick = () => { txState.editingAnimIdx = null; rangePanelState.scrollTop = 0; openTextPanel(); };
  head.querySelector('#txRgEye').onclick = () => {
    pushHistory(); a.enabled = !a.enabled;
    if (typeof txRefreshAnimTexture === 'function') txRefreshAnimTexture(sel);
    saveProjects(); rangePanelState.scrollTop = body.scrollTop; openTextPanel();
  };
  head.querySelector('#txRgDel').onclick = () => {
    pushHistory(); sel.animators.splice(animIdx, 1);
    txState.editingAnimIdx = null; rangePanelState.scrollTop = 0;
    txRebuild(sel); openTextPanel(); showToast('Animator removed');
  };
  head.querySelector('#txRgMore').onclick = () => {
    openSheetModal(a.name, [
      { label: 'Rename Animator', sub: a.name, fn: () => {
        const next = window.prompt('Animator name:', a.name);
        if (!next || !next.trim()) return;
        pushHistory(); a.name = next.trim(); a.customName = true; saveProjects(); openTextPanel();
      }},
      { label: 'Duplicate Animator', sub: 'Clone properties & selectors', fn: () => {
        pushHistory();
        const cp = JSON.parse(JSON.stringify(a));
        cp.id = 'rg-' + Date.now(); cp.name = a.name + ' (2)';
        sel.animators.splice(animIdx + 1, 0, cp);
        txState.editingAnimIdx = animIdx + 1;
        if (typeof txRefreshAnimTexture === 'function') txRefreshAnimTexture(sel);
        saveProjects(); openTextPanel();
      }},
      { label: 'Clear All Properties', sub: 'Reset to empty animator', danger: true, fn: () => {
        pushHistory(); a.props = {}; a.selectors = []; a.propKfs = {};
        if (typeof txRefreshAnimTexture === 'function') txRefreshAnimTexture(sel);
        saveProjects(); openTextPanel();
      }}
    ]);
  };

  body.classList.add('tx-fl-body');
  body.innerHTML = '';

  const propKeys = Object.keys(a.props);
  const isEmpty = propKeys.length === 0 && a.selectors.length === 0;

  if (isEmpty) {
    body.innerHTML = `
      <div class="tx-rg-empty">
        <p>This animator is empty. Add a property to start.</p>
        <button class="tx-rg-add-btn" id="txRgAddBtn">+ Add</button>
      </div>
    `;
    body.querySelector('#txRgAddBtn').onclick = () => {
      txState.pickingRangeAdd = true;
      openTextPanel();
    };
    return;
  }

  const addDial = (label, kfKey, getFn, setFn, min, max, opts = {}) => {
    const row = document.createElement('div');
    row.className = 'mv-row tx-fl-row' + (rangePanelState.focusedKey === kfKey ? ' focused' : '');
    const dial = document.createElement('div');
    dial.className = 'mv-dial';
    row.appendChild(dial);
    body.appendChild(row);
    const focusRow = () => {
      rangePanelState.focusedKey = kfKey;
      rangePanelState.getFocusedVal = getFn;
      body.querySelectorAll('.tx-fl-row').forEach(r => r.classList.toggle('focused', r === row));
      if (typeof txSyncKfBtn === 'function') txSyncKfBtn();
    };
    const d = createSmoothDial(dial, {
      clsPrefix: 'mv', label, min, max, step: 1,
      major: opts.major || 10, mid: opts.mid !== undefined ? opts.mid : 5,
      ppu: opts.ppu || 4.6, int: true, allowVerticalScroll: true, wideAccel: Boolean(opts.wideAccel),
      get: () => {
        const kfs = a.propKfs && a.propKfs[kfKey];
        if (!window._dialDragging && Array.isArray(kfs) && kfs.length >= 2) {
          return txEvalRangePropVal(a, kfKey, getFn());
        }
        return getFn();
      },
      onDown: () => focusRow(),
      onStart: () => {
        focusRow(); pushHistory();
        rangePanelState.dragging = true;
        if (typeof bboxOverlay !== 'undefined') bboxOverlay.classList.remove('visible');
        updateRangeViewportOverlay(sel, a);
      },
      set: v => {
        const nv = Math.round(v);
        setFn(nv);
        const kfs = a.propKfs && a.propKfs[kfKey];
        if (app.autoKey && Array.isArray(kfs) && kfs.length > 0) {
          const ki = kfs.findIndex(k => Math.abs(k.time - app.time) <= 0.06);
          if (ki >= 0) kfs[ki].value = nv;
          else { kfs.push({ time: Number(app.time.toFixed(2)), value: nv }); kfs.sort((x, y) => x.time - y.time); renderTimeline(); }
        }
        if (typeof txRefreshAnimTexture === 'function') txRefreshAnimTexture(sel);
        updateRangeViewportOverlay(sel, a);
      },
      onEnd: () => {
        rangePanelState.dragging = false;
        updateRangeViewportOverlay(sel, a);
        if (typeof txRefreshAnimTexture === 'function') txRefreshAnimTexture(sel);
        renderTimeline(); refreshRangeDials(); saveProjects();
      }
    });
    const kfi = document.createElement('span');
    kfi.className = 'tx-fl-kfi';
    kfi.dataset.rgKfi = kfKey;
    kfi.innerHTML = '<svg width="10" height="10" viewBox="0 0 16 16"><polygon points="8 1.5 14.5 8 8 14.5 1.5 8"/></svg>';
    dial.appendChild(kfi);
    rangePanelState.dials.push(d);
  };

  const addGroupHead = (title, onRemove, propId) => {
    const g = document.createElement('div');
    g.className = 'tx-rg-gh';
    if (propId) g.dataset.rgProp = propId;
    g.innerHTML = `<span>${escapeHtml(title)}</span><button class="tx-rg-rm" type="button">&times;</button>`;
    g.querySelector('.tx-rg-rm').onclick = () => {
      pushHistory();
      rangePanelState.scrollTop = body.scrollTop;
      onRemove();
      if (!a.customName) a.name = txAutoRangeName(a, animIdx);
      if (typeof txRefreshAnimTexture === 'function') txRefreshAnimTexture(sel);
      saveProjects(); openTextPanel();
    };
    body.appendChild(g);
  };

  const addDropRow = (label, curVal, opts, onPick) => {
    const curLbl = (opts.find(o => o[0] === curVal) || opts[0])[1];
    const row = document.createElement('div');
    row.className = 'tx-rg-drow';
    row.innerHTML = `<span class="tx-rg-dlbl">${escapeHtml(label)}</span><button class="tx-rg-dbtn" type="button"><span>${escapeHtml(curLbl)}</span><svg width="13" height="13" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></button>`;
    const btn = row.querySelector('.tx-rg-dbtn');
    btn.onclick = e => {
      e.stopPropagation();
      openRangeDropdown(btn, opts, curVal, val => {
        pushHistory();
        rangePanelState.scrollTop = body.scrollTop;
        onPick(val);
        if (typeof txRefreshAnimTexture === 'function') txRefreshAnimTexture(sel);
        saveProjects();
        openTextPanel();
      });
    };
    body.appendChild(row);
  };

  // Render added Selectors
  const UNIT_OPTS = [['percentage', 'Percentage'], ['index', 'Index']];
  const BASED_OPTS = [['chars', 'Characters'], ['charsNoSpace', 'Characters Excluding Spaces'], ['words', 'Words'], ['lines', 'Lines']];
  const MODE_OPTS = [['add', 'Add'], ['subtract', 'Subtract'], ['intersect', 'Intersect'], ['min', 'Min'], ['max', 'Max'], ['difference', 'Difference']];
  const SHAPE_OPTS = [['square', 'Square'], ['rampUp', 'Ramp Up'], ['rampDown', 'Ramp Down'], ['triangle', 'Triangle'], ['round', 'Round'], ['smooth', 'Smooth']];

  a.selectors.forEach((s, si) => {
    addGroupHead(s.name, () => a.selectors.splice(si, 1));
    if (s.kind === 'range') {
      const uSuffix = s.units === 'index' ? '' : ' (%)';
      const uMax = s.units === 'index' ? 50 : 100;
      addDial('Start' + uSuffix, `sel_${si}_start`, () => s.start ?? 0, v => { s.start = v; }, 0, uMax);
      addDial('End' + uSuffix, `sel_${si}_end`, () => s.end ?? uMax, v => { s.end = v; }, 0, uMax);
      addDial('Offset' + uSuffix, `sel_${si}_offset`, () => s.offset ?? 0, v => { s.offset = v; }, -uMax, uMax);

      const advBtn = document.createElement('button');
      advBtn.className = 'tx-rg-adv-tog';
      advBtn.type = 'button';
      advBtn.innerHTML = `<span>Advanced</span><svg width="14" height="14" viewBox="0 0 24 24">${s.advOpen ? '<path d="M18 15l-6-6-6 6"/>' : '<path d="M6 9l6 6 6-6"/>'}</svg>`;
      advBtn.onclick = () => {
        s.advOpen = !s.advOpen;
        rangePanelState.scrollTop = body.scrollTop;
        saveProjects();
        openTextPanel();
      };
      body.appendChild(advBtn);

      if (s.advOpen) {
        addDropRow('Units', s.units || 'percentage', UNIT_OPTS, v => { s.units = v; });
        addDropRow('Based On', s.basedOn || 'chars', BASED_OPTS, v => { s.basedOn = v; });
        addDropRow('Mode', s.mode || 'add', MODE_OPTS, v => { s.mode = v; });
        addDial('Amount (%)', `sel_${si}_amount`, () => s.amount ?? 100, v => { s.amount = v; }, -100, 100);

        const expWrap = document.createElement('div');
        expWrap.className = 'tx-rg-expr-wrap';
        expWrap.innerHTML = `
          <div class="tx-rg-expr-lbl">Amount Expression</div>
          <div class="tx-input-box"><textarea rows="1" placeholder="e.g. value * Math.sin(time * 4 + textIndex)">${escapeHtml(s.amountExpr || '')}</textarea></div>
          <div class="tx-rg-expr-hint">value · time · textIndex · textTotal</div>
        `;
        expWrap.querySelector('textarea').oninput = e => {
          s.amountExpr = e.target.value;
          if (typeof txRefreshAnimTexture === 'function') txRefreshAnimTexture(sel);
          saveProjects();
        };
        body.appendChild(expWrap);

        addDropRow('Shape', s.shape || 'square', SHAPE_OPTS, v => { s.shape = v; });
        addDial('Smoothness (%)', `sel_${si}_smoothness`, () => s.smoothness ?? 100, v => { s.smoothness = v; }, 0, 100);
        addDial('Ease High (%)', `sel_${si}_easeHigh`, () => s.easeHigh ?? 0, v => { s.easeHigh = v; }, -100, 100);
        addDial('Ease Low (%)', `sel_${si}_easeLow`, () => s.easeLow ?? 0, v => { s.easeLow = v; }, -100, 100);

        const rndRow = document.createElement('div');
        rndRow.className = 'tx-rg-drow';
        rndRow.innerHTML = `<span class="tx-rg-dlbl">Randomize Order</span><button class="mini-switch ${s.randomizeOrder ? 'on' : ''}" type="button"></button>`;
        rndRow.querySelector('.mini-switch').onclick = () => {
          pushHistory();
          s.randomizeOrder = !s.randomizeOrder;
          rangePanelState.scrollTop = body.scrollTop;
          if (typeof txRefreshAnimTexture === 'function') txRefreshAnimTexture(sel);
          saveProjects();
          openTextPanel();
        };
        body.appendChild(rndRow);

        if (s.randomizeOrder) {
          addDial('Random Seed', `sel_${si}_randomSeed`, () => s.randomSeed ?? 0, v => { s.randomSeed = v; }, 0, 9999, { major: 10, mid: 5, ppu: 4.5, wideAccel: true });
        }
      }
    } else if (s.kind === 'wiggly') {
      addDropRow('Mode', s.mode || 'intersect', MODE_OPTS, v => { s.mode = v; });
      addDial('Max Amount (%)', `sel_${si}_maxAmt`, () => s.maxAmt ?? 100, v => { s.maxAmt = v; }, -100, 100);
      addDial('Min Amount (%)', `sel_${si}_minAmt`, () => s.minAmt ?? -100, v => { s.minAmt = v; }, -100, 100);
      addDropRow('Based On', s.basedOn || 'chars', BASED_OPTS, v => { s.basedOn = v; });
      addDial('Wiggles/Second', `sel_${si}_wigglesPerSec`, () => s.wigglesPerSec ?? 2, v => { s.wigglesPerSec = v; }, 0, 20, { major: 5, mid: 1, ppu: 18 });
      addDial('Correlation (%)', `sel_${si}_correlation`, () => s.correlation ?? 50, v => { s.correlation = v; }, 0, 100);
      addDial('Temporal Phase (°)', `sel_${si}_temporalPhase`, () => s.temporalPhase ?? 0, v => { s.temporalPhase = v; }, -720, 720, { ppu: 4.5, wideAccel: true });
      addDial('Spatial Phase (°)', `sel_${si}_spatialPhase`, () => s.spatialPhase ?? 0, v => { s.spatialPhase = v; }, -720, 720, { ppu: 4.5, wideAccel: true });

      const lockRow = document.createElement('div');
      lockRow.className = 'tx-rg-drow';
      lockRow.innerHTML = `<span class="tx-rg-dlbl">Lock Dimensions</span><button class="mini-switch ${s.lockDimensions ? 'on' : ''}" type="button"></button>`;
      lockRow.querySelector('.mini-switch').onclick = () => {
        pushHistory();
        s.lockDimensions = !s.lockDimensions;
        rangePanelState.scrollTop = body.scrollTop;
        if (typeof txRefreshAnimTexture === 'function') txRefreshAnimTexture(sel);
        saveProjects();
        openTextPanel();
      };
      body.appendChild(lockRow);

      addDial('Random Seed', `sel_${si}_randomSeed`, () => s.randomSeed ?? 0, v => { s.randomSeed = v; }, 0, 9999, { major: 10, mid: 5, ppu: 4.5, wideAccel: true });
    } else if (s.kind === 'expression') {
      addDropRow('Mode', s.mode || 'add', MODE_OPTS, v => { s.mode = v; });
      addDropRow('Based On', s.basedOn || 'chars', BASED_OPTS, v => { s.basedOn = v; });
      addDial('Amount (%)', `sel_${si}_amount`, () => s.amount ?? 100, v => { s.amount = v; }, -100, 100);
      const expWrap = document.createElement('div');
      expWrap.className = 'tx-rg-expr-wrap';
      expWrap.innerHTML = `
        <div class="tx-rg-expr-lbl">Amount Expression</div>
        <div class="tx-input-box"><textarea rows="1" placeholder="e.g. value * Math.sin(time * 4 + textIndex)">${escapeHtml(s.expr || '')}</textarea></div>
        <div class="tx-rg-expr-hint">value · time · textIndex · textTotal</div>
      `;
      expWrap.querySelector('textarea').oninput = e => {
        s.expr = e.target.value;
        if (typeof txRefreshAnimTexture === 'function') txRefreshAnimTexture(sel);
        saveProjects();
      };
      body.appendChild(expWrap);
    }
  });

  // Render added Properties
  RANGE_PROP_DEFS.forEach(def => {
    const pv = a.props[def.id];
    if (!pv) return;
    addGroupHead(def.id === 'charOffset' ? 'Character Offset' : def.label, () => { delete a.props[def.id]; }, def.id);
    if (def.id === 'anchor') {
      addDial('Anchor Point X (px)', 'anchor_ax', () => pv.ax || 0, v => { pv.ax = v; }, -500, 500, { ppu: 4.5, wideAccel: true });
      addDial('Anchor Point Y (px)', 'anchor_ay', () => pv.ay || 0, v => { pv.ay = v; }, -500, 500, { ppu: 4.5, wideAccel: true });
    } else if (def.id === 'position') {
      addDial('Position X (px)', 'position_x', () => pv.x || 0, v => { pv.x = v; }, -500, 500, { ppu: 4.5, wideAccel: true });
      addDial('Position Y (px)', 'position_y', () => pv.y || 0, v => { pv.y = v; }, -500, 500, { ppu: 4.5, wideAccel: true });
      if (a.perChar3D) addDial('Position Z (px)', 'position_z', () => pv.z || 0, v => { pv.z = v; }, -500, 500, { ppu: 4.5, wideAccel: true });
    } else if (def.id === 'scale') {
      if (pv.val === undefined) pv.val = pv.x ?? 100;
      if (pv.separate) {
        addDial('Scale X (%)', 'scale_x', () => pv.x ?? 100, v => { pv.x = v; }, 0, 300);
        addDial('Scale Y (%)', 'scale_y', () => pv.y ?? 100, v => { pv.y = v; }, 0, 300);
      } else {
        addDial('Scale (%)', 'scale_val', () => pv.val ?? 100, v => { pv.val = v; pv.x = v; pv.y = v; }, 0, 300);
      }
      const sepRow = document.createElement('div');
      sepRow.className = 'tx-rg-drow';
      sepRow.innerHTML = `<span class="tx-rg-dlbl">Separate Dimensions</span><button class="mini-switch ${pv.separate ? 'on' : ''}" type="button"></button>`;
      sepRow.querySelector('.mini-switch').onclick = () => {
        pushHistory();
        pv.separate = !pv.separate;
        if (pv.separate) { pv.x = pv.val ?? 100; pv.y = pv.val ?? 100; }
        else { pv.val = Math.round(((pv.x ?? 100) + (pv.y ?? 100)) * 0.5); }
        rangePanelState.scrollTop = body.scrollTop;
        if (typeof txRefreshAnimTexture === 'function') txRefreshAnimTexture(sel);
        saveProjects();
        openTextPanel();
      };
      body.appendChild(sepRow);
    } else if (def.id === 'skew') {
      addDial('Skew (°)', 'skew_angle', () => pv.angle || 0, v => { pv.angle = v; }, -85, 85);
      addDial('Skew Axis (°)', 'skew_axis', () => pv.axis || 0, v => { pv.axis = v; }, -360, 360);
    } else if (def.id === 'rotation') {
      addDial('Rotation (°)', 'rotation_z', () => pv.z || 0, v => { pv.z = v; }, -360, 360);
      if (a.perChar3D) {
        addDial('Rot X 3D (°)', 'rotation_x', () => pv.x || 0, v => { pv.x = v; }, -180, 180);
        addDial('Rot Y 3D (°)', 'rotation_y', () => pv.y || 0, v => { pv.y = v; }, -180, 180);
      }
    } else if (def.id === 'opacity') {
      addDial('Opacity (%)', 'opacity_val', () => pv.val ?? 0, v => { pv.val = v; }, 0, 100);
    } else if (def.id === 'fillColor' || def.id === 'strokeColor') {
      if (!pv.color) pv.color = '#ff0000';
      if (pv.opacity === undefined) pv.opacity = 100;
      const isFill = def.id === 'fillColor';
      const pfx = isFill ? 'Fill' : 'Stroke';
      const crow = document.createElement('div');
      crow.className = 'tx-rg-crow';
      crow.innerHTML = `
        <button class="tx-rg-rgbbtn" type="button"><span>RGB</span><svg width="13" height="13" viewBox="0 0 24 24">${pv.rgbOpen ? '<path d="M18 15l-6-6-6 6"/>' : '<path d="M6 9l6 6 6-6"/>'}</svg></button>
        <button class="tx-rg-dot" data-rg-dot="${def.id}" type="button" style="background:${safeColor(pv.color, '#ff0000')}" title="Pick ${def.label}"></button>
      `;
      const dotBtn = crow.querySelector('.tx-rg-dot');
      crow.querySelector('.tx-rg-rgbbtn').onclick = () => {
        pv.rgbOpen = !pv.rgbOpen;
        rangePanelState.scrollTop = body.scrollTop;
        saveProjects();
        openTextPanel();
      };
      dotBtn.onclick = () => {
        rangePanelState.scrollTop = body.scrollTop;
        rangePanelState.colorPick = def.id;
        openTextPanel();
      };
      body.appendChild(crow);
      if (pv.rgbOpen) {
        addDial(pfx + ' Red', def.id + '_r', () => rgHexToRgb(pv.color).r, v => { const c = rgHexToRgb(pv.color); pv.color = rgRgbToHex(v, c.g, c.b); dotBtn.style.background = pv.color; }, 0, 255);
        addDial(pfx + ' Green', def.id + '_g', () => rgHexToRgb(pv.color).g, v => { const c = rgHexToRgb(pv.color); pv.color = rgRgbToHex(c.r, v, c.b); dotBtn.style.background = pv.color; }, 0, 255);
        addDial(pfx + ' Blue', def.id + '_b', () => rgHexToRgb(pv.color).b, v => { const c = rgHexToRgb(pv.color); pv.color = rgRgbToHex(c.r, c.g, v); dotBtn.style.background = pv.color; }, 0, 255);
      }
      addDial(pfx + ' Opacity (%)', def.id + '_op', () => pv.opacity ?? 100, v => { pv.opacity = v; }, 0, 100);
    } else if (def.id === 'fillHsb' || def.id === 'strokeHsb') {
      const pfx = def.id === 'fillHsb' ? 'Fill' : 'Stroke';
      addDial(pfx + ' Hue (°)', def.id + '_h', () => pv.h || 0, v => { pv.h = v; }, -720, 720, { ppu: 4.5, wideAccel: true });
      addDial(pfx + ' Saturation (%)', def.id + '_s', () => pv.s || 0, v => { pv.s = v; }, -100, 100);
      addDial(pfx + ' Brightness (%)', def.id + '_b', () => pv.b || 0, v => { pv.b = v; }, -100, 100);
    } else if (def.id === 'tracking') {
      addDial('Tracking Amount (px)', 'tracking_val', () => pv.val || 0, v => { pv.val = v; }, -200, 500, { ppu: 4.2 });
      const TRACK_OPTS = [['beforeAfter', 'Before & After'], ['before', 'Before'], ['after', 'After']];
      addDropRow('Tracking Type', pv.type || 'beforeAfter', TRACK_OPTS, v => { pv.type = v; });
    } else if (def.id === 'charOffset') {
      const CR_OPTS = [['preserveCase', 'Preserve Case & Digits'], ['fullUnicode', 'Full Unicode']];
      addDropRow('Character Range', pv.range || 'preserveCase', CR_OPTS, v => { pv.range = v; });
      addDial('Character Offset', 'charOffset_val', () => pv.val || 0, v => { pv.val = v; }, -100, 100, { ppu: 4.6 });
    } else if (def.id === 'blur') {
      if (pv.x === undefined) pv.x = pv.val || 0;
      if (pv.y === undefined) pv.y = pv.val || 0;
      addDial('Blur X (px)', 'blur_x', () => pv.x || 0, v => { pv.x = v; }, 0, 200, { major: 10, mid: 5, ppu: 4.5 });
      addDial('Blur Y (px)', 'blur_y', () => pv.y || 0, v => { pv.y = v; }, 0, 200, { major: 10, mid: 5, ppu: 4.5 });
    }
  });

  // More Options (Anchor Point Grouping + Grouping Alignment X/Y)
  const moreHead = document.createElement('div');
  moreHead.className = 'tx-fl-sec';
  moreHead.style.marginTop = '4px';
  moreHead.textContent = 'More Options';
  body.appendChild(moreHead);

  const GROUP_OPTS = [['char', 'Character'], ['word', 'Word'], ['line', 'Line'], ['all', 'All']];
  addDropRow('Anchor Point Grouping', a.anchorGrouping || 'char', GROUP_OPTS, v => { a.anchorGrouping = v; });
  addDial('Grouping Alignment X (%)', 'more_alignX', () => a.groupAlignX || 0, v => { a.groupAlignX = v; }, -100, 100);
  addDial('Grouping Alignment Y (%)', 'more_alignY', () => a.groupAlignY || 0, v => { a.groupAlignY = v; }, -100, 100);

  const addMore = document.createElement('button');
  addMore.className = 'tx-rg-add-btn';
  addMore.style.marginTop = '6px';
  addMore.textContent = '+ Add';
  addMore.onclick = () => {
    rangePanelState.scrollTop = body.scrollTop;
    txState.pickingRangeAdd = true;
    openTextPanel();
  };
  body.appendChild(addMore);

  requestAnimationFrame(() => {
    refreshRangeDials();
    if (rangePanelState.scrollToProp) {
      const target = body.querySelector(`[data-rg-prop="${rangePanelState.scrollToProp}"]`);
      rangePanelState.scrollToProp = null;
      if (target) body.scrollTop = Math.max(0, target.offsetTop - 4);
    } else if (rangePanelState.scrollTop) {
      body.scrollTop = rangePanelState.scrollTop;
    }
  });
}
