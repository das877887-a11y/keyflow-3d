/* ===== 31. 3D DOCK MENU, EXTRUDED 3D TEXT, GLB/OBJ IMPORT & 3D STUDIO ===== */
const d3Menu = document.getElementById('d3Menu');
const d3ImportInput = document.getElementById('d3ImportInput');
const studio3dScreen = document.getElementById('studio3dScreen');
const d3TexCache = new Map();

const S3D_FONTS = [
  { id: 'Default', family: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' },
  { id: 'Sans Serif', family: 'Arial, Helvetica, sans-serif' },
  { id: 'Serif', family: 'Georgia, "Times New Roman", serif' },
  { id: 'Monospace', family: '"Courier New", Courier, monospace' },
  { id: 'Cursive', family: 'cursive, "Brush Script MT", serif' }
];

const S3D_LIGHT_PRESETS = {
  studio: {
    main: { x: -0.45, y: 0.52, behind: false, intensity: 1.05, color: '#fffaf2' },
    fill: { x: 0.42, y: -0.25, behind: false, intensity: 0.38, color: '#efe9df' },
    back: { x: 0.55, y: 0.42, behind: true, intensity: 0.95, color: '#7EE8C4' },
    overall: 0.22
  },
  dramatic: {
    main: { x: -0.68, y: 0.55, behind: false, intensity: 1.55, color: '#fff1d6' },
    fill: { x: 0.5, y: -0.35, behind: false, intensity: 0.18, color: '#60a5fa' },
    back: { x: 0.62, y: 0.48, behind: true, intensity: 1.15, color: '#7EE8C4' },
    overall: 0.06
  },
  soft: {
    main: { x: -0.25, y: 0.35, behind: false, intensity: 0.78, color: '#ffffff' },
    fill: { x: 0.32, y: -0.22, behind: false, intensity: 0.62, color: '#f8fafc' },
    back: { x: 0.0, y: 0.5, behind: true, intensity: 0.4, color: '#e2e8f0' },
    overall: 0.38
  }
};

const S3D_MAT_LOOKS = {
  metal:       { label: 'Metal',       shine: 0.78, glow: 0,    roughness: 0.22, metalness: 0.90, opacity: 1, clearcoat: 0,    clearcoatRoughness: 0.15, transmission: 0,    ior: 1.50, thickness: 0,    iridescence: 0,    sheen: 0,    glowColor: '', reflectionStrength: 1.25 },
  matte:       { label: 'Matte',       shine: 0.18, glow: 0,    roughness: 0.82, metalness: 0.05, opacity: 1, clearcoat: 0,    clearcoatRoughness: 0.50, transmission: 0,    ior: 1.50, thickness: 0,    iridescence: 0,    sheen: 0,    glowColor: '', reflectionStrength: 0.40 },
  toon:        { label: 'Toon',        shine: 0.50, glow: 0,    roughness: 0.50, metalness: 0,    opacity: 1, clearcoat: 0,    clearcoatRoughness: 0.50, transmission: 0,    ior: 1.50, thickness: 0,    iridescence: 0,    sheen: 0,    glowColor: '', reflectionStrength: 0.30 },
  flat:        { label: 'Flat',        shine: 0,    glow: 0,    roughness: 1,    metalness: 0,    opacity: 1, clearcoat: 0,    clearcoatRoughness: 0.50, transmission: 0,    ior: 1.50, thickness: 0,    iridescence: 0,    sheen: 0,    glowColor: '', reflectionStrength: 0 },
  glass:       { label: 'Glass',       color: '#e6f6ff', shine: 0.96, glow: 0,    roughness: 0.04, metalness: 0,    opacity: 1, clearcoat: 1,    clearcoatRoughness: 0.04, transmission: 0.92, ior: 1.52, thickness: 0.65, iridescence: 0.08, sheen: 0,    glowColor: '', reflectionStrength: 1.65 },
  plastic:     { label: 'Plastic',     shine: 0.75, glow: 0,    roughness: 0.25, metalness: 0,    opacity: 1, clearcoat: 0.85, clearcoatRoughness: 0.12, transmission: 0,    ior: 1.46, thickness: 0,    iridescence: 0,    sheen: 0,    glowColor: '', reflectionStrength: 1.00 },
  clay:        { label: 'Clay',        shine: 0.12, glow: 0,    roughness: 0.88, metalness: 0,    opacity: 1, clearcoat: 0.08, clearcoatRoughness: 0.65, transmission: 0,    ior: 1.40, thickness: 0,    iridescence: 0,    sheen: 0.38, glowColor: '', reflectionStrength: 0.35 },
  chrome:      { label: 'Chrome',      color: '#eef2f6', shine: 0.98, glow: 0,    roughness: 0.02, metalness: 1,    opacity: 1, clearcoat: 0.50, clearcoatRoughness: 0.05, transmission: 0,    ior: 2.00, thickness: 0,    iridescence: 0,    sheen: 0,    glowColor: '', reflectionStrength: 2.00 },
  gold:        { label: 'Gold',        color: '#f3c14b', shine: 0.88, glow: 0,    roughness: 0.12, metalness: 1,    opacity: 1, clearcoat: 0.35, clearcoatRoughness: 0.10, transmission: 0,    ior: 1.80, thickness: 0,    iridescence: 0,    sheen: 0,    glowColor: '', reflectionStrength: 1.80 },
  neon:        { label: 'Neon',        color: '#7EE8C4', shine: 0.65, glow: 0.90, roughness: 0.25, metalness: 0.05, opacity: 1, clearcoat: 0.40, clearcoatRoughness: 0.15, transmission: 0,    ior: 1.50, thickness: 0,    iridescence: 0,    sheen: 0,    glowColor: '', reflectionStrength: 0.80 },
  rubber:      { label: 'Rubber',      shine: 0.20, glow: 0,    roughness: 0.80, metalness: 0,    opacity: 1, clearcoat: 0.10, clearcoatRoughness: 0.55, transmission: 0,    ior: 1.50, thickness: 0,    iridescence: 0,    sheen: 0.45, glowColor: '', reflectionStrength: 0.35 },
  holographic: { label: 'Holographic', color: '#dce8ff', shine: 0.92, glow: 0.15, roughness: 0.08, metalness: 0.82, opacity: 1, clearcoat: 1,    clearcoatRoughness: 0.06, transmission: 0,    ior: 1.75, thickness: 0,    iridescence: 1,    sheen: 0.25, glowColor: '', reflectionStrength: 1.70 }
};

function defaultMatCfg(color = '#e5e7eb') {
  return {
    look: 'matte', color, img: '',
    shine: 0.62, glow: 0, roughness: null, metalness: null, opacity: 1,
    clearcoat: 0, clearcoatRoughness: 0.15, transmission: 0, ior: 1.5,
    thickness: 0, iridescence: 0, sheen: 0, glowColor: '', reflectionStrength: 1
  };
}

function s3dResolvedMat(cfg) {
  const c = cfg || defaultMatCfg();
  const p = S3D_MAT_LOOKS[c.look] || S3D_MAT_LOOKS.matte;
  const shine = clamp(c.shine ?? p.shine, 0, 1);
  const legacyMetal = c.look === 'metal';
  const defRough = (c.look === 'matte' || c.look === 'metal')
    ? (legacyMetal ? (0.06 + (1 - shine) * 0.52) : (0.32 + (1 - shine) * 0.65))
    : clamp(p.roughness + (p.shine - shine) * 0.5, 0, 1);
  return {
    look: c.look || 'matte',
    color: c.color || p.color || '#e5e7eb',
    img: c.img || '',
    shine,
    glow: clamp(c.glow ?? p.glow, 0, 1),
    roughness: clamp(c.roughness ?? defRough, 0, 1),
    metalness: clamp(c.metalness ?? p.metalness, 0, 1),
    opacity: clamp(c.opacity ?? p.opacity, 0.05, 1),
    clearcoat: clamp(c.clearcoat ?? p.clearcoat, 0, 1),
    clearcoatRoughness: clamp(c.clearcoatRoughness ?? p.clearcoatRoughness, 0, 1),
    transmission: clamp(c.transmission ?? p.transmission, 0, 1),
    ior: clamp(c.ior ?? p.ior, 1, 2.33),
    thickness: clamp(c.thickness ?? p.thickness, 0, 2),
    iridescence: clamp(c.iridescence ?? p.iridescence, 0, 1),
    sheen: clamp(c.sheen ?? p.sheen, 0, 1),
    glowColor: c.glowColor || '',
    reflectionStrength: clamp(c.reflectionStrength ?? p.reflectionStrength, 0, 2.5)
  };
}

function applyLookPresetToMat(m, lookKey) {
  const p = S3D_MAT_LOOKS[lookKey] || S3D_MAT_LOOKS.matte;
  m.look = lookKey;
  if (p.color) m.color = p.color;
  m.shine = p.shine;
  m.glow = p.glow;
  m.roughness = p.roughness;
  m.metalness = p.metalness;
  m.opacity = p.opacity;
  m.clearcoat = p.clearcoat;
  m.clearcoatRoughness = p.clearcoatRoughness;
  m.transmission = p.transmission;
  m.ior = p.ior;
  m.thickness = p.thickness;
  m.iridescence = p.iridescence;
  m.sheen = p.sheen;
  m.glowColor = p.glowColor;
  m.reflectionStrength = p.reflectionStrength;
}

function defaultStudioLights() {
  return {
    preset: 'studio',
    ...JSON.parse(JSON.stringify(S3D_LIGHT_PRESETS.studio)),
    shadows: true,
    ao: true,
    envImg: ''
  };
}

function defaultText3DLayer() {
  const dur = (app.project && app.project.duration) || 5;
  const count = app.project ? app.project.layers.filter(l => l.type === '3d' && l.modelKind === 'text3d').length + 1 : 1;
  return defaultLayerProps({
    id: 'obj-' + (app.project ? app.project.nextLayerId++ : Date.now()),
    type: '3d',
    modelKind: 'text3d',
    name: count > 1 ? `3D Text ${count}` : '3D Text',
    is3D: true,
    start: 0,
    end: dur,
    text3d: 'Text',
    font3d: 'Default',
    fontFamily3d: S3D_FONTS[0].family,
    bold3d: true,
    italic3d: false,
    align3d: 'center',
    size3d: 135,
    depth3d: 33.75,
    bevel3d: 0,
    bevelStyle3d: 'flat',
    matFront: Object.assign(defaultMatCfg('#f6f3ed'), { look: 'clay', shine: 0.22, glowColor: '#7EE8C4', glow: 0.06 }),
    matSide: Object.assign(defaultMatCfg('#ece7de'), { look: 'clay', shine: 0.20, glowColor: '#7EE8C4', glow: 0.08 }),
    matBack: Object.assign(defaultMatCfg('#f6f3ed'), { look: 'clay', shine: 0.22, glowColor: '#7EE8C4', glow: 0.06 }),
    studioLights: defaultStudioLights()
  });
}

/* ---------- 1. PIXEL-BOUNDARY CONTOUR -> TRUE EXTRUDED 3D TEXT ---------- */
// shortcut: canvas contour extrusion uses pixel-boundary stitching, upgrade to opentype.js for arbitrary vector glyph curves
const S3D_LOOPS = new Map();
function buildExtrudedTextGeo(cfg) {
  const txt = (cfg.text3d || 'Text').replace(/\r/g, '');
  const lines = txt.split('\n');
  const fs = 168;
  const lh = Math.round(fs * 1.18);
  const fontStr = `${cfg.italic3d ? 'italic ' : ''}${cfg.bold3d ? '700 ' : '400 '}${fs}px ${cfg.fontFamily3d || S3D_FONTS[0].family}`;

  const lkey = txt + '|' + fontStr + '|' + (cfg.align3d || 'center');
  let loops = S3D_LOOPS.get(lkey);
  if (!loops) {
  const mc = document.createElement('canvas');
  const mctx = mc.getContext('2d');
  mctx.font = fontStr;
  const widths = lines.map(l => Math.ceil(mctx.measureText(l || ' ').width));
  const maxW = Math.max(40, ...widths);
  const pad = 32;
  const cw = Math.min(1280, maxW + pad * 2);
  const ch = Math.min(720, lines.length * lh + pad * 2);
  const scaleFit = Math.min(1, (cw - pad * 2) / Math.max(1, maxW));

  mc.width = cw;
  mc.height = ch;
  mctx.clearRect(0, 0, cw, ch);
  mctx.fillStyle = '#ffffff';
  mctx.font = `${cfg.italic3d ? 'italic ' : ''}${cfg.bold3d ? '700 ' : '400 '}${Math.max(20, Math.round(fs * scaleFit))}px ${cfg.fontFamily3d || S3D_FONTS[0].family}`;
  mctx.textBaseline = 'middle';
  const align = cfg.align3d || 'center';
  mctx.textAlign = align;
  const drawX = align === 'left' ? pad : (align === 'right' ? cw - pad : cw / 2);
  const stepY = lh * scaleFit;
  const startY = ch / 2 - ((lines.length - 1) * stepY) / 2;
  lines.forEach((line, i) => mctx.fillText(line, drawX, startY + i * stepY));

  const data = mctx.getImageData(0, 0, cw, ch).data;
  const solid = (x, y) => x >= 0 && y >= 0 && x < cw && y < ch && data[(y * cw + x) * 4 + 3] > 110;

  const out = new Map();
  const addE = (x1, y1, x2, y2) => {
    const k = (y1 << 11) | x1;
    let a = out.get(k);
    if (!a) { a = []; out.set(k, a); }
    a.push([x2, y2]);
  };
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      if (!solid(x, y)) continue;
      if (!solid(x, y - 1)) addE(x, y, x + 1, y);
      if (!solid(x + 1, y)) addE(x + 1, y, x + 1, y + 1);
      if (!solid(x, y + 1)) addE(x + 1, y + 1, x, y + 1);
      if (!solid(x - 1, y)) addE(x, y + 1, x, y);
    }
  }

  loops = [];
  for (const [startKey, list] of out) {
    while (list.length) {
      const sx = startKey & 2047, sy = startKey >> 11;
      const first = list.pop();
      const poly = [[sx, sy]];
      let px = sx, py = sy, cx = first[0], cy = first[1], guard = 0;
      while ((cx !== sx || cy !== sy) && guard++ < 60000) {
        poly.push([cx, cy]);
        const nexts = out.get((cy << 11) | cx);
        if (!nexts || !nexts.length) break;
        let pickIdx = 0;
        if (nexts.length > 1) {
          const dx = cx - px, dy = cy - py;
          for (let i = 0; i < nexts.length; i++) {
            const ndx = nexts[i][0] - cx, ndy = nexts[i][1] - cy;
            if (dx * ndy - dy * ndx < 0) { pickIdx = i; break; }
          }
        }
        const nxt = nexts.splice(pickIdx, 1)[0];
        px = cx; py = cy; cx = nxt[0]; cy = nxt[1];
      }
      if (poly.length < 4) continue;
      let pts = poly;
      for (let pass = 0; pass < 3; pass++) {
        const n = pts.length;
        pts = pts.map((p, i) => {
          let sx2 = 0, sy2 = 0;
          for (let k = -3; k <= 3; k++) { const q = pts[(i + k + n * 4) % n]; sx2 += q[0]; sy2 += q[1]; }
          return [sx2 / 7, sy2 / 7];
        });
      }
      const rdp = (arr, eps) => {
        if (arr.length < 3) return arr;
        const A = arr[0], B = arr[arr.length - 1];
        const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1e-9;
        let md = 0, mi = 0;
        for (let i = 1; i < arr.length - 1; i++) {
          const dd = Math.abs((arr[i][0] - A[0]) * dy - (arr[i][1] - A[1]) * dx) / L;
          if (dd > md) { md = dd; mi = i; }
        }
        if (md <= eps) return [A, B];
        return rdp(arr.slice(0, mi + 1), eps).slice(0, -1).concat(rdp(arr.slice(mi), eps));
      };
      const half = Math.floor(pts.length / 2);
      const simp = rdp(pts.slice(0, half + 1), 0.2).slice(0, -1).concat(rdp(pts.slice(half).concat([pts[0]]), 0.2).slice(0, -1));
      if (simp.length < 3) continue;
      pts = simp;
      let area = 0;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        area += (a[0] * b[1] - b[0] * a[1]) * 0.5;
      }
      if (Math.abs(area) < 16) continue;
      loops.push({ pts, area });
    }
  }

  if (S3D_LOOPS.size > 12) S3D_LOOPS.clear();
  S3D_LOOPS.set(lkey, loops);
  }
  if (!loops.length) return new THREE.BoxGeometry(0.01, 0.01, 0.01);

  const pip = (pt, poly) => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if (((yi > pt[1]) !== (yj > pt[1])) && (pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi + 1e-9) + xi)) inside = !inside;
    }
    return inside;
  };

  const outers = loops.filter(l => l.area > 0).map(l => ({ ...l, holes: [] }));
  const holes = loops.filter(l => l.area < 0);
  holes.forEach(h => {
    let host = null;
    outers.forEach(o => {
      if (pip(h.pts[0], o.pts) && (!host || o.area < host.area)) host = o;
    });
    if (host) host.holes.push(h);
  });

  const unit = (cfg.size3d || 135) / 135 * 0.00825;
  const toVec = p => new THREE.Vector2(p[0] * unit, -p[1] * unit);
  const shapes = outers.map(o => {
    const sh = new THREE.Shape(o.pts.map(toVec));
    o.holes.forEach(h => sh.holes.push(new THREE.Path(h.pts.map(toVec))));
    return sh;
  });

  const depth = Math.max(0.01, ((cfg.depth3d ?? 33.75) / 100) * 0.95);
  const bev = Math.max(0, (cfg.bevel3d || 0) * 0.0045);
  const raw = new THREE.ExtrudeGeometry(shapes, {
    depth,
    bevelEnabled: bev > 0.0005,
    bevelThickness: bev,
    bevelSize: bev * 0.85,
    bevelSegments: cfg.bevelStyle3d === 'round' ? 4 : 1,
    curveSegments: 4
  });
  raw.center();
  raw.computeVertexNormals();
  raw.computeBoundingBox();

  const pos = raw.attributes.position;
  const nrm = raw.attributes.normal;
  { // smooth side-wall normals, keep sharp corners (angle > ~45 deg stays crisp)
    const groups = new Map();
    const key = i => Math.round(pos.getX(i) * 1e4) + ',' + Math.round(pos.getY(i) * 1e4) + ',' + Math.round(pos.getZ(i) * 1e4);
    const isSide = t => { const nz = (nrm.getZ(t) + nrm.getZ(t + 1) + nrm.getZ(t + 2)) / 3; return nz <= 0.65 && nz >= -0.65; };
    for (let t = 0; t < pos.count; t += 3) {
      if (!isSide(t)) continue;
      for (let k = 0; k < 3; k++) {
        const kk = key(t + k);
        let g = groups.get(kk);
        if (!g) groups.set(kk, g = []);
        g.push([nrm.getX(t + k), nrm.getY(t + k), nrm.getZ(t + k)]);
      }
    }
    const out = new Float32Array(pos.count * 3);
    for (let t = 0; t < pos.count; t += 3) {
      const side = isSide(t);
      for (let k = 0; k < 3; k++) {
        const i = t + k;
        let x = nrm.getX(i), y = nrm.getY(i), z = nrm.getZ(i);
        if (side) {
          let sx = 0, sy = 0, sz = 0;
          for (const n of groups.get(key(i))) {
            if (n[0] * x + n[1] * y + n[2] * z > 0.7) { sx += n[0]; sy += n[1]; sz += n[2]; }
          }
          const l = Math.hypot(sx, sy, sz) || 1;
          x = sx / l; y = sy / l; z = sz / l;
        }
        out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = z;
      }
    }
    nrm.array.set(out);
    nrm.needsUpdate = true;
  }
  const bb = raw.boundingBox;
  const spanX = Math.max(0.001, bb.max.x - bb.min.x);
  const spanY = Math.max(0.001, bb.max.y - bb.min.y);
  const buckets = [[], [], []]; // 0: Front, 1: Side, 2: Back

  for (let i = 0; i < pos.count; i += 3) {
    const nz = (nrm.getZ(i) + nrm.getZ(i + 1) + nrm.getZ(i + 2)) / 3;
    const b = nz > 0.65 ? 0 : (nz < -0.65 ? 2 : 1);
    for (let k = 0; k < 3; k++) {
      const idx = i + k;
      const vx = pos.getX(idx), vy = pos.getY(idx), vz = pos.getZ(idx);
      const u = b === 1 ? ((vz - bb.min.z) / Math.max(0.001, bb.max.z - bb.min.z)) : ((vx - bb.min.x) / spanX);
      const v = (vy - bb.min.y) / spanY;
      buckets[b].push(vx, vy, vz, nrm.getX(idx), nrm.getY(idx), nrm.getZ(idx), u, v);
    }
  }
  raw.dispose();

  const totalVerts = (buckets[0].length + buckets[1].length + buckets[2].length) / 8;
  const pArr = new Float32Array(totalVerts * 3);
  const nArr = new Float32Array(totalVerts * 3);
  const uArr = new Float32Array(totalVerts * 2);
  const geo = new THREE.BufferGeometry();
  let off = 0;
  buckets.forEach((arr, matIdx) => {
    const cnt = arr.length / 8;
    if (!cnt) return;
    geo.addGroup(off, cnt, matIdx);
    for (let j = 0; j < cnt; j++) {
      const s = j * 8, vIdx = off + j;
      pArr[vIdx * 3] = arr[s]; pArr[vIdx * 3 + 1] = arr[s + 1]; pArr[vIdx * 3 + 2] = arr[s + 2];
      nArr[vIdx * 3] = arr[s + 3]; nArr[vIdx * 3 + 1] = arr[s + 4]; nArr[vIdx * 3 + 2] = arr[s + 5];
      uArr[vIdx * 2] = arr[s + 6]; uArr[vIdx * 2 + 1] = arr[s + 7];
    }
    off += cnt;
  });
  geo.setAttribute('position', new THREE.BufferAttribute(pArr, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nArr, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uArr, 2));
  return geo;
}

