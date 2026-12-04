/* ===== 28. VECTOR PATH EDITOR PANEL & INTERACTIVE OVERLAY ===== */
const vectorPanel = document.getElementById('vectorPanel');
const vectorOverlaySvg = document.getElementById('vectorOverlaySvg');
const vcVpHint = document.getElementById('vcVpHint');

const vcState = {
  tab: 'draw',
  tool: 'pen', // 'pen' | 'select'
  selPt: -1,
  showGuides: true,
  cursorX: 960,
  cursorY: 540,
  cursorInitFor: null
};

function vcCompDims() {
  const p = app.project || {};
  return computeResolutionDims(p.ratioW || 16, p.ratioH || 9, p.resolution || '1080p');
}

function vcEnsureCursorInit(sel) {
  const dims = vcCompDims();
  if (vcState.cursorInitFor !== sel.id) {
    vcState.cursorInitFor = sel.id;
    const pts = sel.points || [];
    if (pts.length) {
      const last = pts[pts.length - 1];
      vcState.cursorX = Math.round(last.x);
      vcState.cursorY = Math.round(last.y);
      vcState.selPt = pts.length - 1;
    } else {
      vcState.cursorX = Math.round(dims.w / 2);
      vcState.cursorY = Math.round(dims.h / 2);
      vcState.selPt = -1;
    }
  }
}

function vcSyncKfBtn() {
  const btn = vectorPanel.querySelector('#vcKfBtn');
  if (!btn) return;
  const sel = getSelectedLayer();
  const onKf = sel && findKfIndex(sel, app.time) >= 0;
  btn.classList.toggle('kf-remove', Boolean(onKf));
  btn.classList.toggle('kf-add', Boolean(sel && !onKf));
}

function closeVectorPanel() {
  if (vectorPanel) vectorPanel.classList.remove('open');
  if (vcVpHint) vcVpHint.classList.remove('visible');
  if (vectorOverlaySvg) vectorOverlaySvg.innerHTML = '';
}

function vcRebuild(sel, save = true) {
  if (!sel) return;
  const obj = objectMap.get(sel.id);
  const newTex = buildVectorTexture(sel);
  if (obj) {
    let updated = false;
    obj.traverse(c => {
      if (c.material && c.material.uniforms && c.material.uniforms.uMap) {
        const old = c.material.uniforms.uMap.value;
        c.material.uniforms.uMap.value = newTex;
        c.material.uniforms.uHasMap.value = 1;
        if (old && old.dispose) old.dispose();
        updated = true;
      }
    });
    if (!updated) buildLayerVisual(sel);
  } else {
    buildLayerVisual(sel);
  }
  if (app.autoKey && sel.keyframes && sel.keyframes.length > 0) {
    upsertKeyframe(sel, app.time);
    renderTimeline();
  }
  syncHierarchyAndTransforms();
  updateVectorOverlay();
  if (save) saveProjects();
}

function buildVectorTexture(layer) {
  const dims = vcCompDims();
  const scale = Math.min(1, 1440 / Math.max(dims.w, dims.h));
  const cw = Math.max(4, Math.round(dims.w * scale));
  const ch = Math.max(4, Math.round(dims.h * scale));
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, cw, ch);

  const pts = layer.points || [];
  if (!pts.length) return configureNpotTexture(new THREE.CanvasTexture(c));

  const sx = cw / Math.max(1, dims.w);
  const sy = ch / Math.max(1, dims.h);

  const tracePath = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x * sx, pts[0].y * sy);
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const cur = pts[i];
      const c1x = (prev.outX ?? prev.x) * sx;
      const c1y = (prev.outY ?? prev.y) * sy;
      const c2x = (cur.inX ?? cur.x) * sx;
      const c2y = (cur.inY ?? cur.y) * sy;
      ctx.bezierCurveTo(c1x, c1y, c2x, c2y, cur.x * sx, cur.y * sy);
    }
    if (layer.closed && pts.length > 2) {
      const last = pts[pts.length - 1];
      const first = pts[0];
      ctx.bezierCurveTo(
        (last.outX ?? last.x) * sx, (last.outY ?? last.y) * sy,
        (first.inX ?? first.x) * sx, (first.inY ?? first.y) * sy,
        first.x * sx, first.y * sy
      );
      ctx.closePath();
    }
  };

  if (pts.length === 1) {
    ctx.fillStyle = layer.strokeColor || layer.color || '#8FE3C6';
    ctx.beginPath();
    ctx.arc(pts[0].x * sx, pts[0].y * sy, Math.max(3, (layer.strokeWidth || 6) * sx * 0.6), 0, Math.PI * 2);
    ctx.fill();
    return configureNpotTexture(new THREE.CanvasTexture(c));
  }

  if (layer.fillEnabled && pts.length >= 3) {
    ctx.save();
    tracePath();
    ctx.globalAlpha = clamp(layer.fillOpacity ?? 1, 0, 1);
    ctx.fillStyle = layer.color || '#8FE3C6';
    ctx.fill();
    ctx.restore();
  }

  if (layer.strokeEnabled !== false && (layer.strokeWidth ?? 6) > 0) {
    ctx.save();
    tracePath();
    ctx.strokeStyle = layer.strokeColor || '#8FE3C6';
    ctx.lineWidth = Math.max(1, (layer.strokeWidth ?? 6) * sx);
    ctx.lineCap = layer.strokeCap || 'round';
    ctx.lineJoin = layer.strokeJoin || 'round';
    if (layer.strokeDash > 0) {
      const d = layer.strokeDash * sx;
      ctx.setLineDash([d * 2, d * 1.4]);
    }
    const tStart = clamp(layer.trimStart ?? 0, 0, 100);
    const tEnd = clamp(layer.trimEnd ?? 100, 0, 100);
    if (tStart > 0 || tEnd < 100) {
      const approxLen = pts.reduce((acc, p, i) => {
        if (i === 0) return 0;
        return acc + Math.hypot((p.x - pts[i - 1].x) * sx, (p.y - pts[i - 1].y) * sy);
      }, 0) || 1;
      const sLen = (Math.min(tStart, tEnd) / 100) * approxLen;
      const eLen = (Math.max(tStart, tEnd) / 100) * approxLen;
      ctx.setLineDash([Math.max(0, eLen - sLen), approxLen * 2]);
      ctx.lineDashOffset = -sLen;
    }
    ctx.stroke();
    ctx.restore();
  }

  return configureNpotTexture(new THREE.CanvasTexture(c));
}

