import os, shutil, subprocess, sys

BACKUP = ".bak_twixtor"
FILES = [
    "js/03-custom-glsl-media-shader-mas.js",
    "js/04-three-js-scene-engine.js",
    "js/06-keyframe-engine.js",
    "js/13-inspector-drawer.js",
    "js/19-graph-editor.js",
    "js/47-smooth-slowmo.js",
    "js/48-smooth-motion.js",
]

def patch_file(path, replacements):
    with open(path, "r", encoding="utf-8") as f:
        src = f.read()
    for idx, (old, new) in enumerate(replacements):
        if old not in src:
            raise RuntimeError(f"Anchor #{idx+1} not found in {path}")
        if src.count(old) > 1:
            raise RuntimeError(f"Anchor #{idx+1} matched multiple times in {path}")
        src = src.replace(old, new, 1)
    with open(path, "w", encoding="utf-8") as f:
        f.write(src)
    print(f"OK: {path}")

os.makedirs(BACKUP, exist_ok=True)
for f in FILES:
    if not os.path.exists(f):
        sys.exit(f"Missing file: {f} (run inside keyflow-3d-main)")
    dst = os.path.join(BACKUP, os.path.basename(f))
    if not os.path.exists(dst):
        shutil.copy2(f, dst)

# 1. js/03-custom-glsl-media-shader-mas.js
patch_file("js/03-custom-glsl-media-shader-mas.js", [
    (
        "      uniform sampler2D uMap3;\n"
        "      uniform sampler2D uFlow;\n"
        "      uniform vec2 uFlowSize;",
        "      uniform sampler2D uMap3;\n"
        "      uniform sampler2D uFlow;\n"
        "      uniform vec2 uFlowSize;\n"
        "      uniform float uFlowStr;\n"
        "      uniform float uEdgeSafe;\n"
        "      uniform int uWarpMode;\n"
        "      uniform float uMotionBlur;"
    ),
    (
        "          if (uSmoothOn == 2) {\n"
        "            vec2 F = kfFlow(uv);\n"
        "            vec4 wa = texture2D(uMap2, uv - F * uBlend);\n"
        "            vec4 wb = texture2D(uMap3, uv + F * (1.0 - uBlend));\n"
        "            vec4 pl = mix(texture2D(uMap2, uv), texture2D(uMap3, uv), uBlend);\n"
        "            vec3 df = abs(wa.rgb - wb.rgb);\n"
        "            float er = max(df.r, max(df.g, df.b));\n"
        "            c = mix(pl, mix(wa, wb, uBlend), 1.0 - smoothstep(0.12, 0.32, er));\n"
        "          }",
        "          if (uSmoothOn == 2) {\n"
        "            vec2 F = kfFlow(uv) * uFlowStr;\n"
        "            vec2 uva = clamp(uv - F * uBlend, 0.0, 1.0);\n"
        "            vec2 uvb = clamp(uv + F * (1.0 - uBlend), 0.0, 1.0);\n"
        "            vec4 wa = texture2D(uMap2, uva);\n"
        "            vec4 wb = texture2D(uMap3, uvb);\n"
        "            vec4 pl = mix(texture2D(uMap2, uv), texture2D(uMap3, uv), uBlend);\n"
        "            vec3 df = abs(wa.rgb - wb.rgb);\n"
        "            float er = max(df.r, max(df.g, df.b));\n"
        "            float lo = max(0.02, uEdgeSafe * 0.55);\n"
        "            float hi = max(lo + 0.05, uEdgeSafe * 1.45);\n"
        "            float conf = 1.0 - smoothstep(lo, hi, er);\n"
        "            vec4 wrp = (uWarpMode == 2) ? wa : mix(wa, wb, uBlend);\n"
        "            if (uWarpMode == 1) conf *= conf;\n"
        "            c = mix(pl, wrp, conf);\n"
        "            if (uMotionBlur > 0.005) {\n"
        "              vec2 mb = F * uMotionBlur * 0.55;\n"
        "              vec4 acc = c * 0.34;\n"
        "              acc += mix(texture2D(uMap2, clamp(uva + mb * 0.5, 0.0, 1.0)), texture2D(uMap3, clamp(uvb + mb * 0.5, 0.0, 1.0)), uBlend) * 0.22;\n"
        "              acc += mix(texture2D(uMap2, clamp(uva - mb * 0.5, 0.0, 1.0)), texture2D(uMap3, clamp(uvb - mb * 0.5, 0.0, 1.0)), uBlend) * 0.22;\n"
        "              acc += mix(texture2D(uMap2, clamp(uva + mb, 0.0, 1.0)), texture2D(uMap3, clamp(uvb + mb, 0.0, 1.0)), uBlend) * 0.11;\n"
        "              acc += mix(texture2D(uMap2, clamp(uva - mb, 0.0, 1.0)), texture2D(uMap3, clamp(uvb - mb, 0.0, 1.0)), uBlend) * 0.11;\n"
        "              c = mix(c, acc, conf);\n"
        "            }\n"
        "          }"
    ),
    (
        "          uMap3: { value: null }, uFlow: { value: null }, uFlowSize: { value: new THREE.Vector2(1, 1) },",
        "          uMap3: { value: null }, uFlow: { value: null }, uFlowSize: { value: new THREE.Vector2(1, 1) },\n"
        "          uFlowStr: { value: 1.0 }, uEdgeSafe: { value: 0.22 }, uWarpMode: { value: 0 }, uMotionBlur: { value: 0.0 },"
    ),
])

