/* 47. SMOOTH SLOW-MO (Blend). Per video layer with layer.smoothSlow = true.
   Keeps the previous video frame in a render target and cross-fades
   previous -> current while the next source frame has not arrived yet. */
(function () {
  const ST = new Map();
  let blit = null;

  function getBlit() {
    if (blit) return blit;
    const mat = new THREE.ShaderMaterial({
      uniforms: { t: { value: null } },
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: 'uniform sampler2D t;varying vec2 vUv;void main(){gl_FragColor=texture2D(t,vUv);}',
      depthTest: false, depthWrite: false
    });
    const scn = new THREE.Scene();
    scn.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
    blit = { mat, scn, cam: new THREE.Camera() };
    return blit;
  }

  function findMat(layer) {
    const g = objectMap.get(layer.id);
    let m = null;
    if (g) g.traverse(c => { if (!m && c.material && c.material.uniforms && c.material.uniforms.uSmoothOn) m = c.material; });
    return m;
  }

  function ensureRT(st, el) {
    const vw = el.videoWidth || 640, vh = el.videoHeight || 360;
    const sc = Math.min(1, 1280 / Math.max(vw, vh));
    const w = Math.max(2, Math.round(vw * sc)), h = Math.max(2, Math.round(vh * sc));
    if (st.rt && st.rt.width === w && st.rt.height === h) return;
    if (st.rt) st.rt.dispose();
    st.rt = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, depthBuffer: false });
    st.have = false;
  }

  function onFrame(st, layer) {
    const now = performance.now();
    if (st.arr) {
      const d = now - st.arr;
      if (d > 12 && d < 1500) st.ivl = st.ivl ? st.ivl * 0.6 + d * 0.4 : d;
    }
    st.arr = now;
    const mat = findMat(layer);
    const cur = mat && mat.uniforms.uMap.value;
    if (!cur || !st.rt) return;
    const b = getBlit();
    b.mat.uniforms.t.value = cur;
    const prevRT = renderer.getRenderTarget();
    renderer.setRenderTarget(st.rt);
    renderer.render(b.scn, b.cam);
    renderer.setRenderTarget(prevRT);
    st.have = true;
  }

  function hook(st, el, layer) {
    if (st.hookedEl === el) return;
    st.hookedEl = el;
    if (!el.requestVideoFrameCallback) return;
    const cb = () => {
      if (st.hookedEl !== el) return;
      if (layer.smoothSlow && !el.paused) onFrame(st, ((app.project && app.project.layers.find(l => l.id === layer.id)) || layer));
      el.requestVideoFrameCallback(cb);
    };
    el.requestVideoFrameCallback(cb);
  }

  function tick() {
    requestAnimationFrame(tick);
    if (!app.project) { ST.forEach(st => { if (st.rt) st.rt.dispose(); }); ST.clear(); return; }
    if (typeof objectMap === 'undefined' || window._kfPanelDrag) return;
    const live = new Set();
    app.project.layers.forEach(layer => {
      if (layer.type !== 'video') return;
      if (layer.smoothMotion) return;
      const mat0 = layer.smoothSlow ? null : findMat(layer);
      if (!layer.smoothSlow) { if (mat0) mat0.uniforms.uSmoothOn.value = 0; return; }
      const entry = runtimeMedia.get(layer.id);
      const el = entry && entry.el;
      const mat = findMat(layer);
      if (!el || !mat) return;
      live.add(layer.id);
      let st = ST.get(layer.id);
      if (!st) { st = { rt: null, have: false, arr: 0, ivl: 0 }; ST.set(layer.id, st); }
      ensureRT(st, el);
      hook(st, el, layer);
      const slow = (layer.twixRemapMode === 'frame') || (layer.speed || 1) < 0.98;
      const on = slow && app.playing && !el.paused && st.have && st.ivl > 0;
      if (!on) { mat.uniforms.uSmoothOn.value = 0; return; }
      const t = Math.min(1, Math.max(0, (performance.now() - st.arr) / st.ivl));
      mat.uniforms.uMap2.value = st.rt.texture;
      mat.uniforms.uBlend.value = t;
      mat.uniforms.uSmoothOn.value = 1;
    });
    ST.forEach((st, id) => { if (!live.has(id)) { if (st.rt) st.rt.dispose(); ST.delete(id); } });
  }
  requestAnimationFrame(tick);
})();

/* 47b. SCRUB SETTLE: when scrubbing stops and the low-res cache frame is still shown,
   re-seek the real video and swap to the sharp live frame. */
(function () {
  const T = new Map();
  setInterval(() => {
    if (!app.project || app.playing || typeof kfShowLive !== 'function') return;
    app.project.layers.forEach(l => {
      if (l.type !== 'video') return;
      const e = runtimeMedia.get(l.id);
      if (!e || !e.el) return;
      const el = e.el;
      if (!e.showingCache || el.seeking || el.readyState < 1 || e.pendingTgt === undefined) { T.delete(l.id); return; }
      const tgt = e.pendingTgt;
      const s = T.get(l.id);
      if (!s || s.t !== tgt) { T.set(l.id, { t: tgt, at: performance.now(), n: 0 }); return; }
      if (performance.now() - s.at < 300) return;
      if (Math.abs(el.currentTime - tgt) > 0.03 && s.n < 4) {
        s.n++; s.at = performance.now() - 200;
        try { el.currentTime = tgt; } catch {}
      } else if (el.readyState >= 2) {
        kfShowLive(e, el);
      }
    });
  }, 150);
})();