function getCachedImgTex(dataUrl) {
  if (!dataUrl) return null;
  if (d3TexCache.has(dataUrl)) return d3TexCache.get(dataUrl);
  const tex = new THREE.Texture();
  const img = new Image();
  img.onload = () => { tex.image = img; configureNpotTexture(tex); };
  img.src = dataUrl;
  if (d3TexCache.size >= 24) {
    const oldest = d3TexCache.keys().next().value;
    const ot = d3TexCache.get(oldest);
    d3TexCache.delete(oldest);
    if (ot && ot.dispose) ot.dispose();
  }
  d3TexCache.set(dataUrl, tex);
  return tex;
}

function getStudioEnvMap(rend) {
  if (!rend || typeof THREE.PMREMGenerator !== 'function') return null;
  if (rend._s3dEnvTex) return rend._s3dEnvTex;
  try {
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color('#141720');
    const geos = [], mats = [];
    const addPanel = (w, h, col, px, py, pz, rx, ry) => {
      const g = new THREE.PlaneGeometry(w, h);
      const m = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(px, py, pz);
      mesh.rotation.set(rx, ry, 0);
      envScene.add(mesh);
      geos.push(g); mats.push(m);
    };
    // Soft studio light box: overhead key, warm/cool side strips, back rim, floor bounce
    addPanel(14, 14, '#ffffff', 0, 7, 0, Math.PI / 2, 0);
    addPanel(10, 6,  '#fff4e4', 7.5, 1.8, 2.5, 0, -Math.PI / 2.3);
    addPanel(10, 6,  '#d9ecff', -7.5, 1.2, 2.0, 0, Math.PI / 2.3);
    addPanel(12, 4,  '#f3e8ff', 0, 2.5, -7.5, 0, 0);
    addPanel(16, 16, '#282d38', 0, -6.5, 0, -Math.PI / 2, 0);
    const pmrem = new THREE.PMREMGenerator(rend);
    const rt = pmrem.fromScene(envScene, 0.04);
    pmrem.dispose();
    geos.forEach(g => g.dispose());
    mats.forEach(m => m.dispose());
    rend._s3dEnvRT = rt;
    rend._s3dEnvTex = rt.texture;
    return rt.texture;
  } catch (e) {
    return null;
  }
}