# 2. js/06-keyframe-engine.js
patch_file("js/06-keyframe-engine.js", [
    (
        "const ANIM_PROPS = ['px', 'py', 'pz', 'rx', 'ry', 'rz', 'scale', 'opacity', 'blendStrength', 'camDist', 'fov', 'intensity', 'fogDensity', 'bloomStrength', 'flareIntensity'];",
        "const ANIM_PROPS = ['px', 'py', 'pz', 'rx', 'ry', 'rz', 'scale', 'opacity', 'blendStrength', 'camDist', 'fov', 'intensity', 'fogDensity', 'bloomStrength', 'flareIntensity', 'speed', 'timeRemap'];"
    ),
    (
        "      if (app.activeTool === 'move' && typeof mvFocusedKfMeta === 'function') {\n"
        "        return mvFocusedKfMeta().props;\n"
        "      }\n"
        "      return null;",
        "      if (app.activeTool === 'move' && typeof mvFocusedKfMeta === 'function') {\n"
        "        return mvFocusedKfMeta().props;\n"
        "      }\n"
        "      if (app.activeTool === 'speed') {\n"
        "        return layer.twixRemapMode === 'frame' ? ['timeRemap'] : ['speed'];\n"
        "      }\n"
        "      return null;"
    ),
    (
        "      if (layer.type === 'vector' && Array.isArray(layer.points)) { snap.points = JSON.parse(JSON.stringify(layer.points)); }\n"
        "      const idx = findKfIndex(layer, t, pList);\n"
        "      if (idx >= 0) {\n"
        "        const prev = layer.keyframes[idx];\n"
        "        if (pList) {\n"
        "          pList.forEach(p => { if (snap[p] !== undefined) prev[p] = snap[p]; });\n"
        "          if (Array.isArray(prev.keys)) pList.forEach(p => { if (!prev.keys.includes(p)) prev.keys.push(p); });\n"
        "        } else {\n"
        "          snap.time = prev.time;\n"
        "          if (prev.bezier) snap.bezier = prev.bezier.slice();\n"
        "          if (prev.interp) snap.interp = prev.interp;\n"
        "          layer.keyframes[idx] = snap;\n"
        "        }",
        "      if (layer.type === 'vector' && Array.isArray(layer.points)) { snap.points = JSON.parse(JSON.stringify(layer.points)); }\n"
        "      if (pList && pList.includes('speed')) snap.speed = layer.speed ?? 1;\n"
        "      if (pList && pList.includes('timeRemap')) snap.timeRemap = layer.timeRemap ?? 0;\n"
        "      const idx = findKfIndex(layer, t, pList);\n"
        "      if (idx >= 0) {\n"
        "        const prev = layer.keyframes[idx];\n"
        "        if (pList) {\n"
        "          pList.forEach(p => { if (snap[p] !== undefined) prev[p] = snap[p]; });\n"
        "          if (Array.isArray(prev.keys)) pList.forEach(p => { if (!prev.keys.includes(p)) prev.keys.push(p); });\n"
        "        } else {\n"
        "          snap.time = prev.time;\n"
        "          if (prev.bezier) snap.bezier = prev.bezier.slice();\n"
        "          if (prev.interp) snap.interp = prev.interp;\n"
        "          if (prev.speed !== undefined) snap.speed = prev.speed;\n"
        "          if (prev.timeRemap !== undefined) snap.timeRemap = prev.timeRemap;\n"
        "          layer.keyframes[idx] = snap;\n"
        "        }"
    ),
    (
        "    function evaluateAll() {",
        "    function evalScalarKfs(pkfs, time, fallback) {\n"
        "      if (!pkfs.length) return fallback;\n"
        "      if (time <= pkfs[0].time) return pkfs[0].v;\n"
        "      if (time >= pkfs[pkfs.length - 1].time) return pkfs[pkfs.length - 1].v;\n"
        "      for (let i = 0; i < pkfs.length - 1; i++) {\n"
        "        const a = pkfs[i], b = pkfs[i + 1];\n"
        "        if (time >= a.time && time <= b.time) {\n"
        "          const raw = (time - a.time) / Math.max(0.0001, b.time - a.time);\n"
        "          return a.v + (b.v - a.v) * evalSegmentEase(a.kf, raw);\n"
        "        }\n"
        "      }\n"
        "      return fallback;\n"
        "    }\n\n"
        "    // Integrates keyframed speed curves monotonically so speed ramps never jump backwards\n"
        "    function evalVideoSourceTime(layer, time) {\n"
        "      const start = layer.start || 0, off = layer.mediaOffset || 0;\n"
        "      const kfs = layer.keyframes || [];\n"
        "      if (layer.twixRemapMode === 'frame') {\n"
        "        const rkfs = kfs.filter(k => (!Array.isArray(k.keys) || k.keys.includes('timeRemap')) && k.timeRemap !== undefined)\n"
        "          .sort((a, b) => a.time - b.time).map(k => ({ time: k.time, v: k.timeRemap, kf: k }));\n"
        "        if (rkfs.length) return Math.max(0, evalScalarKfs(rkfs, time, 0) + off);\n"
        "        return Math.max(0, (layer.timeRemap ?? Math.max(0, time - start)) + off);\n"
        "      }\n"
        "      const skfs = kfs.filter(k => (!Array.isArray(k.keys) || k.keys.includes('speed')) && k.speed !== undefined)\n"
        "        .sort((a, b) => a.time - b.time).map(k => ({ time: k.time, v: Math.max(0.01, k.speed), kf: k }));\n"
        "      if (!skfs.length) return Math.max(0, (time - start) * (layer.speed || 1) + off);\n"
        "      if (time <= start) return Math.max(0, off);\n"
        "      const span = time - start;\n"
        "      const steps = Math.min(180, Math.max(12, Math.ceil(span * 30)));\n"
        "      const dt = span / steps;\n"
        "      let acc = 0, prevV = evalScalarKfs(skfs, start, layer.speed || 1);\n"
        "      for (let i = 1; i <= steps; i++) {\n"
        "        const curV = evalScalarKfs(skfs, start + i * dt, layer.speed || 1);\n"
        "        acc += (prevV + curV) * 0.5 * dt;\n"
        "        prevV = curV;\n"
        "      }\n"
        "      return Math.max(0, acc + off);\n"
        "    }\n\n"
        "    function evalVideoInstantRate(layer, time) {\n"
        "      if (layer.twixRemapMode === 'frame') {\n"
        "        const eps = 1 / 60;\n"
        "        const t0 = evalVideoSourceTime(layer, Math.max(layer.start || 0, time - eps));\n"
        "        const t1 = evalVideoSourceTime(layer, time + eps);\n"
        "        return Math.max(0, (t1 - t0) / (2 * eps));\n"
        "      }\n"
        "      return Math.max(0.01, layer.speed || 1);\n"
        "    }\n\n"
        "    function evaluateAll() {"
    ),
])

