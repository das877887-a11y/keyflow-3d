/* ===== 39. TEXT ANIMATOR PRESET BROWSER (In / Out / Loop, live previews) ===== */
const TXP_CATS = ['In', 'Out', 'Loop'];

const TX_PRESETS = [
  { cat: 'In', id: 'fadeUp', name: 'Fade Up', kind: 'flow', mode: 'in', unit: 'char', delay: 45, dur: 0.4, props: { opacity: 0, posY: 34 }, pv: { op: 0, y: 14 } },
  { cat: 'In', id: 'typewriter', name: 'Typewriter', kind: 'flow', mode: 'in', unit: 'char', delay: 120, dur: 0.02, props: { opacity: 0 }, pv: { op: 0, step: true } },
  { cat: 'In', id: 'popIn', name: 'Pop In', kind: 'flow', mode: 'in', unit: 'char', delay: 45, dur: 0.45, props: { opacity: 0, scale: 20, scaleX: 20, scaleY: 20 }, pv: { op: 0, s: 0.2 } },
  { cat: 'In', id: 'slideWords', name: 'Slide In Words', kind: 'flow', mode: 'in', unit: 'word', delay: 140, dur: 0.5, props: { opacity: 0, posX: -60 }, pv: { op: 0, x: -22, words: true } },
  { cat: 'In', id: 'dropIn', name: 'Drop In', kind: 'flow', mode: 'in', unit: 'char', delay: 55, dur: 0.45, props: { opacity: 0, posY: -70, scale: 130, scaleX: 130, scaleY: 130 }, pv: { op: 0, y: -22, s: 1.3 } },
  { cat: 'In', id: 'blurIn', name: 'Blur In', kind: 'range', mode: 'in', dur: 0.9, width: 30, shape: 'rampUp', props: { blur: { x: 24, y: 24 }, opacity: { val: 0 } }, pv: { op: 0, blur: 5, sweep: true } },
  { cat: 'In', id: 'decoder', name: 'Decoder', kind: 'range', mode: 'in', dur: 1.4, width: 25, shape: 'rampUp', props: { charOffset: { val: 12, range: 'preserveCase' } }, kfs: { charOffset_val: [9, -14, 17, -7, 12, -18, 6, 0] }, pv: { scramble: true, sweep: true } },
  { cat: 'In', id: 'trackingIn', name: 'Tracking In', kind: 'flow', mode: 'in', unit: 'all', delay: 0, dur: 0.9, props: { opacity: 0, tracking: 30 }, pv: { op: 0, track: 10 } },
  { cat: 'In', id: 'flip3d', name: '3D Flip In', kind: 'flow', mode: 'in', unit: 'char', delay: 60, dur: 0.55, props: { opacity: 0, rotX3D: 90 }, pv: { op: 0, rx: 90 } },
  { cat: 'In', id: 'randomFade', name: 'Random Fade', kind: 'range', mode: 'in', dur: 1.2, width: 20, shape: 'rampUp', random: true, props: { opacity: { val: 0 } }, pv: { op: 0, random: true } },
  { cat: 'In', id: 'colorSweep', name: 'Color Sweep', kind: 'range', mode: 'sweep', dur: 1.3, width: 40, shape: 'round', props: { fillColor: { color: '#7EE8C4', alpha: 1, opacity: 100, rgbOpen: false } }, pv: { color: [126,232,196], pulse: true } },

  { cat: 'Out', id: 'fadeOut', name: 'Fade Out', kind: 'flow', mode: 'out', unit: 'char', delay: 45, dur: 0.4, props: { opacity: 0, posY: -34 }, pv: { op: 0, y: -14 } },
  { cat: 'Out', id: 'blurOut', name: 'Blur Out', kind: 'range', mode: 'out', dur: 0.9, width: 30, shape: 'rampDown', props: { blur: { x: 24, y: 24 }, opacity: { val: 0 } }, pv: { op: 0, blur: 5, sweep: true } },
  { cat: 'Out', id: 'typewriterOut', name: 'Typewriter Out', kind: 'flow', mode: 'out', unit: 'char', delay: 120, dur: 0.02, reverse: true, props: { opacity: 0 }, pv: { op: 0, step: true } },
  { cat: 'Out', id: 'popOut', name: 'Pop Out', kind: 'flow', mode: 'out', unit: 'char', delay: 45, dur: 0.45, props: { opacity: 0, scale: 20, scaleX: 20, scaleY: 20 }, pv: { op: 0, s: 0.2 } },

  { cat: 'Loop', id: 'wave', name: 'Wave', kind: 'flow', mode: 'loop', unit: 'char', delay: 50, dur: 0, props: { wiggleY: 16, wiggleSpeed: 2 }, pv: { wig: { y: 5, speed: 1.4 } } },
  { cat: 'Loop', id: 'jitter', name: 'Jitter', kind: 'flow', mode: 'loop', unit: 'char', delay: 0, dur: 0, props: { wiggleX: 4, wiggleY: 4, wiggleRot: 6, wiggleSpeed: 12 }, pv: { wig: { x: 1.5, y: 1.5, r: 6, speed: 9 } } },
  { cat: 'Loop', id: 'shimmer', name: 'Shimmer', kind: 'flow', mode: 'loop', unit: 'char', delay: 0, dur: 0, props: { wiggleScale: 18, opacity: 40, wiggleSpeed: 3 }, pv: { wig: { s: 0.18, speed: 2.5 }, shimmer: true } }
];

