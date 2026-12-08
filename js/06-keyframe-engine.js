    /* =====================================================
       6. KEYFRAME ENGINE
    ===================================================== */
    const DEG = Math.PI / 180;
    const EASINGS = {
      linear: t => t,
      easeInOut: t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
      easeOut: t => 1 - Math.pow(1 - t, 3.5),
      backOut: t => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2)
    };
    const ANIM_PROPS = ['px', 'py', 'pz', 'rx', 'ry', 'rz', 'scale', 'opacity', 'blendStrength', 'camDist', 'fov', 'intensity', 'fogDensity', 'bloomStrength', 'flareIntensity', 'speed', 'timeRemap', 'volume'];
    const EASE_BEZIER_MAP = {
      linear: [0, 0, 1, 1],
      easeInOut: [0.42, 0, 0.58, 1],
      easeOut: [0, 0, 0.2, 1],
      backOut: [0.34, 1.56, 0.64, 1]
    };

    function solveCubicBezier(x, x1, y1, x2, y2) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
      const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
      const sampleX = t => ((ax * t + bx) * t + cx) * t;
      const sampleDX = t => (3 * ax * t + 2 * bx) * t + cx;
      const sampleY = t => ((ay * t + by) * t + cy) * t;
      let t = x;
      for (let i = 0; i < 6; i++) {
        const err = sampleX(t) - x;
        if (Math.abs(err) < 1e-5) break;
        const d = sampleDX(t);
        if (Math.abs(d) < 1e-5) break;
        t = Math.max(0, Math.min(1, t - err / d));
      }
      if (Math.abs(sampleX(t) - x) > 1e-4) {
        let lo = 0, hi = 1;
        t = x;
        for (let i = 0; i < 12; i++) {
          const sx = sampleX(t);
          if (Math.abs(sx - x) < 1e-5) break;
          if (sx < x) lo = t; else hi = t;
          t = (lo + hi) * 0.5;
        }
      }
      return sampleY(t);
    }

    function getKfBezier(kf) {
      if (kf && Array.isArray(kf.bezier) && kf.bezier.length === 4) return kf.bezier;
      return (EASE_BEZIER_MAP[(kf && kf.ease) || 'easeInOut'] || [0.42, 0, 0.58, 1]).slice();
    }

    function evalSegmentEase(kf, raw) {
      const m = kf && kf.interp;
      if (m === 'hold') return raw >= 1 ? 1 : 0;
      if (m === 'linear') return raw;
      if (m === 'elastic') {
        if (raw <= 0) return 0;
        if (raw >= 1) return 1;
        const amp = Math.max(0, Math.min(0.95, kf.curveAmp ?? 0.40));
        if (amp < 0.005) return 1 - Math.pow(1 - raw, 3);
        const osc = Math.max(0.5, Math.min(5, kf.curveParam ?? 2.5));
        const w = osc * Math.PI * 2;
        const d = -Math.log(amp) * w / Math.PI;
        const endRes = Math.exp(-d) * Math.cos(w);
        const res = Math.exp(-d * raw) * Math.cos(w * raw) - raw * endRes;
        return 1 - res;
      }
      if (m === 'bounce') {
        if (raw <= 0) return 0;
        if (raw >= 1) return 1;
        const amp = Math.max(0.1, Math.min(0.95, kf.curveAmp ?? 0.55));
        const cnt = Math.max(1, Math.min(8, Math.round(kf.curveParam ?? 3)));
        const d = -Math.log(amp) * 1.4;
        return 1 - Math.abs(Math.cos(raw * (cnt + 0.5) * Math.PI)) * Math.exp(-d * raw) * (1 - raw);
      }
      if (m === 'wave') {
        if (raw <= 0) return 0;
        if (raw >= 1) return 1;
        const amp = Math.max(0.02, Math.min(0.7, kf.curveAmp ?? 0.25));
        const waves = Math.max(0.5, Math.min(8, kf.curveParam ?? 3.0));
        return raw + Math.sin(raw * waves * Math.PI * 2) * amp * Math.sin(raw * Math.PI);
      }
      if (m === 'steps') {
        const st = Math.max(2, Math.min(24, Math.round(kf.curveParam ?? 6)));
        return raw >= 1 ? 1 : Math.floor(raw * st) / st;
      }
      if (kf && Array.isArray(kf.bezier) && kf.bezier.length === 4) {
        return solveCubicBezier(raw, kf.bezier[0], kf.bezier[1], kf.bezier[2], kf.bezier[3]);
      }
      return (EASINGS[(kf && kf.ease) || 'easeInOut'] || EASINGS.easeInOut)(raw);
    }

    function kfHasProps(kf, props) {
      if (!kf) return false;
      if (!Array.isArray(props) || !props.length || !Array.isArray(kf.keys)) return true;
      return props.some(p => kf.keys.includes(p));
    }

    function getActiveParamFilter(layer) {
      if (!layer || typeof getSelectedLayer !== 'function' || getSelectedLayer() !== layer) return null;
      if (app.activeTool === 'move' && typeof mvFocusedKfMeta === 'function') {
        return mvFocusedKfMeta().props;
      }
      if (app.activeTool === 'speed') {
        return layer.twixRemapMode === 'frame' ? ['timeRemap'] : ['speed'];
      }
      if (app.activeTool === 'volume') return ['volume'];
      return null;
    }

    function evalLayer(layer, time) {
      const kfs = layer.keyframes;
      if (!kfs || !kfs.length) return;
      kfs.sort((a, b) => a.time - b.time);

      const propSet = new Set(ANIM_PROPS);
      Object.keys(layer).forEach(k => { if (k.indexOf('fx_') === 0 || (k.indexOf('w3d_') === 0 && typeof layer[k] === 'number')) propSet.add(k); });
      ['camDist', 'fov', 'intensity', 'fogDensity', 'bloomStrength', 'flareIntensity'].forEach(p => propSet.add(p));
      propSet.forEach(p => {
        const pkfs = kfs.filter(k => (!Array.isArray(k.keys) || k.keys.includes(p)) && k[p] !== undefined);
        if (!pkfs.length) return;
        if (time <= pkfs[0].time) { layer[p] = pkfs[0][p]; if (pkfs[0].ease) layer.ease = pkfs[0].ease; return; }
        if (time >= pkfs[pkfs.length - 1].time) { layer[p] = pkfs[pkfs.length - 1][p]; return; }
        for (let i = 0; i < pkfs.length - 1; i++) {
          const a = pkfs[i], b = pkfs[i + 1];
          if (time >= a.time && time <= b.time) {
            const raw = (time - a.time) / Math.max(0.0001, b.time - a.time);
            const t = evalSegmentEase(a, raw);
            layer[p] = a[p] + (b[p] - a[p]) * t;
            layer.ease = a.ease || 'easeInOut';
            return;
          }
        }
      });

      if (layer.type === 'vector') {
        const vkfs = kfs.filter(k => (!Array.isArray(k.keys) || k.keys.includes('points')) && Array.isArray(k.points));
        if (!vkfs.length) return;
        if (time <= vkfs[0].time) { layer.points = JSON.parse(JSON.stringify(vkfs[0].points)); return; }
        if (time >= vkfs[vkfs.length - 1].time) { layer.points = JSON.parse(JSON.stringify(vkfs[vkfs.length - 1].points)); return; }
        for (let i = 0; i < vkfs.length - 1; i++) {
          const a = vkfs[i], b = vkfs[i + 1];
          if (time >= a.time && time <= b.time && a.points.length === b.points.length) {
            const t = evalSegmentEase(a, (time - a.time) / Math.max(0.0001, b.time - a.time));
            layer.points = a.points.map((pa, idx) => {
              const pb = b.points[idx];
              return {
                ...pa,
                x: pa.x + (pb.x - pa.x) * t,
                y: pa.y + (pb.y - pa.y) * t,
                inX: (pa.inX ?? pa.x) + ((pb.inX ?? pb.x) - (pa.inX ?? pa.x)) * t,
                inY: (pa.inY ?? pa.y) + ((pb.inY ?? pb.y) - (pa.inY ?? pa.y)) * t,
                outX: (pa.outX ?? pa.x) + ((pb.outX ?? pb.x) - (pa.outX ?? pa.x)) * t,
                outY: (pa.outY ?? pa.y) + ((pb.outY ?? pb.y) - (pa.outY ?? pa.y)) * t
              };
            });
            return;
          }
        }
      }
    }


    function kfSyncBtn(btn) {
      const sel = getSelectedLayer();
      const onKf = sel && findKfIndex(sel, app.time) >= 0;
      btn.classList.toggle('kf-remove', Boolean(onKf));
      btn.classList.toggle('kf-add', Boolean(sel && !onKf));
    }

    function findKfIndex(layer, time, props) {
      const eps = Math.max(0.008, 0.45 / ((app.project && app.project.fps) || 30));
      return (layer.keyframes || []).findIndex(k =>
        Math.abs(k.time - time) <= eps && (!props || kfHasProps(k, props))
      );
    }

    function upsertKeyframe(layer, time, props) {
      const t = Number(time.toFixed(3));
      const pList = Array.isArray(props) && props.length ? props : null;
      const snap = {
        time: t, px: layer.px, py: layer.py, pz: layer.pz,
        rx: layer.rx, ry: layer.ry, rz: layer.rz,
        scale: layer.scale, opacity: layer.opacity ?? 1, blendStrength: layer.blendStrength ?? 1,
        ease: layer.ease || 'easeInOut'
      };
      if (layer.type === 'cameraNull') { snap.camDist = layer.camDist; snap.fov = layer.fov; }
      if (layer.type === 'world3d' || layer.type === 'world3dCam') { if (layer.fov !== undefined) snap.fov = layer.fov; Object.keys(layer).forEach(k => { if (k.indexOf('w3d_') === 0 && typeof layer[k] === 'number') snap[k] = layer[k]; }); }
      if (layer.type === 'light3d') { snap.intensity = layer.intensity; }
      if (layer.type === 'scene3d') { snap.fogDensity = layer.fogDensity; snap.bloomStrength = layer.bloomStrength; snap.flareIntensity = layer.flareIntensity; }
      if (layer.type === 'vector' && Array.isArray(layer.points)) { snap.points = JSON.parse(JSON.stringify(layer.points)); }
      if (pList && pList.includes('speed')) snap.speed = layer.speed ?? 1;
      if (pList && pList.includes('timeRemap')) snap.timeRemap = layer.timeRemap ?? 0;
      if (pList && pList.includes('volume')) snap.volume = layer.volume ?? 1;
      if (pList) pList.forEach(p => { if (p.indexOf('fx_') === 0 || p.indexOf('w3d_') === 0) snap[p] = layer[p]; });
      const idx = findKfIndex(layer, t, pList);
      if (idx >= 0) {
        const prev = layer.keyframes[idx];
        if (pList) {
          pList.forEach(p => { if (snap[p] !== undefined) prev[p] = snap[p]; });
          if (Array.isArray(prev.keys)) pList.forEach(p => { if (!prev.keys.includes(p)) prev.keys.push(p); });
        } else {
          snap.time = prev.time;
          if (prev.bezier) snap.bezier = prev.bezier.slice();
          if (prev.interp) snap.interp = prev.interp;
          if (prev.speed !== undefined) snap.speed = prev.speed;
          if (prev.timeRemap !== undefined) snap.timeRemap = prev.timeRemap;
          if (prev.volume !== undefined) snap.volume = prev.volume;
          layer.keyframes[idx] = snap;
        }
      } else {
        if (pList) snap.keys = [...new Set(pList)];
        layer.keyframes.push(snap);
        layer.keyframes.sort((a, b) => a.time - b.time);
      }
    }

    function evalScalarKfs(pkfs, time, fallback) {
      if (!pkfs.length) return fallback;
      if (time <= pkfs[0].time) return pkfs[0].v;
      if (time >= pkfs[pkfs.length - 1].time) return pkfs[pkfs.length - 1].v;
      for (let i = 0; i < pkfs.length - 1; i++) {
        const a = pkfs[i], b = pkfs[i + 1];
        if (time >= a.time && time <= b.time) {
          const raw = (time - a.time) / Math.max(0.0001, b.time - a.time);
          return a.v + (b.v - a.v) * evalSegmentEase(a.kf, raw);
        }
      }
      return fallback;
    }

    // Integrates keyframed speed curves monotonically so speed ramps never jump backwards
    function evalVideoSourceTime(layer, time) {
      const start = layer.start || 0, off = layer.mediaOffset || 0;
      const kfs = layer.keyframes || [];
      if (layer.twixRemapMode === 'frame') {
        const rkfs = kfs.filter(k => (!Array.isArray(k.keys) || k.keys.includes('timeRemap')) && k.timeRemap !== undefined)
          .sort((a, b) => a.time - b.time).map(k => ({ time: k.time, v: k.timeRemap, kf: k }));
        if (rkfs.length) return Math.max(0, evalScalarKfs(rkfs, time, 0) + off);
        return Math.max(0, (layer.timeRemap ?? Math.max(0, time - start)) + off);
      }
      const skfs = kfs.filter(k => (!Array.isArray(k.keys) || k.keys.includes('speed')) && k.speed !== undefined)
        .sort((a, b) => a.time - b.time).map(k => ({ time: k.time, v: Math.max(0.01, k.speed), kf: k }));
      if (!skfs.length) return Math.max(0, (time - start) * (layer.speed || 1) + off);
      if (time <= start) return Math.max(0, off);
      const span = time - start;
      const steps = Math.min(180, Math.max(12, Math.ceil(span * 30)));
      const dt = span / steps;
      let acc = 0, prevV = evalScalarKfs(skfs, start, layer.speed || 1);
      for (let i = 1; i <= steps; i++) {
        const curV = evalScalarKfs(skfs, start + i * dt, layer.speed || 1);
        acc += (prevV + curV) * 0.5 * dt;
        prevV = curV;
      }
      return Math.max(0, acc + off);
    }

    function evalVideoInstantRate(layer, time) {
      if (layer.twixRemapMode === 'frame') {
        const eps = 1 / 60;
        const t0 = evalVideoSourceTime(layer, Math.max(layer.start || 0, time - eps));
        const t1 = evalVideoSourceTime(layer, time + eps);
        return Math.max(0, (t1 - t0) / (2 * eps));
      }
      return Math.max(0.01, layer.speed || 1);
    }

    function evaluateAll() {
      if (!app.project) return;
      app.project.layers.forEach(l => evalLayer(l, app.time));
      syncHierarchyAndTransforms();
    }

    function formatTimecode(sec, fps = 30) {
      const s = Math.max(0, sec);
      const mins = Math.floor(s / 60);
      const secs = Math.floor(s % 60);
      const frames = Math.floor((s - Math.floor(s)) * fps);
      return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(frames).padStart(2, '0')}`;
    }