# 3. js/04-three-js-scene-engine.js
patch_file("js/04-three-js-scene-engine.js", [
    (
        "          const localT = Math.max(0, (app.time - start) * (layer.speed || 1) + (layer.mediaOffset || 0));\n"
        "          el.muted = false;\n"
        "          el.volume = (layer.muted || app.kfMute) ? 0 : clamp(layer.volume ?? 1, 0, 1);\n"
        "          el.playbackRate = clamp(layer.speed || 1, 0.1, 3);",
        "          const localT = typeof evalVideoSourceTime === 'function' ? evalVideoSourceTime(layer, app.time) : Math.max(0, (app.time - start) * (layer.speed || 1) + (layer.mediaOffset || 0));\n"
        "          const instR = typeof evalVideoInstantRate === 'function' ? evalVideoInstantRate(layer, app.time) : (layer.speed || 1);\n"
        "          el.muted = false;\n"
        "          el.volume = (layer.muted || app.kfMute) ? 0 : clamp(layer.volume ?? 1, 0, 1);\n"
        "          el.playbackRate = clamp(instR, 0.0625, 4);"
    ),
    (
        "      const baseRate = clamp(layer.speed || 1, 0.1, 3);\n"
        "      el.muted = false;\n"
        "      el.volume = (layer.muted || app.kfMute) ? 0 : clamp(layer.volume ?? 1, 0, 1);\n\n"
        "      const localT = Math.max(0, (app.time - (layer.start || 0)) * baseRate + (layer.mediaOffset || 0));",
        "      const rawRate = typeof evalVideoInstantRate === 'function' ? evalVideoInstantRate(layer, app.time) : (layer.speed || 1);\n"
        "      const baseRate = clamp(rawRate, 0.0625, 4);\n"
        "      el.muted = false;\n"
        "      el.volume = (layer.muted || app.kfMute) ? 0 : clamp(layer.volume ?? 1, 0, 1);\n\n"
        "      const localT = typeof evalVideoSourceTime === 'function'\n"
        "        ? evalVideoSourceTime(layer, app.time)\n"
        "        : Math.max(0, (app.time - (layer.start || 0)) * baseRate + (layer.mediaOffset || 0));"
    ),
    (
        "          const adj = clamp(1 + drift * 0.45, 0.8, 1.25);\n"
        "          el.playbackRate = clamp(baseRate * adj, 0.1, 3);",
        "          const adj = clamp(1 + drift * 0.45, 0.8, 1.25);\n"
        "          el.playbackRate = clamp(baseRate * adj, 0.0625, 4);"
    ),
])

# 4. js/47-smooth-slowmo.js
patch_file("js/47-smooth-slowmo.js", [
    (
        "      if (d > 12 && d < 700) st.ivl = st.ivl ? st.ivl * 0.6 + d * 0.4 : d;",
        "      if (d > 12 && d < 1500) st.ivl = st.ivl ? st.ivl * 0.6 + d * 0.4 : d;"
    ),
    (
        "      const slow = (layer.speed || 1) < 0.95;",
        "      const slow = (layer.twixRemapMode === 'frame') || (layer.speed || 1) < 0.98;"
    ),
])

