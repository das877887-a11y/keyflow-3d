(function () {
  const ctxMap = new WeakMap();
  let sharedCtx = null;

  function ensureCtx() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!sharedCtx) sharedCtx = new AC();
    if (sharedCtx.state === 'suspended') sharedCtx.resume().catch(() => {});
    return sharedCtx;
  }

  // Unlock Web Audio on first user touch/click on mobile browsers
  ['pointerdown', 'touchstart', 'click'].forEach(ev =>
    window.addEventListener(ev, () => {
      if (sharedCtx && sharedCtx.state === 'suspended') sharedCtx.resume().catch(() => {});
    }, { passive: true, capture: true })
  );

  function defaults(layer) {
    layer.fadeIn = Number.isFinite(layer.fadeIn) ? layer.fadeIn : 0;
    layer.fadeOut = Number.isFinite(layer.fadeOut) ? layer.fadeOut : 0;
    layer.pan = Number.isFinite(layer.pan) ? layer.pan : 0;
    layer.eqLow = Number.isFinite(layer.eqLow) ? layer.eqLow : 0;
    layer.eqMid = Number.isFinite(layer.eqMid) ? layer.eqMid : 0;
    layer.eqHigh = Number.isFinite(layer.eqHigh) ? layer.eqHigh : 0;
    layer.comp = Boolean(layer.comp);
    return layer;
  }

  function getClipDur(layer, el) {
    if (Number.isFinite(layer.duration) && layer.duration > 0) return layer.duration;
    if (Number.isFinite(layer.end)) return Math.max(0.05, layer.end - (layer.start || 0));
    const speed = layer.speed || 1;
    return el && Number.isFinite(el.duration) && el.duration > 0 ? Math.max(0.05, el.duration / speed) : 0;
  }

  function getChain(el) {
    if (!el) return null;
    if (ctxMap.has(el)) return ctxMap.get(el);
    const ctx = ensureCtx();
    if (!ctx) return null;
    // shortcut: one MediaElementAudioSourceNode per element; recreate if browser resets context
    try {
      const src = ctx.createMediaElementSource(el);
      const low = ctx.createBiquadFilter(); low.type = 'lowshelf'; low.frequency.value = 180;
      const mid = ctx.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 1000; mid.Q.value = 1.0;
      const high = ctx.createBiquadFilter(); high.type = 'highshelf'; high.frequency.value = 4200;
      const comp = ctx.createDynamicsCompressor();
      comp.knee.value = 18; comp.attack.value = 0.005; comp.release.value = 0.15;
      const pan = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      const gain = ctx.createGain();
      src.connect(low); low.connect(mid); mid.connect(high); high.connect(comp);
      if (pan) { comp.connect(pan); pan.connect(gain); } else { comp.connect(gain); }
      gain.connect(ctx.destination);
      const chain = { ctx, low, mid, high, comp, pan, gain };
      ctxMap.set(el, chain);
      return chain;
    } catch {
      return null;
    }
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

  function applyMix(layer, el, appTime, dur) {
    if (!layer || layer.type !== 'audio' || !el) return;
    defaults(layer);
    const muted = Boolean(layer.muted || (window.app && app.kfMute));
    const baseVol = muted ? 0 : Math.max(0, Math.min(1.5, layer.volume ?? 1));
    const makeup = layer.comp ? 1.45 : 1;
    const gainVal = baseVol * evalFade(layer, appTime || 0, dur || 0) * makeup;
    const chain = getChain(el);
    if (!chain) { el.volume = Math.max(0, Math.min(1, gainVal)); return; }
    if (chain.ctx.state === 'suspended') chain.ctx.resume().catch(() => {});
    if (el.volume !== 1) el.volume = 1;
    const now = chain.ctx.currentTime;
    chain.low.gain.setTargetAtTime(layer.eqLow, now, 0.015);
    chain.mid.gain.setTargetAtTime(layer.eqMid, now, 0.015);
    chain.high.gain.setTargetAtTime(layer.eqHigh, now, 0.015);
    chain.comp.threshold.setTargetAtTime(layer.comp ? -24 : 0, now, 0.015);
    chain.comp.ratio.setTargetAtTime(layer.comp ? 6 : 1, now, 0.015);
    if (chain.pan) chain.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, layer.pan)), now, 0.015);
    chain.gain.gain.setTargetAtTime(Math.max(0, gainVal), now, 0.015);
  }

  function applyNow(layer) {
    ensureCtx();
    if (!layer || layer.type !== 'audio' || typeof runtimeMedia === 'undefined') return;
    const entry = runtimeMedia.get(layer.id);
    if (entry && entry.el) applyMix(layer, entry.el, (window.app && app.time) || 0, getClipDur(layer, entry.el));
  }

  if (typeof syncMediaTime === 'function') {
    const prevSync = syncMediaTime;
    syncMediaTime = function (layer, isActiveInTimeline) {
      prevSync(layer, isActiveInTimeline);
      if (layer && layer.type === 'audio' && typeof runtimeMedia !== 'undefined') {
        const entry = runtimeMedia.get(layer.id);
        if (entry && entry.el) applyMix(layer, entry.el, (window.app && app.time) || 0, getClipDur(layer, entry.el));
      }
    };
  }

  console.assert(evalFade({ start: 2, fadeIn: 1, fadeOut: 1 }, 2.5, 5) === 0.5, 'fadeIn failed');
  console.assert(evalFade({ start: 2, fadeIn: 1, fadeOut: 1 }, 6.5, 5) === 0.5, 'fadeOut failed');
  console.assert(getClipDur({ start: 1, duration: 4 }, null) === 4, 'getClipDur failed');
  window.kfMix = { defaults, evalFade, applyMix, applyNow, ensureCtx };
})();
