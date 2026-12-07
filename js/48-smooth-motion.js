/* 48. SMOOTH MOTION (Twixtor-style frame interpolation). Per video layer with layer.smoothMotion = true.
   Every NEW video frame: block-match motion previous -> current (coarse 1/8 res, then fine 1/4 res),
   keep both frames + the flow in render targets. The layer shader (js/03, uSmoothOn == 2) warps both
   frames toward the in-between time and blends them, falling back to a plain cross-fade where the two
   warped frames disagree (occlusions). Same trigger as Blend (speed < 0.95, playing). */
(function () {
  const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const FS_COPY = 'uniform sampler2D t;varying vec2 vUv;void main(){gl_FragColor=texture2D(t,vUv);}';
  const FS_DOWN = [
    'uniform sampler2D t;uniform vec2 uTx;uniform float uEdgeEnh;varying vec2 vUv;',
    'void main(){',
    '  vec3 w=vec3(.299,.587,.114);float s=0.;',
    '  for(int j=-1;j<=1;j++){for(int i=-1;i<=1;i++){',
    '    s+=dot(texture2D(t,vUv+vec2(float(i),float(j))*.34*uTx).rgb,w);',
    '  }}',
    '  s/=9.;',
    '  if(uEdgeEnh>.5){float c=dot(texture2D(t,vUv).rgb,w);s=clamp(s+(c-s)*1.8,0.,1.);s=clamp((s-.5)*1.45+.5,0.,1.);}',
    '  gl_FragColor=vec4(s,s,s,1.);',
    '}'
  ].join('\n');
  const FS_COARSE = [
    '#define KR 5',
    'uniform sampler2D tP;uniform sampler2D tC;uniform vec2 uTx;uniform float uPen;varying vec2 vUv;',
    'float L(sampler2D t,vec2 uv){return texture2D(t,uv).r;}',
    'void main(){',
    '  float p0=L(tP,vUv+vec2(-1.,-1.)*uTx),p1=L(tP,vUv+vec2(0.,-1.)*uTx),p2=L(tP,vUv+vec2(1.,-1.)*uTx);',
    '  float p3=L(tP,vUv+vec2(-1.,0.)*uTx),p4=L(tP,vUv),p5=L(tP,vUv+vec2(1.,0.)*uTx);',
    '  float p6=L(tP,vUv+vec2(-1.,1.)*uTx),p7=L(tP,vUv+vec2(0.,1.)*uTx),p8=L(tP,vUv+vec2(1.,1.)*uTx);',
    '  float best=1e9;vec2 bd=vec2(0.);',
    '  for(int j=-KR;j<=KR;j++){for(int i=-KR;i<=KR;i++){',
    '    vec2 d=vec2(float(i),float(j));vec2 q=vUv+d*uTx;',
    '    float s=abs(p0-L(tC,q+vec2(-1.,-1.)*uTx))+abs(p1-L(tC,q+vec2(0.,-1.)*uTx))+abs(p2-L(tC,q+vec2(1.,-1.)*uTx))',
    '           +abs(p3-L(tC,q+vec2(-1.,0.)*uTx))+abs(p4-L(tC,q))+abs(p5-L(tC,q+vec2(1.,0.)*uTx))',
    '           +abs(p6-L(tC,q+vec2(-1.,1.)*uTx))+abs(p7-L(tC,q+vec2(0.,1.)*uTx))+abs(p8-L(tC,q+vec2(1.,1.)*uTx));',
    '    s+=uPen*dot(d,d);',
    '    if(s<best){best=s;bd=d;}',
    '  }}',
    '  gl_FragColor=vec4((bd+127.)/255.,0.,1.);',
    '}'
  ].join('\n');
  const FS_FINE = [
    '#define KF 3',
    'uniform sampler2D tP;uniform sampler2D tC;uniform sampler2D tF;uniform vec2 uTx;uniform float uPen;varying vec2 vUv;',
    'float L(sampler2D t,vec2 uv){return texture2D(t,uv).r;}',
    'void main(){',
    '  vec2 c0=(texture2D(tF,vUv).rg*255.-127.)*2.;',
    '  float p0=L(tP,vUv+vec2(-1.,-1.)*uTx),p1=L(tP,vUv+vec2(0.,-1.)*uTx),p2=L(tP,vUv+vec2(1.,-1.)*uTx);',
    '  float p3=L(tP,vUv+vec2(-1.,0.)*uTx),p4=L(tP,vUv),p5=L(tP,vUv+vec2(1.,0.)*uTx);',
    '  float p6=L(tP,vUv+vec2(-1.,1.)*uTx),p7=L(tP,vUv+vec2(0.,1.)*uTx),p8=L(tP,vUv+vec2(1.,1.)*uTx);',
    '  float best=1e9;vec2 bd=c0;',
    '  for(int j=-KF;j<=KF;j++){for(int i=-KF;i<=KF;i++){',
    '    vec2 d=c0+vec2(float(i),float(j))*.5;vec2 q=vUv+d*uTx;',
    '    float s=abs(p0-L(tC,q+vec2(-1.,-1.)*uTx))+abs(p1-L(tC,q+vec2(0.,-1.)*uTx))+abs(p2-L(tC,q+vec2(1.,-1.)*uTx))',
    '           +abs(p3-L(tC,q+vec2(-1.,0.)*uTx))+abs(p4-L(tC,q))+abs(p5-L(tC,q+vec2(1.,0.)*uTx))',
    '           +abs(p6-L(tC,q+vec2(-1.,1.)*uTx))+abs(p7-L(tC,q+vec2(0.,1.)*uTx))+abs(p8-L(tC,q+vec2(1.,1.)*uTx));',
    '    vec2 e=d-c0;s+=uPen*dot(e,e);',
    '    if(s<best){best=s;bd=d;}',
    '  }}',
    '  vec2 v=clamp(bd/24.+.5,0.,.9999);vec2 hi=floor(v*255.)/255.;vec2 lo=fract(v*255.);',
    '  gl_FragColor=vec4(hi.x,lo.x,hi.y,lo.y);',
    '}'
  ].join('\n');
  const CAM = new THREE.Camera();
  let passes = null;
  function mkPass(fs, uniforms) {
    const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false });
    const scn = new THREE.Scene();
    scn.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
    return { mat, scn };
  }
  function getPasses() {
    if (passes) return passes;
    const v2 = () => ({ value: new THREE.Vector2(1, 1) });
    passes = {
      copy: mkPass(FS_COPY, { t: { value: null } }),
      down: mkPass(FS_DOWN, { t: { value: null }, uTx: v2(), uEdgeEnh: { value: 0 } }),
      coarse: mkPass(FS_COARSE, { tP: { value: null }, tC: { value: null }, uTx: v2(), uPen: { value: 0.012 } }),
      fine: mkPass(FS_FINE, { tP: { value: null }, tC: { value: null }, tF: { value: null }, uTx: v2(), uPen: { value: 0.01 } })
    };
    return passes;
  }
  function run(p, rt) {
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(rt);
    renderer.render(p.scn, CAM);
    renderer.setRenderTarget(prev);
  }
  function mkRT(w, h, nearest) {
    const f = nearest ? THREE.NearestFilter : THREE.LinearFilter;
    return new THREE.WebGLRenderTarget(w, h, { minFilter: f, magFilter: f, format: THREE.RGBAFormat, depthBuffer: false, stencilBuffer: false });
  }
  function disposeRTs(st) {
    ['full', 'l1', 'l2'].forEach(k => { if (st[k]) st[k].forEach(r => r.dispose()); st[k] = null; });
    ['flow1', 'flow2'].forEach(k => { if (st[k]) st[k].dispose(); st[k] = null; });
    st.key = '';
  }
  const VEC_CFG = {
    sloppy: { d: 96, pc: 0.024, pf: 0.020 },
    medium: { d: 144, pc: 0.016, pf: 0.013 },
    high:   { d: 192, pc: 0.012, pf: 0.010 },
    best:   { d: 256, pc: 0.008, pf: 0.007 }
  };
  const DUP_THR = { strict: 0.008, normal: 0.018, sensitive: 0.035 };
  let dupCvs = null, dupCtx = null;
  function isDeadFrame(st, el, mode, now, mt) {
    const thr = DUP_THR[mode];
    if (!thr || !el.videoWidth) return false;
    if (!dupCvs) { dupCvs = document.createElement('canvas'); dupCvs.width = 32; dupCvs.height = 18; dupCtx = dupCvs.getContext('2d', { willReadFrequently: true }); }
    try {
      dupCtx.drawImage(el, 0, 0, 32, 18);
      const d = dupCtx.getImageData(0, 0, 32, 18).data;
      const cur = new Uint8Array(576);
      let diff = 0;
      for (let i = 0, p = 0; i < 576; i++, p += 4) {
        const g = (d[p] * 77 + d[p + 1] * 150 + d[p + 2] * 29) >> 8;
        cur[i] = g;
        if (st.prevSmall) diff += Math.abs(g - st.prevSmall[i]);
      }
      const same = st.prevSmall && st.have >= 1 && (diff / (576 * 255)) < thr && (now - st.arr) < 1200 && (mt === undefined || st.mt === undefined || Math.abs(mt - st.mt) < 0.25);
      if (same) return true;
      st.prevSmall = cur;
    } catch {}
    return false;
  }
  function ensure(st, vw, vh, vecQ) {
    const cfg = VEC_CFG[vecQ] || VEC_CFG.best;
    const key = vw + 'x' + vh + '@' + cfg.d;
    if (st.key === key && st.full) return;
    disposeRTs(st);
    const m = Math.max(vw, vh);
    const fs = Math.min(1, 1280 / m);
    const fw = Math.max(2, Math.round(vw * fs)), fh = Math.max(2, Math.round(vh * fs));
    const w1 = Math.max(8, Math.round(vw * cfg.d / m)), h1 = Math.max(8, Math.round(vh * cfg.d / m));
    const w2 = Math.max(4, Math.round(w1 / 2)), h2 = Math.max(4, Math.round(h1 / 2));
    st.full = [mkRT(fw, fh), mkRT(fw, fh)];
    st.l1 = [mkRT(w1, h1), mkRT(w1, h1)];
    st.l2 = [mkRT(w2, h2), mkRT(w2, h2)];
    st.flow2 = mkRT(w2, h2, true);
    st.flow1 = mkRT(w1, h1, true);
    st.w1 = w1; st.h1 = h1; st.w2 = w2; st.h2 = h2;
    st.key = key; st.have = 0; st.ci = 0;
  }
  function push(st, srcTex, vw, vh, mediaTime, opts) {
    const o = opts || {};
    const cfg = VEC_CFG[o.vecQ] || VEC_CFG.best;
    ensure(st, vw, vh, o.vecQ);
    if (st.have && mediaTime !== undefined && st.mt !== undefined && (mediaTime < st.mt - 0.002 || mediaTime - st.mt > 0.35)) st.have = 0;
    st.mt = mediaTime;
    const P = getPasses();
    const pi = st.ci, ci = st.have ? 1 - st.ci : 0;
    P.copy.mat.uniforms.t.value = srcTex;
    run(P.copy, st.full[ci]);
    P.down.mat.uniforms.t.value = st.full[ci].texture;
    P.down.mat.uniforms.uTx.value.set(1 / st.w1, 1 / st.h1);
    P.down.mat.uniforms.uEdgeEnh.value = o.edgeEnh ? 1.0 : 0.0;
    run(P.down, st.l1[ci]);
    P.down.mat.uniforms.t.value = st.l1[ci].texture;
    P.down.mat.uniforms.uTx.value.set(1 / st.w2, 1 / st.h2);
    P.down.mat.uniforms.uEdgeEnh.value = 0.0;
    run(P.down, st.l2[ci]);
    if (st.have) {
      const cu = P.coarse.mat.uniforms;
      cu.tP.value = st.l2[pi].texture; cu.tC.value = st.l2[ci].texture; cu.uTx.value.set(1 / st.w2, 1 / st.h2); cu.uPen.value = cfg.pc;
      run(P.coarse, st.flow2);
      const fu = P.fine.mat.uniforms;
      fu.tP.value = st.l1[pi].texture; fu.tC.value = st.l1[ci].texture; fu.tF.value = st.flow2.texture; fu.uTx.value.set(1 / st.w1, 1 / st.h1); fu.uPen.value = cfg.pf;
      run(P.fine, st.flow1);
    }
    st.ci = ci;
    st.have = Math.min(2, st.have + 1);
  }
  window.kfSM = { newState: () => ({ key: '', have: 0, ci: 0, arr: 0, ivl: 0 }), push };

  const ST = new Map();
  function findMat(layer) {
    const g = objectMap.get(layer.id);
    let m = null;
    if (g) g.traverse(c => { if (!m && c.material && c.material.uniforms && c.material.uniforms.uSmoothOn) m = c.material; });
    return m;
  }
  function onFrame(st, el, meta, L) {
    const now = performance.now();
    const mt = meta && meta.mediaTime;
    if (L && L.twixDeadFrames && L.twixDeadFrames !== 'off' && isDeadFrame(st, el, L.twixDeadFrames, now, mt)) return;
    if (st.arr) {
      const d = now - st.arr;
      if (d > 12 && d < 1500) st.ivl = st.ivl ? st.ivl * 0.6 + d * 0.4 : d;
    }
    st.arr = now;
    if (!st.tex) {
      st.tex = new THREE.VideoTexture(el);
      st.tex.minFilter = st.tex.magFilter = THREE.LinearFilter;
      st.tex.generateMipmaps = false;
    }
    st.tex.needsUpdate = true;
    renderer.initTexture(st.tex);
    push(st, st.tex, el.videoWidth || 640, el.videoHeight || 360, mt, {
      vecQ: (L && L.twixMotionVec) || 'best',
      edgeEnh: !L || (L.twixImagePrep || 'contrast') === 'contrast'
    });
  }
  function hook(st, el, layer) {
    if (st.hookedEl === el) return;
    st.hookedEl = el;
    if (!el.requestVideoFrameCallback) return;
    const cb = (now, meta) => {
      if (st.hookedEl !== el) return;
      const L = (app.project && app.project.layers.find(l => l.id === layer.id)) || layer;
      if (L.smoothMotion && !el.paused && (L.twixRemapMode === 'frame' || (L.speed || 1) < 0.98)) onFrame(st, el, meta, L);
      el.requestVideoFrameCallback(cb);
    };
    el.requestVideoFrameCallback(cb);
  }
  function tick() {
    requestAnimationFrame(tick);
    if (!app.project) { ST.forEach(st => { disposeRTs(st); if (st.tex) st.tex.dispose(); }); ST.clear(); return; }
    if (typeof objectMap === 'undefined') return;
    const live = new Set();
    app.project.layers.forEach(layer => {
      if (layer.type !== 'video') return;
      if (!layer.smoothMotion) {
        const m0 = findMat(layer);
        if (m0 && m0.uniforms.uSmoothOn.value === 2) m0.uniforms.uSmoothOn.value = 0;
        return;
      }
      const entry = runtimeMedia.get(layer.id);
      const el = entry && entry.el;
      const mat = findMat(layer);
      if (!el || !mat) return;
      live.add(layer.id);
      let st = ST.get(layer.id);
      if (!st) { st = window.kfSM.newState(); ST.set(layer.id, st); }
      hook(st, el, layer);
      const slow = (layer.twixRemapMode === 'frame') || (layer.speed || 1) < 0.98;
      const on = slow && app.playing && !el.paused && st.have >= 2 && st.ivl > 0;
      if (!on) { mat.uniforms.uSmoothOn.value = 0; return; }
      const u = mat.uniforms;
      u.uMap2.value = st.full[1 - st.ci].texture;
      u.uMap3.value = st.full[st.ci].texture;
      u.uFlow.value = st.flow1.texture;
      u.uFlowSize.value.set(st.w1, st.h1);
      u.uFlowStr.value = layer.twixFlowStr ?? 1.0;
      u.uEdgeSafe.value = 0.06 + (1 - (layer.twixEdgeSafe ?? 0.5)) * 0.34;
      u.uWarpMode.value = layer.twixWarp === 'smart' ? 1 : (layer.twixWarp === 'forward' ? 2 : 0);
      u.uMotionBlur.value = layer.twixMotionBlur ?? 0.0;
      u.uBlend.value = Math.min(1, Math.max(0, (performance.now() - st.arr) / st.ivl));
      u.uSmoothOn.value = 2;
    });
    ST.forEach((st, id) => {
      if (live.has(id)) return;
      disposeRTs(st);
      if (st.tex) st.tex.dispose();
      ST.delete(id);
    });
  }
  requestAnimationFrame(tick);
})();