# 5. js/48-smooth-motion.js
patch_file("js/48-smooth-motion.js", [
    (
        "  const FS_DOWN = [\n"
        "    'uniform sampler2D t;uniform vec2 uTx;varying vec2 vUv;',\n"
        "    'void main(){',\n"
        "    '  vec3 w=vec3(.299,.587,.114);float s=0.;',\n"
        "    '  for(int j=-1;j<=1;j++){for(int i=-1;i<=1;i++){',\n"
        "    '    s+=dot(texture2D(t,vUv+vec2(float(i),float(j))*.34*uTx).rgb,w);',\n"
        "    '  }}',\n"
        "    '  s/=9.;gl_FragColor=vec4(s,s,s,1.);',\n"
        "    '}'\n"
        "  ].join('\\n');",
        "  const FS_DOWN = [\n"
        "    'uniform sampler2D t;uniform vec2 uTx;uniform float uEdgeEnh;varying vec2 vUv;',\n"
        "    'void main(){',\n"
        "    '  vec3 w=vec3(.299,.587,.114);float s=0.;',\n"
        "    '  for(int j=-1;j<=1;j++){for(int i=-1;i<=1;i++){',\n"
        "    '    s+=dot(texture2D(t,vUv+vec2(float(i),float(j))*.34*uTx).rgb,w);',\n"
        "    '  }}',\n"
        "    '  s/=9.;',\n"
        "    '  if(uEdgeEnh>.5){float c=dot(texture2D(t,vUv).rgb,w);s=clamp(s+(c-s)*1.8,0.,1.);s=clamp((s-.5)*1.45+.5,0.,1.);}',\n"
        "    '  gl_FragColor=vec4(s,s,s,1.);',\n"
        "    '}'\n"
        "  ].join('\\n');"
    ),
    (
        "      down: mkPass(FS_DOWN, { t: { value: null }, uTx: v2() }),",
        "      down: mkPass(FS_DOWN, { t: { value: null }, uTx: v2(), uEdgeEnh: { value: 0 } }),"
    ),
    (
        "  function ensure(st, vw, vh) {\n"
        "    const key = vw + 'x' + vh;\n"
        "    if (st.key === key && st.full) return;\n"
        "    disposeRTs(st);\n"
        "    const m = Math.max(vw, vh);\n"
        "    const fs = Math.min(1, 1280 / m);\n"
        "    const fw = Math.max(2, Math.round(vw * fs)), fh = Math.max(2, Math.round(vh * fs));\n"
        "    const w1 = Math.max(8, Math.round(vw * 192 / m)), h1 = Math.max(8, Math.round(vh * 192 / m));",
        "  const VEC_CFG = {\n"
        "    sloppy: { d: 96, pc: 0.024, pf: 0.020 },\n"
        "    medium: { d: 144, pc: 0.016, pf: 0.013 },\n"
        "    high:   { d: 192, pc: 0.012, pf: 0.010 },\n"
        "    best:   { d: 256, pc: 0.008, pf: 0.007 }\n"
        "  };\n"
        "  const DUP_THR = { strict: 0.008, normal: 0.018, sensitive: 0.035 };\n"
        "  let dupCvs = null, dupCtx = null;\n"
        "  function isDeadFrame(st, el, mode, now, mt) {\n"
        "    const thr = DUP_THR[mode];\n"
        "    if (!thr || !el.videoWidth) return false;\n"
        "    if (!dupCvs) { dupCvs = document.createElement('canvas'); dupCvs.width = 32; dupCvs.height = 18; dupCtx = dupCvs.getContext('2d', { willReadFrequently: true }); }\n"
        "    try {\n"
        "      dupCtx.drawImage(el, 0, 0, 32, 18);\n"
        "      const d = dupCtx.getImageData(0, 0, 32, 18).data;\n"
        "      const cur = new Uint8Array(576);\n"
        "      let diff = 0;\n"
        "      for (let i = 0, p = 0; i < 576; i++, p += 4) {\n"
        "        const g = (d[p] * 77 + d[p + 1] * 150 + d[p + 2] * 29) >> 8;\n"
        "        cur[i] = g;\n"
        "        if (st.prevSmall) diff += Math.abs(g - st.prevSmall[i]);\n"
        "      }\n"
        "      const same = st.prevSmall && st.have >= 1 && (diff / (576 * 255)) < thr && (now - st.arr) < 1200 && (mt === undefined || st.mt === undefined || Math.abs(mt - st.mt) < 0.25);\n"
        "      if (same) return true;\n"
        "      st.prevSmall = cur;\n"
        "    } catch {}\n"
        "    return false;\n"
        "  }\n"
        "  function ensure(st, vw, vh, vecQ) {\n"
        "    const cfg = VEC_CFG[vecQ] || VEC_CFG.best;\n"
        "    const key = vw + 'x' + vh + '@' + cfg.d;\n"
        "    if (st.key === key && st.full) return;\n"
        "    disposeRTs(st);\n"
        "    const m = Math.max(vw, vh);\n"
        "    const fs = Math.min(1, 1280 / m);\n"
        "    const fw = Math.max(2, Math.round(vw * fs)), fh = Math.max(2, Math.round(vh * fs));\n"
        "    const w1 = Math.max(8, Math.round(vw * cfg.d / m)), h1 = Math.max(8, Math.round(vh * cfg.d / m));"
    ),
    (
        "  function push(st, srcTex, vw, vh, mediaTime) {\n"
        "    ensure(st, vw, vh);\n"
        "    if (st.have && mediaTime !== undefined && st.mt !== undefined && (mediaTime < st.mt - 0.002 || mediaTime - st.mt > 0.25)) st.have = 0;\n"
        "    st.mt = mediaTime;\n"
        "    const P = getPasses();\n"
        "    const pi = st.ci, ci = st.have ? 1 - st.ci : 0;\n"
        "    P.copy.mat.uniforms.t.value = srcTex;\n"
        "    run(P.copy, st.full[ci]);\n"
        "    P.down.mat.uniforms.t.value = st.full[ci].texture;\n"
        "    P.down.mat.uniforms.uTx.value.set(1 / st.w1, 1 / st.h1);\n"
        "    run(P.down, st.l1[ci]);\n"
        "    P.down.mat.uniforms.t.value = st.l1[ci].texture;\n"
        "    P.down.mat.uniforms.uTx.value.set(1 / st.w2, 1 / st.h2);\n"
        "    run(P.down, st.l2[ci]);\n"
        "    if (st.have) {\n"
        "      const cu = P.coarse.mat.uniforms;\n"
        "      cu.tP.value = st.l2[pi].texture; cu.tC.value = st.l2[ci].texture; cu.uTx.value.set(1 / st.w2, 1 / st.h2);\n"
        "      run(P.coarse, st.flow2);\n"
        "      const fu = P.fine.mat.uniforms;\n"
        "      fu.tP.value = st.l1[pi].texture; fu.tC.value = st.l1[ci].texture; fu.tF.value = st.flow2.texture; fu.uTx.value.set(1 / st.w1, 1 / st.h1);\n"
        "      run(P.fine, st.flow1);\n"
        "    }",
        "  function push(st, srcTex, vw, vh, mediaTime, opts) {\n"
        "    const o = opts || {};\n"
        "    const cfg = VEC_CFG[o.vecQ] || VEC_CFG.best;\n"
        "    ensure(st, vw, vh, o.vecQ);\n"
        "    if (st.have && mediaTime !== undefined && st.mt !== undefined && (mediaTime < st.mt - 0.002 || mediaTime - st.mt > 0.35)) st.have = 0;\n"
        "    st.mt = mediaTime;\n"
        "    const P = getPasses();\n"
        "    const pi = st.ci, ci = st.have ? 1 - st.ci : 0;\n"
        "    P.copy.mat.uniforms.t.value = srcTex;\n"
        "    run(P.copy, st.full[ci]);\n"
        "    P.down.mat.uniforms.t.value = st.full[ci].texture;\n"
        "    P.down.mat.uniforms.uTx.value.set(1 / st.w1, 1 / st.h1);\n"
        "    P.down.mat.uniforms.uEdgeEnh.value = o.edgeEnh ? 1.0 : 0.0;\n"
        "    run(P.down, st.l1[ci]);\n"
        "    P.down.mat.uniforms.t.value = st.l1[ci].texture;\n"
        "    P.down.mat.uniforms.uTx.value.set(1 / st.w2, 1 / st.h2);\n"
        "    P.down.mat.uniforms.uEdgeEnh.value = 0.0;\n"
        "    run(P.down, st.l2[ci]);\n"
        "    if (st.have) {\n"
        "      const cu = P.coarse.mat.uniforms;\n"
        "      cu.tP.value = st.l2[pi].texture; cu.tC.value = st.l2[ci].texture; cu.uTx.value.set(1 / st.w2, 1 / st.h2); cu.uPen.value = cfg.pc;\n"
        "      run(P.coarse, st.flow2);\n"
        "      const fu = P.fine.mat.uniforms;\n"
        "      fu.tP.value = st.l1[pi].texture; fu.tC.value = st.l1[ci].texture; fu.tF.value = st.flow2.texture; fu.uTx.value.set(1 / st.w1, 1 / st.h1); fu.uPen.value = cfg.pf;\n"
        "      run(P.fine, st.flow1);\n"
        "    }"
    ),
    (
        "  function onFrame(st, el, meta) {\n"
        "    const now = performance.now();\n"
        "    if (st.arr) {\n"
        "      const d = now - st.arr;\n"
        "      if (d > 12 && d < 700) st.ivl = st.ivl ? st.ivl * 0.6 + d * 0.4 : d;\n"
        "    }\n"
        "    st.arr = now;\n"
        "    if (!st.tex) {\n"
        "      st.tex = new THREE.VideoTexture(el);\n"
        "      st.tex.minFilter = st.tex.magFilter = THREE.LinearFilter;\n"
        "      st.tex.generateMipmaps = false;\n"
        "    }\n"
        "    st.tex.needsUpdate = true;\n"
        "    renderer.initTexture(st.tex);\n"
        "    push(st, st.tex, el.videoWidth || 640, el.videoHeight || 360, meta && meta.mediaTime);\n"
        "  }\n"
        "  function hook(st, el, layer) {\n"
        "    if (st.hookedEl === el) return;\n"
        "    st.hookedEl = el;\n"
        "    if (!el.requestVideoFrameCallback) return;\n"
        "    const cb = (now, meta) => {\n"
        "      if (st.hookedEl !== el) return;\n"
        "      const L = (app.project && app.project.layers.find(l => l.id === layer.id)) || layer;\n"
        "      if (L.smoothMotion && !el.paused && (L.speed || 1) < 0.95) onFrame(st, el, meta);\n"
        "      el.requestVideoFrameCallback(cb);\n"
        "    };\n"
        "    el.requestVideoFrameCallback(cb);\n"
        "  }",
        "  function onFrame(st, el, meta, L) {\n"
        "    const now = performance.now();\n"
        "    const mt = meta && meta.mediaTime;\n"
        "    if (L && L.twixDeadFrames && L.twixDeadFrames !== 'off' && isDeadFrame(st, el, L.twixDeadFrames, now, mt)) return;\n"
        "    if (st.arr) {\n"
        "      const d = now - st.arr;\n"
        "      if (d > 12 && d < 1500) st.ivl = st.ivl ? st.ivl * 0.6 + d * 0.4 : d;\n"
        "    }\n"
        "    st.arr = now;\n"
        "    if (!st.tex) {\n"
        "      st.tex = new THREE.VideoTexture(el);\n"
        "      st.tex.minFilter = st.tex.magFilter = THREE.LinearFilter;\n"
        "      st.tex.generateMipmaps = false;\n"
        "    }\n"
        "    st.tex.needsUpdate = true;\n"
        "    renderer.initTexture(st.tex);\n"
        "    push(st, st.tex, el.videoWidth || 640, el.videoHeight || 360, mt, {\n"
        "      vecQ: (L && L.twixMotionVec) || 'best',\n"
        "      edgeEnh: !L || (L.twixImagePrep || 'contrast') === 'contrast'\n"
        "    });\n"
        "  }\n"
        "  function hook(st, el, layer) {\n"
        "    if (st.hookedEl === el) return;\n"
        "    st.hookedEl = el;\n"
        "    if (!el.requestVideoFrameCallback) return;\n"
        "    const cb = (now, meta) => {\n"
        "      if (st.hookedEl !== el) return;\n"
        "      const L = (app.project && app.project.layers.find(l => l.id === layer.id)) || layer;\n"
        "      if (L.smoothMotion && !el.paused && (L.twixRemapMode === 'frame' || (L.speed || 1) < 0.98)) onFrame(st, el, meta, L);\n"
        "      el.requestVideoFrameCallback(cb);\n"
        "    };\n"
        "    el.requestVideoFrameCallback(cb);\n"
        "  }"
    ),
    (
        "      const slow = (layer.speed || 1) < 0.95;\n"
        "      const on = slow && app.playing && !el.paused && st.have >= 2 && st.ivl > 0;\n"
        "      if (!on) { mat.uniforms.uSmoothOn.value = 0; return; }\n"
        "      const u = mat.uniforms;\n"
        "      u.uMap2.value = st.full[1 - st.ci].texture;\n"
        "      u.uMap3.value = st.full[st.ci].texture;\n"
        "      u.uFlow.value = st.flow1.texture;\n"
        "      u.uFlowSize.value.set(st.w1, st.h1);\n"
        "      u.uBlend.value = Math.min(1, Math.max(0, (performance.now() - st.arr) / st.ivl));\n"
        "      u.uSmoothOn.value = 2;",
        "      const slow = (layer.twixRemapMode === 'frame') || (layer.speed || 1) < 0.98;\n"
        "      const on = slow && app.playing && !el.paused && st.have >= 2 && st.ivl > 0;\n"
        "      if (!on) { mat.uniforms.uSmoothOn.value = 0; return; }\n"
        "      const u = mat.uniforms;\n"
        "      u.uMap2.value = st.full[1 - st.ci].texture;\n"
        "      u.uMap3.value = st.full[st.ci].texture;\n"
        "      u.uFlow.value = st.flow1.texture;\n"
        "      u.uFlowSize.value.set(st.w1, st.h1);\n"
        "      u.uFlowStr.value = layer.twixFlowStr ?? 1.0;\n"
        "      u.uEdgeSafe.value = 0.06 + (1 - (layer.twixEdgeSafe ?? 0.5)) * 0.34;\n"
        "      u.uWarpMode.value = layer.twixWarp === 'smart' ? 1 : (layer.twixWarp === 'forward' ? 2 : 0);\n"
        "      u.uMotionBlur.value = layer.twixMotionBlur ?? 0.0;\n"
        "      u.uBlend.value = Math.min(1, Math.max(0, (performance.now() - st.arr) / st.ivl));\n"
        "      u.uSmoothOn.value = 2;"
    ),
])