function updateAnimatedVectorLayer(group, layer) {
  if (!layer.keyframes || layer.keyframes.length < 2) return;
  const qTime = Math.round((app.time || 0) * 30);
  if (group.userData.lastVecFrame === qTime) return;
  group.userData.lastVecFrame = qTime;
  const newTex = buildVectorTexture(layer);
  group.traverse(c => {
    if (c.material && c.material.uniforms && c.material.uniforms.uMap) {
      const old = c.material.uniforms.uMap.value;
      c.material.uniforms.uMap.value = newTex;
      if (old && old.dispose) old.dispose();
    }
  });
}

function vcSetPointMode(pt, mode) {
  pt.mode = mode;
  if (mode === 'corner') {
    pt.inX = pt.x; pt.inY = pt.y;
    pt.outX = pt.x; pt.outY = pt.y;
  } else if (mode === 'smooth') {
    const dx = (pt.outX ?? pt.x) - pt.x;
    const dy = (pt.outY ?? pt.y) - pt.y;
    const len = Math.hypot(dx, dy);
    if (len < 4) {
      pt.inX = pt.x - 60; pt.inY = pt.y;
      pt.outX = pt.x + 60; pt.outY = pt.y;
    } else {
      pt.inX = pt.x - dx; pt.inY = pt.y - dy;
    }
  } else if (mode === 'free') {
    if (Math.hypot((pt.outX ?? pt.x) - pt.x, (pt.outY ?? pt.y) - pt.y) < 4) {
      pt.outX = pt.x + 55; pt.outY = pt.y - 35;
    }
    if (Math.hypot((pt.inX ?? pt.x) - pt.x, (pt.inY ?? pt.y) - pt.y) < 4) {
      pt.inX = pt.x - 55; pt.inY = pt.y - 35;
    }
  }
}

function vcAddPointAt(sel, x, y, isCurve = false) {
  pushHistory();
  sel.points = sel.points || [];
  const pt = {
    x: Math.round(x), y: Math.round(y),
    inX: Math.round(x), inY: Math.round(y),
    outX: Math.round(x), outY: Math.round(y),
    mode: isCurve ? 'smooth' : 'corner'
  };
  if (isCurve) {
    pt.inX = pt.x - 70;
    pt.outX = pt.x + 70;
  }
  sel.points.push(pt);
  vcState.selPt = sel.points.length - 1;
  vcState.cursorX = pt.x;
  vcState.cursorY = pt.y;
  vcRebuild(sel);
  refreshVectorPanel();
}

function vcCompToScreen(cx, cy) {
  const dims = vcCompDims();
  const w = canvasShell.clientWidth || 1;
  const h = canvasShell.clientHeight || 1;
  return [(cx / Math.max(1, dims.w)) * w, (cy / Math.max(1, dims.h)) * h];
}

function vcScreenToComp(sx, sy) {
  const dims = vcCompDims();
  const w = canvasShell.clientWidth || 1;
  const h = canvasShell.clientHeight || 1;
  return [
    clamp(Math.round((sx / w) * dims.w), 0, dims.w),
    clamp(Math.round((sy / h) * dims.h), 0, dims.h)
  ];
}

