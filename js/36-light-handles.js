// 36 - draggable light handles (little suns) inside the 3D studio viewport
const S3D_LH_R = 2.3;
const S3D_LH_NAMES = { main: 'Main light', fill: 'Fill light', back: 'Back light' };
const S3D_LH_SUN = '<svg viewBox="0 0 24 24" width="22" height="22"><circle cx="12" cy="12" r="4.6" fill="#fff"/><g stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M12 1.8v3M12 19.2v3M1.8 12h3M19.2 12h3M4.8 4.8l2.1 2.1M17.1 17.1l2.1 2.1M4.8 19.2l2.1-2.1M17.1 6.9l2.1-2.1"/></g></svg>';
const S3D_LH_RING = '<svg viewBox="0 0 24 24" width="22" height="22"><circle cx="12" cy="12" r="7" fill="none" stroke="#fff" stroke-width="2.2"/></svg>';
let s3dLhDrag = null, s3dLhStretch = null, s3dLhTimer = 0, s3dLhSt = null;

function s3dLhLayer() {
  const vp = studio3dScreen && studio3dScreen.querySelector('#s3dViewport');
  if (!vp) return null;
  let layer = vp.querySelector('#s3dLightLayer');
  if (layer) return layer;
  layer = document.createElement('div');
  layer.id = 's3dLightLayer';
  layer.innerHTML = '<svg id="s3dLhLines"></svg>' + ['main', 'fill', 'back'].map(k =>
    `<div class="s3d-lh" data-lh="${k}"><i></i><span></span></div>`).join('');
  vp.insertBefore(layer, vp.querySelector('.s3d-vp-right'));
  layer.querySelectorAll('.s3d-lh').forEach(el => {
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('pointerdown', e => {
      const k = el.dataset.lh;
      s3d.lightSel = k;
      s3dPushUndo();
      s3dLhDrag = k;
      s3dLhStretch = null;
      s3dLhSt = { dx: e.clientX, dy: e.clientY, moved: false };
      clearTimeout(s3dLhTimer);
      s3dLhTimer = setTimeout(() => {
        if (s3dLhDrag !== k || s3dLhSt.moved) return;
        const vp = layer.parentElement.getBoundingClientRect();
        const er = el.getBoundingClientRect();
        const hx = er.left + er.width / 2 - vp.left, hy = er.top + er.height / 2 - vp.top;
        const cam = s3d.ortho ? s3d.orthoCam : s3d.perspCam;
        const cp = (s3d.modelGroup ? s3d.modelGroup.position : new THREE.Vector3()).clone().project(cam);
        const cx = (cp.x + 1) / 2 * vp.width, cy = (1 - cp.y) / 2 * vp.height;
        let ux = hx - cx, uy = hy - cy;
        const ul = Math.hypot(ux, uy) || 1;
        s3dLhSt.ux = ux / ul; s3dLhSt.uy = uy / ul;
        s3dLhSt.px = s3dLhSt.lx ?? s3dLhSt.dx; s3dLhSt.py = s3dLhSt.ly ?? s3dLhSt.dy;
        s3dLhSt.d0 = s3d.draft.studioLights[k].dist ?? 1;
        s3dLhStretch = k;
        if (navigator.vibrate) navigator.vibrate(25);
      }, 350);
      el.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    el.addEventListener('pointermove', e => {
      const k = el.dataset.lh;
      if (s3dLhDrag !== k) return;
      s3dLhSt.lx = e.clientX; s3dLhSt.ly = e.clientY;
      if (s3dLhStretch === k) {
        const cfg = s3d.draft.studioLights[k];
        const proj = (e.clientX - s3dLhSt.px) * s3dLhSt.ux + (e.clientY - s3dLhSt.py) * s3dLhSt.uy;
        cfg.dist = Number(Math.min(1.6, Math.max(0.3, s3dLhSt.d0 + proj / 150)).toFixed(2));
        const inp = studio3dScreen.querySelector('#s3dLDist');
        if (inp && s3d.lightSel === k) {
          inp.value = cfg.dist;
          inp.style.setProperty('--p', ((cfg.dist - 0.3) / 1.3 * 100) + '%');
          const ve = studio3dScreen.querySelector('#s3dLDistV');
          if (ve) ve.textContent = cfg.dist.toFixed(2) + 'x';
        }
        s3dSyncLights();
        return;
      }
      if (!s3dLhSt.moved && Math.hypot(e.clientX - s3dLhSt.dx, e.clientY - s3dLhSt.dy) < 8) return;
      s3dLhSt.moved = true;
      clearTimeout(s3dLhTimer);
      s3dLhMove(e);
    });
    const end = () => {
      clearTimeout(s3dLhTimer);
      if (s3dLhDrag) { s3dLhDrag = null; s3dLhStretch = null; renderStudio3DBody(); }
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  });
  return layer;
}

function s3dLhMove(e) {
  const vp = studio3dScreen.querySelector('#s3dViewport');
  const r = vp.getBoundingClientRect();
  const cam = s3d.ortho ? s3d.orthoCam : s3d.perspCam;
  const L = s3d.draft.studioLights, cfg = L[s3dLhDrag];
  const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
  const ny = -((e.clientY - r.top) / r.height) * 2 + 1;
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(nx, ny), cam);
  const o = ray.ray.origin, d = ray.ray.direction;
  const rad = S3D_LH_R * (cfg.dist ?? 1);
  const b = o.dot(d), c = o.dot(o) - rad * rad, disc = b * b - c;
  let dir;
  if (disc >= 0) {
    const sq = Math.sqrt(disc);
    const h1 = o.clone().addScaledVector(d, -b - sq).normalize();
    const h2 = o.clone().addScaledVector(d, -b + sq).normalize();
    const want = cfg.behind ? -1 : 1;
    dir = (Math.sign(h1.z) === want || h1.z === 0) ? h1 : (Math.sign(h2.z) === want ? h2 : h1);
  } else {
    dir = o.clone().addScaledVector(d, -b).normalize();
  }
  let x = dir.x, y = dir.y;
  const len = Math.hypot(x, y);
  if (len > 0.96) { x = x / len * 0.96; y = y / len * 0.96; }
  cfg.x = Number(x.toFixed(2));
  cfg.y = Number(y.toFixed(2));
  cfg.behind = dir.z < 0;
  const dome = studio3dScreen.querySelector('#s3dDome');
  const dot = dome && dome.querySelector(`[data-ldot="${s3dLhDrag}"]`);
  if (dot) { dot.style.left = (50 + cfg.x * 42) + '%'; dot.style.top = (50 - cfg.y * 42) + '%'; }
  s3dSyncLights();
}

function s3dUpdateLightHandles() {
  if (!s3d.open || !s3d.draft || !s3d.lights) return;
  const layer = s3dLhLayer();
  if (!layer) return;
  const show = s3d.topMode === 'model' && s3d.subTab === 'lights';
  layer.style.display = show ? '' : 'none';
  if (!show) return;
  const vp = layer.parentElement;
  const w = vp.clientWidth, h = vp.clientHeight;
  const cam = s3d.ortho ? s3d.orthoCam : s3d.perspCam;
  const L = s3d.draft.studioLights;
  const toScr = v => { const p = v.clone().project(cam); return { x: (p.x + 1) / 2 * w, y: (1 - p.y) / 2 * h, z: p.z }; };
  const c = toScr(s3d.modelGroup ? s3d.modelGroup.position : new THREE.Vector3());
  let lines = '';
  ['main', 'fill', 'back'].forEach(k => {
    const el = layer.querySelector(`[data-lh="${k}"]`);
    const p = toScr(s3d.lights[k].position.clone().normalize().multiplyScalar(S3D_LH_R * (L[k].dist ?? 1)));
    const vis = p.z < 1 && p.z > -1;
    el.style.display = vis ? '' : 'none';
    if (!vis) return;
    const cfg = L[k];
    el.style.left = p.x + 'px';
    el.style.top = p.y + 'px';
    el.classList.toggle('active', s3d.lightSel === k);
    el.classList.toggle('behind', !!cfg.behind);
    el.firstChild.innerHTML = cfg.behind ? S3D_LH_RING : S3D_LH_SUN;
    el.firstChild.style.opacity = Math.min(1, 0.45 + (cfg.intensity ?? 1) * 0.4);
    el.classList.toggle('stretch', s3dLhStretch === k);
    el.style.setProperty('--s', Math.min(1.5, Math.max(0.6, Math.pow(1 / (cfg.dist ?? 1), 0.6))).toFixed(2));
    el.lastChild.textContent = S3D_LH_NAMES[k] + (cfg.behind ? ' \u00b7 Behind' : '') + (s3dLhStretch === k ? ' \u00b7 ' + (cfg.dist ?? 1).toFixed(2) + 'x' : '');
    lines += `<line class="${s3dLhStretch === k ? 'st' : ''}" x1="${p.x.toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${c.x.toFixed(1)}" y2="${c.y.toFixed(1)}"/>`;
  });
  const sv = layer.querySelector('#s3dLhLines');
  sv.setAttribute('width', w); sv.setAttribute('height', h);
  sv.innerHTML = lines;
}