# 6. js/19-graph-editor.js
patch_file("js/19-graph-editor.js", [
    (
        "    } else if (geState.returnPanel === 'mask' && typeof openMaskPanel === 'function') {\n"
        "      openMaskPanel();\n"
        "    } else if (app.activeTool === 'move' && typeof openMovePanel === 'function') {",
        "    } else if (geState.returnPanel === 'mask' && typeof openMaskPanel === 'function') {\n"
        "      openMaskPanel();\n"
        "    } else if (geState.returnPanel === 'speed' && typeof renderInspectorDrawer === 'function') {\n"
        "      renderInspectorDrawer();\n"
        "    } else if (app.activeTool === 'move' && typeof openMovePanel === 'function') {"
    ),
    (
        "window.openMaskGraphEditor = openMaskGraphEditor;",
        "window.openMaskGraphEditor = openMaskGraphEditor;\n\n"
        "function openSpeedGraphEditor() {\n"
        "  const sel = getSelectedLayer();\n"
        "  if (!sel) return;\n"
        "  const prop = sel.twixRemapMode === 'frame' ? 'timeRemap' : 'speed';\n"
        "  const kfs = (sel.keyframes || []).filter(k => kfHasProps(k, [prop]));\n"
        "  if (kfs.length < 2) { showToast('Add at least 2 keyframes first'); return; }\n"
        "  inspectorDrawer.classList.remove('open');\n"
        "  openGraphEditor();\n"
        "  geState.returnPanel = 'speed';\n"
        "  geState.tab = 'ease';\n"
        "  requestAnimationFrame(refreshGraphEditor);\n"
        "}\n"
        "window.openSpeedGraphEditor = openSpeedGraphEditor;"
    ),
])