function updateVectorOverlay() {
  if (!vectorOverlaySvg) return;
  const sel = getSelectedLayer();
  const isEditing = Boolean(sel && sel.type === 'vector' && app.activeTool === 'edit' && !app.free3DMode);
  if (vcVpHint) vcVpHint.classList.toggle('visible', isEditing);
  if (!isEditing || !vcState.showGuides) {
    vectorOverlaySvg.innerHTML = '';
    return;
  }

  vcEnsureCursorInit(sel);
  const pts = sel.points || [];
  let html = '';

  // Path guide wire
  if (pts.length >= 2) {
    const s0 = vcCompToScreen(pts[0].x, pts[0].y);
    let d = `M ${s0[0].toFixed(1)} ${s0[1].toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1], p1 = pts[i];
      const c1 = vcCompToScreen(p0.outX ?? p0.x, p0.outY ?? p0.y);
      const c2 = vcCompToScreen(p1.inX ?? p1.x, p1.inY ?? p1.y);
      const ep = vcCompToScreen(p1.x, p1.y);
      d += ` C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)}, ${c2[0].toFixed(1)} ${c2[1].toFixed(1)}, ${ep[0].toFixed(1)} ${ep[1].toFixed(1)}`;
    }
    if (sel.closed && pts.length > 2) {
      const p0 = pts[pts.length - 1], p1 = pts[0];
      const c1 = vcCompToScreen(p0.outX ?? p0.x, p0.outY ?? p0.y);
      const c2 = vcCompToScreen(p1.inX ?? p1.x, p1.inY ?? p1.y);
      const ep = vcCompToScreen(p1.x, p1.y);
      d += ` C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)}, ${c2[0].toFixed(1)} ${c2[1].toFixed(1)}, ${ep[0].toFixed(1)} ${ep[1].toFixed(1)} Z`;
    }
    html += `<path d="${d}" fill="none" stroke="#38bdf8" stroke-width="1.4" stroke-opacity="0.85"/>`;
  }

  // Tangent handles for selected point
  const sp = pts[vcState.selPt];
  if (sp && (sp.mode !== 'corner' || Math.hypot((sp.inX ?? sp.x) - sp.x, (sp.inY ?? sp.y) - sp.y) > 2 || Math.hypot((sp.outX ?? sp.x) - sp.x, (sp.outY ?? sp.y) - sp.y) > 2)) {
    const [px, py] = vcCompToScreen(sp.x, sp.y);
    const [ix, iy] = vcCompToScreen(sp.inX ?? sp.x, sp.inY ?? sp.y);
    const [ox, oy] = vcCompToScreen(sp.outX ?? sp.x, sp.outY ?? sp.y);
    html += `<line x1="${ix.toFixed(1)}" y1="${iy.toFixed(1)}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="#facc15" stroke-width="1.3"/>`;
    html += `<line x1="${px.toFixed(1)}" y1="${py.toFixed(1)}" x2="${ox.toFixed(1)}" y2="${oy.toFixed(1)}" stroke="#facc15" stroke-width="1.3"/>`;
    html += `<circle cx="${ix.toFixed(1)}" cy="${iy.toFixed(1)}" r="4.5" fill="#facc15" stroke="#090a0c" stroke-width="1.3"/>`;
    html += `<circle cx="${ox.toFixed(1)}" cy="${oy.toFixed(1)}" r="4.5" fill="#facc15" stroke="#090a0c" stroke-width="1.3"/>`;
  }

  // Anchor points
  pts.forEach((pt, idx) => {
    const [sx, sy] = vcCompToScreen(pt.x, pt.y);
    const isSel = idx === vcState.selPt;
    const fill = isSel ? '#8FE3C6' : '#ffffff';
    const stroke = isSel ? '#04140a' : '#8FE3C6';
    if (pt.mode === 'corner') {
      html += `<rect x="${(sx - 4.5).toFixed(1)}" y="${(sy - 4.5).toFixed(1)}" width="9" height="9" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>`;
    } else {
      html += `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="4.8" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>`;
    }
  });

  // Red precision crosshair cursor (Pen mode)
  if (vcState.tool === 'pen') {
    const [cx, cy] = vcCompToScreen(vcState.cursorX, vcState.cursorY);
    const bw = canvasShell.clientWidth || 1, bh = canvasShell.clientHeight || 1;
    const bx = Math.min(Math.max(cx - 15, 0), Math.max(0, bw - 30)) - cx;
    const by = Math.min(Math.max(cy - 15, 0), Math.max(0, bh - 30)) - cy;
    html += `
      <g transform="translate(${cx.toFixed(1)}, ${cy.toFixed(1)})">
        <rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="30" height="30" fill="none" stroke="#ef4444" stroke-width="1.3" stroke-opacity="0.85"/>
        <circle cx="0" cy="0" r="6" fill="none" stroke="#38bdf8" stroke-width="1.4"/>
        <line x1="-10" y1="0" x2="10" y2="0" stroke="#ef4444" stroke-width="1.2"/>
        <line x1="0" y1="-10" x2="0" y2="10" stroke="#ef4444" stroke-width="1.2"/>
      </g>
    `;
  }

  vectorOverlaySvg.innerHTML = html;
}