function makeStudioMaterial(cfg, wireframe = false, envMap = null) {
  const m = s3dResolvedMat(cfg);
  const map = getCachedImgTex(m.img);
  const color = new THREE.Color(m.color);
  const glowCol = new THREE.Color(m.glowColor || m.color);
  const op = wireframe ? 0.3 : m.opacity;
  const isTrans = wireframe || op < 0.99 || m.transmission > 0.01;
  const dWrite = !wireframe && op >= 0.99 && m.transmission < 0.05;

  if (m.look === 'flat') {
    return new THREE.MeshBasicMaterial({ color, map, transparent: isTrans, opacity: op, depthWrite: dWrite, toneMapped: false });
  }
  if (m.look === 'toon') {
    return new THREE.MeshToonMaterial({
      color, map, transparent: isTrans, opacity: op, depthWrite: dWrite,
      emissive: glowCol, emissiveIntensity: m.glow * 1.2
    });
  }

  const usePhys = m.clearcoat > 0.01 || m.transmission > 0.01 || m.sheen > 0.01 ||
    m.iridescence > 0.01 || m.thickness > 0.01 || Math.abs(m.ior - 1.5) > 0.02;

  const opts = {
    color, map, transparent: isTrans, opacity: op, depthWrite: dWrite,
    metalness: m.metalness, roughness: m.roughness,
    envMap: envMap || null, envMapIntensity: m.reflectionStrength,
    emissive: glowCol, emissiveIntensity: m.glow * (m.look === 'neon' ? 1.85 : 1.4)
  };

  if (!usePhys) return new THREE.MeshStandardMaterial(opts);

  opts.clearcoat = m.clearcoat;
  opts.clearcoatRoughness = m.clearcoatRoughness;
  opts.transmission = m.transmission;
  opts.reflectivity = clamp(2.5 * (m.ior - 1) / (m.ior + 1), 0, 1); // r128 has no ior; reflectivity is its equivalent
  // Three.js r128 uses THREE.Color for sheen rather than scalar
  if (m.sheen > 0.01) {
    opts.sheen = color.clone().lerp(new THREE.Color('#ffffff'), 0.45).multiplyScalar(m.sheen);
  }
  const mat = new THREE.MeshPhysicalMaterial(opts);

  // Polyfill iridescence & thickness (not native in Three.js r128) only when active
  const needHook = m.iridescence > 0.01 || (m.transmission > 0.01 && m.thickness > 0.01);
  if (needHook) {
    const iridVal = m.iridescence;
    const thickVal = m.transmission > 0.01 ? m.thickness : 0;
    mat.customProgramCacheKey = () => 's3d-phys-fx';
    mat.onBeforeCompile = shader => {
      shader.uniforms.uKfIrid = { value: iridVal };
      shader.uniforms.uKfThick = { value: thickVal };
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uKfIrid;\nuniform float uKfThick;')
        .replace('#include <tonemapping_fragment>', `{
          vec3 kfV = normalize(vViewPosition);
          vec3 kfN = normalize(normal);
          float kfNdV = clamp(abs(dot(kfN, kfV)), 0.0, 1.0);
          float kfFr = pow(1.0 - kfNdV, 3.0);
          if (uKfIrid > 0.001) {
            vec3 kfRain = 0.5 + 0.5 * cos(6.28318 * (vec3(0.0, 0.33, 0.67) + kfNdV * 1.15 + 0.12));
            gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * (0.55 + 1.15 * kfRain) + kfRain * (0.20 + 0.52 * kfFr), uKfIrid);
          }
          if (uKfThick > 0.001) {
            vec3 kfAbs = exp(-uKfThick * (0.35 + 0.85 * (1.0 - kfNdV)) * (1.0 - diffuseColor.rgb + 0.18));
            gl_FragColor.rgb *= mix(vec3(1.0), kfAbs, 0.65);
          }
        }
#include <tonemapping_fragment>`);
    };
  }
  return mat;
}

function buildStudio3DLayerVisual(group, layer, wireframe = false, envMap = null) {
  if (layer.modelKind === 'text3d') {
    const geo = buildExtrudedTextGeo(layer);
    const mats = [
      makeStudioMaterial(layer.matFront, wireframe, envMap),
      makeStudioMaterial(layer.matSide, wireframe, envMap),
      makeStudioMaterial(layer.matBack, wireframe, envMap)
    ];
    const mesh = new THREE.Mesh(geo, mats);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return;
  }
  if (layer.modelKind === 'imported') {
    const entry = runtimeMedia.get(layer.id);
    if (!entry || !entry.model) {
      const ph = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 1.2, 1.2),
        new THREE.MeshStandardMaterial({ color: '#6b7280', wireframe: true })
      );
      group.add(ph);
      return;
    }
    const clone = entry.model.clone(true);
    const override = Boolean(layer.overrideImportMat);
    const customMat = override ? makeStudioMaterial(layer.matFront, wireframe, envMap) : null;
    clone.traverse(ch => {
      if (ch.isMesh) {
        ch.userData.sharedAsset = true;
        ch.castShadow = true;
        ch.receiveShadow = true;
        if (customMat) {
          ch.material = customMat;
        } else if (ch.material) {
          ch.material = Array.isArray(ch.material) ? ch.material.map(m => m.clone()) : ch.material.clone();
          (Array.isArray(ch.material) ? ch.material : [ch.material]).forEach(m => {
            m.wireframe = wireframe;
            if (envMap && 'envMap' in m) m.envMap = envMap;
          });
        }
      }
    });
    if (layer.bonePoses) {
      clone.traverse(ch => {
        if (ch.isBone && layer.bonePoses[ch.name]) {
          const p = layer.bonePoses[ch.name];
          ch.rotation.set((p.rx || 0) * DEG, (p.ry || 0) * DEG, (p.rz || 0) * DEG);
        }
      });
    }
    group.add(clone);
  }
}