function txpR2(n) { return Number(n.toFixed(2)); }

function txpCountUnits(sel, unit) {
  const t = String((sel && sel.text) || 'Keyflow Text');
  if (unit === 'all') return 1;
  if (unit === 'word') return Math.max(1, t.split(/\s+/).filter(Boolean).length);
  if (unit === 'line') return Math.max(1, t.split(/\n/).length);
  return Math.max(1, t.replace(/\s/g, '').length);
}

function txpLayerEnd(sel) {
  const e = sel && sel.end;
  return (typeof e === 'number' && e > 0) ? e : ((app.project && app.project.duration) || 5);
}

function txpBuildFlow(sel, p) {
  const a = createFlowAnimator(sel);
  a.name = p.name;
  a.desc = p.cat + ' preset';
  a.unit = p.unit || 'char';
  a.delay = p.delay || 0;
  a.reverse = !!p.reverse;
  Object.assign(a, p.props);
  const t0 = txpR2((sel && sel.start) || 0);
  if (p.mode === 'in' && p.dur > 0) {
    a.strengthKfs = [{ time: t0, value: 0 }, { time: txpR2(t0 + p.dur), value: 100 }];
  } else if (p.mode === 'out' && p.dur > 0) {
    const n = txpCountUnits(sel, a.unit);
    const tOut = Math.max(t0, txpLayerEnd(sel) - p.dur - (n - 1) * (a.delay / 1000));
    a.strengthKfs = [{ time: txpR2(tOut), value: 100 }, { time: txpR2(tOut + p.dur), value: 0 }];
  }
  return normalizeFlowAnim(a, 0);
}

function txpBuildRange(sel, p) {
  const a = createRangeAnimator(sel);
  a.name = p.name;
  a.customName = true;
  a.desc = p.cat + ' preset';
  a.props = JSON.parse(JSON.stringify(p.props));
  const w = p.width || 30;
  a.selectors = [{
    id: 'rs-' + Date.now(), kind: 'range', name: 'Range Selector 1', enabled: true,
    start: 0, end: w, offset: 0, units: 'percentage', basedOn: 'chars', mode: 'add',
    amount: 100, amountExpr: '', shape: p.shape, smoothness: 100, easeHigh: 0, easeLow: 0,
    randomizeOrder: !!p.random, randomSeed: 3, advOpen: false
  }];
  const t0 = txpR2((sel && sel.start) || 0);
  let ta, tb;
  if (p.mode === 'out') { tb = txpR2(txpLayerEnd(sel)); ta = txpR2(Math.max(t0, tb - p.dur)); }
  else { ta = t0; tb = txpR2(t0 + p.dur); }
  a.propKfs = { sel_0_offset: [{ time: ta, value: -w }, { time: tb, value: 100 }] };
  if (p.kfs) {
    Object.keys(p.kfs).forEach(k => {
      const vals = p.kfs[k];
      a.propKfs[k] = vals.map((v, i) => ({ time: txpR2(ta + (tb - ta) * i / (vals.length - 1)), value: v, interp: 'linear' }));
    });
  }
  return normalizeRangeAnim(a, 0);
}

function txpBuild(sel, p) {
  return p.kind === 'range' ? txpBuildRange(sel, p) : txpBuildFlow(sel, p);
}

/* ---------- live tile previews (one rAF loop for all visible tiles) ---------- */
let txpRaf = 0;
const TXP_CYCLE = 2.6;
const TXP_CHARS = 'abcdefghijklmnopqrstuvwxyz';

function txpEase(x) { return 1 - Math.pow(1 - x, 3); }