function vcHandleViewportDown(e) {
  const sel = getSelectedLayer();
  if (!sel || sel.type !== 'vector' || app.activeTool !== 'edit') return false;
  vcEnsureCursorInit(sel);
  const rect = canvasShell.getBoundingClientRect();
  const z = (typeof guidesState !== 'undefined' && guidesState.zoom) || 1;
  const sx = (e.clientX - rect.left) / z;
  const sy = (e.clientY - rect.top) / z;
  const pts = sel.points || [];

  // 1. Check tangent handles of selected point
  if (vcState.selPt >= 0 && pts[vcState.selPt]) {
    const sp = pts[vcState.selPt];
    const [ix, iy] = vcCompToScreen(sp.inX ?? sp.x, sp.inY ?? sp.y);
    const [ox, oy] = vcCompToScreen(sp.outX ?? sp.x, sp.outY ?? sp.y);
    const dIn = Math.hypot(sx - ix, sy - iy);
    const dOut = Math.hypot(sx - ox, sy - oy);
    if (dIn <= 18 || dOut <= 18) {
      const which = dIn <= dOut ? 'in' : 'out';
      pushHistory();
      canvasShell.setPointerCapture(e.pointerId);
      const onMove = ev => {
        const [cx, cy] = vcScreenToComp((ev.clientX - rect.left) / z, (ev.clientY - rect.top) / z);
        if (which === 'in') {
          sp.inX = cx; sp.inY = cy;
          if (sp.mode === 'smooth') { sp.outX = sp.x - (cx - sp.x); sp.outY = sp.y - (cy - sp.y); }
        } else {
          sp.outX = cx; sp.outY = cy;
          if (sp.mode === 'smooth') { sp.inX = sp.x - (cx - sp.x); sp.inY = sp.y - (cy - sp.y); }
        }
        vcRebuild(sel, false);
      };
      const onUp = () => {
        saveProjects();
        canvasShell.removeEventListener('pointermove', onMove);
        canvasShell.removeEventListener('pointerup', onUp);
        canvasShell.removeEventListener('pointercancel', onUp);
      };
      canvasShell.addEventListener('pointermove', onMove);
      canvasShell.addEventListener('pointerup', onUp);
      canvasShell.addEventListener('pointercancel', onUp);
      return true;
    }
  }

  // 2. Check existing anchor points
  let hitIdx = -1, bestDist = 20;
  pts.forEach((pt, idx) => {
    const [px, py] = vcCompToScreen(pt.x, pt.y);
    const d = Math.hypot(sx - px, sy - py);
    if (d < bestDist) { bestDist = d; hitIdx = idx; }
  });
  if (hitIdx >= 0) {
    // Tapping first point in Pen mode with >=3 points closes the path
    if (vcState.tool === 'pen' && hitIdx === 0 && pts.length >= 3 && !sel.closed) {
      pushHistory();
      sel.closed = true;
      vcRebuild(sel);
      refreshVectorPanel();
      showToast('Path closed');
      return true;
    }
    vcState.selPt = hitIdx;
    const pt = pts[hitIdx];
    vcState.cursorX = pt.x;
    vcState.cursorY = pt.y;
    updateVectorOverlay();
    refreshVectorPanel();
    pushHistory();
    canvasShell.setPointerCapture(e.pointerId);
    const orig = { x: pt.x, y: pt.y, inX: pt.inX ?? pt.x, inY: pt.inY ?? pt.y, outX: pt.outX ?? pt.x, outY: pt.outY ?? pt.y };
    const [startCx, startCy] = vcScreenToComp(sx, sy);
    const onMove = ev => {
      const [cx, cy] = vcScreenToComp((ev.clientX - rect.left) / z, (ev.clientY - rect.top) / z);
      const dx = cx - startCx, dy = cy - startCy;
      pt.x = orig.x + dx; pt.y = orig.y + dy;
      pt.inX = orig.inX + dx; pt.inY = orig.inY + dy;
      pt.outX = orig.outX + dx; pt.outY = orig.outY + dy;
      vcState.cursorX = pt.x;
      vcState.cursorY = pt.y;
      vcRebuild(sel, false);
      vcUpdateReadout();
    };
    const onUp = () => {
      saveProjects();
      canvasShell.removeEventListener('pointermove', onMove);
      canvasShell.removeEventListener('pointerup', onUp);
      canvasShell.removeEventListener('pointercancel', onUp);
    };
    canvasShell.addEventListener('pointermove', onMove);
    canvasShell.addEventListener('pointerup', onUp);
    canvasShell.addEventListener('pointercancel', onUp);
    return true;
  }

  // 3. Check tap on line segment to insert point
  if (pts.length >= 2) {
    const segCount = sel.closed ? pts.length : pts.length - 1;
    for (let i = 0; i < segCount; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const [ax, ay] = vcCompToScreen(a.x, a.y);
      const [bx, by] = vcCompToScreen(b.x, b.y);
      const abx = bx - ax, aby = by - ay;
      const len2 = abx * abx + aby * aby;
      if (len2 < 4) continue;
      const t = clamp(((sx - ax) * abx + (sy - ay) * aby) / len2, 0.08, 0.92);
      const px = ax + abx * t, py = ay + aby * t;
      if (Math.hypot(sx - px, sy - py) <= 13) {
        pushHistory();
        const [cx, cy] = vcScreenToComp(px, py);
        const newPt = { x: cx, y: cy, inX: cx, inY: cy, outX: cx, outY: cy, mode: 'corner' };
        pts.splice(i + 1, 0, newPt);
        vcState.selPt = i + 1;
        vcState.cursorX = cx;
        vcState.cursorY = cy;
        vcRebuild(sel);
        refreshVectorPanel();
        showToast('Point added on path');
        return true;
      }
    }
  }

  // 4. Pen mode: tap = corner, drag = curve
  if (vcState.tool === 'pen') {
    const [cx, cy] = vcScreenToComp(sx, sy);
    pushHistory();
    const newPt = { x: cx, y: cy, inX: cx, inY: cy, outX: cx, outY: cy, mode: 'corner' };
    sel.points = sel.points || [];
    sel.points.push(newPt);
    vcState.selPt = sel.points.length - 1;
    vcState.cursorX = cx;
    vcState.cursorY = cy;
    vcRebuild(sel);
    refreshVectorPanel();

    canvasShell.setPointerCapture(e.pointerId);
    let draggedCurve = false;
    const onMove = ev => {
      const msx = (ev.clientX - rect.left) / z, msy = (ev.clientY - rect.top) / z;
      if (!draggedCurve && Math.hypot(msx - sx, msy - sy) < 8) return;
      draggedCurve = true;
      const [hx, hy] = vcScreenToComp(msx, msy);
      newPt.mode = 'smooth';
      newPt.outX = hx;
      newPt.outY = hy;
      newPt.inX = newPt.x - (hx - newPt.x);
      newPt.inY = newPt.y - (hy - newPt.y);
      vcRebuild(sel, false);
    };
    const onUp = () => {
      saveProjects();
      canvasShell.removeEventListener('pointermove', onMove);
      canvasShell.removeEventListener('pointerup', onUp);
      canvasShell.removeEventListener('pointercancel', onUp);
      refreshVectorPanel();
    };
    canvasShell.addEventListener('pointermove', onMove);
    canvasShell.addEventListener('pointerup', onUp);
    canvasShell.addEventListener('pointercancel', onUp);
    return true;
  }

  return true;
}