# 7. js/13-inspector-drawer.js
OLD_SPEED = """      } else if (t === 'speed') {
        inspectorDrawer.append(
          makeCustomSlider('Speed', sel.speed ?? 1, 0.1, 3, 0.05, v => {
            const oldSp = sel.speed || 1;
            if (v > 0 && sel.end != null) {
              const st0 = sel.start || 0;
              sel.end = Number((st0 + (sel.end - st0) * oldSp / v).toFixed(3));
              if (typeof ensureProjectDuration === 'function') ensureProjectDuration(sel.end);
            }
            sel.speed = v; syncHierarchyAndTransforms(); saveProjects();
            if (typeof renderTimeline === 'function') renderTimeline();
          }, 'x')
        );
        if (sel.type === 'video') {
          const smRow = document.createElement('div');
          smRow.className = 'audio-mix-row';
          ['Smooth: Off', 'Smooth: Blend', 'Smooth: Motion'].forEach((n, i) => {
            const b = document.createElement('button');
            b.className = 'chip-opt' + ((i === 2 ? Boolean(sel.smoothMotion) : (!sel.smoothMotion && Boolean(sel.smoothSlow) === (i === 1))) ? ' active' : '');
            b.textContent = n;
            b.onclick = () => { sel.smoothSlow = (i === 1); sel.smoothMotion = (i === 2); saveProjects(); renderInspectorDrawer(); };
            smRow.appendChild(b);
          });
          inspectorDrawer.append(smRow);
        }"""

