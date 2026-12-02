/* ===== 37. TEXT FLOW ANIMATOR (ENGINE + PANEL) ===== */
const flowPanelState = {
  dials: [],
  scrollTop: 0,
  previewId: null,
  focusedKey: 'strength'
};

function createFlowAnimator(sel) {
  const count = (sel && Array.isArray(sel.animators) ? sel.animators.length : 0) + 1;
  return {
    id: 'fl-' + Date.now() + '-' + Math.floor(Math.random() * 999),
    type: 'flow',
    name: 'Animation ' + count,
    desc: 'Entrance in one go: Strength, Delay, FROM values',
    enabled: true,
    loop: false,
    strength: 100,
    delay: 50,
    opacity: 100,
    posX: 0,
    posY: 0,
    scale: 100,
    scaleX: 100,
    scaleY: 100,
    separateScale: false,
    rotation: 0,
    tracking: 0,
    rotX3D: 0,
    rotY3D: 0,
    wiggleX: 0,
    wiggleY: 0,
    wiggleScale: 0,
    wiggleRot: 0,
    wiggleSpeed: 2,
    wiggleHold: 0,
    wiggleSeed: 0,
    unit: 'char',
    reverse: false,
    strengthKfs: []
  };
}

function normalizeFlowAnim(a, idx = 0) {
  if (!a) return createFlowAnimator(null);
  if (!a.id) a.id = 'fl-' + idx + '-' + Date.now();
  if (!a.name || a.name === 'Flow') a.name = 'Animation ' + (idx + 1);
  if (a.enabled === undefined) a.enabled = true;
  if (a.loop === undefined) a.loop = false;
  if (a.strength === undefined) a.strength = 100;
  if (a.delay === undefined) a.delay = 50;
  else if (a.delay > 0 && a.delay < 1) a.delay = Math.round(a.delay * 1000);
  if (a.opacity === undefined) a.opacity = 100;
  if (a.posX === undefined) a.posX = 0;
  if (a.posY === undefined) a.posY = a.fromY !== undefined ? a.fromY : 0;
  if (a.scale === undefined) a.scale = 100;
  if (a.scaleX === undefined) a.scaleX = a.scale;
  if (a.scaleY === undefined) a.scaleY = a.scale;
  if (a.separateScale === undefined) a.separateScale = false;
  if (a.rotation === undefined) a.rotation = 0;
  if (a.tracking === undefined) a.tracking = 0;
  if (a.rotX3D === undefined) a.rotX3D = 0;
  if (a.rotY3D === undefined) a.rotY3D = 0;
  if (a.wiggleX === undefined) a.wiggleX = 0;
  if (a.wiggleY === undefined) a.wiggleY = 0;
  if (a.wiggleScale === undefined) a.wiggleScale = 0;
  if (a.wiggleRot === undefined) a.wiggleRot = 0;
  if (a.wiggleSpeed === undefined) a.wiggleSpeed = 2;
  if (a.wiggleHold === undefined) a.wiggleHold = 0;
  if (a.wiggleSeed === undefined) a.wiggleSeed = 0;
  if (!a.unit) a.unit = 'char';
  if (a.reverse === undefined) a.reverse = false;
  if (!Array.isArray(a.strengthKfs)) a.strengthKfs = [];
  if (!a.propKfs || typeof a.propKfs !== 'object') a.propKfs = {};
  return a;
}

const FLOW_PROP_LABELS = {
  strength: 'Strength', delay: 'Delay', opacity: 'Opacity',
  posX: 'Pos X', posY: 'Pos Y', scale: 'Scale', scaleX: 'Scale X', scaleY: 'Scale Y',
  rotation: 'Rotation', tracking: 'Tracking', rotX3D: 'Rot X 3D', rotY3D: 'Rot Y 3D',
  wiggleX: 'Wiggle X', wiggleY: 'Wiggle Y', wiggleScale: 'Wiggle Scale',
  wiggleRot: 'Wiggle Rot', wiggleSpeed: 'Speed', wiggleHold: 'Hold'
};

function txGetFlowPropKfs(a, key, create = false) {
  if (!a) return null;
  if (key === 'strength') {
    if (!Array.isArray(a.strengthKfs)) a.strengthKfs = [];
    return a.strengthKfs;
  }
  if (!a.propKfs || typeof a.propKfs !== 'object') {
    if (!create) return null;
    a.propKfs = {};
  }
  if (!Array.isArray(a.propKfs[key])) {
    if (!create) return null;
    a.propKfs[key] = [];
  }
  return a.propKfs[key];
}

function txEvalFlowPropAt(a, key, t, fallback) {
  const kfs = txGetFlowPropKfs(a, key, false);
  if (!kfs || !kfs.length) return a[key] ?? fallback;
  kfs.sort((x, y) => x.time - y.time);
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
  return a[key] ?? fallback;
}