function vcUpdateReadout() {
  const el = vectorPanel.querySelector('#vcPadXy');
  if (el) el.textContent = `X ${Math.round(vcState.cursorX)} · Y ${Math.round(vcState.cursorY)}`;
}

function refreshVectorPanel() {
  if (vectorPanel.classList.contains('open')) openVectorPanel();
}

function openVectorPanel() {
  const sel = getSelectedLayer();
  if (!sel || sel.type !== 'vector') { closeVectorPanel(); return; }
  vcEnsureCursorInit(sel);
  vectorPanel.classList.add('open');
  updateVectorOverlay();

  const eyeSvg = vcState.showGuides
    ? '<svg width="19" height="19" viewBox="0 0 24 24"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg>'
    : '<svg width="19" height="19" viewBox="0 0 24 24"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M1 1l22 22"/></svg>';

  vectorPanel.innerHTML = `
    <div class="mv-rail">
      <div class="mv-rail-top">
        <button class="mv-rail-btn" id="vcCloseBtn" title="Done">
          <svg width="24" height="24" viewBox="0 0 24 24" style="color:var(--green)"><circle cx="12" cy="12" r="9"/><polyline points="8.5 12.5 11 15 15.5 9.5"/></svg>
        </button>
        <div class="mv-rail-sep"></div>
        <button class="mv-rail-btn" id="vcKfBtn" title="Toggle Keyframe">
          <svg width="22" height="22" viewBox="0 0 24 24"><polygon points="12 3 21 12 12 21 3 12"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/></svg>
        </button>
        <button class="mv-rail-btn" id="vcEaseBtn" title="Easing Curve">
          <svg width="21" height="21" viewBox="0 0 24 24"><path d="M4 19V5M4 19h16"/><path d="M5 17c4 0 5-10 14-10"/></svg>
        </button>
      </div>
      <button class="mv-rail-btn" id="vcMoreBtn" title="More Options">
        <svg width="20" height="20" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="19" r="1.6" fill="currentColor"/></svg>
      </button>
    </div>
    <div class="vc-main">
      <div class="vc-tabbar">
        <div class="vc-tabs">
          <button class="vc-tab ${vcState.tab === 'draw' ? 'active' : ''}" data-vc-tab="draw">Draw</button>
          <button class="vc-tab ${vcState.tab === 'stroke' ? 'active' : ''}" data-vc-tab="stroke">Stroke</button>
          <button class="vc-tab ${vcState.tab === 'color' ? 'active' : ''}" data-vc-tab="color">Color</button>
        </div>
        <button class="vc-eye-btn ${vcState.showGuides ? '' : 'off'}" id="vcGuideEyeBtn" title="Toggle Path Guides">${eyeSvg}</button>
      </div>
      <div class="vc-body" id="vcBody"></div>
    </div>
  `;

  vectorPanel.querySelector('#vcCloseBtn').onclick = () => { app.activeTool = null; renderEditor(); };
  vectorPanel.querySelector('#vcKfBtn').onclick = () => { if (typeof toggleKeyframeAtPlayhead === 'function') toggleKeyframeAtPlayhead(); vcSyncKfBtn(); };
  vectorPanel.querySelector('#vcEaseBtn').onclick = () => { if (typeof openGraphEditor === 'function') openGraphEditor(); };
  const moreBtn = vectorPanel.querySelector('#vcMoreBtn');
  moreBtn.onclick = e => { if (typeof togglePropMoreMenu === 'function') togglePropMoreMenu(e, moreBtn); };

  vectorPanel.querySelector('#vcGuideEyeBtn').onclick = () => {
    vcState.showGuides = !vcState.showGuides;
    updateVectorOverlay();
    openVectorPanel();
  };

  vectorPanel.querySelectorAll('[data-vc-tab]').forEach(b => b.onclick = () => {
    vcState.tab = b.dataset.vcTab;
    openVectorPanel();
  });

  const body = vectorPanel.querySelector('#vcBody');
  if (vcState.tab === 'draw') renderVectorDrawTab(body, sel);
  else if (vcState.tab === 'stroke') renderVectorStrokeTab(body, sel);
  else renderVectorColorTab(body, sel);
  vcSyncKfBtn();
}

