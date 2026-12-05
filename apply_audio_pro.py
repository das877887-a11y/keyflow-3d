import os, shutil, subprocess, sys

BACKUP = ".bak_audio_pro"
FILES = [
    "js/45-audio-mix.js",
    "js/06-keyframe-engine.js",
    "js/13-inspector-drawer.js",
    "js/18-move-panel.js",
    "js/19-graph-editor.js",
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

# 1. Replace js/45-audio-mix.js with full DSP, Metering, Normalize, Mic Recorder & Offline WAV Export
AUDIO_MIX_JS = r"""/* 45. AUDIO PRO ENGINE: 5-Band Filter Curve EQ + HPF, Full Compressor, Solo/Mute,
   Volume Envelope Keyframes, Peak Normalize (-1 dB), Live dB Meter, Mic Recorder & WAV Mixdown. */
(function () {
  const ctxMap = new WeakMap();
  let sharedCtx = null, masterGain = null, masterLimit = null, masterAnalyser = null;
  let masterVol = 1, meterBuf = null;
  let eqRef = null;
  const rec = { active: false, mono: true, gain: 1, rate: 48000, stream: null, mr: null, chunks: [], analyser: null, gainNode: null, startAt: 0 };

  function dbToLin(db) { return Math.pow(10, db / 20); }
  function clampN(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function ensureCtx() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!sharedCtx) {
      sharedCtx = new AC();
      masterGain = sharedCtx.createGain();
      masterGain.gain.value = masterVol;
      masterLimit = sharedCtx.createDynamicsCompressor();
      masterLimit.threshold.value = -0.5;
      masterLimit.knee.value = 3;
      masterLimit.ratio.value = 20;
      masterLimit.attack.value = 0.002;
      masterLimit.release.value = 0.08;
      masterAnalyser = sharedCtx.createAnalyser();
      masterAnalyser.fftSize = 512;
      masterAnalyser.smoothingTimeConstant = 0.7;
      masterGain.connect(masterLimit);
      masterLimit.connect(masterAnalyser);
      masterAnalyser.connect(sharedCtx.destination);
    }
    if (sharedCtx.state === 'suspended') sharedCtx.resume().catch(() => {});
    return sharedCtx;
  }

  ['pointerdown', 'touchstart', 'click'].forEach(ev =>
    window.addEventListener(ev, () => {
      if (sharedCtx && sharedCtx.state === 'suspended') sharedCtx.resume().catch(() => {});
    }, { passive: true, capture: true })
  );

  function defaults(layer) {
    layer.fadeIn = Number.isFinite(layer.fadeIn) ? layer.fadeIn : 0;
    layer.fadeOut = Number.isFinite(layer.fadeOut) ? layer.fadeOut : 0;
    layer.pan = Number.isFinite(layer.pan) ? layer.pan : 0;
    layer.hpf = Number.isFinite(layer.hpf) ? layer.hpf : 0;
    layer.eqLow = Number.isFinite(layer.eqLow) ? layer.eqLow : 0;
    layer.eqMid = Number.isFinite(layer.eqMid) ? layer.eqMid : 0;
    layer.eqPres = Number.isFinite(layer.eqPres) ? layer.eqPres : 0;
    layer.eqHigh = Number.isFinite(layer.eqHigh) ? layer.eqHigh : 0;
    layer.normDb = Number.isFinite(layer.normDb) ? layer.normDb : 0;
    layer.comp = Boolean(layer.comp);
    layer.compThresh = Number.isFinite(layer.compThresh) ? layer.compThresh : -22;
    layer.compRatio = Number.isFinite(layer.compRatio) ? layer.compRatio : 3;
    layer.compAttack = Number.isFinite(layer.compAttack) ? layer.compAttack : 0.01;
    layer.compRelease = Number.isFinite(layer.compRelease) ? layer.compRelease : 0.15;
    layer.compMakeup = Number.isFinite(layer.compMakeup) ? layer.compMakeup : 3;
    layer.solo = Boolean(layer.solo);
    return layer;
  }

  function hasAnySolo() {
    if (!window.app || !app.project || !Array.isArray(app.project.layers)) return false;
    return app.project.layers.some(l => (l.type === 'audio' || l.type === 'video') && l.solo);
  }

  function isMuted(layer) {
    if (!layer) return true;
    if (layer.muted || (window.app && app.kfMute)) return true;
    return hasAnySolo() && !layer.solo;
  }

  function hasDsp(layer) {
    return (layer.hpf || 0) >= 20 || layer.eqLow || layer.eqMid || layer.eqPres || layer.eqHigh ||
      layer.comp || layer.pan || layer.normDb || (layer.volume ?? 1) > 1.001;
  }

  function getClipDur(layer, el) {
    if (Number.isFinite(layer.end)) return Math.max(0.05, layer.end - (layer.start || 0));
    if (Number.isFinite(layer.duration) && layer.duration > 0) return layer.duration;
    const speed = layer.speed || 1;
    return el && Number.isFinite(el.duration) && el.duration > 0 ? Math.max(0.05, el.duration / speed) : 0;
  }

  function wireNodes(ctx, src, dest) {
    const hpf = ctx.createBiquadFilter(); hpf.type = 'allpass'; hpf.frequency.value = 100; hpf.Q.value = 0.707;
    const low = ctx.createBiquadFilter(); low.type = 'lowshelf'; low.frequency.value = 180;
    const mid = ctx.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 1000; mid.Q.value = 1.0;
    const pres = ctx.createBiquadFilter(); pres.type = 'peaking'; pres.frequency.value = 4500; pres.Q.value = 1.2;
    const high = ctx.createBiquadFilter(); high.type = 'highshelf'; high.frequency.value = 8500;
    const comp = ctx.createDynamicsCompressor();
    comp.knee.value = 12; comp.attack.value = 0.01; comp.release.value = 0.15;
    const pan = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
    const gain = ctx.createGain();
    src.connect(hpf); hpf.connect(low); low.connect(mid); mid.connect(pres); pres.connect(high); high.connect(comp);
    if (pan) { comp.connect(pan); pan.connect(gain); } else { comp.connect(gain); }
    gain.connect(dest);
    return { ctx, hpf, low, mid, pres, high, comp, pan, gain };
  }

  function getChain(el) {
    if (!el) return null;
    if (ctxMap.has(el)) return ctxMap.get(el);
    const ctx = ensureCtx();
    if (!ctx) return null;
    // shortcut: one MediaElementAudioSourceNode per element; recreate if browser resets context
    try {
      const src = ctx.createMediaElementSource(el);
      const chain = wireNodes(ctx, src, masterGain);
      ctxMap.set(el, chain);
      return chain;
    } catch {
      return null;
    }
  }

  function setFilterParams(chain, layer, now, instant) {
    const set = (p, v) => instant ? p.setValueAtTime(v, now) : p.setTargetAtTime(v, now, 0.015);
    const hpfOn = (layer.hpf || 0) >= 20;
    chain.hpf.type = hpfOn ? 'highpass' : 'allpass';
    if (hpfOn) set(chain.hpf.frequency, clampN(layer.hpf, 20, 300));
    set(chain.low.gain, clampN(layer.eqLow || 0, -12, 12));
    set(chain.mid.gain, clampN(layer.eqMid || 0, -12, 12));
    set(chain.pres.gain, clampN(layer.eqPres || 0, -12, 12));
    set(chain.high.gain, clampN(layer.eqHigh || 0, -12, 12));
    set(chain.comp.threshold, layer.comp ? clampN(layer.compThresh, -50, 0) : 0);
    set(chain.comp.ratio, layer.comp ? clampN(layer.compRatio, 1, 20) : 1);
    set(chain.comp.attack, clampN(layer.compAttack, 0.001, 0.5));
    set(chain.comp.release, clampN(layer.compRelease, 0.05, 1.0));
    if (chain.pan) set(chain.pan.pan, clampN(layer.pan || 0, -1, 1));
  }

  function evalFade(layer, appTime, dur) {
    const rel = Math.max(0, appTime - (layer.start || 0));
    let f = 1;
    if (layer.fadeIn > 0 && rel < layer.fadeIn) f = Math.min(f, Math.max(0, rel / layer.fadeIn));
    if (layer.fadeOut > 0 && dur > 0 && rel > dur - layer.fadeOut) {
      f = Math.min(f, Math.max(0, (dur - rel) / layer.fadeOut));
    }
    return f;
  }

  function evalVolumeAt(layer, t) {
    const kfs = (layer.keyframes || []).filter(k => (!Array.isArray(k.keys) || k.keys.includes('volume')) && k.volume !== undefined);
    if (!kfs.length) return layer.volume ?? 1;
    kfs.sort((a, b) => a.time - b.time);
    if (t <= kfs[0].time) return kfs[0].volume;
    if (t >= kfs[kfs.length - 1].time) return kfs[kfs.length - 1].volume;
    for (let i = 0; i < kfs.length - 1; i++) {
      const a = kfs[i], b = kfs[i + 1];
      if (t >= a.time && t <= b.time) {
        const raw = (t - a.time) / Math.max(0.0001, b.time - a.time);
        const e = typeof evalSegmentEase === 'function' ? evalSegmentEase(a, raw) : raw;
        return a.volume + (b.volume - a.volume) * e;
      }
    }
    return layer.volume ?? 1;
  }

  function applyMix(layer, el, appTime, dur) {
    if (!layer || (layer.type !== 'audio' && layer.type !== 'video') || !el) return;
    defaults(layer);
    const muted = isMuted(layer);
    const baseVol = muted ? 0 : clampN(layer.volume ?? 1, 0, 2);
    const normLin = dbToLin(clampN(layer.normDb || 0, -24, 24));
    const makeup = layer.comp ? dbToLin(clampN(layer.compMakeup || 0, 0, 18)) : 1;
    const gainVal = baseVol * evalFade(layer, appTime || 0, dur || 0) * normLin * makeup;
    const needChain = layer.type === 'audio' || ctxMap.has(el) || hasDsp(layer) ||
      (window.app && app.activeTool === 'volume' && app.selectedId === layer.id);
    const chain = needChain ? getChain(el) : null;
    if (!chain) {
      el.volume = clampN(gainVal * masterVol, 0, 1);
      return;
    }
    if (chain.ctx.state === 'suspended') chain.ctx.resume().catch(() => {});
    if (el.volume !== 1) el.volume = 1;
    const now = chain.ctx.currentTime;
    setFilterParams(chain, layer, now, false);
    chain.gain.gain.setTargetAtTime(Math.max(0, gainVal), now, 0.015);
  }

  function applyNow(layer) {
    ensureCtx();
    if (!layer || (layer.type !== 'audio' && layer.type !== 'video') || typeof runtimeMedia === 'undefined') return;
    const entry = runtimeMedia.get(layer.id);
    if (entry && entry.el) applyMix(layer, entry.el, (window.app && app.time) || 0, getClipDur(layer, entry.el));
  }

  function applyAll() {
    if (!window.app || !app.project) return;
    app.project.layers.forEach(l => {
      if (l.type === 'audio' || l.type === 'video') applyNow(l);
    });
  }

  function setMasterVol(v) {
    masterVol = clampN(v, 0, 1.5);
    if (masterGain && sharedCtx) masterGain.gain.setTargetAtTime(masterVol, sharedCtx.currentTime, 0.015);
    applyAll();
  }
  function getMasterVol() { return masterVol; }

  function getLevelDb() {
    const an = rec.active && rec.analyser ? rec.analyser : masterAnalyser;
    if (!an) return { peakDb: -60, rmsDb: -60, clipping: false };
    if (!meterBuf || meterBuf.length !== an.fftSize) meterBuf = new Float32Array(an.fftSize);
    an.getFloatTimeDomainData(meterBuf);
    let peak = 0, sum = 0;
    for (let i = 0; i < meterBuf.length; i++) {
      const a = Math.abs(meterBuf[i]);
      if (a > peak) peak = a;
      sum += a * a;
    }
    const rms = Math.sqrt(sum / meterBuf.length);
    return {
      peakDb: peak > 1e-4 ? clampN(20 * Math.log10(peak), -60, 3) : -60,
      rmsDb: rms > 1e-4 ? clampN(20 * Math.log10(rms), -60, 3) : -60,
      clipping: peak >= 0.98
    };
  }

  function getEqCurve(layer, numPts) {
    const N = numPts || 64;
    const freqs = new Float32Array(N);
    for (let i = 0; i < N; i++) freqs[i] = 20 * Math.pow(1000, i / (N - 1));
    const total = new Float32Array(N);
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OAC) return { freqs, db: total };
    if (!eqRef) {
      const oc = new OAC(1, 1, 48000);
      const hpf = oc.createBiquadFilter(); hpf.Q.value = 0.707;
      const low = oc.createBiquadFilter(); low.type = 'lowshelf'; low.frequency.value = 180;
      const mid = oc.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 1000; mid.Q.value = 1.0;
      const pres = oc.createBiquadFilter(); pres.type = 'peaking'; pres.frequency.value = 4500; pres.Q.value = 1.2;
      const high = oc.createBiquadFilter(); high.type = 'highshelf'; high.frequency.value = 8500;
      eqRef = [hpf, low, mid, pres, high];
    }
    defaults(layer);
    eqRef[0].type = (layer.hpf || 0) >= 20 ? 'highpass' : 'allpass';
    eqRef[0].frequency.value = clampN(layer.hpf || 100, 20, 300);
    eqRef[1].gain.value = clampN(layer.eqLow, -12, 12);
    eqRef[2].gain.value = clampN(layer.eqMid, -12, 12);
    eqRef[3].gain.value = clampN(layer.eqPres, -12, 12);
    eqRef[4].gain.value = clampN(layer.eqHigh, -12, 12);
    const mag = new Float32Array(N), ph = new Float32Array(N);
    eqRef.forEach(flt => {
      flt.getFrequencyResponse(freqs, mag, ph);
      for (let i = 0; i < N; i++) total[i] += 20 * Math.log10(Math.max(1e-4, mag[i]));
    });
    return { freqs, db: total };
  }

  async function decodeLayerAudio(layer) {
    let blob = (layer.mediaKey && typeof mediaDB !== 'undefined' && mediaDB.get) ? await mediaDB.get(layer.mediaKey) : null;
    if (!blob && layer.mediaSrc) blob = await (await fetch(layer.mediaSrc)).blob();
    if (!blob) throw new Error('No audio source');
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const ctx = new OAC(1, 1, 44100);
    const ab = await blob.arrayBuffer();
    return await new Promise((ok, no) => ctx.decodeAudioData(ab, ok, no));
  }

  async function normalize(layer, targetDb = -1.0) {
    defaults(layer);
    const buf = await decodeLayerAudio(layer);
    let peak = 0;
    for (let ch = 0; ch < buf.numberOfChannels; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < d.length; i++) {
        const a = Math.abs(d[i]);
        if (a > peak) peak = a;
      }
    }
    if (peak < 1e-5) { if (typeof showToast === 'function') showToast('Clip audio is silent'); return null; }
    const db = clampN(targetDb - 20 * Math.log10(peak), -24, 24);
    layer.normDb = Number(db.toFixed(1));
    applyNow(layer);
    if (typeof saveProjects === 'function') saveProjects();
    return layer.normDb;
  }

  async function recStart() {
    if (rec.active) return false;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (typeof showToast === 'function') showToast('Mic requires Chrome on localhost/HTTPS');
      return false;
    }
    const ctx = ensureCtx();
    if (!ctx) return false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: rec.mono ? 1 : 2, echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      });
      const src = ctx.createMediaStreamSource(stream);
      const gn = ctx.createGain(); gn.gain.value = rec.gain;
      const an = ctx.createAnalyser(); an.fftSize = 512; an.smoothingTimeConstant = 0.6;
      const dest = ctx.createMediaStreamDestination();
      src.connect(gn); gn.connect(an); gn.connect(dest);
      const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
      const mr = mime ? new MediaRecorder(dest.stream, { mimeType: mime }) : new MediaRecorder(dest.stream);
      rec.chunks = [];
      mr.ondataavailable = e => { if (e.data && e.data.size > 0) rec.chunks.push(e.data); };
      mr.start(150);
      rec.stream = stream; rec.mr = mr; rec.analyser = an; rec.gainNode = gn;
      rec.active = true; rec.startAt = performance.now();
      return true;
    } catch {
      if (typeof showToast === 'function') showToast('Mic permission denied');
      return false;
    }
  }

  function recStop() {
    if (!rec.active || !rec.mr) return Promise.resolve(null);
    return new Promise(resolve => {
      const elapsed = Math.max(0.2, (performance.now() - rec.startAt) / 1000);
      const mr = rec.mr;
      mr.onstop = async () => {
        const blob = new Blob(rec.chunks, { type: mr.mimeType || 'audio/webm' });
        if (rec.stream) rec.stream.getTracks().forEach(t => t.stop());
        rec.active = false; rec.stream = null; rec.mr = null; rec.analyser = null; rec.gainNode = null;
        let dur = elapsed;
        try {
          const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
          const b = await new Promise((ok, no) => new OAC(1, 1, 44100).decodeAudioData(blob.arrayBuffer ? null : null, ok, no));
          if (b && b.duration) dur = b.duration;
        } catch {}
        try {
          const ab = await blob.arrayBuffer();
          const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
          const b = await new Promise((ok, no) => new OAC(1, 1, 44100).decodeAudioData(ab, ok, no));
          if (b && isFinite(b.duration) && b.duration > 0.05) dur = b.duration;
        } catch {}
        const url = URL.createObjectURL(blob);
        const key = 'rec-' + Date.now();
        try {
          if (typeof mediaDB !== 'undefined') {
            if (typeof mediaDB.put === 'function') await mediaDB.put(key, blob);
            else if (typeof mediaDB.set === 'function') await mediaDB.set(key, blob);
          }
        } catch {}
        if (window.app && app.project && typeof addLayerToProject === 'function') {
          const n = app.project.layers.filter(l => l.type === 'audio').length + 1;
          const st = Number((app.time || 0).toFixed(3));
          const en = Number((st + dur).toFixed(3));
          if (typeof ensureProjectDuration === 'function') ensureProjectDuration(en);
          const id = 'aud-' + app.project.nextLayerId++;
          addLayerToProject(defaultLayerProps({
            id, type: 'audio', name: `Voiceover ${n}`,
            mediaSrc: url, mediaKey: key, start: st, end: en, duration: dur, volume: 1
          }), 'volume');
        }
        resolve({ blob, dur, url });
      };
      try { mr.stop(); } catch { rec.active = false; resolve(null); }
    });
  }

  function encodeWav(audioBuf) {
    const ch = Math.min(2, audioBuf.numberOfChannels), len = audioBuf.length, sr = audioBuf.sampleRate;
    const bytes = len * ch * 2;
    const out = new ArrayBuffer(44 + bytes), dv = new DataView(out);
    const wr = (off, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(off + i, s.charCodeAt(i)); };
    wr(0, 'RIFF'); dv.setUint32(4, 36 + bytes, true); wr(8, 'WAVE');
    wr(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true);
    dv.setUint16(22, ch, true); dv.setUint32(24, sr, true);
    dv.setUint32(28, sr * ch * 2, true); dv.setUint16(32, ch * 2, true); dv.setUint16(34, 16, true);
    wr(36, 'data'); dv.setUint32(40, bytes, true);
    const chans = Array.from({ length: ch }, (_, c) => audioBuf.getChannelData(c));
    let o = 44;
    for (let i = 0; i < len; i++) {
      for (let c = 0; c < ch; c++) {
        const s = clampN(chans[c][i], -1, 1);
        dv.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
        o += 2;
      }
    }
    return new Blob([out], { type: 'audio/wav' });
  }

  async function exportWav(sampleRate) {
    if (!window.app || !app.project) return;
    const sr = sampleRate || rec.rate || 48000;
    const layers = app.project.layers.filter(l => (l.type === 'audio' || l.type === 'video') && l.visible !== false && l.mediaSrc && !isMuted(l));
    if (!layers.length) { if (typeof showToast === 'function') showToast('No audible clips to export'); return; }
    const dur = Math.max(0.2, app.project.duration || Math.max(...layers.map(l => l.end || l.duration || 5)));
    if (typeof showToast === 'function') showToast(`Mixing ${sr / 1000}kHz WAV...`);
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const off = new OAC(2, Math.ceil(dur * sr), sr);
    const mGain = off.createGain(); mGain.gain.value = masterVol;
    const mLim = off.createDynamicsCompressor();
    mLim.threshold.value = -0.5; mLim.knee.value = 3; mLim.ratio.value = 20; mLim.attack.value = 0.002; mLim.release.value = 0.08;
    mGain.connect(mLim); mLim.connect(off.destination);

    let added = 0;
    for (const l of layers) {
      defaults(l);
      let buf;
      try { buf = await decodeLayerAudio(l); } catch { continue; }
      const st = Math.max(0, l.start || 0);
      const cdur = Math.min(dur - st, getClipDur(l, { duration: buf.duration }));
      if (cdur <= 0.02) continue;
      const src = off.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = clampN(l.speed || 1, 0.1, 4);
      const chain = wireNodes(off, src, mGain);
      setFilterParams(chain, l, 0, true);
      const normLin = dbToLin(clampN(l.normDb || 0, -24, 24));
      const makeup = l.comp ? dbToLin(clampN(l.compMakeup || 0, 0, 18)) : 1;
      const pts = Math.max(2, Math.min(1200, Math.ceil(cdur * 30)));
      const curve = new Float32Array(pts);
      for (let i = 0; i < pts; i++) {
        const tAbs = st + (cdur * i) / (pts - 1);
        curve[i] = clampN(evalVolumeAt(l, tAbs), 0, 2) * evalFade(l, tAbs, cdur) * normLin * makeup;
      }
      chain.gain.gain.setValueCurveAtTime(curve, st, cdur);
      src.start(st, Math.max(0, l.mediaOffset || 0), cdur * src.playbackRate.value);
      added++;
    }
    if (!added) { if (typeof showToast === 'function') showToast('No decodable audio tracks'); return; }
    const rendered = await off.startRendering();
    const wav = encodeWav(rendered);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(wav);
    a.download = ((app.project.name || 'keyflow').replace(/[^\w-]+/g, '_') + '_mix.wav');
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 15000);
    if (typeof showToast === 'function') showToast('Exported mixed WAV');
  }

  if (typeof syncMediaTime === 'function') {
    const prevSync = syncMediaTime;
    syncMediaTime = function (layer, isActiveInTimeline) {
      prevSync(layer, isActiveInTimeline);
      if (layer && (layer.type === 'audio' || layer.type === 'video') && typeof runtimeMedia !== 'undefined') {
        const entry = runtimeMedia.get(layer.id);
        if (entry && entry.el) applyMix(layer, entry.el, (window.app && app.time) || 0, getClipDur(layer, entry.el));
      }
    };
  }

  console.assert(evalFade({ start: 2, fadeIn: 1, fadeOut: 1 }, 2.5, 5) === 0.5, 'fadeIn failed');
  console.assert(evalFade({ start: 2, fadeIn: 1, fadeOut: 1 }, 6.5, 5) === 0.5, 'fadeOut failed');
  console.assert(getClipDur({ start: 1, duration: 4 }, null) === 4, 'getClipDur failed');
  console.assert(Math.abs(dbToLin(0) - 1) < 1e-6 && Math.abs(dbToLin(-6) - 0.501187) < 0.01, 'dbToLin failed');
  console.assert(encodeWav({ numberOfChannels: 2, length: 4, sampleRate: 48000, getChannelData: () => new Float32Array(4) }).size === 60, 'encodeWav failed');

  window.kfMix = {
    defaults, evalFade, evalVolumeAt, applyMix, applyNow, applyAll, ensureCtx,
    getLevelDb, getEqCurve, normalize, exportWav, rec,
    recStart, recStop,
    setMicGain: v => { rec.gain = clampN(v, 0, 2); if (rec.gainNode && sharedCtx) rec.gainNode.gain.setTargetAtTime(rec.gain, sharedCtx.currentTime, 0.015); },
    setMasterVol, getMasterVol, hasAnySolo, isMuted
  };
})();
"""

with open("js/45-audio-mix.js", "w", encoding="utf-8") as f:
    f.write(AUDIO_MIX_JS)
print("OK: js/45-audio-mix.js")

# 2. js/06-keyframe-engine.js: add keyframable 'volume'
with open("js/06-keyframe-engine.js", "r", encoding="utf-8") as f:
    s06 = f.read()

if "'volume'" not in s06:
    if "'speed', 'timeRemap'];" in s06:
        patch_file("js/06-keyframe-engine.js", [
            (
                "'speed', 'timeRemap'];",
                "'speed', 'timeRemap', 'volume'];"
            ),
            (
                "      if (app.activeTool === 'speed') {\n"
                "        return layer.twixRemapMode === 'frame' ? ['timeRemap'] : ['speed'];\n"
                "      }",
                "      if (app.activeTool === 'speed') {\n"
                "        return layer.twixRemapMode === 'frame' ? ['timeRemap'] : ['speed'];\n"
                "      }\n"
                "      if (app.activeTool === 'volume') return ['volume'];"
            ),
            (
                "      if (pList && pList.includes('timeRemap')) snap.timeRemap = layer.timeRemap ?? 0;",
                "      if (pList && pList.includes('timeRemap')) snap.timeRemap = layer.timeRemap ?? 0;\n"
                "      if (pList && pList.includes('volume')) snap.volume = layer.volume ?? 1;"
            ),
            (
                "          if (prev.timeRemap !== undefined) snap.timeRemap = prev.timeRemap;",
                "          if (prev.timeRemap !== undefined) snap.timeRemap = prev.timeRemap;\n"
                "          if (prev.volume !== undefined) snap.volume = prev.volume;"
            ),
        ])
    else:
        patch_file("js/06-keyframe-engine.js", [
            (
                "'flareIntensity'];",
                "'flareIntensity', 'volume'];"
            ),
            (
                "      if (app.activeTool === 'move' && typeof mvFocusedKfMeta === 'function') {\n"
                "        return mvFocusedKfMeta().props;\n"
                "      }\n"
                "      return null;",
                "      if (app.activeTool === 'move' && typeof mvFocusedKfMeta === 'function') {\n"
                "        return mvFocusedKfMeta().props;\n"
                "      }\n"
                "      if (app.activeTool === 'volume') return ['volume'];\n"
                "      return null;"
            ),
            (
                "      if (layer.type === 'vector' && Array.isArray(layer.points)) { snap.points = JSON.parse(JSON.stringify(layer.points)); }",
                "      if (layer.type === 'vector' && Array.isArray(layer.points)) { snap.points = JSON.parse(JSON.stringify(layer.points)); }\n"
                "      if (pList && pList.includes('volume')) snap.volume = layer.volume ?? 1;"
            ),
            (
                "          if (prev.interp) snap.interp = prev.interp;\n"
                "          layer.keyframes[idx] = snap;",
                "          if (prev.interp) snap.interp = prev.interp;\n"
                "          if (prev.volume !== undefined) snap.volume = prev.volume;\n"
                "          layer.keyframes[idx] = snap;"
            ),
        ])
else:
    print("SKIP: js/06-keyframe-engine.js already has volume")

# 3. js/13-inspector-drawer.js: route volume tool to openAudioPanel()
with open("js/13-inspector-drawer.js", "r", encoding="utf-8") as f:
    s13 = f.read()
if "openAudioPanel" not in s13:
    anchor13 = (
        "      if (app.activeTool === 'speed' && typeof openSpeedPanel === 'function') {\n"
        "        inspectorDrawer.classList.remove('open');\n"
        "        inspectorDrawer.innerHTML = '';\n"
        "        closeTextPanel();\n"
        "        closeSolidPanel();\n"
        "        closeVectorPanel();\n"
        "        closeCameraPanel();\n"
        "        openSpeedPanel();\n"
        "        return;\n"
        "      }"
    )
    fallback13 = (
        "      if (app.activeTool === 'move' && typeof openMovePanel === 'function') {\n"
        "        inspectorDrawer.classList.remove('open');\n"
        "        inspectorDrawer.innerHTML = '';\n"
        "        closeTextPanel();\n"
        "        closeSolidPanel();\n"
        "      closeVectorPanel();\n"
        "      closeCameraPanel();\n"
        "        openMovePanel();\n"
        "        return;\n"
        "      }"
    )
    tgt13 = anchor13 if anchor13 in s13 else fallback13
    patch_file("js/13-inspector-drawer.js", [(
        tgt13,
        tgt13 + "\n"
        "      if (app.activeTool === 'volume' && typeof openAudioPanel === 'function') {\n"
        "        inspectorDrawer.classList.remove('open');\n"
        "        inspectorDrawer.innerHTML = '';\n"
        "        closeTextPanel();\n"
        "        closeSolidPanel();\n"
        "        closeVectorPanel();\n"
        "        closeCameraPanel();\n"
        "        openAudioPanel();\n"
        "        return;\n"
        "      }"
    )])
else:
    print("SKIP: js/13-inspector-drawer.js already wired")

# 4. js/19-graph-editor.js: volume envelope graph editor
with open("js/19-graph-editor.js", "r", encoding="utf-8") as f:
    s19 = f.read()
if "openVolumeGraphEditor" not in s19:
    a19 = "    } else if (geState.returnPanel === 'speed' && typeof openSpeedPanel === 'function') {\n      openSpeedPanel();"
    f19 = "    } else if (geState.returnPanel === 'mask' && typeof openMaskPanel === 'function') {\n      openMaskPanel();"
    t19 = a19 if a19 in s19 else f19
    b19 = "window.openSpeedGraphEditor = openSpeedGraphEditor;" if "window.openSpeedGraphEditor" in s19 else "window.openMaskGraphEditor = openMaskGraphEditor;"
    patch_file("js/19-graph-editor.js", [
        (
            t19,
            t19 + "\n    } else if (geState.returnPanel === 'volume' && typeof openAudioPanel === 'function') {\n      openAudioPanel();"
        ),
        (
            b19,
            b19 + "\n\n"
            "function openVolumeGraphEditor() {\n"
            "  const sel = getSelectedLayer();\n"
            "  if (!sel) return;\n"
            "  const kfs = (sel.keyframes || []).filter(k => kfHasProps(k, ['volume']));\n"
            "  if (kfs.length < 2) { showToast('Add at least 2 volume keyframes first'); return; }\n"
            "  inspectorDrawer.classList.remove('open');\n"
            "  openGraphEditor();\n"
            "  geState.returnPanel = 'volume';\n"
            "  geState.tab = 'ease';\n"
            "  requestAnimationFrame(refreshGraphEditor);\n"
            "}\n"
            "window.openVolumeGraphEditor = openVolumeGraphEditor;"
        ),
    ])
else:
    print("SKIP: js/19-graph-editor.js already wired")

# 5. js/18-move-panel.js: hook audio mode + Move-style Audio Pro panel
AUDIO_PANEL_CODE = r"""

/* ===== 18c. AUDIO PRO PANEL (REUSES MOVE PANEL SHELL) ===== */
const auState = { tab: 'mix', fadeSide: 'fadeIn', dials: [], sig: '', meterRaf: 0 };

(function () {
  if (document.getElementById('auPanelCss')) return;
  const s = document.createElement('style');
  s.id = 'auPanelCss';
  s.textContent = [
    '.au-meter{display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:12px;background:rgba(128,128,128,0.10)}',
    '.au-meter-lbl{font-size:10.5px;font-weight:700;opacity:.75;min-width:34px}',
    '.au-meter-track{position:relative;flex:1;height:8px;border-radius:99px;background:rgba(0,0,0,0.22);overflow:hidden}',
    '.au-meter-fill{height:100%;width:0%;border-radius:99px;background:linear-gradient(90deg,#22c55e 0%,#8FE3C6 65%,#f59e0b 85%,#ef4444 100%);transition:width 45ms linear}',
    '.au-meter-db{font-size:10.5px;font-family:ui-monospace,monospace;min-width:42px;text-align:right;opacity:.85}',
    '.au-meter-db.clip{color:#ef4444;font-weight:800}',
    '.au-eq-cvs{width:100%;height:78px;border-radius:12px;background:rgba(0,0,0,0.16);display:block}',
    '.au-rec-on{background:#ef4444!important;color:#fff!important;border-color:#ef4444!important}'
  ].join('\n');
  document.head.appendChild(s);
})();

function auStopMeter() {
  if (auState.meterRaf) { cancelAnimationFrame(auState.meterRaf); auState.meterRaf = 0; }
}

function auStartMeter() {
  auStopMeter();
  const loop = () => {
    if (!movePanel.classList.contains('open') || movePanel.dataset.mode !== 'audio') { auState.meterRaf = 0; return; }
    const fill = movePanel.querySelector('#auMeterFill');
    const txt = movePanel.querySelector('#auMeterDb');
    const lbl = movePanel.querySelector('#auMeterLbl');
    if (fill && txt && window.kfMix) {
      const m = kfMix.getLevelDb();
      const pct = clamp(((m.peakDb + 60) / 60) * 100, 0, 100);
      fill.style.width = pct.toFixed(1) + '%';
      txt.textContent = m.peakDb <= -59 ? '-∞ dB' : m.peakDb.toFixed(1) + ' dB';
      txt.classList.toggle('clip', m.clipping);
      if (lbl) lbl.textContent = kfMix.rec.active ? 'MIC' : 'OUT';
    }
    auState.meterRaf = requestAnimationFrame(loop);
  };
  auState.meterRaf = requestAnimationFrame(loop);
}

function auDrawEq(sel) {
  const c = movePanel.querySelector('#auEqCanvas');
  if (!c || !window.kfMix || !sel) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = c.clientWidth || 260, h = c.clientHeight || 78;
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  const ctx = c.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const midY = h * 0.5;
  ctx.strokeStyle = 'rgba(143,227,198,0.18)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, midY); ctx.lineTo(w, midY); ctx.stroke();
  [100, 1000, 4500, 10000].forEach(f => {
    const x = (Math.log10(f / 20) / 3) * w;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  });
  const { db } = kfMix.getEqCurve(sel, 72);
  ctx.beginPath();
  for (let i = 0; i < db.length; i++) {
    const x = (i / (db.length - 1)) * w;
    const y = clamp(midY - (db[i] / 15) * (h * 0.42), 4, h - 4);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = '#8FE3C6'; ctx.lineWidth = 2; ctx.stroke();
  ctx.lineTo(w, midY); ctx.lineTo(0, midY); ctx.closePath();
  ctx.fillStyle = 'rgba(143,227,198,0.15)'; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.font = '9px ui-monospace,monospace';
  ctx.fillText('100', (Math.log10(100 / 20) / 3) * w + 2, h - 4);
  ctx.fillText('1k', (Math.log10(1000 / 20) / 3) * w + 2, h - 4);
  ctx.fillText('4.5k', (Math.log10(4500 / 20) / 3) * w + 2, h - 4);
  ctx.fillText('10k', (Math.log10(10000 / 20) / 3) * w + 2, h - 4);
}

function auApplyDuck(sel) {
  pushHistory();
  const t = Number((app.time || 0).toFixed(3));
  const cur = sel.volume ?? 1;
  const duck = Number(clamp(cur * 0.28, 0.08, 0.5).toFixed(2));
  const pts = [
    [Math.max(sel.start || 0, t - 0.35), cur],
    [t, duck],
    [t + 1.8, duck],
    [t + 2.25, cur]
  ];
  pts.forEach(([tm, v]) => { sel.volume = v; upsertKeyframe(sel, tm, ['volume']); });
  evaluateAll(); renderTimeline(); saveProjects(); refreshAudioPanel();
  showToast('Duck fade envelope added');
}

function auApplyVoicePolish(sel) {
  if (!window.kfMix) return;
  pushHistory(); kfMix.defaults(sel);
  sel.hpf = 100; sel.eqLow = 2; sel.eqMid = 0; sel.eqPres = 3.5; sel.eqHigh = 2.5;
  sel.comp = true; sel.compThresh = -22; sel.compRatio = 3; sel.compAttack = 0.01; sel.compRelease = 0.12; sel.compMakeup = 3;
  kfMix.applyNow(sel); saveProjects(); refreshAudioPanel();
  showToast('Voice Polish (100Hz HPF + EQ + 3:1 Comp)');
}

function auSyncKfBtn() {
  const btn = movePanel.querySelector('#auKfBtn');
  if (!btn) return;
  const sel = getSelectedLayer();
  const kfs = (sel && sel.keyframes) || [];
  const idx = sel ? findKfIndex(sel, app.time, ['volume']) : -1;
  const onKf = idx >= 0;
  btn.classList.toggle('kf-remove', Boolean(onKf));
  btn.classList.toggle('kf-add', Boolean(sel && !onKf));
  btn.title = onKf ? 'Remove Volume Keyframe' : 'Add Volume Envelope Point';
  const dot = movePanel.querySelector('[data-au-kfi]');
  if (dot) {
    const has = kfs.some(k => kfHasProps(k, ['volume']));
    dot.style.opacity = has ? '1' : '0';
    dot.style.background = onKf ? '#8FE3C6' : 'rgba(143,227,198,0.45)';
    dot.style.boxShadow = onKf ? '0 0 6px #8FE3C6' : 'none';
  }
  const eBtn = movePanel.querySelector('#auEaseBtn');
  if (eBtn) eBtn.classList.toggle('active', kfs.filter(k => kfHasProps(k, ['volume'])).length >= 2);
}

function refreshAudioPanel() {
  if (!movePanel.classList.contains('open') || movePanel.dataset.mode !== 'audio') return;
  const sel = getSelectedLayer();
  if (!sel) { closeMovePanel(); return; }
  if (window.kfMix) kfMix.defaults(sel);
  auState.dials.forEach(d => d.render());
  auSyncKfBtn();
  auDrawEq(sel);

  const mBtn = movePanel.querySelector('[data-au-ms="mute"]');
  const sBtn = movePanel.querySelector('[data-au-ms="solo"]');
  if (mBtn) mBtn.classList.toggle('active', Boolean(sel.muted));
  if (sBtn) sBtn.classList.toggle('active', Boolean(sel.solo));
  movePanel.querySelectorAll('[data-au-fside]').forEach(b => {
    const k = b.dataset.auFside;
    b.classList.toggle('active', auState.fadeSide === k);
    b.querySelector('strong').textContent = (sel[k] || 0).toFixed(1) + 's';
  });
  const nBtn = movePanel.querySelector('#auNormBtn');
  if (nBtn) {
    const nd = sel.normDb || 0;
    nBtn.classList.toggle('active', Math.abs(nd) > 0.05);
    nBtn.textContent = Math.abs(nd) > 0.05 ? `Norm ${nd > 0 ? '+' : ''}${nd}dB` : 'Norm -1dB';
  }
  const cBtn = movePanel.querySelector('#auCompToggle');
  if (cBtn) { cBtn.classList.toggle('active', Boolean(sel.comp)); cBtn.textContent = sel.comp ? 'Comp: ON' : 'Comp: OFF'; }
  movePanel.querySelectorAll('[data-au-recbtn]').forEach(b => {
    const on = Boolean(window.kfMix && kfMix.rec.active);
    b.classList.toggle('au-rec-on', on);
    b.textContent = on ? '■ Stop Rec' : '● Rec Mic';
  });
  movePanel.querySelectorAll('[data-au-ch]').forEach(b => b.classList.toggle('active', Boolean(window.kfMix && kfMix.rec.mono) === (b.dataset.auCh === 'mono')));
  movePanel.querySelectorAll('[data-au-sr]').forEach(b => b.classList.toggle('active', Number(b.dataset.auSr) === (window.kfMix ? kfMix.rec.rate : 48000)));
}

function openAudioPanel() {
  const sel = getSelectedLayer();
  if (!sel) { closeMovePanel(); return; }
  if (window.kfMix) kfMix.defaults(sel);
  const sig = [sel.id, sel.type, auState.tab].join('|');

  if (movePanel.dataset.mode !== 'audio') auState.sig = '';
  movePanel.dataset.mode = 'audio';
  mvState.sig = '';
  if (typeof spState !== 'undefined') spState.sig = '';
  movePanel.classList.add('open');
  auStartMeter();
  if (auState.sig === sig) { refreshAudioPanel(); return; }
  auState.sig = sig;
  auState.dials = [];

  movePanel.innerHTML = `
    <div class="mv-rail">
      <div class="mv-rail-top">
        <button class="mv-rail-btn" id="auCloseBtn" title="Close">
          <svg width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg>
        </button>
        <div class="mv-rail-sep"></div>
        <button class="mv-rail-btn" id="auKfBtn" title="Volume Envelope Keyframe">
          <svg width="22" height="22" viewBox="0 0 24 24"><polygon points="12 3 21 12 12 21 3 12"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/></svg>
        </button>
        <button class="mv-rail-btn" id="auEaseBtn" title="Volume Envelope Curve">
          <svg width="21" height="21" viewBox="0 0 24 24"><path d="M4 19V5M4 19h16"/><path d="M5 17c4 0 5-10 14-10"/></svg>
        </button>
      </div>
      <button class="mv-rail-btn" id="auMoreBtn" title="Audio Tools & Export">
        <svg width="20" height="20" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="19" r="1.6" fill="currentColor"/></svg>
      </button>
    </div>
    <div class="mv-main">
      <div class="mv-tabs">
        <button class="mv-tab ${auState.tab === 'mix' ? 'active' : ''}" data-au-tab="mix">Mix</button>
        <button class="mv-tab ${auState.tab === 'eq' ? 'active' : ''}" data-au-tab="eq">EQ</button>
        <button class="mv-tab ${auState.tab === 'comp' ? 'active' : ''}" data-au-tab="comp">Comp &amp; Rec</button>
      </div>
      <div class="mv-body" id="auBody"></div>
    </div>
  `;

  movePanel.querySelector('#auCloseBtn').onclick = () => { app.activeTool = null; renderEditor(); };
  movePanel.querySelector('#auKfBtn').onclick = () => {
    pushHistory();
    const idx = findKfIndex(sel, app.time, ['volume']);
    if (idx >= 0) {
      const k = sel.keyframes[idx];
      if (Array.isArray(k.keys) && k.keys.length > 1) { k.keys = k.keys.filter(x => x !== 'volume'); delete k.volume; }
      else sel.keyframes.splice(idx, 1);
    } else {
      upsertKeyframe(sel, app.time, ['volume']);
    }
    evaluateAll(); renderTimeline(); saveProjects(); refreshAudioPanel();
  };
  movePanel.querySelector('#auEaseBtn').onclick = () => { if (typeof openVolumeGraphEditor === 'function') openVolumeGraphEditor(); };
  movePanel.querySelector('#auMoreBtn').onclick = () => {
    const items = [
      { label: 'Voice Polish (Audacity EQ + Comp)', sub: '100Hz HPF + 4.5k Presence + -22dB 3:1 Comp', fn: () => auApplyVoicePolish(sel) },
      { label: 'Normalize Peak to -1.0 dB', sub: 'Scans clip peak & applies non-destructive gain', fn: async () => { showToast('Scanning peak...'); const d = await kfMix.normalize(sel, -1); if (d !== null) { showToast(`Normalized (${d > 0 ? '+' : ''}${d} dB)`); refreshAudioPanel(); } } },
      { label: 'Add Ducking Fade Envelope', sub: 'Drops volume to 28% for 1.8s at playhead', fn: () => auApplyDuck(sel) },
      { label: kfMix.rec.active ? 'Stop Mic Recording' : 'Record Voiceover (Mic)', sub: 'Adds recording onto timeline at playhead', fn: async () => { if (kfMix.rec.active) { await kfMix.recStop(); showToast('Voiceover added'); } else { if (await kfMix.recStart()) { showToast('Recording mic...'); refreshAudioPanel(); } } } },
      { label: 'Export Mixed Audio (48 kHz WAV)', sub: 'Video standard · bakes EQ, Comp, Pan & Envelopes', fn: () => kfMix.exportWav(48000) },
      { label: 'Export Mixed Audio (44.1 kHz WAV)', sub: 'Music/Podcast standard WAV mixdown', fn: () => kfMix.exportWav(44100) },
      { label: 'Reset Audio FX & Normalize', danger: true, fn: () => {
        pushHistory();
        sel.volume = 1; sel.muted = false; sel.solo = false; sel.fadeIn = 0; sel.fadeOut = 0; sel.pan = 0;
        sel.hpf = 0; sel.eqLow = 0; sel.eqMid = 0; sel.eqPres = 0; sel.eqHigh = 0; sel.normDb = 0; sel.comp = false;
        sel.keyframes = (sel.keyframes || []).filter(k => !(Array.isArray(k.keys) && k.keys.length === 1 && k.keys[0] === 'volume'));
        kfMix.applyAll(); evaluateAll(); renderTimeline(); saveProjects(); refreshAudioPanel();
      } }
    ];
    openSheetModal('Audio Studio', items);
  };
  movePanel.querySelectorAll('[data-au-tab]').forEach(b => b.onclick = () => { auState.tab = b.dataset.auTab; openAudioPanel(); });

  const body = movePanel.querySelector('#auBody');
  const upd = () => { if (window.kfMix) kfMix.applyNow(sel); refreshAudioPanel(); };

  function addDialRow(cfg, axesHtml, showKfi) {
    const row = document.createElement('div');
    row.className = 'mv-row' + (showKfi ? ' focused' : '');
    row.style.position = 'relative';
    if (showKfi) {
      const kfi = document.createElement('span');
      kfi.dataset.auKfi = '1';
      kfi.style.cssText = 'position:absolute;top:7px;right:8px;width:6px;height:6px;transform:rotate(45deg);border-radius:1px;pointer-events:none;opacity:0;transition:opacity .15s';
      row.appendChild(kfi);
    }
    const dial = document.createElement('div');
    dial.className = 'mv-dial';
    row.appendChild(dial);
    if (axesHtml) {
      const ax = document.createElement('div');
      ax.className = 'mv-axes';
      ax.innerHTML = axesHtml;
      row.appendChild(ax);
    }
    body.appendChild(row);
    auState.dials.push(createSmoothDial(dial, Object.assign({}, cfg, {
      clsPrefix: 'mv',
      useStepMode: true,
      onDown: () => pushHistory(),
      onEnd: () => { saveProjects(); if (typeof renderTimeline === 'function') renderTimeline(); refreshAudioPanel(); }
    })));
    return row;
  }

  function addSec(title, cls, html) {
    const sec = document.createElement('div');
    sec.className = 'sp-sec';
    sec.innerHTML = `<div class="mv-aa-lbl">${title}</div><div class="${cls}">${html}</div>`;
    body.appendChild(sec);
    return sec;
  }

  const meter = document.createElement('div');
  meter.className = 'au-meter';
  meter.innerHTML = '<span class="au-meter-lbl" id="auMeterLbl">OUT</span><div class="au-meter-track"><div class="au-meter-fill" id="auMeterFill"></div></div><span class="au-meter-db" id="auMeterDb">-∞ dB</span>';
  body.appendChild(meter);

  if (auState.tab === 'mix') {
    const volRow = addDialRow({
      key: 'volume', label: 'Volume (%)', ppu: 3.4, major: 20, mid: 10, snap: 5, min: 0, max: 200, int: true,
      get: () => Math.round((sel.volume ?? 1) * 100),
      set: v => {
        sel.volume = clamp(v, 0, 200) / 100;
        if ((sel.keyframes || []).some(k => kfHasProps(k, ['volume']))) upsertKeyframe(sel, app.time, ['volume']);
        upd();
      },
      fmt: v => Math.round(v) + '%'
    }, '<button class="mv-axis-btn" data-au-ms="mute"><strong>M</strong><span>Mute</span></button><button class="mv-axis-btn" data-au-ms="solo"><strong>S</strong><span>Solo</span></button>', true);
    volRow.querySelector('[data-au-ms="mute"]').onclick = () => { pushHistory(); sel.muted = !sel.muted; kfMix.applyAll(); saveProjects(); refreshAudioPanel(); };
    volRow.querySelector('[data-au-ms="solo"]').onclick = () => { pushHistory(); sel.solo = !sel.solo; kfMix.applyAll(); saveProjects(); refreshAudioPanel(); };

    const fadeRow = addDialRow({
      key: 'fade', label: 'Fade (sec)', ppu: 4.4, major: 10, mid: 5, min: 0, max: 50, int: true,
      get: () => Math.round((sel[auState.fadeSide] || 0) * 10),
      set: v => { sel[auState.fadeSide] = Number((clamp(v, 0, 50) / 10).toFixed(1)); upd(); },
      fmt: v => (v / 10).toFixed(1) + 's',
      tick: u => (u / 10).toFixed(0) + 's'
    }, '<button class="mv-axis-btn" data-au-fside="fadeIn"><strong>0.0s</strong><span>In</span></button><button class="mv-axis-btn" data-au-fside="fadeOut"><strong>0.0s</strong><span>Out</span></button>');
    fadeRow.querySelectorAll('[data-au-fside]').forEach(b => b.onclick = () => { auState.fadeSide = b.dataset.auFside; refreshAudioPanel(); });

    addDialRow({
      key: 'pan', label: 'Stereo Pan (%)', ppu: 3.4, major: 25, mid: 5, snap: 5, min: -100, max: 100, int: true,
      get: () => Math.round((sel.pan || 0) * 100),
      set: v => { sel.pan = clamp(v, -100, 100) / 100; upd(); },
      fmt: v => v === 0 ? 'C' : (v < 0 ? 'L' + Math.abs(Math.round(v)) : 'R' + Math.round(v))
    });

    const act = addSec('Audacity Tools', 'sp-g4',
      '<button class="mv-preset-btn" id="auNormBtn">Norm -1dB</button>' +
      '<button class="mv-preset-btn" id="auDuckBtn">Duck Fade</button>' +
      '<button class="mv-preset-btn" data-au-recbtn="1">● Rec Mic</button>' +
      '<button class="mv-preset-btn" id="auWavBtn">Export WAV</button>'
    );
    act.querySelector('#auNormBtn').onclick = async () => {
      if (Math.abs(sel.normDb || 0) > 0.05) { sel.normDb = 0; upd(); saveProjects(); showToast('Normalize cleared'); return; }
      showToast('Scanning peak...');
      const d = await kfMix.normalize(sel, -1);
      if (d !== null) { showToast(`Normalized to -1 dB (${d > 0 ? '+' : ''}${d} dB)`); refreshAudioPanel(); }
    };
    act.querySelector('#auDuckBtn').onclick = () => auApplyDuck(sel);
    act.querySelector('[data-au-recbtn]').onclick = async () => {
      if (kfMix.rec.active) { await kfMix.recStop(); showToast('Voiceover added'); }
      else if (await kfMix.recStart()) { showToast('Recording mic...'); refreshAudioPanel(); }
    };
    act.querySelector('#auWavBtn').onclick = () => kfMix.exportWav(kfMix.rec.rate);

  } else if (auState.tab === 'eq') {
    const cvs = document.createElement('canvas');
    cvs.className = 'au-eq-cvs'; cvs.id = 'auEqCanvas';
    body.appendChild(cvs);

    const eqPre = addSec('Filter Curve Presets', 'sp-g4',
      '<button class="mv-preset-btn" data-au-eqp="flat">Flat</button>' +
      '<button class="mv-preset-btn" data-au-eqp="voice">Voice Polish</button>' +
      '<button class="mv-preset-btn" data-au-eqp="bass">Bass+</button>' +
      '<button class="mv-preset-btn" data-au-eqp="pod">Podcast</button>'
    );
    const EQP = {
      flat:  [0, 0, 0, 0, 0],
      voice: [100, 2, 0, 3.5, 2.5],
      bass:  [35, 6, -1, 1.5, 2],
      pod:   [110, 3, -1.5, 4, 3]
    };
    eqPre.querySelectorAll('[data-au-eqp]').forEach(b => b.onclick = () => {
      pushHistory();
      const [h, l, m, p, hi] = EQP[b.dataset.auEqp];
      sel.hpf = h; sel.eqLow = l; sel.eqMid = m; sel.eqPres = p; sel.eqHigh = hi;
      upd(); saveProjects();
    });

    addDialRow({
      key: 'hpf', label: 'Low Cut / HPF (Hz)', ppu: 2.2, major: 50, mid: 10, snap: 10, min: 0, max: 300, int: true,
      get: () => Math.round(sel.hpf || 0),
      set: v => { sel.hpf = v < 20 ? 0 : Math.round(v); upd(); },
      fmt: v => v < 20 ? 'Off' : Math.round(v) + 'Hz'
    });
    [['eqLow', 'Bass 180Hz (dB)'], ['eqMid', 'Mid 1kHz (dB)'], ['eqPres', 'Presence 4.5kHz (dB)'], ['eqHigh', 'Air 8.5kHz (dB)']].forEach(([k, lbl]) => {
      addDialRow({
        key: k, label: lbl, ppu: 5.0, major: 4, mid: 2, min: -24, max: 24, int: true,
        get: () => Math.round((sel[k] || 0) * 2),
        set: v => { sel[k] = Number((clamp(v, -24, 24) / 2).toFixed(1)); upd(); },
        fmt: v => (v > 0 ? '+' : '') + (v / 2).toFixed(1) + 'dB',
        tick: u => String(u / 2)
      });
    });

  } else {
    const cSec = addSec('Compressor', 'sp-g3',
      '<button class="mv-preset-btn" id="auCompToggle">Comp: OFF</button>' +
      '<button class="mv-preset-btn" id="auCompVoice">Voice -22dB</button>' +
      '<button class="mv-preset-btn" id="auCompPunch">Punchy 5:1</button>'
    );
    cSec.querySelector('#auCompToggle').onclick = () => { pushHistory(); sel.comp = !sel.comp; upd(); saveProjects(); };
    cSec.querySelector('#auCompVoice').onclick = () => { pushHistory(); sel.comp = true; sel.compThresh = -22; sel.compRatio = 3; sel.compAttack = 0.01; sel.compRelease = 0.12; sel.compMakeup = 3; upd(); saveProjects(); };
    cSec.querySelector('#auCompPunch').onclick = () => { pushHistory(); sel.comp = true; sel.compThresh = -18; sel.compRatio = 5; sel.compAttack = 0.005; sel.compRelease = 0.10; sel.compMakeup = 5; upd(); saveProjects(); };

    addDialRow({
      key: 'compThresh', label: 'Threshold (dB)', ppu: 4.5, major: 10, mid: 5, min: -50, max: 0, int: true,
      get: () => Math.round(sel.compThresh ?? -22),
      set: v => { sel.comp = true; sel.compThresh = clamp(Math.round(v), -50, 0); upd(); },
      fmt: v => Math.round(v) + 'dB'
    });
    addDialRow({
      key: 'compRatio', label: 'Ratio (:1)', ppu: 5.0, major: 5, mid: 1, min: 10, max: 200, int: true,
      get: () => Math.round((sel.compRatio ?? 3) * 10),
      set: v => { sel.comp = true; sel.compRatio = Number((clamp(v, 10, 200) / 10).toFixed(1)); upd(); },
      fmt: v => (v / 10).toFixed(1) + ':1',
      tick: u => (u / 10).toFixed(0) + ':1'
    });
    addDialRow({
      key: 'compAttack', label: 'Attack (ms)', ppu: 2.4, major: 50, mid: 10, min: 1, max: 250, int: true,
      get: () => Math.round((sel.compAttack ?? 0.01) * 1000),
      set: v => { sel.comp = true; sel.compAttack = clamp(v, 1, 250) / 1000; upd(); },
      fmt: v => Math.round(v) + 'ms'
    });
    addDialRow({
      key: 'compRelease', label: 'Release (ms)', ppu: 1.2, major: 200, mid: 50, min: 50, max: 1000, int: true,
      get: () => Math.round((sel.compRelease ?? 0.15) * 1000),
      set: v => { sel.comp = true; sel.compRelease = clamp(v, 50, 1000) / 1000; upd(); },
      fmt: v => Math.round(v) + 'ms'
    });
    addDialRow({
      key: 'compMakeup', label: 'Make-up Gain (dB)', ppu: 5.0, major: 4, mid: 2, min: 0, max: 36, int: true,
      get: () => Math.round((sel.compMakeup ?? 3) * 2),
      set: v => { sel.comp = true; sel.compMakeup = Number((clamp(v, 0, 36) / 2).toFixed(1)); upd(); },
      fmt: v => '+' + (v / 2).toFixed(1) + 'dB',
      tick: u => '+' + (u / 2)
    });

    const rSec = addSec('Voiceover Studio & WAV Rate', 'sp-g4',
      '<button class="mv-preset-btn" data-au-recbtn="1">● Rec Mic</button>' +
      '<button class="mv-preset-btn" data-au-ch="mono">Mono</button>' +
      '<button class="mv-preset-btn" data-au-ch="stereo">Stereo</button>' +
      '<button class="mv-preset-btn" id="auWavBtn2">WAV</button>'
    );
    rSec.querySelector('[data-au-recbtn]').onclick = async () => {
      if (kfMix.rec.active) { await kfMix.recStop(); showToast('Voiceover added'); }
      else if (await kfMix.recStart()) { showToast('Recording mic...'); refreshAudioPanel(); }
    };
    rSec.querySelectorAll('[data-au-ch]').forEach(b => b.onclick = () => { kfMix.rec.mono = (b.dataset.auCh === 'mono'); refreshAudioPanel(); });
    rSec.querySelector('#auWavBtn2').onclick = () => kfMix.exportWav(kfMix.rec.rate);

    const srSec = addSec('Export Sample Rate', 'sp-g2',
      '<button class="mv-preset-btn" data-au-sr="44100">44.1 kHz (Music)</button>' +
      '<button class="mv-preset-btn" data-au-sr="48000">48 kHz (Video)</button>'
    );
    srSec.querySelectorAll('[data-au-sr]').forEach(b => b.onclick = () => { kfMix.rec.rate = Number(b.dataset.auSr); refreshAudioPanel(); });

    addDialRow({
      key: 'micGain', label: 'Mic Input Gain (%)', ppu: 3.4, major: 25, mid: 5, min: 0, max: 200, int: true,
      get: () => Math.round((window.kfMix ? kfMix.rec.gain : 1) * 100),
      set: v => { if (window.kfMix) kfMix.setMicGain(v / 100); refreshAudioPanel(); },
      fmt: v => Math.round(v) + '%'
    });
    addDialRow({
      key: 'masterOut', label: 'Master Playback (%)', ppu: 3.6, major: 25, mid: 5, min: 0, max: 150, int: true,
      get: () => Math.round((window.kfMix ? kfMix.getMasterVol() : 1) * 100),
      set: v => { if (window.kfMix) kfMix.setMasterVol(v / 100); refreshAudioPanel(); },
      fmt: v => Math.round(v) + '%'
    });
  }

  if (typeof syncPanelLayout === 'function') syncPanelLayout();
  requestAnimationFrame(refreshAudioPanel);
}
window.openAudioPanel = openAudioPanel;
window.refreshAudioPanel = refreshAudioPanel;
"""

with open("js/18-move-panel.js", "r", encoding="utf-8") as f:
    s18 = f.read()

if "function openAudioPanel(" not in s18:
    patch_file("js/18-move-panel.js", [
        (
            "  if (movePanel.dataset.mode === 'speed' && typeof refreshSpeedPanel === 'function') { refreshSpeedPanel(); return; }",
            "  if (movePanel.dataset.mode === 'speed' && typeof refreshSpeedPanel === 'function') { refreshSpeedPanel(); return; }\n"
            "  if (movePanel.dataset.mode === 'audio' && typeof refreshAudioPanel === 'function') { refreshAudioPanel(); return; }"
        ),
        (
            "  if (typeof spState !== 'undefined') spState.sig = '';\n"
            "  closeGraphEditor();",
            "  if (typeof spState !== 'undefined') spState.sig = '';\n"
            "  if (typeof auState !== 'undefined') { auState.sig = ''; auStopMeter(); }\n"
            "  closeGraphEditor();"
        ),
        (
            "  movePanel.dataset.mode = 'move';\n"
            "  if (typeof spState !== 'undefined') spState.sig = '';",
            "  movePanel.dataset.mode = 'move';\n"
            "  if (typeof spState !== 'undefined') spState.sig = '';\n"
            "  if (typeof auState !== 'undefined') { auState.sig = ''; auStopMeter(); }"
        ),
        (
            "  movePanel.dataset.mode = 'speed';\n"
            "  mvState.sig = '';",
            "  movePanel.dataset.mode = 'speed';\n"
            "  mvState.sig = '';\n"
            "  if (typeof auState !== 'undefined') { auState.sig = ''; auStopMeter(); }"
        ),
    ])
    with open("js/18-move-panel.js", "a", encoding="utf-8") as f:
        f.write(AUDIO_PANEL_CODE)
    print("OK: appended openAudioPanel to js/18-move-panel.js")
else:
    print("SKIP: js/18-move-panel.js already has openAudioPanel")

if shutil.which("node"):
    for f in FILES:
        r = subprocess.run(["node", "--check", f], capture_output=True, text=True)
        if r.returncode != 0:
            sys.exit(f"Syntax error in {f}:\n{r.stderr}")
    print("ALL 5 FILES PASSED node --check")
else:
    print("Patched all 5 files.")