NEW_SPEED = """      } else if (t === 'speed') {
        const mkChips = (items, cur, onPick) => {
          const r = document.createElement('div'); r.className = 'chip-row';
          items.forEach(([lbl, val]) => {
            const b = document.createElement('button');
            b.className = 'chip-opt' + (cur === val ? ' active' : '');
            b.textContent = lbl;
            b.onclick = () => { onPick(val); saveProjects(); renderInspectorDrawer(); };
            r.appendChild(b);
          });
          return r;
        };
        const mkHead = txt => { const d = document.createElement('div'); d.className = 'audio-mix-head'; d.textContent = txt; return d; };
        const projFps = (app.project && app.project.fps) || 30;
        if (projFps < 60 && sel.type === 'video') {
          const fBtn = document.createElement('button');
          fBtn.className = 'chip-opt';
          fBtn.textContent = `Project ${projFps} FPS · Tap for 60 FPS`;
          fBtn.onclick = () => { app.project.fps = 60; saveProjects(); if (typeof renderEditor === 'function') renderEditor(); else renderInspectorDrawer(); showToast('Switched to 60 FPS'); };
          inspectorDrawer.append(fBtn);
        }

        const remapMode = sel.twixRemapMode || 'speed';
        inspectorDrawer.append(mkChips([['Speed %', 'speed'], ['Time Remap', 'frame']], remapMode, v => {
          sel.twixRemapMode = v;
          if (v === 'frame' && sel.timeRemap === undefined) sel.timeRemap = Math.max(0, app.time - (sel.start || 0));
          syncHierarchyAndTransforms();
        }));

        const propKey = remapMode === 'frame' ? 'timeRemap' : 'speed';
        const propKfs = (sel.keyframes || []).filter(k => kfHasProps(k, [propKey]));
        const onKf = findKfIndex(sel, app.time, [propKey]) >= 0;

        if (remapMode === 'speed') {
          const spPct = Math.round((sel.speed ?? 1) * 100);
          const spRow = makeCustomSlider('Speed %', spPct, 5, 400, 1, pct => {
            const v = pct / 100, oldSp = sel.speed || 1;
            const hasKfs = (sel.keyframes || []).some(k => kfHasProps(k, ['speed']));
            if (hasKfs) {
              sel.speed = v;
              upsertKeyframe(sel, app.time, ['speed']);
            } else {
              if (v > 0 && sel.end != null) {
                const st0 = sel.start || 0;
                sel.end = Number((st0 + (sel.end - st0) * oldSp / v).toFixed(3));
                if (typeof ensureProjectDuration === 'function') ensureProjectDuration(sel.end);
              }
              sel.speed = v;
            }
            syncHierarchyAndTransforms(); saveProjects();
            if (typeof renderTimeline === 'function') renderTimeline();
          }, '%');
          spRow.querySelector('input').dataset.speedLive = '1';
          spRow.querySelector('.slider-val').dataset.speedLiveVal = '1';
          inspectorDrawer.append(spRow);

          const preRow = document.createElement('div'); preRow.className = 'chip-row';
          [7, 30, 50, 100, 200, 400].forEach(pct => {
            const b = document.createElement('button');
            b.className = 'chip-opt' + (Math.abs(spPct - pct) <= 1 ? ' active' : '');
            b.textContent = pct + '%';
            b.onclick = () => {
              pushHistory();
              const v = pct / 100, oldSp = sel.speed || 1;
              if ((sel.keyframes || []).some(k => kfHasProps(k, ['speed']))) { sel.speed = v; upsertKeyframe(sel, app.time, ['speed']); }
              else {
                if (sel.end != null) { const st0 = sel.start || 0; sel.end = Number((st0 + (sel.end - st0) * oldSp / v).toFixed(3)); if (typeof ensureProjectDuration === 'function') ensureProjectDuration(sel.end); }
                sel.speed = v;
              }
              syncHierarchyAndTransforms(); saveProjects(); if (typeof renderTimeline === 'function') renderTimeline(); renderInspectorDrawer();
            };
            preRow.appendChild(b);
          });
          inspectorDrawer.append(preRow);
        } else {
          const entry = runtimeMedia.get(sel.id);
          const maxDur = (entry && entry.el && isFinite(entry.el.duration) && entry.el.duration > 0) ? entry.el.duration : (sel.duration || 10);
          const inFps = sel.twixInputFps || 30;
          const trRow = makeCustomSlider('Src Time', sel.timeRemap ?? Math.max(0, app.time - (sel.start || 0)), 0, Number(maxDur.toFixed(2)), 0.01, v => {
            sel.timeRemap = v;
            if ((sel.keyframes || []).some(k => kfHasProps(k, ['timeRemap']))) upsertKeyframe(sel, app.time, ['timeRemap']);
            syncHierarchyAndTransforms(); saveProjects(); if (typeof renderTimeline === 'function') renderTimeline();
          }, 's');
          trRow.querySelector('input').dataset.remapLive = '1';
          trRow.querySelector('.slider-val').dataset.remapLiveVal = '1';
          inspectorDrawer.append(trRow);

          const stepRow = document.createElement('div'); stepRow.className = 'chip-row';
          [['-1f', -1], ['+1f', 1]].forEach(([lbl, dir]) => {
            const b = document.createElement('button'); b.className = 'chip-opt'; b.textContent = lbl;
            b.onclick = () => {
              app.time = Math.max(0, Number((app.time + dir / projFps).toFixed(3)));
              sel.timeRemap = Math.max(0, Math.min(maxDur, Number(((sel.timeRemap ?? 0) + dir / inFps).toFixed(3))));
              evaluateAll(); renderTimeline(); renderInspectorDrawer();
            };
            stepRow.appendChild(b);
          });
          const packBtn = document.createElement('button'); packBtn.className = 'chip-opt'; packBtn.textContent = 'Pack Keys (Anime)';
          packBtn.onclick = () => {
            const rkfs = (sel.keyframes || []).filter(k => kfHasProps(k, ['timeRemap'])).sort((a, b) => a.time - b.time);
            if (rkfs.length < 2) { showToast('Add at least 2 Time Remap keys first'); return; }
            pushHistory();
            const st0 = sel.start || 0;
            rkfs.forEach((k, i) => { k.time = Number((st0 + i / projFps).toFixed(3)); });
            sel.keyframes.sort((a, b) => a.time - b.time);
            evaluateAll(); renderTimeline(); saveProjects(); showToast(`Packed ${rkfs.length} keys`);
          };
          stepRow.appendChild(packBtn);
          inspectorDrawer.append(stepRow, mkHead('Input Frame Rate'), mkChips([['23.98', 23.976], ['24', 24], ['29.97', 29.97], ['30', 30], ['60', 60]], inFps, v => { sel.twixInputFps = v; }));
        }

        const kfRow = document.createElement('div'); kfRow.className = 'chip-row';
        const kfBtn = document.createElement('button');
        kfBtn.className = 'chip-opt' + (onKf ? ' active' : '');
        kfBtn.textContent = onKf ? '◆ Remove Key' : '+◆ Keyframe';
        kfBtn.onclick = () => {
          pushHistory();
          const idx = findKfIndex(sel, app.time, [propKey]);
          if (idx >= 0) {
            const k = sel.keyframes[idx];
            if (Array.isArray(k.keys) && k.keys.length > 1) { k.keys = k.keys.filter(x => x !== propKey); delete k[propKey]; }
            else sel.keyframes.splice(idx, 1);
          } else {
            upsertKeyframe(sel, app.time, [propKey]);
          }
          evaluateAll(); renderTimeline(); saveProjects(); renderInspectorDrawer();
        };
        const cvBtn = document.createElement('button');
        cvBtn.className = 'chip-opt' + (propKfs.length >= 2 ? ' active' : '');
        cvBtn.textContent = `Graph Curve (${propKfs.length})`;
        cvBtn.onclick = () => { if (typeof openSpeedGraphEditor === 'function') openSpeedGraphEditor(); };
        kfRow.append(kfBtn, cvBtn);

        if (remapMode === 'speed') {
          const aeBtn = document.createElement('button'); aeBtn.className = 'chip-opt'; aeBtn.textContent = 'AE 100→30→100';
          aeBtn.onclick = () => {
            pushHistory();
            const st0 = sel.start || 0, en0 = sel.end ?? (st0 + (sel.duration || app.project.duration || 5));
            const mid = Number(((st0 + en0) * 0.5).toFixed(3));
            sel.keyframes = (sel.keyframes || []).filter(k => !(Array.isArray(k.keys) && k.keys.length === 1 && k.keys[0] === 'speed'));
            sel.keyframes.push(
              { time: Number(st0.toFixed(3)), speed: 1.0, keys: ['speed'], interp: 'bezier', bezier: [0.65, 0, 0.35, 1], ease: 'easeInOut' },
              { time: mid, speed: 0.3, keys: ['speed'], interp: 'bezier', bezier: [0.85, 0, 0.15, 1], ease: 'easeInOut' },
              { time: Number(en0.toFixed(3)), speed: 1.0, keys: ['speed'], interp: 'bezier', bezier: [0.42, 0, 0.58, 1], ease: 'easeInOut' }
            );
            sel.keyframes.sort((a, b) => a.time - b.time);
            if (sel.type === 'video') { sel.smoothSlow = false; sel.smoothMotion = true; sel.twixMotionVec = 'best'; sel.twixImagePrep = 'contrast'; sel.twixWarp = 'inverse'; }
            evaluateAll(); renderTimeline(); saveProjects(); renderInspectorDrawer(); showToast('AE Twixtor ramp applied');
          };
          const anBtn = document.createElement('button'); anBtn.className = 'chip-opt'; anBtn.textContent = 'Anime 7%';
          anBtn.onclick = () => {
            pushHistory();
            const st0 = sel.start || 0;
            sel.keyframes = (sel.keyframes || []).filter(k => !(Array.isArray(k.keys) && k.keys.length === 1 && k.keys[0] === 'speed'));
            sel.keyframes.push(
              { time: Number(st0.toFixed(3)), speed: 1.0, keys: ['speed'], interp: 'linear', ease: 'linear' },
              { time: Number((st0 + 1 / projFps).toFixed(3)), speed: 0.07, keys: ['speed'], interp: 'linear', ease: 'linear' }
            );
            sel.keyframes.sort((a, b) => a.time - b.time);
            if (sel.type === 'video') { sel.smoothSlow = false; sel.smoothMotion = true; sel.twixMotionVec = 'best'; sel.twixImagePrep = 'contrast'; sel.twixDeadFrames = 'normal'; sel.twixWarp = 'inverse'; }
            evaluateAll(); renderTimeline(); saveProjects(); renderInspectorDrawer(); showToast('Anime Twixtor 7% applied');
          };
          kfRow.append(aeBtn, anBtn);
        }
        if (propKfs.length) {
          const clr = document.createElement('button'); clr.className = 'chip-opt'; clr.textContent = 'Clear Keys';
          clr.onclick = () => {
            pushHistory();
            sel.keyframes = (sel.keyframes || []).filter(k => !(Array.isArray(k.keys) && k.keys.length === 1 && k.keys[0] === propKey));
            evaluateAll(); renderTimeline(); saveProjects(); renderInspectorDrawer();
          };
          kfRow.append(clr);
        }
        inspectorDrawer.append(kfRow);

        if (sel.type === 'video') {
          const interpVal = sel.smoothMotion ? 'motion' : (sel.smoothSlow ? 'blend' : 'off');
          inspectorDrawer.append(
            mkHead('Frame Interp'),
            mkChips([['Off', 'off'], ['Blend', 'blend'], ['Motion Weighted', 'motion']], interpVal, v => {
              sel.smoothSlow = (v === 'blend'); sel.smoothMotion = (v === 'motion');
              if (v === 'motion') { sel.twixMotionVec = sel.twixMotionVec || 'best'; sel.twixImagePrep = sel.twixImagePrep || 'contrast'; }
            })
          );
          if (sel.smoothMotion) {
            inspectorDrawer.append(
              mkHead('Track Control · Motion Vectors'),
              mkChips([['Sloppy', 'sloppy'], ['Medium', 'medium'], ['High', 'high'], ['Best', 'best']], sel.twixMotionVec || 'best', v => { sel.twixMotionVec = v; }),
              mkHead('Image Prep'),
              mkChips([['None', 'none'], ['Contrast/Edge Enhance', 'contrast']], sel.twixImagePrep || 'contrast', v => { sel.twixImagePrep = v; }),
              mkHead('Warping'),
              mkChips([['Inverse', 'inverse'], ['Smart Blend', 'smart'], ['Forward', 'forward']], sel.twixWarp || 'inverse', v => { sel.twixWarp = v; }),
              makeCustomSlider('Flow Strength', Math.round((sel.twixFlowStr ?? 1) * 100), 0, 150, 5, v => { sel.twixFlowStr = v / 100; saveProjects(); }, '%'),
              makeCustomSlider('Edge Safety', Math.round((sel.twixEdgeSafe ?? 0.5) * 100), 0, 100, 5, v => { sel.twixEdgeSafe = v / 100; saveProjects(); }, '%'),
              makeCustomSlider('Motion Blur', sel.twixMotionBlur ?? 0, 0, 1, 0.05, v => { sel.twixMotionBlur = v; saveProjects(); }),
              mkHead('Detect Dead Frames (Anime)'),
              mkChips([['Off', 'off'], ['Strict', 'strict'], ['Normal', 'normal'], ['Sensitive', 'sensitive']], sel.twixDeadFrames || 'off', v => { sel.twixDeadFrames = v; })
            );
          }
        }
        const muteRow = document.createElement('div'); muteRow.className = 'audio-mix-row';
        const mBtn = document.createElement('button');
        mBtn.className = 'chip-opt' + (sel.muted ? ' active' : '');
        mBtn.textContent = sel.muted ? 'Audio: Muted' : 'Audio: On';
        mBtn.onclick = () => { sel.muted = !sel.muted; syncHierarchyAndTransforms(); saveProjects(); renderInspectorDrawer(); };
        muteRow.appendChild(mBtn);
        inspectorDrawer.append(muteRow);"""