function renderVectorDrawTab(body, sel) {
  const pts = sel.points || [];
  const total = pts.length;
  const curIdx = total ? clamp(vcState.selPt, 0, total - 1) : -1;
  vcState.selPt = curIdx;
  const curPt = curIdx >= 0 ? pts[curIdx] : null;
  const curMode = curPt ? (curPt.mode || 'corner') : 'corner';
  const countTxt = total > 0 ? `${curIdx + 1}/${total}` : '-/0';

  body.innerHTML = `
    <div class="vc-top-row">
      <div class="vc-mode-grp">
        <button class="vc-mode-btn ${vcState.tool === 'pen' ? 'active' : ''}" data-vc-tool="pen">
          <svg width="14" height="14" viewBox="0 0 24 24"><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="M2 2l7.586 7.586"/></svg>
          <span>Pen</span>
        </button>
        <button class="vc-mode-btn ${vcState.tool === 'select' ? 'active' : ''}" data-vc-tool="select">
          <svg width="14" height="14" viewBox="0 0 24 24"><path d="M5 3l14 9-6.5 1.5L10 20z" fill="currentColor" stroke="none"/></svg>
          <span>Select</span>
        </button>
      </div>
      <button class="vc-dots-pill" id="vcPathMenuBtn" title="Path Options">•••</button>
    </div>

    <div class="vc-pad" id="vcPad">
      <div class="vc-pad-xy" id="vcPadXy">X ${Math.round(vcState.cursorX)} · Y ${Math.round(vcState.cursorY)}</div>
      <div class="vc-pad-center">Swipe to move</div>
      <div class="vc-pad-bl">Tap <strong>Add corner</strong></div>
      <div class="vc-pad-br">Hold <strong>Add curve</strong></div>
    </div>

    <div class="vc-bot-row">
      <div class="vc-nav-grp">
        <button class="vc-nav-btn" id="vcPrevPt">&lt;</button>
        <div class="vc-nav-cnt">${countTxt}</div>
        <button class="vc-nav-btn" id="vcNextPt">&gt;</button>
      </div>
      <div class="vc-pt-modes">
        <button class="vc-pt-btn ${curMode === 'corner' ? 'active' : ''}" data-vc-ptmode="corner">Corner</button>
        <button class="vc-pt-btn ${curMode === 'smooth' ? 'active' : ''}" data-vc-ptmode="smooth">Smooth</button>
        <button class="vc-pt-btn ${curMode === 'free' ? 'active' : ''}" data-vc-ptmode="free">Free</button>
      </div>
      <button class="vc-icon-sq ${sel.closed ? 'active' : ''}" id="vcClosePathBtn" title="Close / Open Path">
        <svg width="17" height="17" viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
      </button>
      <button class="vc-icon-sq danger" id="vcDelPtBtn" title="Delete Point">
        <svg width="16" height="16" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>
      </button>
    </div>
  `;

  body.querySelectorAll('[data-vc-tool]').forEach(b => b.onclick = () => {
    vcState.tool = b.dataset.vcTool;
    updateVectorOverlay();
    openVectorPanel();
  });

  body.querySelector('#vcPathMenuBtn').onclick = () => {
    const dims = vcCompDims();
    const cx = Math.round(dims.w / 2), cy = Math.round(dims.h / 2);
    const r = Math.round(Math.min(dims.w, dims.h) * 0.22);
    openSheetModal('Path Options', [
      {
        label: sel.closed ? 'Open Path' : 'Close Path',
        sub: 'Connect end point to start point',
        fn: () => { pushHistory(); sel.closed = !sel.closed; vcRebuild(sel); openVectorPanel(); }
      },
      {
        label: 'Insert Circle Preset',
        sub: '4-point smooth Bezier circle',
        fn: () => {
          pushHistory();
          const k = Math.round(r * 0.5523);
          sel.points = [
            { x: cx, y: cy - r, inX: cx - k, inY: cy - r, outX: cx + k, outY: cy - r, mode: 'smooth' },
            { x: cx + r, y: cy, inX: cx + r, inY: cy - k, outX: cx + r, outY: cy + k, mode: 'smooth' },
            { x: cx, y: cy + r, inX: cx + k, inY: cy + r, outX: cx - k, outY: cy + r, mode: 'smooth' },
            { x: cx - r, y: cy, inX: cx - r, inY: cy + k, outX: cx - r, outY: cy - k, mode: 'smooth' }
          ];
          sel.closed = true;
          vcState.selPt = 0;
          vcRebuild(sel);
          openVectorPanel();
        }
      },
      {
        label: 'Insert Rectangle Preset',
        sub: '4-point corner box',
        fn: () => {
          pushHistory();
          sel.points = [
            { x: cx - r, y: cy - r, inX: cx - r, inY: cy - r, outX: cx - r, outY: cy - r, mode: 'corner' },
            { x: cx + r, y: cy - r, inX: cx + r, inY: cy - r, outX: cx + r, outY: cy - r, mode: 'corner' },
            { x: cx + r, y: cy + r, inX: cx + r, inY: cy + r, outX: cx + r, outY: cy + r, mode: 'corner' },
            { x: cx - r, y: cy + r, inX: cx - r, inY: cy + r, outX: cx - r, outY: cy + r, mode: 'corner' }
          ];
          sel.closed = true;
          vcState.selPt = 0;
          vcRebuild(sel);
          openVectorPanel();
        }
      },
      {
        label: 'Clear All Points',
        sub: 'Reset path',
        danger: true,
        fn: () => {
          pushHistory();
          sel.points = [];
          sel.closed = false;
          vcState.selPt = -1;
          vcRebuild(sel);
          openVectorPanel();
        }
      }
    ]);
  };

  // Trackpad: Swipe to move, Tap = Add corner, Hold = Add curve
  const pad = body.querySelector('#vcPad');
  let padDrag = null, padHoldTimer = 0, padMoved = false, padHeld = false;
  pad.addEventListener('pointerdown', e => {
    const dims = vcCompDims();
    padMoved = false;
    padHeld = false;
    padDrag = {
      x: e.clientX, y: e.clientY,
      cx: vcState.cursorX, cy: vcState.cursorY,
      scaleX: dims.w / Math.max(120, pad.clientWidth),
      scaleY: dims.h / Math.max(80, pad.clientHeight)
    };
    pad.setPointerCapture(e.pointerId);
    clearTimeout(padHoldTimer);
    padHoldTimer = setTimeout(() => {
      if (!padMoved && padDrag) {
        padHeld = true;
        if (navigator.vibrate) navigator.vibrate(18);
        vcAddPointAt(sel, vcState.cursorX, vcState.cursorY, true);
        showToast('Added curve point');
      }
    }, 380);
  });

  pad.addEventListener('pointermove', e => {
    if (!padDrag) return;
    const dx = e.clientX - padDrag.x;
    const dy = e.clientY - padDrag.y;
    if (!padMoved && Math.hypot(dx, dy) > 5) {
      padMoved = true;
      clearTimeout(padHoldTimer);
      if (vcState.tool === 'select' && vcState.selPt >= 0 && sel.points[vcState.selPt]) pushHistory();
    }
    if (!padMoved) return;
    const dims = vcCompDims();
    const nx = clamp(Math.round(padDrag.cx + dx * padDrag.scaleX * 0.85), 0, dims.w);
    const ny = clamp(Math.round(padDrag.cy + dy * padDrag.scaleY * 0.85), 0, dims.h);
    vcState.cursorX = nx;
    vcState.cursorY = ny;

    if (vcState.tool === 'select' && vcState.selPt >= 0 && sel.points[vcState.selPt]) {
      const pt = sel.points[vcState.selPt];
      const ddx = nx - pt.x, ddy = ny - pt.y;
      pt.x = nx; pt.y = ny;
      pt.inX = (pt.inX ?? nx) + ddx; pt.inY = (pt.inY ?? ny) + ddy;
      pt.outX = (pt.outX ?? nx) + ddx; pt.outY = (pt.outY ?? ny) + ddy;
      vcRebuild(sel);
    } else {
      updateVectorOverlay();
    }
    vcUpdateReadout();
  });

  const endPad = () => {
    clearTimeout(padHoldTimer);
    if (padDrag && !padMoved && !padHeld) {
      vcAddPointAt(sel, vcState.cursorX, vcState.cursorY, false);
    }
    padDrag = null;
  };
  pad.addEventListener('pointerup', endPad);
  pad.addEventListener('pointercancel', () => { clearTimeout(padHoldTimer); padDrag = null; });

  body.querySelector('#vcPrevPt').onclick = () => {
    if (!pts.length) return;
    vcState.selPt = (vcState.selPt - 1 + pts.length) % pts.length;
    vcState.cursorX = pts[vcState.selPt].x;
    vcState.cursorY = pts[vcState.selPt].y;
    updateVectorOverlay();
    openVectorPanel();
  };

  body.querySelector('#vcNextPt').onclick = () => {
    if (!pts.length) return;
    vcState.selPt = (vcState.selPt + 1) % pts.length;
    vcState.cursorX = pts[vcState.selPt].x;
    vcState.cursorY = pts[vcState.selPt].y;
    updateVectorOverlay();
    openVectorPanel();
  };

  body.querySelectorAll('[data-vc-ptmode]').forEach(btn => btn.onclick = () => {
    if (!curPt) return;
    pushHistory();
    vcSetPointMode(curPt, btn.dataset.vcPtmode);
    vcRebuild(sel);
    openVectorPanel();
  });

  body.querySelector('#vcClosePathBtn').onclick = () => {
    if (pts.length < 2) { showToast('Add at least 2 points'); return; }
    pushHistory();
    sel.closed = !sel.closed;
    vcRebuild(sel);
    openVectorPanel();
  };

  body.querySelector('#vcDelPtBtn').onclick = () => {
    if (!pts.length || vcState.selPt < 0) return;
    pushHistory();
    pts.splice(vcState.selPt, 1);
    vcState.selPt = pts.length ? clamp(vcState.selPt - 1, 0, pts.length - 1) : -1;
    if (pts.length < 3) sel.closed = false;
    vcRebuild(sel);
    openVectorPanel();
  };
}