function txpTick(root, tiles, t0) {
  if (!root.isConnected) { txpRaf = 0; return; }
  const t = ((performance.now() - t0) / 1000) % TXP_CYCLE;
  tiles.forEach(({ p, spans }) => {
    const pv = p.pv || {};
    const n = spans.length;
    spans.forEach((sp, k) => {
      let from = 0;
      const d = (pv.random ? [0.5, 0.1, 0.8, 0.3][k % 4] : k * (pv.words ? 0.45 : (p.mode === 'in' || p.mode === 'out' ? 0.14 : 0)));
      if (p.mode === 'in') {
        const pr = pv.step ? (t - 0.2 - k * 0.25 >= 0 ? 1 : 0) : (pv.sweep ? txpEase(Math.min(1, Math.max(0, (t - 0.2 - d * 0.6) / 0.7))) : txpEase(Math.min(1, Math.max(0, (t - 0.2 - d) / 0.5))));
        from = 1 - pr;
        if (t > 2.2) from = Math.min(1, (t - 2.2) / 0.3);
      } else if (p.mode === 'out') {
        const pr = pv.step ? (t - 0.7 - (n - 1 - k) * 0.25 >= 0 ? 1 : 0) : txpEase(Math.min(1, Math.max(0, (t - 0.7 - d) / 0.5)));
        from = pr;
        if (t > 2.3) from = Math.max(0, 1 - (t - 2.3) / 0.3);
      } else if (p.mode === 'sweep') {
        const c = -0.35 + 1.7 * Math.min(1, t / 1.6);
        from = Math.max(0, 1 - Math.abs((k + 0.5) / n - c) / 0.4);
      }
      const w = pv.wig;
      let x = 0, y = 0, r = 0, s = 1, op = 1, blur = 0, rx = 0, track = 0;
      if (w) {
        const ph = t * w.speed * 2 + k * 1.1;
        if (w.x) x = Math.sin(ph * 1.3) * w.x;
        if (w.y) y = Math.sin(ph) * w.y;
        if (w.r) r = Math.sin(ph * 1.7) * w.r;
        if (w.s) s = 1 + Math.sin(ph) * w.s;
        if (pv.shimmer) op = 0.65 + 0.35 * (0.5 + 0.5 * Math.sin(ph));
      }
      if (pv.op !== undefined) op *= 1 + (pv.op - 1) * from;
      if (pv.x) x += pv.x * from;
      if (pv.y) y += pv.y * from;
      if (pv.s) s *= 1 + (pv.s - 1) * from;
      if (pv.blur) blur = pv.blur * from;
      if (pv.rx) rx = pv.rx * from;
      if (pv.track) track = pv.track * from;
      sp.style.opacity = op.toFixed(3);
      sp.style.transform = `translate(${(x + track * (k - (n - 1) / 2)).toFixed(1)}px,${y.toFixed(1)}px) rotate(${r.toFixed(1)}deg) scale(${s.toFixed(3)}) rotateX(${rx.toFixed(0)}deg)`;
      sp.style.filter = blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : '';
      if (pv.color) {
        const c = pv.color, m = clamp(from, 0, 1);
        sp.style.color = `rgb(${Math.round(255 + (c[0] - 255) * m)},${Math.round(255 + (c[1] - 255) * m)},${Math.round(255 + (c[2] - 255) * m)})`;
      }
      if (pv.scramble) {
        sp.textContent = from > 0.05 ? TXP_CHARS[(Math.floor(t * 14) + k * 5) % 26] : sp.dataset.ch;
      }
    });
  });
  txpRaf = requestAnimationFrame(() => txpTick(root, tiles, t0));
}

function openTxPresetBrowser(sel) {
  if (txpRaf) { cancelAnimationFrame(txpRaf); txpRaf = 0; }
  textPanel.innerHTML = `
    <button class="tx-fp-rail" id="txpBack" title="Back">
      <svg width="22" height="22" viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>
    </button>
    <div class="txp-main" id="txpMain"></div>
  `;
  const main = textPanel.querySelector('#txpMain');
  const tiles = [];
  TXP_CATS.forEach(cat => {
    const lab = document.createElement('div');
    lab.className = 'txp-cat';
    lab.textContent = cat;
    main.appendChild(lab);
    const grid = document.createElement('div');
    grid.className = 'txp-grid';
    TX_PRESETS.filter(p => p.cat === cat).forEach(p => {
      const cell = document.createElement('button');
      cell.className = 'txp-cell';
      const parts = (p.pv && p.pv.words) ? ['Te', 'xt'] : ['T', 'e', 'x', 't'];
      cell.innerHTML = `<div class="txp-prev">${parts.map(c => `<span data-ch="${c}">${c}</span>`).join('')}</div><div class="txp-name">${escapeHtml(p.name)}</div>`;
      cell.onclick = () => {
        pushHistory();
        sel.animators = sel.animators || [];
        sel.animators.push(txpBuild(sel, p));
        txState.pickingAnimator = false;
        txRebuild(sel);
        openTextPanel();
        showToast('Added ' + p.name);
      };
      grid.appendChild(cell);
      tiles.push({ p, spans: Array.from(cell.querySelectorAll('.txp-prev span')) });
    });
    main.appendChild(grid);
  });
  textPanel.querySelector('#txpBack').onclick = () => {
    if (txpRaf) { cancelAnimationFrame(txpRaf); txpRaf = 0; }
    openTextPanel();
  };
  const t0 = performance.now();
  txpRaf = requestAnimationFrame(() => txpTick(main, tiles, t0));
}
