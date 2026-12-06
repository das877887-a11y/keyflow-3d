/* Luma Hologram Camera: editor-only wireframe rig of the render camera, shown in Custom View.
   Hidden for every render that uses mainCamera, so it never reaches export or pre-render. Colors come from CSS vars. */
(function () {
  if (typeof THREE === 'undefined' || typeof scene === 'undefined' || typeof renderer === 'undefined' || typeof mainCamera === 'undefined' || typeof orbitCamera === 'undefined' || typeof window.syncHierarchyAndTransforms !== 'function') return;
  const KEY = 'kf.hologram', D = 3; /* D = frame distance in front of the camera */
  let on = true; try { on = localStorage.getItem(KEY) !== '0'; } catch (e) {}
  let vis = 0, want = false, fit = 0, fitT = 0, hw = 1, hh = 1, thw = 1, thh = 1, raf = 0, tKey = '', cKey = '';
  const probe = document.createElement('i');
  probe.style.cssText = 'position:fixed;left:-9px;top:-9px;width:1px;height:1px;visibility:hidden;pointer-events:none';
  document.body.appendChild(probe);
  const rd = v => { probe.style.color = ''; probe.style.color = 'var(' + v + ')'; const m = (getComputedStyle(probe).color.match(/[\d.]+/g) || []).map(Number); return { r: (m[0] || 0) / 255, g: (m[1] || 0) / 255, b: (m[2] || 0) / 255, a: m.length > 3 ? m[3] : 1 }; };
  const rgba = (c, a) => 'rgba(' + Math.round(c.r * 255) + ',' + Math.round(c.g * 255) + ',' + Math.round(c.b * 255) + ',' + a + ')';
  let G = rd('--green'), L = rd('--glow');

  const lm = o => new THREE.LineBasicMaterial(Object.assign({ transparent: true, depthTest: false, depthWrite: false }, o));
  const mLine = lm(), mGlow = lm({ blending: THREE.AdditiveBlending }), mEdge = lm();
  const mFill = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  const tc = document.createElement('canvas'), tex = new THREE.CanvasTexture(tc);
  const mText = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  const mBody = new THREE.MeshBasicMaterial({ transparent: true }), mLens = new THREE.MeshBasicMaterial({ transparent: true }), mRing = new THREE.MeshBasicMaterial({ transparent: true });
  const hc = document.createElement('canvas'); hc.width = hc.height = 64;
  const hTex = new THREE.CanvasTexture(hc);
  const mHalo = new THREE.SpriteMaterial({ map: hTex, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending });

  const holo = new THREE.Group(); holo.name = 'kfHologram'; holo.visible = false; holo.userData.noExport = true;
  const geo = new THREE.BufferGeometry(); const pos = new Float32Array(11 * 2 * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const lines = new THREE.LineSegments(geo, mLine), glow = new THREE.LineSegments(geo, mGlow);
  lines.renderOrder = 12; glow.renderOrder = 11; glow.scale.setScalar(1.012);
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mFill), txt = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mText);
  fill.renderOrder = 8; txt.renderOrder = 9; fill.position.z = -D; txt.position.z = -D + 0.003; txt.visible = false;
  const rig = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.42, 0.5), mBody); body.position.z = 0.25;
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(body.geometry), mEdge); edges.position.copy(body.position); edges.renderOrder = 13;
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.155, 0.34, 24), mLens); lens.rotation.x = Math.PI / 2; lens.position.z = -0.17;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.022, 8, 28), mRing); ring.position.z = -0.34;
  const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.07, 20), mLens); reel.rotation.z = Math.PI / 2; reel.position.set(0, 0.3, 0.1);
  const finder = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.2), mBody); finder.position.set(0, 0.26, 0.3);
  const halo = new THREE.Sprite(mHalo); halo.scale.set(0.45, 0.45, 1); halo.position.z = 0.1; halo.renderOrder = 7;
  rig.add(body, edges, lens, ring, reel, finder, halo); rig.scale.setScalar(1.3);
  holo.add(fill, txt, glow, lines, rig); scene.add(holo);

  function colors() {
    G = rd('--green'); L = rd('--glow'); const E = rd('--bg-elev');
    const k = [G.r, G.g, G.b, L.r, L.g, L.b, L.a, E.r, E.g, E.b].join();
    if (k === cKey) return; cKey = k; tKey = '';
    mLine.color.setRGB(G.r, G.g, G.b); mEdge.color.setRGB(G.r, G.g, G.b); mFill.color.setRGB(G.r, G.g, G.b);
    mGlow.color.setRGB(L.r, L.g, L.b); mBody.color.setRGB(G.r * 0.5, G.g * 0.5, G.b * 0.5);
    mLens.color.setRGB(G.r * 0.75, G.g * 0.75, G.b * 0.75); mRing.color.setRGB(G.r, G.g, G.b);
    const x = hc.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, rgba(L, Math.min(1, L.a))); gr.addColorStop(1, rgba(L, 0));
    x.clearRect(0, 0, 64, 64); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); hTex.needsUpdate = true;
  }

  function setLines() {
    const c = [[-hw, hh], [hw, hh], [hw, -hh], [-hw, -hh]], t = hh * 0.16, p = [];
    c.forEach(q => p.push([0, 0, 0], [q[0], q[1], -D])); /* 4 lines from the camera to the frame corners */
    for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; p.push([a[0], a[1], -D], [b[0], b[1], -D]); }
    const u = [[-t * 1.1, hh + t * 0.2], [t * 1.1, hh + t * 0.2], [0, hh + t * 1.4]]; /* little "up" triangle on the top edge */
    for (let i = 0; i < 3; i++) p.push([u[i][0], u[i][1], -D], [u[(i + 1) % 3][0], u[(i + 1) % 3][1], -D]);
    p.forEach((v, i) => { pos[i * 3] = v[0]; pos[i * 3 + 1] = v[1]; pos[i * 3 + 2] = v[2]; });
    geo.attributes.position.needsUpdate = true; geo.computeBoundingSphere();
    fill.scale.set(hw * 2, hh * 2, 1); txt.scale.set(hw * 2, hh * 2, 1);
  }

  const bx = new THREE.Box3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion();
  function textLayer() {
    const Ls = app.project.layers, s = Ls.find(l => l.id === app.selectedId);
    return (s && s.type === 'text') ? s : (Ls.find(l => l.type === 'text' && l.visible !== false) || null);
  }
  function drawText(aspect) { /* the layer's text, placed on the frame the way the camera sees it */
    const lay = textLayer(), obj = lay && objectMap.get(lay.id);
    txt.visible = false; if (!obj || !lay.text) return;
    bx.setFromObject(obj); if (bx.isEmpty()) return;
    bx.getCenter(v1); bx.getSize(v2); mainCamera.updateWorldMatrix(true, false);
    const cc = mainCamera.worldToLocal(v1.clone()), depth = -cc.z; if (depth < 0.1) return;
    const fh = 2 * depth * Math.tan(mainCamera.fov * Math.PI / 360), fw = fh * aspect;
    const nx = cc.x / fw, ny = cc.y / fh, fr = v2.x / fw, W = 1024, H = Math.max(64, Math.round(W / aspect));
    const key = [lay.text, Math.round(fr * 400), Math.round(nx * 300), Math.round(ny * 300), W, H, cKey].join('|');
    if (key !== tKey) {
      tKey = key; tc.width = W; tc.height = H;
      const x = tc.getContext('2d'), fam = lay.font || 'sans-serif', ls = String(lay.text).split('\n');
      x.clearRect(0, 0, W, H); x.textAlign = 'center'; x.textBaseline = 'middle';
      try { x.font = '700 100px ' + fam; } catch (e) { x.font = '700 100px sans-serif'; }
      const wm = Math.max(1, ...ls.map(s => x.measureText(s).width)), fs = Math.max(8, Math.min(H * 0.9, 100 * (fr * W) / wm));
      x.font = x.font.replace(/\d+(\.\d+)?px/, fs + 'px'); x.fillStyle = rgba(G, 1); x.shadowColor = rgba(L, L.a); x.shadowBlur = 16;
      ls.forEach((s, i) => x.fillText(s, (0.5 + nx) * W, (0.5 - ny) * H + (i - (ls.length - 1) / 2) * fs * 1.15));
      tex.needsUpdate = true;
    }
    txt.visible = true;
  }

  const fq = new THREE.Vector3(), FX = 0.4, FY0 = -0.3, FY1 = 0.55, FZ0 = -0.45, FZ1 = 0.65;
  function fitCam(calc) { /* Custom View camera only: pulls back along its own axis so rig + frame stay in view. mainCamera untouched */
    const o = app.freeOrbit, place = d => { orbitCamera.position.set(Math.sin(o.yaw) * Math.cos(o.pitch) * d, Math.sin(o.pitch) * d, Math.cos(o.yaw) * Math.cos(o.pitch) * d); orbitCamera.lookAt(0, 0, 0); orbitCamera.updateMatrixWorld(true); };
    if (calc) {
      fitT = 0;
      if (want) {
        place(o.dist); holo.updateMatrixWorld(true);
        const tv = Math.tan(orbitCamera.fov * Math.PI / 360) * 0.86, th = tv * orbitCamera.aspect, pts = [[0, thh * 1.25, -D]]; let t = 0;
        [-1, 1].forEach(a => [-1, 1].forEach(b => { pts.push([a * thw, b * thh, -D]); [FZ0, FZ1].forEach(z => pts.push([a * FX, b > 0 ? FY1 : FY0, z])); }));
        pts.forEach(q => { fq.set(q[0], q[1], q[2]); holo.localToWorld(fq); orbitCamera.worldToLocal(fq); t = Math.max(t, Math.max(Math.abs(fq.x) / th, Math.abs(fq.y) / tv, 0.6) + fq.z); });
        fitT = Math.min(Math.max(t, 0), 40);
        if (!holo.visible) fit = fitT; /* first show: no jump */
      }
    } else { fit += (fitT - fit) * 0.2; if (Math.abs(fitT - fit) < 0.002) fit = fitT; }
    if (fit > 0) place(o.dist + fit);
  }
  function apply() {
    holo.visible = vis > 0.005; window._kfDirty = true; if (!holo.visible) return;
    holo.scale.setScalar(0.9 + 0.1 * vis);
    mLine.opacity = vis; mEdge.opacity = vis; mGlow.opacity = 0.45 * vis * Math.min(1, L.a + 0.3); mFill.opacity = 0.1 * vis; mText.opacity = 0.9 * vis;
    mBody.opacity = vis; mLens.opacity = vis; mRing.opacity = vis; mHalo.opacity = 0.3 * vis;
    setLines();
  }
  function step() {
    raf = 0;
    if (window._kfPanelDrag) { raf = requestAnimationFrame(step); return; }
    vis += ((want ? 1 : 0) - vis) * 0.2; if (Math.abs((want ? 1 : 0) - vis) < 0.01) vis = want ? 1 : 0;
    hw += (thw - hw) * 0.25; hh += (thh - hh) * 0.25; if (Math.abs(thw - hw) < 0.001 && Math.abs(thh - hh) < 0.001) { hw = thw; hh = thh; }
    apply(); fitCam(false);
    if (vis !== (want ? 1 : 0) || hw !== thw || hh !== thh || fit !== fitT) raf = requestAnimationFrame(step);
  }
  function update() {
    if (window._kfPanelDrag) return;
    want = !!(on && app.free3DMode && typeof cvMode === 'function' && cvMode() === 'custom' && app.project && editorScreen.classList.contains('active'));
    if (!app.free3DMode || !app.project) { vis = 0; fit = fitT = 0; holo.visible = false; return; } /* Camera view / export: gone at once, no fade */
    if (!want && vis === 0 && fit === 0) return;
    colors();
    const asp = (app.project.ratioW || 16) / (app.project.ratioH || 9);
    thh = D * Math.tan(mainCamera.fov * Math.PI / 360); thw = thh * asp; if (!holo.visible) { hw = thw; hh = thh; }
    mainCamera.updateWorldMatrix(true, false); mainCamera.getWorldPosition(holo.position); mainCamera.getWorldQuaternion(q1); holo.quaternion.copy(q1);
    drawText(asp); apply(); fitCam(true);
    if (holo.visible && typeof camGizmo !== 'undefined') camGizmo.visible = false; /* old blue gizmo would double up */
    if (!raf) raf = requestAnimationFrame(step);
  }

  const _sync = window.syncHierarchyAndTransforms;
  window.syncHierarchyAndTransforms = function () { const r = _sync.apply(this, arguments); try { update(); } catch (e) {} return r; };
  const _render = renderer.render.bind(renderer); /* the render camera never sees its own rig */
  renderer.render = function (s, c) {
    if (c === mainCamera && holo.visible) { holo.visible = false; try { return _render(s, c); } finally { holo.visible = true; } }
    return _render(s, c);
  };

  function row() {
    const d = document.createElement('div'); d.className = 'holo-row';
    d.innerHTML = '<span>Hologram</span><button type="button" class="mini-switch holo-sw' + (on ? ' on' : '') + '" aria-label="Hologram camera"></button>';
    d.querySelector('button').addEventListener('click', () => {
      on = !on; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) {}
      document.querySelectorAll('.holo-sw').forEach(b => b.classList.toggle('on', on)); update();
    });
    return d;
  }
  const cb = document.querySelector('#cvPanel .cv-body'), pb = document.querySelector('#cvPanel .p3d-body');
  if (cb) cb.appendChild(row());
  if (pb) pb.insertBefore(row(), document.getElementById('p3dReset'));
})();