function renderVectorStrokeTab(body, sel) {
  const swatches = ['#8FE3C6', '#ffffff', '#38bdf8', '#facc15', '#ef4444', '#a855f7'];
  const curCol = (sel.strokeColor || '#8FE3C6').toLowerCase();

  body.innerHTML = `
    <div class="tx-switch-row" style="border-top:none;padding-top:0">
      <div class="tx-switch-txt"><strong>Stroke</strong></div>
      <button class="mini-switch ${sel.strokeEnabled !== false ? 'on' : ''}" id="vcStrokeSw"></button>
    </div>

    <div class="tx-color-row">
      <div class="tx-row-lbl" style="width:70px">Color</div>
      <div class="tx-swatches">
        ${swatches.map(h => `<button class="tx-sw ${curCol === h ? 'active' : ''}" data-vc-scol="${h}" style="background:${h}"></button>`).join('')}
        <label class="tx-sw more">•••<input type="color" id="vcStrokePick" value="${safeColor(sel.strokeColor, '#8FE3C6')}"></label>
      </div>
    </div>

    <div class="tx-inline-row">
      <div class="tx-row-lbl">Width</div>
      <input type="range" class="tx-slider" id="vcWidthInp" min="1" max="60" step="1" value="${sel.strokeWidth ?? 6}">
      <div class="tx-num-box" id="vcWidthVal">${sel.strokeWidth ?? 6}</div>
    </div>

    <div class="tx-inline-row">
      <div class="tx-row-lbl">Cap</div>
      <div class="tx-case-bar" style="grid-template-columns:repeat(3,1fr)">
        ${[['round', 'Round'], ['butt', 'Butt'], ['square', 'Square']].map(([k, l]) => `
          <button class="tx-case-btn ${(sel.strokeCap || 'round') === k ? 'active' : ''}" data-vc-cap="${k}">${l}</button>
        `).join('')}
      </div>
    </div>

    <div class="tx-inline-row">
      <div class="tx-row-lbl">Trim End</div>
      <input type="range" class="tx-slider" id="vcTrimInp" min="0" max="100" step="1" value="${sel.trimEnd ?? 100}">
      <div class="tx-num-box" id="vcTrimVal">${sel.trimEnd ?? 100}%</div>
    </div>
  `;

  body.querySelector('#vcStrokeSw').onclick = () => {
    pushHistory();
    sel.strokeEnabled = sel.strokeEnabled === false ? true : false;
    vcRebuild(sel);
    openVectorPanel();
  };

  body.querySelectorAll('[data-vc-scol]').forEach(b => b.onclick = () => {
    pushHistory();
    sel.strokeColor = b.dataset.vcScol;
    sel.strokeEnabled = true;
    vcRebuild(sel);
    openVectorPanel();
  });

  body.querySelector('#vcStrokePick').addEventListener('input', e => {
    sel.strokeColor = e.target.value;
    sel.strokeEnabled = true;
    vcRebuild(sel);
  });

  const wInp = body.querySelector('#vcWidthInp');
  const wVal = body.querySelector('#vcWidthVal');
  txSyncSliderFill(wInp);
  wInp.addEventListener('pointerdown', () => pushHistory());
  wInp.addEventListener('input', () => {
    txSyncSliderFill(wInp);
    sel.strokeWidth = parseInt(wInp.value, 10);
    wVal.textContent = sel.strokeWidth;
    vcRebuild(sel);
  });

  body.querySelectorAll('[data-vc-cap]').forEach(b => b.onclick = () => {
    pushHistory();
    sel.strokeCap = b.dataset.vcCap;
    vcRebuild(sel);
    openVectorPanel();
  });

  const tInp = body.querySelector('#vcTrimInp');
  const tVal = body.querySelector('#vcTrimVal');
  txSyncSliderFill(tInp);
  tInp.addEventListener('pointerdown', () => pushHistory());
  tInp.addEventListener('input', () => {
    txSyncSliderFill(tInp);
    sel.trimEnd = parseInt(tInp.value, 10);
    tVal.textContent = sel.trimEnd + '%';
    vcRebuild(sel);
  });
}