/* ---------- 2. SIMPLE INLINE .OBJ PARSER + GLB/GLTF LOADER ---------- */
function parseSimpleObj(text) {
  const verts = [], pos = [];
  text.split('\n').forEach(line => {
    const p = line.trim().split(/\s+/);
    if (p[0] === 'v' && p.length >= 4) verts.push([parseFloat(p[1]), parseFloat(p[2]), parseFloat(p[3])]);
    else if (p[0] === 'f' && p.length >= 4) {
      const idx = p.slice(1).map(tok => {
        const n = parseInt(tok.split('/')[0], 10);
        return n < 0 ? verts.length + n : n - 1;
      });
      for (let i = 1; i < idx.length - 1; i++) {
        [idx[0], idx[i], idx[i + 1]].forEach(k => {
          const v = verts[k];
          if (v) pos.push(v[0], v[1], v[2]);
        });
      }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  const root = new THREE.Group();
  root.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#d1d5db', roughness: 0.45, metalness: 0.15 })));
  return { scene: root, animations: [] };
}

function normalizeImportedModel(root) {
  const box = new THREE.Box3().setFromObject(root);
  const sz = new THREE.Vector3(), ctr = new THREE.Vector3();
  box.getSize(sz); box.getCenter(ctr);
  const maxD = Math.max(sz.x, sz.y, sz.z, 0.001);
  const sc = 2.4 / maxD;
  root.scale.multiplyScalar(sc);
  root.position.sub(ctr.multiplyScalar(sc));
  const wrap = new THREE.Group();
  wrap.add(root);
  return wrap;
}

async function handleImport3DModelFile(file) {
  if (!file || !app.project) return;
  const name = file.name.replace(/\.[^.]+$/, '') || '3D Model';
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  showToast('Loading 3D model...');
  try {
    let loaded;
    if (ext === 'obj') {
      loaded = parseSimpleObj(await file.text());
    } else {
      if (typeof THREE.GLTFLoader !== 'function') throw new Error('GLTFLoader offline — check internet');
      const buf = await file.arrayBuffer();
      loaded = await new Promise((res, rej) => new THREE.GLTFLoader().parse(buf, '', res, rej));
    }
    const model = normalizeImportedModel(loaded.scene);
    const bones = [];
    let meshCount = 0;
    model.traverse(c => {
      if (c.isBone) bones.push(c.name || ('Bone ' + (bones.length + 1)));
      if (c.isMesh) meshCount++;
    });
    const dur = app.project.duration || 5;
    const id = 'obj-' + app.project.nextLayerId++;
    runtimeMedia.set(id, { model, animations: loaded.animations || [], bones, meshCount, fileName: file.name });
    const draft = defaultLayerProps({
      id, type: '3d', modelKind: 'imported', name: name.slice(0, 18), is3D: true,
      start: 0, end: dur,
      matFront: defaultMatCfg('#e5e7eb'),
      matSide: defaultMatCfg('#9ca3af'),
      matBack: defaultMatCfg('#d1d5db'),
      overrideImportMat: false,
      bonePoses: {},
      activeClip: (loaded.animations && loaded.animations.length) ? 0 : -1,
      studioLights: defaultStudioLights()
    });
    openStudio3D(draft, true);
  } catch (err) {
    console.error(err);
    showToast('Model load failed: ' + (err?.message || 'unsupported format'));
  }
}

if (d3ImportInput) {
  d3ImportInput.addEventListener('change', e => {
    const f = e.target.files && e.target.files[0];
    if (f) handleImport3DModelFile(f);
    d3ImportInput.value = '';
  });
}

/* ---------- 3. BOTTOM DOCK 3D POPOVER MENU ---------- */
function close3DMenu() {
  if (d3Menu) d3Menu.classList.remove('open');
}

function toggle3DMenu() {
  if (!d3Menu || !app.project) return;
  if (d3Menu.classList.contains('open')) { close3DMenu(); return; }
  closeShapeBar();

  d3Menu.innerHTML = `
    <button class="d3m-item" data-d3="import">
      <svg width="20" height="20" viewBox="0 0 24 24"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 21v-9m8-4.5L12 12 4 7.5"/></svg>
      <span>Bring in model</span>
    </button>
    <button class="d3m-item" data-d3="text3d">
      <svg width="20" height="20" viewBox="0 0 24 24"><path d="M4 7V4h3M20 7V4h-3M4 17v3h3M20 17v3h-3"/><path d="M8 8h8M12 8v9"/></svg>
      <span>Type in 3D</span>
    </button>
    <button class="d3m-item" data-d3="light">
      <svg width="20" height="20" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1"/></svg>
      <span>Light</span>
    </button>
    <button class="d3m-item" data-d3="world3d">
      <svg width="20" height="20" viewBox="0 0 24 24"><circle cx="12" cy="9" r="3.5"/><path d="M12 2v2M4.5 9H2M22 9h-2.5M4 18c3-2.5 13-2.5 16 0M3 21h18"/></svg>
      <span>3D Scene</span>
    </button>
    <button class="d3m-item" data-d3="scene">
      <svg width="20" height="20" viewBox="0 0 24 24"><polygon points="12 3 21 8 12 13 3 8"/><polyline points="3 12 12 17 21 12"/><polyline points="3 16 12 21 21 16"/></svg>
      <span>Stage</span>
    </button>
  `;
  d3Menu.querySelectorAll('[data-d3]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation();
      const act = btn.dataset.d3;
      close3DMenu();
      if (act === 'import') {
        d3ImportInput.click();
      } else if (act === 'text3d') {
        openStudio3D(defaultText3DLayer(), true);
      } else if (act === 'light') {
        const count = app.project.layers.filter(l => l.type === 'light3d').length + 1;
        addLayerToProject(defaultLayerProps({
          id: 'lgt-' + app.project.nextLayerId++,
          type: 'light3d',
          name: `Light ${count}`,
          is3D: true,
          lightKind: 'parallel',
          color: '#ffffff',
          intensity: 100,
          castShadows: true,
          shadowDarkness: 100,
          shadowSoftness: 100,
          px: 2.0, py: 2.4, pz: 3.2,
          start: 0, end: app.project.duration || 5
        }), 'edit');
        showToast('Lights only affect 3D models, 3D text and 3D shapes.');
      } else if (act === 'world3d' && window.kfW3D) {
        kfW3D.createScene();
      } else if (act === 'scene') {
        const count = app.project.layers.filter(l => l.type === 'scene3d').length + 1;
        addLayerToProject(defaultLayerProps({
          id: 'scn-' + app.project.nextLayerId++,
          type: 'scene3d',
          name: `Scene ${count}`,
          is3D: true,
          envSharedShadows: true,
          envFloor: false,
          envFog: false,
          fogDensity: 0.06,
          envBloom: false,
          bloomStrength: 0.45,
          envFlare: false,
          flareIntensity: 0.7,
          motionTargetId: null,
          motionPreset: 'none',
          motionSpeed: 1,
          start: 0, end: app.project.duration || 5
        }), 'scene');
        showToast('3D Scene created');
      }
    };
  });
  d3Menu.classList.add('open');
}

document.addEventListener('click', e => {
  if (d3Menu && d3Menu.classList.contains('open') && !d3Menu.contains(e.target) && !e.target.closest('.bottom-dock')) {
    close3DMenu();
  }
});

/* ---------- 4. FULL-SCREEN 3D STUDIO OVERLAY ---------- */
const s3d = {
  open: false,
  isNew: false,
  targetLayer: null,
  draft: null,
  topMode: 'model', // 'model' | 'rig' | 'anim'
  subTab: 'text',   // 'text' | 'material' | 'lights' | 'view'
  matScope: 'whole', // 'whole' | 'front' | 'side' | 'back'
  lightSel: 'main',  // 'main' | 'fill' | 'back'
  matAdv: false,
  lightAdv: false,
  panelHidden: false,
  ortho: false,
  grid: true,
  xray: false,
  playing: false,
  orbit: { rot: -29, tilt: -6, zoom: 1.0, lens: 1.0 },
  undo: [],
  redo: [],
  renderer: null,
  scene: null,
  perspCam: null,
  orthoCam: null,
  modelGroup: null,
  gridObj: null,
  aoPlane: null,
  lights: null,
  envTex: null,
  mixer: null,
  raf: 0,
  lastT: 0
};

function s3dPushUndo() {
  if (!s3d.draft) return;
  const snap = JSON.stringify(s3d.draft);
  if (s3d.undo[s3d.undo.length - 1] === snap) return;
  s3d.undo.push(snap);
  if (s3d.undo.length > 25) s3d.undo.shift();
  s3d.redo = [];
  s3dSyncUndoBtns();
}

function s3dSyncUndoBtns() {
  const u = studio3dScreen.querySelector('#s3dUndo');
  const r = studio3dScreen.querySelector('#s3dRedo');
  if (u) u.disabled = !s3d.undo.length;
  if (r) r.disabled = !s3d.redo.length;
}

function s3dInitThree(host) {
  if (s3d.renderer) {
    host.appendChild(s3d.renderer.domElement);
    return;
  }
  s3d.scene = new THREE.Scene();
  const _cs = getComputedStyle(document.documentElement);
  const _s3dBase = new THREE.Color((_cs.getPropertyValue('--bg') || '').trim() || '#e4ddd3');
  const _s3dCenter = _s3dBase.clone().multiplyScalar(0.88);
  const _s3dEdge = _s3dBase.clone().multiplyScalar(0.76);
  const _bgCvs = document.createElement('canvas');
  _bgCvs.width = 256; _bgCvs.height = 256;
  const _bgCtx = _bgCvs.getContext('2d');
  const _bgGrad = _bgCtx.createRadialGradient(128, 102, 14, 128, 128, 176);
  _bgGrad.addColorStop(0, '#' + _s3dCenter.getHexString());
  _bgGrad.addColorStop(1, '#' + _s3dEdge.getHexString());
  _bgCtx.fillStyle = _bgGrad;
  _bgCtx.fillRect(0, 0, 256, 256);
  const _bgTex = new THREE.CanvasTexture(_bgCvs);
  _bgTex.minFilter = THREE.LinearFilter;
  s3d.scene.background = _bgTex;
  s3d.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  if (typeof kfGuardCanvas === 'function') kfGuardCanvas(s3d.renderer.domElement, 's3d');
  s3d.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  s3d.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  s3d.renderer.toneMappingExposure = 0.9;
  s3d.renderer.shadowMap.enabled = true;
  s3d.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(s3d.renderer.domElement);

  s3d.perspCam = new THREE.PerspectiveCamera(42, 1.6, 0.05, 120);
  s3d.orthoCam = new THREE.OrthographicCamera(-3, 3, 2, -2, 0.05, 120);

  s3d.gridObj = new THREE.GridHelper(16, 20, _s3dEdge.clone().multiplyScalar(0.78).getHex(), _s3dEdge.clone().multiplyScalar(0.86).getHex());
  s3d.gridObj.position.y = -1.2;
  s3d.gridObj.material.transparent = true;
  s3d.gridObj.material.opacity = 0.55;
  s3d.gridObj.material.depthWrite = false;
  s3d.gridObj.material.onBeforeCompile = sh => {
    sh.vertexShader = 'varying vec3 vS3dGridPos;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n  vS3dGridPos = position;'
    );
    sh.fragmentShader = 'varying vec3 vS3dGridPos;\n' + sh.fragmentShader.replace(
      'gl_FragColor = vec4( diffuseColor.rgb, diffuseColor.a );',
      'float gFade = smoothstep(7.6, 1.4, length(vS3dGridPos.xz));\n  gl_FragColor = vec4( diffuseColor.rgb, diffuseColor.a * gFade );'
    );
  };
  s3d.scene.add(s3d.gridObj);

  // shortcut: ambient occlusion uses soft shadow-receiving ground plane + radial contact shadow + hemi fill, upgrade to SSAOPass if post-processing is added
  s3d.aoPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 16),
    new THREE.ShadowMaterial({ opacity: 0.22 })
  );
  s3d.aoPlane.rotation.x = -Math.PI / 2;
  s3d.aoPlane.position.y = -1.19;
  s3d.aoPlane.receiveShadow = true;
  s3d.scene.add(s3d.aoPlane);

  const _shCvs = document.createElement('canvas');
  _shCvs.width = 128; _shCvs.height = 128;
  const _shCtx = _shCvs.getContext('2d');
  const _shGrad = _shCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  _shGrad.addColorStop(0, 'rgba(43,43,41,0.22)');
  _shGrad.addColorStop(0.55, 'rgba(43,43,41,0.09)');
  _shGrad.addColorStop(1, 'rgba(43,43,41,0)');
  _shCtx.fillStyle = _shGrad;
  _shCtx.fillRect(0, 0, 128, 128);
  const _shTex = new THREE.CanvasTexture(_shCvs);
  s3d.contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 2.4),
    new THREE.MeshBasicMaterial({ map: _shTex, transparent: true, depthWrite: false })
  );
  s3d.contactShadow.rotation.x = -Math.PI / 2;
  s3d.contactShadow.position.y = -1.185;
  s3d.scene.add(s3d.contactShadow);

  const mkSpot = (c, i) => { const l = new THREE.SpotLight(c, i, 0, Math.PI / 2.3, 0.5, 0); return l; };
  const mainL = mkSpot('#ffffff', 1.0);
  mainL.castShadow = true;
  mainL.shadow.mapSize.set(1024, 1024);
  mainL.shadow.camera.near = 0.5;
  mainL.shadow.camera.far = 40;
  mainL.shadow.bias = -0.0005;
  const fillL = mkSpot('#dbeafe', 0.45);
  const backL = mkSpot('#ffffff', 0.65);
  const ambL = new THREE.AmbientLight('#ffffff', 0.15);
  const hemiL = new THREE.HemisphereLight('#ffffff', '#111827', 0);
  s3d.scene.add(mainL, fillL, backL, ambL, hemiL);
  s3d.lights = { main: mainL, fill: fillL, back: backL, amb: ambL, hemi: hemiL };

  s3d.modelGroup = new THREE.Group();
  s3d.modelGroup.rotation.order = 'YXZ';
  s3d.scene.add(s3d.modelGroup);
}

function s3dSyncLights() {
  if (!s3d.lights || !s3d.draft) return;
  const L = s3d.draft.studioLights || defaultStudioLights();
  ['main', 'fill', 'back'].forEach(k => {
    const cfg = L[k];
    const light = s3d.lights[k];
    const zSign = cfg.behind ? -1 : 1;
    const z = zSign * Math.sqrt(Math.max(0.1, 1 - cfg.x * cfg.x - cfg.y * cfg.y));
    const dist = Math.min(1.6, Math.max(0.3, cfg.dist ?? 1));
    light.position.set(cfg.x * 7 * dist, cfg.y * 7 * dist, z * 7 * dist);
    light.intensity = (cfg.intensity ?? 1) * Math.min(2.5, Math.max(0.3, Math.pow(1 / dist, 1.5)));
    light.color.set(cfg.color || '#ffffff');
  });
  s3d.lights.main.castShadow = Boolean(L.shadows);
  s3d.aoPlane.visible = Boolean(L.shadows || L.ao);
  if (s3d.contactShadow) s3d.contactShadow.visible = Boolean(L.shadows || L.ao);
  s3d.lights.amb.intensity = L.overall ?? 0.15;
  s3d.lights.hemi.intensity = L.ao ? 0.35 : 0;
  s3d.gridObj.visible = s3d.grid;
}

function s3dRebuildMesh() {
  if (!s3d.modelGroup || !s3d.draft) return;
  disposeGroup(s3d.modelGroup);
  while (s3d.modelGroup.children.length) s3d.modelGroup.remove(s3d.modelGroup.children[0]);
  buildStudio3DLayerVisual(s3d.modelGroup, s3d.draft, s3d.xray, s3d.envTex || getStudioEnvMap(s3d.renderer));
  s3d.mixer = null;
  if (s3d.draft.modelKind === 'imported') {
    const entry = runtimeMedia.get(s3d.draft.id);
    if (entry && entry.animations && entry.animations.length && s3d.draft.activeClip >= 0) {
      s3d.mixer = new THREE.AnimationMixer(s3d.modelGroup.children[0]);
      s3d.mixer.clipAction(entry.animations[s3d.draft.activeClip]).play();
    }
  }
  s3dSyncTransformAndCam();
}

function s3dRefreshMaterials() {
  if (!s3d.modelGroup || !s3d.draft) return;
  const env = s3d.envTex || getStudioEnvMap(s3d.renderer);
  if (s3d.draft.modelKind === 'text3d') {
    const mesh = s3d.modelGroup.children[0];
    if (mesh && mesh.isMesh && mesh.geometry) {
      const old = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mesh.material = [
        makeStudioMaterial(s3d.draft.matFront, s3d.xray, env),
        makeStudioMaterial(s3d.draft.matSide, s3d.xray, env),
        makeStudioMaterial(s3d.draft.matBack, s3d.xray, env)
      ];
      old.forEach(m => { if (m && m.dispose) m.dispose(); });
      return;
    }
  }
  s3dRebuildMesh();
}

function s3dSyncTransformAndCam() {
  if (!s3d.modelGroup || !s3d.draft) return;
  s3d.modelGroup.position.set(s3d.draft.px || 0, s3d.draft.py || 0, s3d.draft.pz || 0);
  if (s3d.contactShadow) s3d.contactShadow.position.set(s3d.draft.px || 0, -1.185, s3d.draft.pz || 0);

  const yaw = s3d.orbit.rot * DEG;
  const pitch = clamp(s3d.orbit.tilt, -89, 89) * DEG;
  const dist = 5.4 / clamp(s3d.orbit.zoom, 0.25, 3.5);
  const cx = Math.sin(yaw) * Math.cos(pitch) * dist;
  const cy = Math.sin(pitch) * dist;
  const cz = Math.cos(yaw) * Math.cos(pitch) * dist;

  s3d.perspCam.fov = clamp(42 / clamp(s3d.orbit.lens, 0.4, 2.5), 14, 95);
  s3d.perspCam.position.set(cx, cy, cz);
  s3d.perspCam.lookAt(0, 0, 0);
  s3d.perspCam.updateProjectionMatrix();

  const aspect = s3d.perspCam.aspect || 1.6;
  const h = 2.4 / clamp(s3d.orbit.zoom, 0.25, 3.5);
  s3d.orthoCam.left = -h * aspect;
  s3d.orthoCam.right = h * aspect;
  s3d.orthoCam.top = h;
  s3d.orthoCam.bottom = -h;
  s3d.orthoCam.position.set(cx, cy, cz);
  s3d.orthoCam.lookAt(0, 0, 0);
  s3d.orthoCam.updateProjectionMatrix();
  s3dDrawAxisGizmo();
}

