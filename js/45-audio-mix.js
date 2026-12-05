/* 45. AUDIO PRO ENGINE: 5-Band Filter Curve EQ + HPF, Full Compressor, Solo/Mute,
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