function renderVectorColorTab(body, sel) {
  const swatches = ['#8FE3C6', '#ffffff', '#38bdf8', '#facc15', '#ef4444', '#a855f7'];
  const curFill = (sel.color || '#8FE3C6').toLowerCase();

  body.innerHTML = `
    <div class="tx-switch-row" style="border-top:none;padding-top:0">
      <div class="tx-switch-txt">
        <strong>Fill</strong>
        <small>Fill interior of path</small>
      </div>
      <button class="mini-switch ${sel.fillEnabled ? 'on' : ''}" id="vcFillSw"></button>
    </div>

    <div class="tx-color-row">
      <div class="tx-row-lbl" style="width:70px">Fill Color</div>
      <div class="tx-swatches">
        ${swatches.map(h => `<button class="tx-sw ${curFill === h ? 'active' : ''}" data-vc-fcol="${h}" style="background:${h}"></button>`).join('')}
        <label class="tx-sw more">•••<input type="color" id="vcFillPick" value="${safeColor(sel.color, '#8FE3C6')}"></label>
      </div>
    </div>

    <div class="tx-inline-row">
      <div class="tx-row-lbl">Opacity</div>
      <input type="range" class="tx-slider" id="vcFillOpInp" min="0" max="100" step="1" value="${Math.round((sel.fillOpacity ?? 1) * 100)}">
      <div class="tx-num-box" id="vcFillOpVal">${Math.round((sel.fillOpacity ?? 1) * 100)}%</div>
    </div>
  `;

  body.querySelector('#vcFillSw').onclick = () => {
    pushHistory();
    sel.fillEnabled = !sel.fillEnabled;
    vcRebuild(sel);
    openVectorPanel();
  };

  body.querySelectorAll('[data-vc-fcol]').forEach(b => b.onclick = () => {
    pushHistory();
    sel.color = b.dataset.vcFcol;
    sel.fillEnabled = true;
    vcRebuild(sel);
    openVectorPanel();
  });

  body.querySelector('#vcFillPick').addEventListener('input', e => {
    sel.color = e.target.value;
    sel.fillEnabled = true;
    vcRebuild(sel);
  });

  const opInp = body.querySelector('#vcFillOpInp');
  const opVal = body.querySelector('#vcFillOpVal');
  txSyncSliderFill(opInp);
  opInp.addEventListener('pointerdown', () => pushHistory());
  opInp.addEventListener('input', () => {
    txSyncSliderFill(opInp);
    sel.fillOpacity = parseInt(opInp.value, 10) / 100;
    opVal.textContent = opInp.value + '%';
    vcRebuild(sel);
  });
}