patch_file("js/13-inspector-drawer.js", [
    (OLD_SPEED, NEW_SPEED),
    (
        "      inspectorDrawer.querySelectorAll('input[data-prop]').forEach(inp => {",
        "      const spIn = inspectorDrawer.querySelector('input[data-speed-live]');\n"
        "      if (spIn && sel.speed !== undefined) {\n"
        "        const pct = Math.round(sel.speed * 100); spIn.value = pct;\n"
        "        const sv = inspectorDrawer.querySelector('[data-speed-live-val]'); if (sv) sv.textContent = pct + '%';\n"
        "      }\n"
        "      const rmIn = inspectorDrawer.querySelector('input[data-remap-live]');\n"
        "      if (rmIn && sel.timeRemap !== undefined) {\n"
        "        rmIn.value = sel.timeRemap;\n"
        "        const rv = inspectorDrawer.querySelector('[data-remap-live-val]'); if (rv) rv.textContent = Number(sel.timeRemap).toFixed(2) + 's';\n"
        "      }\n"
        "      inspectorDrawer.querySelectorAll('input[data-prop]').forEach(inp => {"
    ),
])

# Self-check JS syntax if node is available
if shutil.which("node"):
    for f in FILES:
        r = subprocess.run(["node", "--check", f], capture_output=True, text=True)
        if r.returncode != 0:
            sys.exit(f"Syntax error in {f}:\n{r.stderr}")
    print("ALL 7 FILES PASSED node --check")
else:
    print("Patched all 7 files (install nodejs for automatic syntax check).")