function s3dDrawAxisGizmo() {
  const c = studio3dScreen.querySelector('#s3dGizmo');
  if (!c) return;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  const cam = s3d.ortho ? s3d.orthoCam : s3d.perspCam;
  const invQ = cam.quaternion.clone().invert();
  const axes = [
    { v: new THREE.Vector3(1, 0, 0), col: '#ef4444', lbl: 'X' },
    { v: new THREE.Vector3(0, 1, 0), col: '#7EE8C4', lbl: 'Y' },
    { v: new THREE.Vector3(0, 0, 1), col: '#3b82f6', lbl: 'Z' }
  ].map(a => { a.v.applyQuaternion(invQ); return a; }).sort((a, b) => a.v.z - b.v.z);

  const cx = 32, cy = 32, r = 20;
  axes.forEach(a => {
    const ex = cx + a.v.x * r, ey = cy - a.v.y * r;
    ctx.strokeStyle = a.col; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.fillStyle = a.col;
    ctx.beginPath(); ctx.arc(ex, ey, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = (getComputedStyle(document.documentElement).getPropertyValue('--bg-elev') || '').trim() || '#F4F3EF'; ctx.font = '800 9px "Plus Jakarta Sans",sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(a.lbl, ex, ey + 0.5);
  });
}

function s3dResize() {
  if (!s3d.open || !s3d.renderer) return;
  const vp = studio3dScreen.querySelector('#s3dViewport');
  if (!vp) return;
  const w = Math.max(100, vp.clientWidth), h = Math.max(100, vp.clientHeight);
  const sz = s3d.renderer.getSize(new THREE.Vector2());
  if (sz.x !== w || sz.y !== h) s3d.renderer.setSize(w, h, false);
  s3d.perspCam.aspect = w / h;
  s3dSyncTransformAndCam();
  s3d.renderer.render(s3d.scene, s3d.ortho ? s3d.orthoCam : s3d.perspCam);
}

function s3dTick(now) {
  if (!s3d.open) { s3d.raf = 0; return; }
  s3d.raf = requestAnimationFrame(s3dTick);
  const dt = Math.min(0.05, (now - (s3d.lastT || now)) / 1000);
  s3d.lastT = now;
  if (s3d.playing && app.project) {
    const dur = app.project.duration || 5;
    app.time = (app.time + dt) % dur;
    if (s3d.mixer) s3d.mixer.update(dt);
    const sc = studio3dScreen.querySelector('#s3dScrub');
    const tc = studio3dScreen.querySelector('#s3dTimeTxt');
    if (sc) sc.value = app.time;
    if (tc) tc.textContent = formatTimecode(app.time, app.project.fps || 30);
  }
  s3d.renderer.render(s3d.scene, s3d.ortho ? s3d.orthoCam : s3d.perspCam);
  s3dUpdateLightHandles();
}

function closeStudio3D() {
  s3d.open = false;
  s3d.playing = false;
  if (s3d.raf) { cancelAnimationFrame(s3d.raf); s3d.raf = 0; }
  studio3dScreen.classList.remove('open');
}

function openStudio3D(layer, isNew) {
  s3d.isNew = Boolean(isNew);
  s3d.targetLayer = layer;
  s3d.draft = JSON.parse(JSON.stringify(layer));
  if (!s3d.draft.matFront) s3d.draft.matFront = defaultMatCfg('#e5e7eb');
  if (!s3d.draft.matSide) s3d.draft.matSide = defaultMatCfg('#9ca3af');
  if (!s3d.draft.matBack) s3d.draft.matBack = defaultMatCfg('#d1d5db');
  if (!s3d.draft.studioLights) s3d.draft.studioLights = defaultStudioLights();
  s3d.matInit = JSON.stringify({ f: s3d.draft.matFront, s: s3d.draft.matSide, b: s3d.draft.matBack, o: s3d.draft.overrideImportMat });
  s3d.topMode = 'model';
  s3d.subTab = s3d.draft.modelKind === 'text3d' ? 'text' : 'material';
  s3d.matScope = 'whole';
  s3d.panelHidden = false;
  s3d.undo = [];
  s3d.redo = [];
  s3d.open = true;

  renderStudio3DShell();
  studio3dScreen.classList.add('open');
  s3dInitThree(studio3dScreen.querySelector('#s3dCanvasHost'));
  s3dSyncLights();
  s3dRebuildMesh();
  requestAnimationFrame(() => { s3dResize(); s3d.lastT = performance.now(); s3dTick(s3d.lastT); });
}

function renderStudio3DShell() {
  const dur = (app.project && app.project.duration) || 5;
  const tc = formatTimecode(app.time, (app.project && app.project.fps) || 30);
  const isText = s3d.draft.modelKind === 'text3d';

  studio3dScreen.innerHTML = `
    <header class="s3d-top">
      <button class="s3d-cancel" id="s3dCancel">✕ Cancel</button>
      <div class="s3d-modes" data-claytabs="s3d" data-claytabs-panel="#s3dBody">
        <span class="s3d-cap" aria-hidden="true"></span>
        <button class="s3d-mode ${s3d.topMode === 'model' ? 'active' : ''}" data-s3d-mode="model">Shape</button>
        <button class="s3d-mode ${s3d.topMode === 'rig' ? 'active' : ''}" data-s3d-mode="rig">Pose</button>
        <button class="s3d-mode ${s3d.topMode === 'anim' ? 'active' : ''}" data-s3d-mode="anim">Motion</button>
      </div>
      <button class="s3d-done" id="s3dDone">✓ Done</button>
    </header>

    <div class="s3d-vp" id="s3dViewport">
      <div class="s3d-canvas-host" id="s3dCanvasHost"></div>
      <div class="s3d-badge">Frame ${tc} · ${s3d.playing ? 'playing' : 'paused'}</div>
      <div class="s3d-vp-right">
        <canvas id="s3dGizmo" width="64" height="64"></canvas>
        <div class="s3d-vbar">
          <button class="s3d-pill kf-press" id="s3dProjBtn" aria-label="Projection"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/></svg><span class="s3d-tip">${s3d.ortho ? 'Orthographic' : 'Perspective'}</span></button>
          <button class="s3d-pill kf-press" id="s3dResetCam" aria-label="Reset view"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg><span class="s3d-tip">Recenter</span></button>
          <button class="s3d-pill kf-press ${s3d.grid ? 'on' : ''}" id="s3dGridBtn" aria-label="Grid"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></svg><span class="s3d-tip">Grid</span></button>
          <button class="s3d-pill kf-press ${s3d.xray ? 'on' : ''}" id="s3dXrayBtn" aria-label="X-ray"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="10" height="10" rx="2"/><rect x="10" y="10" width="10" height="10" rx="2" stroke-dasharray="3 2"/></svg><span class="s3d-tip">See-through</span></button>
          <button class="s3d-pill kf-press ${s3d.panelHidden ? 'is-panel-hidden' : ''}" id="s3dHideBtn" aria-label="Toggle panel"><svg class="s3d-hide-ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg><span class="s3d-tip">${s3d.panelHidden ? 'Show panel' : 'Focus'}</span></button>
        </div>
      </div>
      <div class="s3d-vp-left">
        <button class="s3d-cir" id="s3dUndo" title="Undo">↶</button>
        <button class="s3d-cir" id="s3dRedo" title="Redo">↷</button>
      </div>
    </div>

    <div class="s3d-scrub">
      <button class="s3d-play" id="s3dPlay">${s3d.playing ? '❚❚' : '▶'}</button>
      <input type="range" id="s3dScrub" min="0" max="${dur}" step="0.02" value="${app.time}">
      <span id="s3dTimeTxt">${tc}</span>
    </div>

    <div class="s3d-sheet s3d-float ${s3d.panelHidden ? 'hidden' : ''}" id="s3dSheet" style="${s3d.sheetH ? 'height:' + s3d.sheetH + 'px' : ''}">
      <div class="s3d-grip" id="s3dGrip"></div>
      <div class="s3d-body" id="s3dBody"></div>
      ${s3d.topMode === 'model' ? `
        <nav class="s3d-subtabs s3d-dock"><span class="s3d-cap" aria-hidden="true"></span>
          ${isText ? `<button class="s3d-sub ${s3d.subTab === 'text' ? 'active' : ''}" data-s3d-sub="text"><span>Tt</span><small>Type</small></button>` : ''}
          <button class="s3d-sub ${s3d.subTab === 'material' ? 'active' : ''}" data-s3d-sub="material"><span>◐</span><small>Surface</small></button>
          <button class="s3d-sub ${s3d.subTab === 'lights' ? 'active' : ''}" data-s3d-sub="lights"><span>☀</span><small>Light</small></button>
          <button class="s3d-sub ${s3d.subTab === 'view' ? 'active' : ''}" data-s3d-sub="view"><span>◉</span><small>Frame</small></button>
        </nav>
      ` : ''}
    </div>
  `;

  if (s3d.renderer) studio3dScreen.querySelector('#s3dCanvasHost').appendChild(s3d.renderer.domElement);

  studio3dScreen.querySelector('#s3dCancel').onclick = () => {
    window._pendingSceneParentId = null;
    if (s3d.isNew && s3d.draft.modelKind === 'imported') {
      const entry = runtimeMedia.get(s3d.draft.id);
      runtimeMedia.delete(s3d.draft.id);
      if (entry && entry.model) {
        if (entry.model.parent) entry.model.parent.remove(entry.model);
        entry.model.traverse(c => { if (c.userData) delete c.userData.sharedAsset; });
        disposeGroup(entry.model);
      }
    }
    closeStudio3D();
    app.activeTool = null;
    renderEditor();
  };

  studio3dScreen.querySelector('#s3dDone').onclick = () => {
    pushHistory();
    if (s3d.draft.modelKind === 'text3d') {
      s3d.draft.name = (s3d.draft.text3d.replace(/\n/g, ' ').trim() || '3D Text').slice(0, 18);
    }
    if (s3d.isNew) {
      if (window._pendingSceneParentId) { s3d.draft.parentId = window._pendingSceneParentId; window._pendingSceneParentId = null; }
      app.project.layers.push(s3d.draft);
      buildLayerVisual(s3d.draft);
      app.selectedId = s3d.draft.id;
    } else {
      Object.assign(s3d.targetLayer, s3d.draft);
      buildLayerVisual(s3d.targetLayer);
    }
    app.activeTool = null;
    closeStudio3D();
    syncHierarchyAndTransforms();
    saveProjects();
    renderEditor();
    showToast(s3d.isNew ? `Added ${s3d.draft.name}` : '3D model updated');
  };

  const s3dSyncCap = (barSel, btnSel, instant) => {
    const bar = studio3dScreen.querySelector(barSel);
    if (!bar) return;
    const cap = bar.querySelector('.s3d-cap');
    const act = bar.querySelector(btnSel + '.active');
    if (!cap || !act) return;
    if (instant) cap.classList.add('no-anim');
    cap.style.width = act.offsetWidth + 'px';
    cap.style.transform = 'translateX(' + act.offsetLeft + 'px)';
    if (instant) { void cap.offsetWidth; cap.classList.remove('no-anim'); }
  };
  const s3dAnimBody = () => {
    const body = studio3dScreen.querySelector('#s3dBody');
    if (!body) return;
    body.classList.remove('s3d-swap');
    void body.offsetWidth;
    body.classList.add('s3d-swap');
  };
  requestAnimationFrame(() => {
    s3dSyncCap('.s3d-modes', '.s3d-mode', true);
    s3dSyncCap('.s3d-dock', '.s3d-sub', true);
  });

  studio3dScreen.querySelectorAll('[data-s3d-mode]').forEach(b => b.onclick = () => {
    const next = b.dataset.s3dMode;
    if (next === s3d.topMode) return;
    s3d.topMode = next;
    studio3dScreen.querySelectorAll('[data-s3d-mode]').forEach(x => x.classList.toggle('active', x === b));
    s3dSyncCap('.s3d-modes', '.s3d-mode', false);
    const dock = studio3dScreen.querySelector('.s3d-dock');
    if (dock) dock.style.display = s3d.topMode === 'model' ? '' : 'none';
    renderStudio3DBody();
    s3dAnimBody();
    if (s3d.topMode === 'model') requestAnimationFrame(() => s3dSyncCap('.s3d-dock', '.s3d-sub', true));
    requestAnimationFrame(s3dResize);
  });

  studio3dScreen.querySelectorAll('[data-s3d-sub]').forEach(b => b.onclick = () => {
    const next = b.dataset.s3dSub;
    if (next === s3d.subTab) return;
    s3d.subTab = next;
    studio3dScreen.querySelectorAll('[data-s3d-sub]').forEach(x => x.classList.toggle('active', x === b));
    requestAnimationFrame(() => s3dSyncCap('.s3d-dock', '.s3d-sub', false));
    renderStudio3DBody();
    s3dAnimBody();
    requestAnimationFrame(s3dResize);
  });

  studio3dScreen.querySelector('#s3dProjBtn').onclick = e => {
    e.stopPropagation();
    const vp = studio3dScreen.querySelector('#s3dViewport');
    const old = vp.querySelector('#s3dProjMenu');
    if (old) { old.remove(); return; }
    const items = [['Perspective', 'p'], ['Orthographic', 'o'], ['Front', 0, 0], ['Back', 180, 0], ['Left', -90, 0], ['Right', 90, 0], ['Top', null, 89], ['Bottom', null, -89]];
    const menu = document.createElement('div');
    menu.className = 's3d-menu'; menu.id = 's3dProjMenu';
    menu.innerHTML = items.map((it, i) => `<button data-i="${i}" class="${(it[1] === 'p' && !s3d.ortho) || (it[1] === 'o' && s3d.ortho) ? 'on' : ''}">${it[0]}</button>`).join('');
    vp.appendChild(menu);
    const close = ev => { if (!menu.contains(ev.target) && !ev.target.closest('#s3dProjBtn')) { menu.remove(); document.removeEventListener('pointerdown', close, true); } };
    setTimeout(() => document.addEventListener('pointerdown', close, true), 0);
    menu.onclick = ev => {
      const b = ev.target.closest('button'); if (!b) return;
      const it = items[+b.dataset.i];
      if (it[1] === 'p') s3d.ortho = false;
      else if (it[1] === 'o') s3d.ortho = true;
      else { if (it[1] !== null) s3d.orbit.rot = it[1]; s3d.orbit.tilt = it[2]; }
      s3dSyncTransformAndCam();
      const _pt = studio3dScreen.querySelector('#s3dProjBtn .s3d-tip'); if (_pt) _pt.textContent = s3d.ortho ? 'Orthographic' : 'Perspective';
      menu.remove(); document.removeEventListener('pointerdown', close, true);
      if (s3d.topMode === 'model' && s3d.subTab === 'view') renderStudio3DBody();
    };
  };
  studio3dScreen.querySelector('#s3dResetCam').onclick = () => {
    s3d.orbit = { rot: -29, tilt: -6, zoom: 1.0, lens: 1.0 };
    s3dSyncTransformAndCam();
    if (s3d.topMode === 'model' && s3d.subTab === 'view') renderStudio3DBody();
  };
  studio3dScreen.querySelector('#s3dGridBtn').onclick = e => {
    s3d.grid = !s3d.grid;
    e.currentTarget.classList.toggle('on', s3d.grid);
    s3dSyncLights();
  };
  studio3dScreen.querySelector('#s3dXrayBtn').onclick = e => {
    s3d.xray = !s3d.xray;
    e.currentTarget.classList.toggle('on', s3d.xray);
    s3dRebuildMesh();
  };
  studio3dScreen.querySelector('#s3dHideBtn').onclick = () => {
    s3d.panelHidden = !s3d.panelHidden;
    studio3dScreen.querySelector('#s3dSheet').classList.toggle('hidden', s3d.panelHidden);
    const hb = studio3dScreen.querySelector('#s3dHideBtn');
    if (hb) {
      hb.classList.toggle('is-panel-hidden', s3d.panelHidden);
      const ht = hb.querySelector('.s3d-tip');
      if (ht) ht.textContent = s3d.panelHidden ? 'Show panel' : 'Focus';
    }
    requestAnimationFrame(s3dResize);
  };

  studio3dScreen.querySelector('#s3dUndo').onclick = () => {
    if (!s3d.undo.length) return;
    s3d.redo.push(JSON.stringify(s3d.draft));
    s3d.draft = JSON.parse(s3d.undo.pop());
    s3dSyncLights(); s3dRebuildMesh(); renderStudio3DBody(); s3dSyncUndoBtns();
  };
  studio3dScreen.querySelector('#s3dRedo').onclick = () => {
    if (!s3d.redo.length) return;
    s3d.undo.push(JSON.stringify(s3d.draft));
    s3d.draft = JSON.parse(s3d.redo.pop());
    s3dSyncLights(); s3dRebuildMesh(); renderStudio3DBody(); s3dSyncUndoBtns();
  };

  studio3dScreen.querySelector('#s3dPlay').onclick = e => {
    s3d.playing = !s3d.playing;
    e.currentTarget.textContent = s3d.playing ? '❚❚' : '▶';
  };
  studio3dScreen.querySelector('#s3dScrub').addEventListener('input', e => {
    app.time = parseFloat(e.target.value);
    if (s3d.mixer) s3d.mixer.setTime(app.time);
    studio3dScreen.querySelector('#s3dTimeTxt').textContent = formatTimecode(app.time, (app.project && app.project.fps) || 30);
  });

  const grip = studio3dScreen.querySelector('#s3dGrip');
  let gd = null, rz = 0;
  grip.addEventListener('pointerdown', e => {
    gd = { y: e.clientY, h: studio3dScreen.querySelector('#s3dSheet').offsetHeight };
    grip.setPointerCapture(e.pointerId);
  });
  grip.addEventListener('pointermove', e => {
    if (!gd) return;
    const room = studio3dScreen.clientHeight - studio3dScreen.querySelector('.s3d-top').offsetHeight - 38 - 90;
    s3d.sheetH = clamp(gd.h - (e.clientY - gd.y), 120, Math.max(120, room));
    studio3dScreen.querySelector('#s3dSheet').style.height = s3d.sheetH + 'px';
    cancelAnimationFrame(rz); rz = requestAnimationFrame(s3dResize);
  });
  grip.addEventListener('pointerup', () => { gd = null; });
  grip.addEventListener('pointercancel', () => { gd = null; });

  // Viewport touch: 1 finger orbit, 2 fingers pinch zoom, wheel zoom
  const host = studio3dScreen.querySelector('#s3dCanvasHost');
  const ptrs = new Map();
  let drag = null, pinch = null;
  const startDrag = pt => { drag = { x: pt.x, y: pt.y, rot: s3d.orbit.rot, tilt: s3d.orbit.tilt }; };
  host.addEventListener('pointerdown', e => {
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    host.setPointerCapture(e.pointerId);
    if (ptrs.size === 2) {
      const [p1, p2] = [...ptrs.values()];
      pinch = { d: Math.hypot(p1.x - p2.x, p1.y - p2.y) || 1, z: s3d.orbit.zoom };
      drag = null;
    } else if (ptrs.size === 1) startDrag(ptrs.get(e.pointerId));
  });
  host.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && ptrs.size >= 2) {
      const [p1, p2] = [...ptrs.values()];
      s3dSetZoom(pinch.z * (Math.hypot(p1.x - p2.x, p1.y - p2.y) / pinch.d));
    } else if (drag) {
      s3d.orbit.rot = ((drag.rot - (e.clientX - drag.x) * 0.45 + 180) % 360 + 360) % 360 - 180;
      s3d.orbit.tilt = clamp(drag.tilt + (e.clientY - drag.y) * 0.4, -89, 89);
      s3dSyncTransformAndCam();
    }
  });
  const endD = e => {
    ptrs.delete(e.pointerId);
    pinch = null;
    if (ptrs.size === 1) startDrag([...ptrs.values()][0]); else drag = null;
  };
  host.addEventListener('pointerup', endD);
  host.addEventListener('pointercancel', endD);
  host.addEventListener('wheel', e => {
    e.preventDefault();
    s3dSetZoom(s3d.orbit.zoom * (e.deltaY < 0 ? 1.1 : 0.9));
  }, { passive: false });

  s3dSyncUndoBtns();
  renderStudio3DBody();
}