function txRefreshAnimTexture(sel) {
  if (!sel) return;
  const obj = objectMap.get(sel.id);
  if (!obj) { buildLayerVisual(sel); syncHierarchyAndTransforms(); return; }
  obj.userData.lastAnimFrame = -1;
  if (typeof updateAnimatedTextLayer === 'function') updateAnimatedTextLayer(obj, sel);
  syncHierarchyAndTransforms();
}

function txFlowHash(seed, n) {
  const x = Math.sin(seed * 127.1 + n * 311.7 + 74.7) * 43758.5453123;
  return (x - Math.floor(x)) * 2 - 1;
}

function txFlowWiggleNoise(seed, t, speed, holdPct) {
  if (speed <= 0) return txFlowHash(seed, 0);
  const phase = t * speed;
  const i = Math.floor(phase);
  const f = phase - i;
  const h = clamp(holdPct / 100, 0, 1);
  let u = 0;
  if (h < 0.999) {
    u = f <= h ? 0 : (f - h) / (1 - h);
    u = u * u * (3 - 2 * u);
  }
  const a = txFlowHash(seed, i);
  const b = txFlowHash(seed, i + 1);
  return a + (b - a) * u;
}

function txEvalFlowStrengthAt(a, t) {
  const kfs = a.strengthKfs;
  if (!kfs || !kfs.length) return a.strength ?? 100;
  kfs.sort((x, y) => x.time - y.time);
  if (t <= kfs[0].time) return kfs[0].value;
  if (t >= kfs[kfs.length - 1].time) return kfs[kfs.length - 1].value;
  for (let i = 0; i < kfs.length - 1; i++) {
    const k0 = kfs[i], k1 = kfs[i + 1];
    if (t >= k0.time && t <= k1.time) {
      const raw = (t - k0.time) / Math.max(0.0001, k1.time - k0.time);
      const e = typeof evalSegmentEase === 'function' ? evalSegmentEase(k0, raw) : (raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2);
      return k0.value + (k1.value - k0.value) * e;
    }
  }
  return a.strength ?? 100;
}

function txEvalFlowUnit(a, unitIdx, unitCount, localT, clipDur) {
  const delaySec = Math.max(0, (a.delay ?? 50) / 1000);
  const orderIdx = a.reverse ? Math.max(0, unitCount - 1 - unitIdx) : unitIdx;
  const kfs = a.strengthKfs;
  let strVal = a.strength ?? 100;

  if (Array.isArray(kfs) && kfs.length >= 2) {
    kfs.sort((x, y) => x.time - y.time);
    let evalT = app.time || 0;
    if (a.loop) {
      const t0 = kfs[0].time;
      const t1 = kfs[kfs.length - 1].time;
      const cyc = Math.max(0.25, (t1 - t0) + Math.max(0, unitCount - 1) * delaySec + 0.35);
      if (evalT > t0) evalT = t0 + ((evalT - t0) % cyc);
    }
    const sampleT = evalT - orderIdx * delaySec;
    strVal = txEvalFlowStrengthAt(a, sampleT);
  }

  const fromAmt = 1 - strVal / 100;
  const strNorm = clamp(strVal / 100, 0, 1);
  return { fromAmt, strNorm };
}