function s3dSetZoom(z) {
  s3d.orbit.zoom = clamp(z, 0.3, 3);
  s3dSyncTransformAndCam();
  const el = studio3dScreen.querySelector('#s3dZoom');
  if (el) {
    el.value = s3d.orbit.zoom;
    el.style.setProperty('--p', ((s3d.orbit.zoom - 0.3) / 2.7 * 100) + '%');
    const v = studio3dScreen.querySelector('#s3dZoomV');
    if (v) v.textContent = '\u00d7' + s3d.orbit.zoom.toFixed(1);
  }
}

function s3dSliderHtml(id, label, min, max, step, val, fmt) {
  const pct = clamp(((val - min) / Math.max(0.0001, max - min)) * 100, 0, 100).toFixed(1);
  return `
    <div class="s3d-srow">
      <div class="s3d-slbl">${label}</div>
      <input type="range" class="s3d-range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}" style="--p:${pct}%">
      <div class="s3d-sval" id="${id}V">${fmt}</div>
    </div>
  `;
}

function s3dBindRange(root, id, onVal, fmtFn) {
  const inp = root.querySelector('#' + id);
  const valEl = root.querySelector('#' + id + 'V');
  if (!inp) return;
  inp.addEventListener('pointerdown', s3dPushUndo);
  inp.addEventListener('input', () => {
    const v = parseFloat(inp.value);
    const pct = clamp(((v - parseFloat(inp.min)) / Math.max(0.0001, parseFloat(inp.max) - parseFloat(inp.min))) * 100, 0, 100);
    inp.style.setProperty('--p', pct + '%');
    if (valEl) valEl.textContent = fmtFn(v);
    onVal(v);
  });
  if (valEl) valEl.addEventListener('click', () => {
    if (valEl.querySelector('input')) return;
    const box = document.createElement('input');
    box.type = 'number'; box.inputMode = 'decimal'; box.step = inp.step; box.value = parseFloat(inp.value);
    box.style.cssText = 'width:100%;background:#0d0e11;border:1px solid #7EE8C4;border-radius:6px;color:#fff;font:inherit;text-align:right;padding:2px 4px';
    valEl.textContent = ''; valEl.appendChild(box); box.focus(); box.select();
    let done = false;
    const commit = ok => {
      if (done) return; done = true;
      const n = parseFloat(box.value);
      if (ok && isFinite(n)) {
        s3dPushUndo();
        inp.value = Math.min(parseFloat(inp.max), Math.max(parseFloat(inp.min), n));
        inp.dispatchEvent(new Event('input'));
      } else valEl.textContent = fmtFn(parseFloat(inp.value));
    };
    box.addEventListener('keydown', e => { if (e.key === 'Enter') commit(true); else if (e.key === 'Escape') commit(false); });
    box.addEventListener('blur', () => commit(true));
  });
}

function renderStudio3DBody() {
  const body = studio3dScreen.querySelector('#s3dBody');
  if (!body || !s3d.draft) return;

  if (s3d.topMode === 'rig') {
    const entry = runtimeMedia.get(s3d.draft.id);
    const bones = (entry && entry.bones) || [];
    if (!bones.length) {
      body.innerHTML = `<div class="s3d-empty">No skeleton in this model yet.</div>`;
      return;
    }
    s3d.draft.bonePoses = s3d.draft.bonePoses || {};
    body.innerHTML = bones.slice(0, 16).map((bn, i) => {
      const p = s3d.draft.bonePoses[bn] || { rx: 0, ry: 0, rz: 0 };
      return `
        <div class="s3d-sec">${escapeHtml(bn)}</div>
        ${s3dSliderHtml('bnX' + i, 'Rot X', -180, 180, 1, p.rx, Math.round(p.rx) + '°')}
        ${s3dSliderHtml('bnY' + i, 'Rot Y', -180, 180, 1, p.ry, Math.round(p.ry) + '°')}
      `;
    }).join('');
    bones.slice(0, 16).forEach((bn, i) => {
      s3dBindRange(body, 'bnX' + i, v => { s3d.draft.bonePoses[bn] = { ...(s3d.draft.bonePoses[bn] || {}), rx: v }; s3dRebuildMesh(); }, v => Math.round(v) + '°');
      s3dBindRange(body, 'bnY' + i, v => { s3d.draft.bonePoses[bn] = { ...(s3d.draft.bonePoses[bn] || {}), ry: v }; s3dRebuildMesh(); }, v => Math.round(v) + '°');
    });
    return;
  }

  if (s3d.topMode === 'anim') {
    const entry = runtimeMedia.get(s3d.draft.id);
    const clips = (entry && entry.animations) || [];
    if (!clips.length) {
      body.innerHTML = `<div class="s3d-empty">This model brings no motion of its own.</div>`;
      return;
    }
    body.innerHTML = `
      <div class="s3d-sec">Embedded Animations</div>
      <div class="s3d-chips">
        ${clips.map((c, i) => `<button class="s3d-chip kf-press ${s3d.draft.activeClip === i ? 'active' : ''}" data-clip="${i}">${escapeHtml(c.name || ('Clip ' + (i + 1)))}</button>`).join('')}
      </div>
    `;
    body.querySelectorAll('[data-clip]').forEach(b => b.onclick = () => {
      s3d.draft.activeClip = Number(b.dataset.clip);
      s3dRebuildMesh(); renderStudio3DBody();
    });
    return;
  }

  if (s3d.subTab === 'text') renderS3DTextTab(body);
  else if (s3d.subTab === 'material') renderS3DMaterialTab(body);
  else if (s3d.subTab === 'lights') renderS3DLightsTab(body);
  else renderS3DViewTab(body);
  body.querySelectorAll('.s3d-chip,.s3d-look').forEach(el => el.classList.add('kf-press'));
}

function renderS3DTextTab(body) {
  const d = s3d.draft;
  body.innerHTML = `
    <div class="s3d-sec">Text</div>
    <input class="s3d-inp" id="s3dTxtInp" type="text" value="${escapeHtml(d.text3d || '')}" placeholder="Enter 3D text">

    <div class="s3d-sec">Font</div>
    <div class="s3d-chips">
      <label class="s3d-chip">Import<input type="file" id="s3dFontImp" accept=".ttf,.otf,.woff,.woff2" style="display:none"></label>
      ${S3D_FONTS.map(f => `<button class="s3d-chip ${d.font3d === f.id ? 'active' : ''}" data-f="${f.id}">${f.id}</button>`).join('')}
      <button class="s3d-chip ${d.bold3d ? 'active' : ''}" id="s3dBold">Bold</button>
      <button class="s3d-chip ${d.italic3d ? 'active' : ''}" id="s3dItalic">Italic</button>
    </div>

    <div class="s3d-sec">Align</div>
    <div class="s3d-chips">
      ${['left', 'center', 'right'].map(a => `<button class="s3d-chip ${(d.align3d || 'center') === a ? 'active' : ''}" data-al="${a}">${a[0].toUpperCase() + a.slice(1)}</button>`).join('')}
    </div>

    <div class="s3d-sec">Shape</div>
    ${s3dSliderHtml('s3dSize', 'Size', 32, 240, 1, d.size3d || 135, Math.round(d.size3d || 135) + ' px')}
    ${s3dSliderHtml('s3dDepth', 'Depth', 1, 100, 0.25, d.depth3d ?? 33.75, Number(d.depth3d ?? 33.75).toFixed(2))}
    ${s3dSliderHtml('s3dBevel', 'Bevel', 0, 20, 1, d.bevel3d || 0, String(Math.round(d.bevel3d || 0)))}

    <div class="s3d-chips">
      <button class="s3d-chip ${(d.bevelStyle3d || 'flat') === 'flat' ? 'active' : ''}" data-bv="flat">Flat</button>
      <button class="s3d-chip ${d.bevelStyle3d === 'round' ? 'active' : ''}" data-bv="round">Round</button>
    </div>
  `;

  let txtTimer = 0;
  body.querySelector('#s3dTxtInp').addEventListener('input', e => {
    d.text3d = e.target.value;
    clearTimeout(txtTimer);
    txtTimer = setTimeout(s3dRebuildMesh, 80);
  });
  body.querySelector('#s3dFontImp').addEventListener('change', e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const fname = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
    const r = new FileReader();
    r.onload = async () => {
      try {
        const face = await new FontFace(fname, `url(${r.result})`).load();
        document.fonts.add(face);
        s3dPushUndo();
        d.font3d = fname; d.fontFamily3d = `"${fname}", sans-serif`;
        s3dRebuildMesh(); renderStudio3DBody(); showToast('Loaded ' + fname);
      } catch { showToast('Could not load font'); }
    };
    r.readAsDataURL(file);
  });
  body.querySelectorAll('[data-f]').forEach(b => b.onclick = () => {
    const f = S3D_FONTS.find(x => x.id === b.dataset.f);
    if (!f) return;
    s3dPushUndo(); d.font3d = f.id; d.fontFamily3d = f.family;
    s3dRebuildMesh(); renderStudio3DBody();
  });
  body.querySelector('#s3dBold').onclick = () => { s3dPushUndo(); d.bold3d = !d.bold3d; s3dRebuildMesh(); renderStudio3DBody(); };
  body.querySelector('#s3dItalic').onclick = () => { s3dPushUndo(); d.italic3d = !d.italic3d; s3dRebuildMesh(); renderStudio3DBody(); };
  body.querySelectorAll('[data-al]').forEach(b => b.onclick = () => { s3dPushUndo(); d.align3d = b.dataset.al; s3dRebuildMesh(); renderStudio3DBody(); });
  body.querySelectorAll('[data-bv]').forEach(b => b.onclick = () => { s3dPushUndo(); d.bevelStyle3d = b.dataset.bv; s3dRebuildMesh(); renderStudio3DBody(); });

  s3dBindRange(body, 's3dSize', v => { d.size3d = v; s3dRebuildMesh(); }, v => Math.round(v) + ' px');
  s3dBindRange(body, 's3dDepth', v => { d.depth3d = v; s3dRebuildMesh(); }, v => v.toFixed(2));
  s3dBindRange(body, 's3dBevel', v => { d.bevel3d = v; s3dRebuildMesh(); }, v => String(Math.round(v)));
}

function s3dTargetMats() {
  const d = s3d.draft;
  if (s3d.matScope === 'front') return [d.matFront];
  if (s3d.matScope === 'side') return [d.matSide];
  if (s3d.matScope === 'back') return [d.matBack];
  return [d.matFront, d.matSide, d.matBack];
}

const S3D_ADV = [
  { id: 's3dCc',    k: 'clearcoat',          label: 'Clearcoat',           min: 0,   max: 100, mul: 100, fmt: v => Math.round(v) + '%' },
  { id: 's3dCcR',   k: 'clearcoatRoughness', label: 'Clearcoat Roughness', min: 0,   max: 100, mul: 100, fmt: v => Math.round(v) + '%' },
  { id: 's3dTrans', k: 'transmission',       label: 'Transmission',        min: 0,   max: 100, mul: 100, fmt: v => Math.round(v) + '%' },
  { id: 's3dIor',   k: 'ior',                label: 'IOR',                 min: 100, max: 233, mul: 100, fmt: v => (v / 100).toFixed(2) },
  { id: 's3dThick', k: 'thickness',          label: 'Thickness',           min: 0,   max: 200, mul: 100, fmt: v => (v / 100).toFixed(2) },
  { id: 's3dIrid',  k: 'iridescence',        label: 'Iridescence',         min: 0,   max: 100, mul: 100, fmt: v => Math.round(v) + '%' },
  { id: 's3dSheen', k: 'sheen',              label: 'Sheen',               min: 0,   max: 100, mul: 100, fmt: v => Math.round(v) + '%' },
  { id: 's3dRefl',  k: 'reflectionStrength', label: 'Reflection Strength', min: 0,   max: 250, mul: 100, fmt: v => Math.round(v) + '%' }
];
const s3dAdvHtml = (rv, a) => s3dSliderHtml(a.id, a.label, a.min, a.max, 1, Math.round(rv[a.k] * a.mul), a.fmt(rv[a.k] * a.mul));

function renderS3DMaterialTab(body) {
  const mats = s3dTargetMats();
  const cur = mats[0];
  const rv = s3dResolvedMat(cur);
  const isText = s3d.draft.modelKind === 'text3d';

  body.innerHTML = `
    ${isText ? `
      <div class="s3d-chips">
        ${[['whole', 'Whole model'], ['front', 'Front'], ['side', 'Side'], ['back', 'Back']].map(([k, l]) =>
          `<button class="s3d-chip ${s3d.matScope === k ? 'active' : ''}" data-ms="${k}">${l}</button>`
        ).join('')}
      </div>
    ` : ''}

    <div class="s3d-sec">Look</div>
    <div class="s3d-looks">
      ${Object.keys(S3D_MAT_LOOKS).map(k => [k, S3D_MAT_LOOKS[k].label]).map(([k, l]) => `
        <button class="s3d-look k-btn ${cur.look === k ? 'active' : ''}" data-lk="${k}">
          <span class="s3d-ball ${k}"></span><small>${l}</small>
        </button>
      `).join('')}
    </div>

    <div class="s3d-rowbox">
      <span>Color</span>
      <label class="s3d-colpick" style="background:${safeColor(cur.color, '#e5e7eb')}">
        <input type="color" id="s3dMatCol" value="${safeColor(cur.color, '#e5e7eb')}">
      </label>
    </div>

    <div class="s3d-sec">Image</div>
    <div class="s3d-chips">
      <label class="s3d-chip">Choose image<input type="file" id="s3dMatImg" accept="image/*" style="display:none"></label>
      ${cur.img ? `<button class="s3d-chip" id="s3dClearImg">Clear</button>` : ''}
    </div>

    <div class="s3d-sec">Surface</div>
    ${[['s3dShine', 'Shine', 'shine', 0], ['s3dGlow', 'Glow', 'glow', 0], ['s3dRough', 'Roughness', 'roughness', 0], ['s3dMetal', 'Metalness', 'metalness', 0], ['s3dOpac', 'Opacity', 'opacity', 5]].map(([id, l, k, mn]) =>
      s3dSliderHtml(id, l, mn, 100, 1, Math.round(rv[k] * 100), Math.round(rv[k] * 100) + '%')).join('')}

    <button class="s3d-chip k-btn" id="s3dMatAdvBtn">${s3d.matAdv ? '▾' : '▸'} Advanced</button>
    ${s3d.matAdv ? `
      ${S3D_ADV.slice(0, 7).map(a => s3dAdvHtml(rv, a)).join('')}
      <div class="s3d-rowbox k-well">
        <span>Glow Color</span>
        <span style="display:flex;gap:8px;align-items:center">
          ${cur.glowColor ? `<button class="s3d-chip k-btn" id="s3dGlowClr">Match</button>` : ''}
          <label class="s3d-colpick" style="background:${safeColor(cur.glowColor || rv.color, '#ffffff')}">
            <input type="color" id="s3dGlowCol" value="${safeColor(cur.glowColor || rv.color, '#ffffff')}">
          </label>
        </span>
      </div>
      ${s3dAdvHtml(rv, S3D_ADV[7])}
    ` : ''}
  `;

  const uaWrap = document.createElement('div');
  uaWrap.style.cssText = 'text-align:right;margin-top:8px';
  uaWrap.innerHTML = '<button class="s3d-chip" id="s3dUndoAll">\u21BA Undo all changes</button>';
  body.appendChild(uaWrap);
  uaWrap.querySelector('#s3dUndoAll').onclick = () => {
    if (!s3d.matInit) return;
    s3dPushUndo();
    const m = JSON.parse(s3d.matInit);
    s3d.draft.matFront = m.f; s3d.draft.matSide = m.s; s3d.draft.matBack = m.b; s3d.draft.overrideImportMat = m.o;
    s3dRebuildMesh(); renderStudio3DBody();
    showToast('Material changes undone');
  };

  const applyMat = fn => {
    s3d.draft.overrideImportMat = true;
    mats.forEach(fn);
    if (s3d._matRaf) return;
    s3d._matRaf = requestAnimationFrame(() => { s3d._matRaf = 0; s3dRefreshMaterials(); });
  };

  body.querySelectorAll('[data-ms]').forEach(b => b.onclick = () => { s3d.matScope = b.dataset.ms; renderStudio3DBody(); });
  body.querySelectorAll('[data-lk]').forEach(b => b.onclick = () => {
    s3dPushUndo();
    applyMat(m => { applyLookPresetToMat(m, b.dataset.lk); m.roughness = null; m.metalness = null; });
    renderStudio3DBody();
  });
  body.querySelector('#s3dMatCol').addEventListener('click', s3dPushUndo);
  body.querySelector('#s3dMatCol').addEventListener('input', e => {
    applyMat(m => { m.color = e.target.value; });
    e.target.parentElement.style.background = e.target.value;
  });
  body.querySelector('#s3dMatImg').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => { s3dPushUndo(); applyMat(m => { m.img = r.result; }); renderStudio3DBody(); };
    r.readAsDataURL(f);
  });
  const clr = body.querySelector('#s3dClearImg');
  if (clr) clr.onclick = () => { s3dPushUndo(); applyMat(m => { m.img = ''; }); renderStudio3DBody(); };

  [['s3dShine', 'shine'], ['s3dGlow', 'glow'], ['s3dRough', 'roughness'], ['s3dMetal', 'metalness'], ['s3dOpac', 'opacity']].forEach(([id, k]) =>
    s3dBindRange(body, id, v => applyMat(m => { m[k] = v / 100; }), v => Math.round(v) + '%'));
  body.querySelector('#s3dMatAdvBtn').onclick = () => { s3d.matAdv = !s3d.matAdv; renderStudio3DBody(); };
  if (s3d.matAdv) {
    S3D_ADV.forEach(a => s3dBindRange(body, a.id, v => applyMat(m => { m[a.k] = v / a.mul; }), a.fmt));
    const gc = body.querySelector('#s3dGlowCol');
    gc.addEventListener('click', s3dPushUndo);
    gc.addEventListener('input', e => { applyMat(m => { m.glowColor = e.target.value; }); e.target.parentElement.style.background = e.target.value; });
    const gm = body.querySelector('#s3dGlowClr');
    if (gm) gm.onclick = () => { s3dPushUndo(); applyMat(m => { m.glowColor = ''; }); renderStudio3DBody(); };
  }
}