function txDrawFlowText(ctx, c, layer, isBack, info) {
  const { lines, lh, startY, spacingPx, align, fillStyle, anims, localT } = info;
  const clipDur = Math.max(0.25, (layer.end ?? ((app.project && app.project.duration) || 5)) - (layer.start || 0));

  // Pre-calculate line, word, and character metrics + pivots
  const charItems = [];
  let nonSpaceCount = 0;
  let totalWords = 0;
  const lineMeta = [];

  lines.forEach((line, lIdx) => {
    const yBase = startY + lIdx * lh;
    const lineW = txMeasureSpaced(ctx, line, spacingPx);
    const startX = align === 'left' ? 96 : (align === 'right' ? c.width - 96 - lineW : (c.width - lineW) / 2);
    const lineCenterX = startX + lineW * 0.5;
    lineMeta.push({ yBase, startX, lineW, lineCenterX, len: line.length });

    let xCursor = startX;
    let inWord = false;
    let curWordIdx = -1;
    const wordBounds = new Map();

    const lineChars = [];
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      const cw = ctx.measureText(ch).width;
      const isSpace = /\s/.test(ch);
      if (!isSpace && !inWord) {
        inWord = true;
        curWordIdx = totalWords++;
        wordBounds.set(curWordIdx, { minX: xCursor, maxX: xCursor + cw });
      } else if (!isSpace && inWord) {
        const wb = wordBounds.get(curWordIdx);
        wb.maxX = xCursor + cw;
      } else if (isSpace) {
        inWord = false;
      }
      const item = {
        ch, cw, lIdx, i,
        xCursor, charCenter: xCursor + cw * 0.5, yBase,
        lineCenterX, lineLen: line.length,
        isSpace,
        charUnitIdx: isSpace ? Math.max(0, nonSpaceCount - 1) : nonSpaceCount++,
        wordIdx: isSpace ? Math.max(0, curWordIdx) : curWordIdx
      };
      lineChars.push(item);
      xCursor += cw + spacingPx;
    }

    lineChars.forEach(item => {
      const wb = wordBounds.get(item.wordIdx);
      item.wordCenterX = wb ? (wb.minX + wb.maxX) * 0.5 : item.charCenter;
      item.wordW = wb ? Math.max(1, wb.maxX - wb.minX) : item.cw;
      item.lineW = Math.max(1, lineW);
      item.lh = lh;
      charItems.push(item);
    });
  });

  const totalChars = Math.max(1, nonSpaceCount);
  const totalAllChars = Math.max(1, charItems.length);
  const totalWordCount = Math.max(1, totalWords);
  const totalLines = Math.max(1, lines.length);
  const blockW = Math.max(1, ...lineMeta.map(m => m.lineW));
  const blockH = Math.max(1, lines.length * lh);

  charItems.forEach((item, globalCharIdx) => {
    item.allCharIdx = globalCharIdx;
    if (item.isSpace) return;
    const normX = (item.charCenter - c.width * 0.5) / (c.width * 0.42);
    let alpha = 1, offX = 0, offY = 0, scaleX = 1, scaleY = 1, rotDeg = 0, rotX3D = 0, rotY3D = 0, extraTrack = 0;
    let pivX = item.charCenter, pivY = item.yBase;
    let skewDeg = 0, skewAxis = 0, blurX = 0, blurY = 0, charShift = 0, charRange = 'preserveCase', hueShift = 0, fillOverride = null, strokeOverride = null, strokeWidthOverride = 0, fillAlpha = 1, strokeAlpha = 1;

    anims.forEach((rawA, aIdx) => {
      if (rawA.enabled === false) return;
      if (rawA.type === 'flow') {
        const a = normalizeFlowAnim(rawA, aIdx);
        let uIdx = item.charUnitIdx, uCnt = totalChars;
        if (a.unit === 'all') {
          uIdx = 0; uCnt = 1;
          pivX = c.width * 0.5; pivY = c.height * 0.5;
        } else if (a.unit === 'word') {
          uIdx = item.wordIdx; uCnt = totalWordCount;
          pivX = item.wordCenterX; pivY = item.yBase;
        } else if (a.unit === 'line') {
          uIdx = item.lIdx; uCnt = totalLines;
          pivX = item.lineCenterX; pivY = item.yBase;
        } else {
          pivX = item.charCenter; pivY = item.yBase;
        }

        const nowT = app.time || 0;
        const { fromAmt, strNorm } = txEvalFlowUnit(a, uIdx, uCnt, localT, clipDur);
        const fromOp = clamp(txEvalFlowPropAt(a, 'opacity', nowT, 100) / 100, 0, 1);
        alpha *= 1 + (fromOp - 1) * fromAmt;
        offX += txEvalFlowPropAt(a, 'posX', nowT, 0) * fromAmt;
        offY += txEvalFlowPropAt(a, 'posY', nowT, 0) * fromAmt;

        const targetSX = txEvalFlowPropAt(a, a.separateScale ? 'scaleX' : 'scale', nowT, 100) / 100;
        const targetSY = txEvalFlowPropAt(a, a.separateScale ? 'scaleY' : 'scale', nowT, 100) / 100;
        scaleX *= Math.max(0.01, 1 + (targetSX - 1) * fromAmt);
        scaleY *= Math.max(0.01, 1 + (targetSY - 1) * fromAmt);

        rotDeg += txEvalFlowPropAt(a, 'rotation', nowT, 0) * fromAmt;
        extraTrack += txEvalFlowPropAt(a, 'tracking', nowT, 0) * fromAmt;
        rotX3D += txEvalFlowPropAt(a, 'rotX3D', nowT, 0) * fromAmt;
        rotY3D += txEvalFlowPropAt(a, 'rotY3D', nowT, 0) * fromAmt;

        const wMult = strNorm;
        const wx = txEvalFlowPropAt(a, 'wiggleX', nowT, 0);
        const wy = txEvalFlowPropAt(a, 'wiggleY', nowT, 0);
        const wsc = txEvalFlowPropAt(a, 'wiggleScale', nowT, 0);
        const wrt = txEvalFlowPropAt(a, 'wiggleRot', nowT, 0);
        if (wMult > 0.001 && (wx || wy || wsc || wrt)) {
          const baseSeed = (a.wiggleSeed || 0) * 19.37 + uIdx * 131.7 + aIdx * 7.13;
          const spd = txEvalFlowPropAt(a, 'wiggleSpeed', nowT, 2);
          const hld = txEvalFlowPropAt(a, 'wiggleHold', nowT, 0);
          const wt = nowT;
          if (wx) offX += txFlowWiggleNoise(baseSeed + 17, wt, spd, hld) * wx * wMult;
          if (wy) offY += txFlowWiggleNoise(baseSeed + 37, wt, spd, hld) * wy * wMult;
          if (wsc) {
            const ws = 1 + txFlowWiggleNoise(baseSeed + 59, wt, spd, hld) * (wsc / 100) * wMult;
            scaleX *= Math.max(0.05, ws);
            scaleY *= Math.max(0.05, ws);
          }
          if (wrt) rotDeg += txFlowWiggleNoise(baseSeed + 83, wt, spd, hld) * wrt * wMult;
        }
      } else {
        const delay = globalCharIdx * 0.045;
        const p = clamp((localT - delay) / 0.38, 0, 1);
        const ease = 1 - Math.pow(1 - p, 3);
        if (rawA.type === 'typewriter') alpha *= localT >= delay ? 1 : 0;
        else if (rawA.type === 'fadeUp') { alpha *= ease; offY += (1 - ease) * 34; }
        else if (rawA.type === 'pop') { alpha *= ease; const s = 0.2 + 0.8 * ease; scaleX *= s; scaleY *= s; }
        else if (rawA.type === 'tracking') extraTrack += (1 - ease) * 28;
        else if (rawA.type === 'wave') offY += Math.sin(localT * 5 + globalCharIdx * 0.55) * 16;
        else if (rawA.type === 'range' && typeof txApplyRangeAnim === 'function') {
          const st = { alpha, offX, offY, scaleX, scaleY, rotDeg, rotX3D, rotY3D, extraTrack, pivX, pivY, skewDeg, skewAxis, blurX, blurY, charShift, charRange, hueShift, fillOverride, strokeOverride, strokeWidthOverride, fillAlpha, strokeAlpha };
          txApplyRangeAnim(rawA, aIdx, item, { chars: totalChars, allChars: totalAllChars, words: totalWordCount, lines: totalLines, blockW, blockH, canvasW: c.width, canvasH: c.height, baseColor: layer.color || '#ffffff', baseStroke: layer.strokeColor || '#000000' }, st);
          ({ alpha, offX, offY, scaleX, scaleY, rotDeg, rotX3D, rotY3D, extraTrack, pivX, pivY, skewDeg, skewAxis, blurX, blurY, charShift, charRange, hueShift, fillOverride, strokeOverride, strokeWidthOverride, fillAlpha, strokeAlpha } = st);
        }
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

    const trackOffX = (item.i - (item.lineLen - 1) * 0.5) * extraTrack;
    const effAlpha = clamp(alpha, 0, 1);
    if (effAlpha <= 0.01) return;

    ctx.save();
    ctx.globalAlpha = effAlpha;
    ctx.translate(pivX + offX + trackOffX, pivY + offY + pathY);
    const totalRot = rotDeg * DEG + pathRot;
    if (totalRot !== 0) ctx.rotate(totalRot);
    if (rotX3D !== 0 || rotY3D !== 0) {
      const rx = rotX3D * DEG, ry = rotY3D * DEG;
      ctx.transform(Math.cos(ry), Math.sin(ry) * 0.16, Math.sin(rx) * 0.22, Math.cos(rx), 0, 0);
    }
    if (skewDeg !== 0) {
      const sa = skewAxis * DEG;
      if (skewAxis !== 0) ctx.rotate(sa);
      ctx.transform(1, 0, Math.tan(clamp(skewDeg, -85, 85) * DEG), 1, 0, 0);
      if (skewAxis !== 0) ctx.rotate(-sa);
    }
    if (scaleX !== 1 || scaleY !== 1) ctx.scale(scaleX, scaleY);
    const bx = Math.min(200, blurX) * 0.5;
    const by = Math.min(200, blurY) * 0.5;
    const minB = Math.min(bx, by);
    const diffX = bx - minB, diffY = by - minB;
    if (minB > 0.2 || hueShift !== 0) {
      const fs = [];
      if (minB > 0.2) fs.push(`blur(${minB.toFixed(1)}px)`);
      if (hueShift !== 0) fs.push(`hue-rotate(${Math.round(hueShift)}deg)`);
      ctx.filter = fs.join(' ');
    }

    const drawCh = charShift !== 0 ? (typeof txShiftRangeChar === 'function' ? txShiftRangeChar(item.ch, charShift, charRange) : String.fromCharCode(clamp(item.ch.charCodeAt(0) + charShift, 33, 126))) : item.ch;
    const drawX = item.xCursor - pivX;
    const drawY = item.yBase - pivY;
    if (!isBack && layer.glowColor && layer.glowColor !== '#000000') {
      ctx.shadowColor = layer.glowColor;
      ctx.shadowBlur = 22;
    }
    const effStroke = (!isBack && strokeOverride) || (!isBack && layer.strokeColor);
    const effStrokeW = strokeWidthOverride || layer.strokeWidth || 0;
    const drawGlyph = (ox, oy, aMult) => {
      if (effStroke && effStrokeW > 0 && strokeAlpha > 0.01) {
        ctx.globalAlpha = effAlpha * clamp(strokeAlpha, 0, 1) * aMult;
        ctx.strokeStyle = effStroke;
        ctx.lineWidth = effStrokeW;
        ctx.lineJoin = 'round';
        ctx.strokeText(drawCh, drawX + ox, drawY + oy);
      }
      if (fillAlpha > 0.01) {
        ctx.globalAlpha = effAlpha * clamp(fillAlpha, 0, 1) * aMult;
        ctx.fillStyle = (!isBack && fillOverride) ? fillOverride : fillStyle;
        ctx.fillText(drawCh, drawX + ox, drawY + oy);
      }
    };

    if (diffX <= 0.3 && diffY <= 0.3) {
      drawGlyph(0, 0, 1);
    } else {
      const span = Math.max(diffX, diffY);
      const isH = diffX >= diffY;
      const half = clamp(Math.round(span / 2.2), 3, 14);
      let wSum = 0;
      const taps = [];
      for (let k = -half; k <= half; k++) {
        const u = k / half;
        const wk = Math.exp(-2.2 * u * u);
        wSum += wk;
        taps.push([u * span, wk]);
      }
      taps.forEach(([off, wk]) => {
        drawGlyph(isH ? off : 0, isH ? 0 : off, Math.min(1, (wk / wSum) * 1.45));
      });
    }
    ctx.restore();
  });
}

function txToggleFlowPropKf(sel, a, key) {
  normalizeFlowAnim(a, txState.editingAnimIdx || 0);
  const kfs = txGetFlowPropKfs(a, key, true);
  pushHistory();
  const idx = kfs.findIndex(k => Math.abs(k.time - app.time) <= 0.06);
  const lbl = FLOW_PROP_LABELS[key] || key;
  if (idx >= 0) {
    kfs.splice(idx, 1);
    showToast(lbl + ' keyframe removed');
  } else {
    kfs.push({ time: Number(app.time.toFixed(2)), value: a[key] ?? 0 });
    kfs.sort((x, y) => x.time - y.time);
    showToast(lbl + ' keyframed');
  }
  txRefreshAnimTexture(sel);
  saveProjects();
  renderTimeline();
  refreshFlowDials();
}

function txSyncFlowKfBtn(btn) {
  const sel = getSelectedLayer();
  if (!sel || txState.tab !== 'animator' || txState.editingAnimIdx === null) return false;
  const a = sel.animators && sel.animators[txState.editingAnimIdx];
  if (!a || a.type !== 'flow') return false;
  const key = flowPanelState.focusedKey || 'strength';
  const kfs = txGetFlowPropKfs(a, key, false) || [];
  const onKf = kfs.some(k => Math.abs(k.time - app.time) <= 0.06);
  btn.classList.toggle('kf-remove', onKf);
  btn.classList.toggle('kf-add', !onKf);
  return true;
}

function txHandleFlowKfBtn() {
  const sel = getSelectedLayer();
  if (!sel || txState.tab !== 'animator' || txState.editingAnimIdx === null) return false;
  const a = sel.animators && sel.animators[txState.editingAnimIdx];
  if (!a || a.type !== 'flow') return false;
  txToggleFlowPropKf(sel, a, flowPanelState.focusedKey || 'strength');
  return true;
}

function syncFlowKfIndicators(a) {
  if (!a) return;
  textPanel.querySelectorAll('.tx-fl-kfi[data-fl-kfi]').forEach(el => {
    const kfs = txGetFlowPropKfs(a, el.dataset.flKfi, false) || [];
    const hasKf = kfs.length > 0;
    const onKf = hasKf && kfs.some(k => Math.abs(k.time - app.time) <= 0.06);
    el.classList.toggle('show', hasKf);
    el.classList.toggle('on', onKf);
  });
}

function refreshFlowDials() {
  if (!flowPanelState.dials.length) return;
  const sel = getSelectedLayer();
  if (!sel || txState.tab !== 'animator' || txState.editingAnimIdx === null) return;
  const a = sel.animators && sel.animators[txState.editingAnimIdx];
  if (!a || a.type !== 'flow') return;
  if (!window._dialDragging) {
    Object.keys(FLOW_PROP_LABELS).forEach(k => {
      const kfs = txGetFlowPropKfs(a, k, false);
      if (kfs && kfs.length >= 2) {
        a[k] = Number(txEvalFlowPropAt(a, k, app.time, a[k] ?? 0).toFixed(2));
        if (k === 'scale' && !a.separateScale) { a.scaleX = a.scale; a.scaleY = a.scale; }
      }
    });
  }
  flowPanelState.dials.forEach(d => d.render());
  syncFlowKfIndicators(a);
}

function renderFlowAnimatorEditor(body, sel, animIdx) {
  const a = normalizeFlowAnim(sel.animators[animIdx], animIdx);
  flowPanelState.dials = [];
  const main = body.parentElement;

  const oldHead = main.querySelector('.tx-fl-head');
  if (oldHead) oldHead.remove();

  const head = document.createElement('div');
  head.className = 'tx-fl-head';
  head.innerHTML = `
    <div class="tx-fl-hl">
      <span class="tx-fl-grip" title="Animator">
        <svg width="14" height="14" viewBox="0 0 24 24"><line x1="5" y1="9" x2="19" y2="9"/><line x1="5" y1="15" x2="19" y2="15"/></svg>
      </span>
      <span class="tx-fl-tag">Flow</span>
      <span class="tx-fl-name editable" id="txFlName" title="Tap to rename">${escapeHtml(a.name)}</span>
      ${a.loop ? '<span class="tx-fl-pill">LOOP</span>' : ''}
    </div>
    <div class="tx-fl-hr">
      <button class="tx-fl-ibtn ${a.enabled ? 'on' : 'off'}" id="txFlEye" title="Toggle animator">
        ${a.enabled
          ? '<svg width="18" height="18" viewBox="0 0 24 24"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg>'
          : '<svg width="18" height="18" viewBox="0 0 24 24"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M1 1l22 22"/></svg>'}
      </button>
      <button class="tx-fl-ibtn" id="txFlBack" title="Collapse">
        <svg width="16" height="16" viewBox="0 0 24 24"><path d="M18 15l-6-6-6 6"/></svg>
      </button>
      <button class="tx-fl-ibtn del" id="txFlDel" title="Delete animator">
        <svg width="17" height="17" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>
      </button>
      <button class="tx-fl-ibtn" id="txFlMore" title="More Options">
        <svg width="17" height="17" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="19" r="1.6" fill="currentColor"/></svg>
      </button>
    </div>
  `;
  main.insertBefore(head, body);

  head.querySelector('#txFlName').onclick = e => {
    e.stopPropagation();
    if (typeof txStartInlineAnimRename === 'function') txStartInlineAnimRename(e.currentTarget, a);
  };
  head.querySelector('#txFlBack').onclick = () => {
    txState.editingAnimIdx = null;
    flowPanelState.scrollTop = 0;
    openTextPanel();
  };
  head.querySelector('#txFlEye').onclick = () => {
    pushHistory();
    a.enabled = !a.enabled;
    txRefreshAnimTexture(sel);
    saveProjects();
    flowPanelState.scrollTop = body.scrollTop;
    openTextPanel();
  };
  head.querySelector('#txFlDel').onclick = () => {
    pushHistory();
    sel.animators.splice(animIdx, 1);
    txState.editingAnimIdx = null;
    flowPanelState.scrollTop = 0;
    txRebuild(sel);
    openTextPanel();
    showToast('Animator removed');
  };
  head.querySelector('#txFlMore').onclick = () => {
    openSheetModal(a.name, [
      { label: a.loop ? 'Loop Animation: ON' : 'Loop Animation: OFF', sub: 'Repeat Flow continuously', fn: () => {
        pushHistory(); a.loop = !a.loop; txRefreshAnimTexture(sel); saveProjects();
        flowPanelState.scrollTop = body.scrollTop; openTextPanel();
        showToast(a.loop ? 'Loop ON' : 'Loop OFF');
      }},
      { label: 'Rename Animator', sub: a.name, fn: () => {
        const next = window.prompt('Animator name:', a.name);
        if (!next || !next.trim()) return;
        pushHistory(); a.name = next.trim(); a.customName = true; saveProjects();
        flowPanelState.scrollTop = body.scrollTop; openTextPanel();
      }},
      { label: 'Duplicate Animator', sub: 'Clone all Flow settings', fn: () => {
        pushHistory();
        const cp = JSON.parse(JSON.stringify(a));
        cp.id = 'fl-' + Date.now();
        cp.name = a.name + ' (2)';
        sel.animators.splice(animIdx + 1, 0, cp);
        txState.editingAnimIdx = animIdx + 1;
        txRefreshAnimTexture(sel); saveProjects(); openTextPanel();
      }},
      { label: 'Reset Values', sub: 'Restore default Flow settings', danger: true, fn: () => {
        pushHistory();
        const fresh = createFlowAnimator(sel);
        fresh.id = a.id; fresh.name = a.name;
        Object.assign(a, fresh);
        txRefreshAnimTexture(sel); saveProjects();
        flowPanelState.scrollTop = body.scrollTop; openTextPanel();
        showToast('Flow reset');
      }}
    ]);
  };

  body.classList.add('tx-fl-body');
  body.innerHTML = '';

  const addSec = title => {
    const d = document.createElement('div');
    d.className = 'tx-fl-sec';
    d.textContent = title;
    body.appendChild(d);
  };

  const addDial = (label, key, min, max, opts = {}) => {
    const row = document.createElement('div');
    const isFocused = flowPanelState.focusedKey === key;
    row.className = 'mv-row tx-fl-row' + (isFocused ? ' focused' : '');
    row.dataset.flKey = key;
    const dial = document.createElement('div');
    dial.className = 'mv-dial';
    row.appendChild(dial);
    body.appendChild(row);
    const focusRow = () => {
      flowPanelState.focusedKey = key;
      body.querySelectorAll('.tx-fl-row').forEach(r => r.classList.toggle('focused', r === row));
      if (typeof txSyncKfBtn === 'function') txSyncKfBtn();
    };
    const d = createSmoothDial(dial, {
      clsPrefix: 'mv',
      label,
      min,
      max,
      step: 1,
      major: opts.major || 10,
      mid: opts.mid !== undefined ? opts.mid : 5,
      ppu: opts.ppu || 4.6,
      int: true,
      allowVerticalScroll: true,
      get: () => a[key] ?? 0,
      onDown: () => focusRow(),
      onStart: () => {
        focusRow();
        pushHistory();
      },
      set: v => {
        a[key] = Math.round(v);
        if (key === 'scale' && !a.separateScale) { a.scaleX = a.scale; a.scaleY = a.scale; }
        const pkfs = txGetFlowPropKfs(a, key, false);
        if (app.autoKey && pkfs && pkfs.length > 0) {
          const ki = pkfs.findIndex(k => Math.abs(k.time - app.time) <= 0.06);
          if (ki >= 0) pkfs[ki].value = a[key];
          else {
            pkfs.push({ time: Number(app.time.toFixed(2)), value: a[key] });
            pkfs.sort((x, y) => x.time - y.time);
            renderTimeline();
            syncFlowKfIndicators(a);
            if (typeof txSyncKfBtn === 'function') txSyncKfBtn();
          }
        }
        txRefreshAnimTexture(sel);
      },
      onEnd: () => {
        flowPanelState.previewId = null;
        txRefreshAnimTexture(sel);
        renderTimeline();
        syncFlowKfIndicators(a);
        saveProjects();
      }
    });
    const kfi = document.createElement('span');
    kfi.className = 'tx-fl-kfi';
    kfi.dataset.flKfi = key;
    kfi.innerHTML = '<svg width="10" height="10" viewBox="0 0 16 16"><polygon points="8 1.5 14.5 8 8 14.5 1.5 8"/></svg>';
    dial.appendChild(kfi);
    flowPanelState.dials.push(d);
  };

  // 1. Strength & Delay
  addSec('Strength & Delay');
  addDial('Strength (%)', 'strength', 0, 100, { ppu: 4.8 });
  addDial('Delay (ms)', 'delay', 0, 500, { ppu: 4.5 });

  // 2. Transform
  addSec('Transform');
  addDial('Opacity (%)', 'opacity', 0, 100, { ppu: 4.8, preview: true });
  addDial('Pos X (px)', 'posX', -1000, 1000, { ppu: 4.2 });
  addDial('Pos Y (px)', 'posY', -1000, 1000, { ppu: 4.2 });
  if (a.separateScale) {
    addDial('Scale X (%)', 'scaleX', 0, 300, { ppu: 4.8, preview: true });
    addDial('Scale Y (%)', 'scaleY', 0, 300, { ppu: 4.8, preview: true });
  } else {
    addDial('Scale (%)', 'scale', 0, 300, { ppu: 4.8, preview: true });
  }
  addDial('Rotation (°)', 'rotation', -360, 360, { ppu: 4.6, preview: true });
  addDial('Tracking (px)', 'tracking', -100, 200, { ppu: 4.5, preview: true });
  addDial('Rot X 3D (°)', 'rotX3D', -180, 180, { ppu: 4.6, preview: true });
  addDial('Rot Y 3D (°)', 'rotY3D', -180, 180, { ppu: 4.6, preview: true });

  // 3. Wiggle
  addSec('Wiggle');
  addDial('Wiggle X (px)', 'wiggleX', 0, 200, { ppu: 4.5 });
  addDial('Wiggle Y (px)', 'wiggleY', 0, 200, { ppu: 4.5 });
  addDial('Wiggle Scale (%)', 'wiggleScale', 0, 100, { ppu: 4.8 });
  addDial('Wiggle Rot (°)', 'wiggleRot', 0, 180, { ppu: 4.6 });
  addDial('Speed (/s)', 'wiggleSpeed', 0, 20, { major: 5, mid: 1, ppu: 18 });
  addDial('Hold (%)', 'wiggleHold', 0, 100, { ppu: 4.8 });

  // 4. Unit
  addSec('Unit');
  const unitWrap = document.createElement('div');
  unitWrap.className = 'tx-fl-units';
  [['all', 'All'], ['char', 'Per Character'], ['word', 'Per Word'], ['line', 'Per Line']].forEach(([val, lbl]) => {
    const btn = document.createElement('button');
    btn.className = 'tx-fl-unit' + (a.unit === val ? ' active' : '');
    btn.textContent = lbl;
    btn.onclick = () => {
      pushHistory();
      a.unit = val;
      unitWrap.querySelectorAll('.tx-fl-unit').forEach(b => b.classList.toggle('active', b === btn));
      txRefreshAnimTexture(sel);
      saveProjects();
    };
    unitWrap.appendChild(btn);
  });
  body.appendChild(unitWrap);

  // 5. Separate Scale
  const sepRow = document.createElement('div');
  sepRow.className = 'tx-fl-opt';
  sepRow.innerHTML = `
    <div class="tx-switch-txt">
      <strong>Separate Scale</strong>
      <small>Scale X and Y apart</small>
    </div>
    <button class="mini-switch ${a.separateScale ? 'on' : ''}" id="txFlSepSw"></button>
  `;
  sepRow.querySelector('#txFlSepSw').onclick = () => {
    pushHistory();
    a.separateScale = !a.separateScale;
    if (a.separateScale) { a.scaleX = a.scale ?? 100; a.scaleY = a.scale ?? 100; }
    else { a.scale = Math.round(((a.scaleX ?? 100) + (a.scaleY ?? 100)) * 0.5); }
    flowPanelState.scrollTop = body.scrollTop;
    txRefreshAnimTexture(sel);
    saveProjects();
    openTextPanel();
  };
  body.appendChild(sepRow);

  // 6. Wiggle Seed
  const seedRow = document.createElement('div');
  seedRow.className = 'tx-fl-opt';
  seedRow.innerHTML = `
    <div class="tx-switch-txt">
      <strong>Wiggle Seed</strong>
      <small>Re-roll the random motion</small>
    </div>
    <div class="tx-fl-seed-r">
      <span class="tx-fl-seed-val" id="txFlSeedVal">${a.wiggleSeed ?? 0}</span>
      <button class="tx-fl-rand-btn" id="txFlRandBtn">Random</button>
    </div>
  `;
  seedRow.querySelector('#txFlRandBtn').onclick = () => {
    pushHistory();
    a.wiggleSeed = Math.floor(Math.random() * 9999) + 1;
    seedRow.querySelector('#txFlSeedVal').textContent = a.wiggleSeed;
    txRefreshAnimTexture(sel);
    saveProjects();
  };
  body.appendChild(seedRow);

  // 7. Reverse
  const revRow = document.createElement('div');
  revRow.className = 'tx-fl-opt';
  revRow.innerHTML = `
    <div class="tx-switch-txt">
      <strong>Reverse</strong>
      <small>Exit animation</small>
    </div>
    <button class="mini-switch ${a.reverse ? 'on' : ''}" id="txFlRevSw"></button>
  `;
  revRow.querySelector('#txFlRevSw').onclick = () => {
    pushHistory();
    a.reverse = !a.reverse;
    revRow.querySelector('#txFlRevSw').classList.toggle('on', a.reverse);
    txRefreshAnimTexture(sel);
    saveProjects();
  };
  body.appendChild(revRow);

  requestAnimationFrame(() => {
    refreshFlowDials();
    if (flowPanelState.scrollTop) body.scrollTop = flowPanelState.scrollTop;
  });
}

/* ===== FLOW PRESETS (real, editable Flow animators) ===== */
const FLOW_PRESETS = [
  { id: 'typewriter', name: 'Typewriter', desc: 'Reveal character by character', delay: 60, dur: 0.02, props: { opacity: 0 } },
  { id: 'fadeUp', name: 'Fade Up', desc: 'Slide & fade each letter in', delay: 45, dur: 0.4, props: { opacity: 0, posY: 34 } },
  { id: 'pop', name: 'Pop Scale', desc: 'Scale-in per character', delay: 45, dur: 0.45, props: { opacity: 0, scale: 20, scaleX: 20, scaleY: 20 } },
  { id: 'tracking', name: 'Tracking Expand', desc: 'Contract wide letter spacing', delay: 45, dur: 0.5, props: { tracking: 28 } },
  { id: 'wave', name: 'Continuous Wave', desc: 'Floating motion across characters', delay: 50, dur: 0, props: { wiggleY: 16, wiggleSpeed: 2 } }
];

function createFlowFromPreset(sel, p) {
  const a = createFlowAnimator(sel);
  a.name = p.name;
  a.desc = p.desc;
  a.delay = p.delay;
  Object.assign(a, p.props);
  if (p.dur > 0) {
    const t0 = Number(((sel && sel.start) || 0).toFixed(2));
    a.strengthKfs = [{ time: t0, value: 0 }, { time: Number((t0 + p.dur).toFixed(2)), value: 100 }];
  }
  return normalizeFlowAnim(a, 0);
}