function renderS3DLightsTab(body) {
  const L = s3d.draft.studioLights;
  const cur = L[s3d.lightSel];

  body.innerHTML = `
    <div class="s3d-sec">Lighting</div>
    <div class="s3d-chips">
      ${[['studio', 'Studio'], ['dramatic', 'Dramatic'], ['soft', 'Soft']].map(([k, l]) =>
        `<button class="s3d-chip ${L.preset === k ? 'active' : ''}" data-lp="${k}">${l}</button>`
      ).join('')}
    </div>

    <div class="s3d-dome-wrap">
      <div class="s3d-dome" id="s3dDome">
        ${['main', 'fill', 'back'].map(k => `
          <div class="s3d-dot ${s3d.lightSel === k ? 'active' : ''}" data-ldot="${k}"
            style="left:${(50 + L[k].x * 42).toFixed(1)}%;top:${(50 - L[k].y * 42).toFixed(1)}%">
            <span>${k[0].toUpperCase() + k.slice(1)}</span>
          </div>
        `).join('')}
      </div>
      <div class="s3d-chips">
        <button class="s3d-chip ${!cur.behind ? 'active' : ''}" id="s3dLFront">In front</button>
        <button class="s3d-chip ${cur.behind ? 'active' : ''}" id="s3dLBehind">Behind</button>
        <button class="s3d-chip" id="s3dLReset">\u21ba Reset</button>
      </div>
    </div>

    <div class="s3d-chips">
      ${[['main', 'Main light'], ['fill', 'Fill light'], ['back', 'Back light']].map(([k, l]) =>
        `<button class="s3d-chip ${s3d.lightSel === k ? 'active' : ''}" data-lsel="${k}">${l}</button>`
      ).join('')}
    </div>

    <div class="s3d-sec">Selected light</div>
    ${s3dSliderHtml('s3dLBright', 'Brightness', 0, 2.5, 0.05, cur.intensity, Number(cur.intensity).toFixed(2))}
    ${s3dSliderHtml('s3dLDist', 'Distance', 0.3, 1.6, 0.05, cur.dist ?? 1, Number(cur.dist ?? 1).toFixed(2) + 'x')}
    <div class="s3d-rowbox">
      <span>Color</span>
      <label class="s3d-colpick" style="background:${safeColor(cur.color, '#ffffff')}">
        <input type="color" id="s3dLCol" value="${safeColor(cur.color, '#ffffff')}">
      </label>
    </div>

    <div class="s3d-sec">Overall light</div>
    ${s3dSliderHtml('s3dOverall', 'Brightness', 0, 1.5, 0.05, L.overall ?? 0.15, Number(L.overall ?? 0.15).toFixed(2))}

    <div class="s3d-swrow"><span>Shadows</span><button class="mini-switch ${L.shadows ? 'on' : ''}" id="s3dShadSw"></button></div>
    <div class="s3d-swrow"><span>Ambient occlusion</span><button class="mini-switch ${L.ao ? 'on' : ''}" id="s3dAoSw"></button></div>

    <div class="s3d-sec">Reflection Image</div>
    <div class="s3d-chips">
      <label class="s3d-chip">Choose image<input type="file" id="s3dEnvInp" accept="image/*" style="display:none"></label>
      ${s3d.envTex ? `<button class="s3d-chip" id="s3dClearEnv">Clear</button>` : ''}
    </div>
  `;

  body.querySelectorAll('[data-lp]').forEach(b => b.onclick = () => {
    s3dPushUndo();
    const p = S3D_LIGHT_PRESETS[b.dataset.lp];
    Object.assign(L, JSON.parse(JSON.stringify(p)), { preset: b.dataset.lp });
    s3dSyncLights(); renderStudio3DBody();
  });
  body.querySelectorAll('[data-lsel]').forEach(b => b.onclick = () => { s3d.lightSel = b.dataset.lsel; renderStudio3DBody(); });
  body.querySelector('#s3dLFront').onclick = () => { cur.behind = false; s3dSyncLights(); renderStudio3DBody(); };
  body.querySelector('#s3dLBehind').onclick = () => { cur.behind = true; s3dSyncLights(); renderStudio3DBody(); };
  body.querySelector('#s3dLReset').onclick = () => {
    s3dPushUndo();
    const keepEnv = L.envImg;
    Object.assign(L, defaultStudioLights());
    L.envImg = keepEnv;
    s3dSyncLights(); renderStudio3DBody();
  };

  const dome = body.querySelector('#s3dDome');
  let dragDot = null;
  const moveDot = e => {
    const r = dome.getBoundingClientRect();
    let nx = ((e.clientX - r.left) / r.width - 0.5) / 0.42;
    let ny = (0.5 - (e.clientY - r.top) / r.height) / 0.42;
    const len = Math.hypot(nx, ny);
    if (len > 0.96) { nx = (nx / len) * 0.96; ny = (ny / len) * 0.96; }
    L[dragDot].x = Number(nx.toFixed(2));
    L[dragDot].y = Number(ny.toFixed(2));
    const el = dome.querySelector(`[data-ldot="${dragDot}"]`);
    if (el) { el.style.left = (50 + nx * 42) + '%'; el.style.top = (50 - ny * 42) + '%'; }
    s3dSyncLights();
  };
  dome.addEventListener('pointerdown', e => {
    const hit = e.target.closest('[data-ldot]');
    dragDot = hit ? hit.dataset.ldot : s3d.lightSel;
    if (s3d.lightSel !== dragDot) s3d.lightSel = dragDot;
    s3dPushUndo();
    dome.setPointerCapture(e.pointerId);
    moveDot(e);
  });
  dome.addEventListener('pointermove', e => { if (dragDot) moveDot(e); });
  const endDot = () => { if (dragDot) { dragDot = null; renderStudio3DBody(); } };
  dome.addEventListener('pointerup', endDot);
  dome.addEventListener('pointercancel', endDot);

  s3dBindRange(body, 's3dLBright', v => { cur.intensity = v; s3dSyncLights(); }, v => v.toFixed(2));
  s3dBindRange(body, 's3dLDist', v => { cur.dist = v; s3dSyncLights(); }, v => v.toFixed(2) + 'x');
  body.querySelector('#s3dLCol').addEventListener('input', e => { cur.color = e.target.value; e.target.parentElement.style.background = e.target.value; s3dSyncLights(); });
  s3dBindRange(body, 's3dOverall', v => { L.overall = v; s3dSyncLights(); }, v => v.toFixed(2));
  body.querySelector('#s3dShadSw').onclick = () => { L.shadows = !L.shadows; s3dSyncLights(); renderStudio3DBody(); };
  body.querySelector('#s3dAoSw').onclick = () => { L.ao = !L.ao; s3dSyncLights(); renderStudio3DBody(); };
  body.querySelector('#s3dEnvInp').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const tex = new THREE.Texture(img);
        tex.mapping = THREE.EquirectangularReflectionMapping;
        tex.needsUpdate = true;
        if (s3d.envTex && s3d.envTex.dispose) s3d.envTex.dispose();
        s3d.envTex = tex;
        s3dRebuildMesh(); renderStudio3DBody();
      };
      img.src = r.result;
    };
    r.readAsDataURL(f);
  });
  const clrEnv = body.querySelector('#s3dClearEnv');
  if (clrEnv) clrEnv.onclick = () => { if (s3d.envTex && s3d.envTex.dispose) s3d.envTex.dispose(); s3d.envTex = null; s3dRebuildMesh(); renderStudio3DBody(); };
}

function renderS3DViewTab(body) {
  const d = s3d.draft;
  const u = typeof mvPxScale === 'function' ? mvPxScale() : 140;
  const px = Math.round((d.px || 0) * u), py = Math.round((d.py || 0) * u), pz = Math.round((d.pz || 0) * u);
  const entry = runtimeMedia.get(d.id);

  body.innerHTML = `
    <div class="s3d-sec">Camera</div>
    ${s3dSliderHtml('s3dRot', 'Rotate', -180, 180, 1, Math.round(s3d.orbit.rot), Math.round(s3d.orbit.rot) + '°')}
    ${s3dSliderHtml('s3dTilt', 'Tilt', -89, 89, 1, Math.round(s3d.orbit.tilt), Math.round(s3d.orbit.tilt) + '°')}
    ${s3dSliderHtml('s3dZoom', 'Zoom', 0.3, 3.0, 0.05, s3d.orbit.zoom, '×' + s3d.orbit.zoom.toFixed(1))}
    ${s3dSliderHtml('s3dLens', 'Lens', 0.5, 2.2, 0.05, s3d.orbit.lens, 'Normal ×' + s3d.orbit.lens.toFixed(1))}
    <div class="s3d-sec">Position</div>
    ${s3dSliderHtml('s3dPosX', 'Position X', -250, 250, 1, px, String(px))}
    ${s3dSliderHtml('s3dPosY', 'Position Y', -250, 250, 1, py, String(py))}
    ${s3dSliderHtml('s3dPosZ', 'Position Z', -250, 250, 1, pz, String(pz))}

    <button class="s3d-chip" id="s3dResetViewBtn" style="align-self:flex-start;color:var(--green)">Recenter</button>

    <div class="s3d-about">
      <div class="s3d-sec">About this model</div>
      <div class="s3d-arow"><span>Source</span><strong>${d.modelKind === 'text3d' ? '3D Text' : escapeHtml(entry?.fileName || 'Imported 3D')}</strong></div>
      <div class="s3d-arow"><span>${d.modelKind === 'text3d' ? 'Characters' : 'Meshes'}</span><strong>${d.modelKind === 'text3d' ? (d.text3d || '').length : (entry?.meshCount || 1)}</strong></div>
    </div>
  `;

  s3dBindRange(body, 's3dRot', v => { s3d.orbit.rot = v; s3dSyncTransformAndCam(); }, v => Math.round(v) + '°');
  s3dBindRange(body, 's3dTilt', v => { s3d.orbit.tilt = v; s3dSyncTransformAndCam(); }, v => Math.round(v) + '°');
  s3dBindRange(body, 's3dZoom', v => { s3d.orbit.zoom = v; s3dSyncTransformAndCam(); }, v => '×' + v.toFixed(1));
  s3dBindRange(body, 's3dLens', v => { s3d.orbit.lens = v; s3dSyncTransformAndCam(); }, v => 'Normal ×' + v.toFixed(1));
  s3dBindRange(body, 's3dPosX', v => { d.px = v / u; s3dSyncTransformAndCam(); }, v => String(Math.round(v)));
  s3dBindRange(body, 's3dPosY', v => { d.py = v / u; s3dSyncTransformAndCam(); }, v => String(Math.round(v)));
  s3dBindRange(body, 's3dPosZ', v => { d.pz = v / u; s3dSyncTransformAndCam(); }, v => String(Math.round(v)));

  body.querySelector('#s3dResetViewBtn').onclick = () => {
    s3d.orbit = { rot: -29, tilt: -6, zoom: 1.0, lens: 1.0 };
    d.px = 0; d.py = 0; d.pz = 0;
    s3dSyncTransformAndCam(); renderStudio3DBody();
  };
}

window.addEventListener('resize', s3dResize);
