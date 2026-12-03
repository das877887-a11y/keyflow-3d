/* ==========================================================
   40. PRE-RENDER  (long-press Play -> Play / Pre-render / Loop)
   Pre-render plays the timeline once (silent), saves small JPEG frames,
   then Play shows those frames instead of drawing every layer live.
   Hooks live in: js/15 (long-press), js/16 (tick), js/04 (audio sync).
   ========================================================== */
(function () {
  'use strict';
  const MAX_LONG_SIDE = 720;       // saved frame size (long side, px)
  const JPEG_Q = 0.78;
  const MAX_BYTES = 160 * 1024 * 1024;  // stop if saved frames pass ~160 MB
  const AHEAD = 12;                // frames decoded ahead while playing
  const $ = id => document.getElementById(id);

  const S = window.kfPR = {
    state: 'idle',          // idle | rendering | finishing | ready | stale
    project: null, sig: '', fps: 30, n: 0, blobs: null,
    cw: 0, ch: 0, bytes: 0, pending: 0, lastIdx: -1, run: 0, prevLoop: false,
    cached: false, wasPlaying: false,
    bmps: new Map(), dec: new Set(), last: null, drawn: null, shown: false, gen: 0,
    cv: null, cx: null, ov: null, ox: null,
    rIn: 0, rOut: null, t0: 0, t1: 0, pct: 0, spd: 1, good: 0, bpf: 0,
    px: false, maxSide: 0, q: 0, maxBytes: 0, onDone: null, onFail: null, autoplay: false,
    MAXB: MAX_BYTES, MAXSIDE: MAX_LONG_SIDE
  };

  /* ---------- helpers ---------- */
  const toast = m => { if (typeof showToast === 'function') showToast(m); };
  const exportOpen = () => { const e = $('exportScreen'); return Boolean(e && e.classList.contains('open')); };

  /* signature of everything that changes how a frame looks (animated values are skipped, they change with the playhead) */
  function kfSig() {
    const p = app.project; if (!p) return '';
    const layers = (p.layers || []).map(l => {
      if (!l.keyframes || !l.keyframes.length) return l;
      const c = Object.assign({}, l);
      if (typeof ANIM_PROPS !== 'undefined') ANIM_PROPS.forEach(k => { delete c[k]; });
      delete c.ease;
      if (l.type === 'vector') delete c.points;
      return c;
    });
    const rep = (k, v) => {
      if (k && k[0] === '_') return undefined;
      if (typeof v === 'string' && v.length > 120) return v.length + ':' + v.slice(0, 40) + v.slice(-40);
      return v;
    };
    return JSON.stringify([layers, p.bg, p.ratioW, p.ratioH, p.duration, p.fps], rep);
  }

  /* ---------- progress pill (reuses the smooth-preview pill style) ---------- */
  let pill = null, pillPct = -1;
  function pillEl() {
    if (pill) return pill;
    pill = document.createElement('div');
    pill.id = 'kfPRPill'; pill.className = 'vid-opt-pill';
    pill.innerHTML = '<span class="vop-dot"></span><span class="vop-txt"></span>';
    (document.getElementById('viewportStage') || document.body).appendChild(pill);
    return pill;
  }
  function pillShow(pct, text) {
    const p = pillEl(), v = $('vidOptPill');
    p.style.top = (v && v.classList.contains('show')) ? '44px' : '10px';
    p.querySelector('.vop-txt').textContent = text || ('Pre-rendering \u00B7 ' + Math.round(pct) + '%');
    p.style.setProperty('--p', Math.min(100, Math.max(0, pct)) + '%');
    p.classList.add('show');
  }
  function pillHide(delay) { if (pill) setTimeout(() => pill.classList.remove('show'), delay || 0); }

  /* ---------- overlay canvas that shows saved frames ---------- */
  function ensureOverlay() {
    if (S.ov) return;
    const host = document.getElementById('canvasClip'); if (!host) return;
    S.ov = document.createElement('canvas');
    S.ov.id = 'kfPROverlay'; S.ov.className = 'kfpr-overlay';
    S.ov.style.display = 'none';
    host.appendChild(S.ov);
    S.ox = S.ov.getContext('2d');
  }
  function hideOverlay() {
    if (S.ov) S.ov.style.display = 'none';
    S.shown = false; S.drawn = null; S.last = null;
    S.bmps.forEach(b => { try { b.close(); } catch (e) {} });
    S.bmps.clear(); S.dec.clear();
  }

  /* ---------- state changes ---------- */
  function restoreAfterRun() {
    app.kfMute = false;
    app.loop = S.prevLoop;
    if (typeof updateLoopUI === 'function') updateLoopUI();
  }
  S.discard = function () {
    S.run++;
    S.blobs = null; S.bytes = 0; S.pending = 0;
    if (S.cached) S.endCached();
    S.state = 'idle';
  };
  S.cancel = function (msg) {
    if (S.state !== 'rendering' && S.state !== 'finishing') return;
    const failCb = S.onFail; S.onFail = null; S.onDone = null; S.autoplay = false;
    S.discard();
    restoreAfterRun();
    if (app.playing) { app.playing = false; stopAllMediaPlayback(); if (typeof updatePlayBtnUI === 'function') updatePlayBtnUI(); }
    if (!S.px && typeof applyPreviewQuality === 'function') applyPreviewQuality(false);
    pillHide(0);
    if (msg) toast(msg);
    if (failCb) failCb(msg);
  };
  /* called when the project is edited (pushHistory / undo / redo / rebuild) */
  S.markStale = function () {
    if (S.state === 'rendering' || S.state === 'finishing') { S.cancel('Edited - pre-render stopped'); return; }
    if (S.state === 'ready') {
      const wasCached = S.cached;
      S.discard(); S.state = 'stale';
      if (wasCached) toast('Edited - playing live. Pre-render again for smooth play');
    }
  };

  S.start = function (o) {
    o = o || {};
    const p = app.project;
    if (!p || !(p.duration > 0)) { toast('Add a layer first'); return; }
    if (app.free3DMode) { toast('Pre-render needs the Active Camera view'); return; }
    if (exportOpen() && !o.px) return;
    S.discard();
    S.px = Boolean(o.px); S.maxSide = o.maxSide || 0; S.q = o.q || 0; S.maxBytes = o.maxBytes || 0;
    S.onDone = o.onDone || null; S.onFail = o.onFail || null; S.spd = 1; S.good = 0; S.pct = 0;
    S.t0 = Math.max(0, Math.min(p.duration - 0.1, o.t0 != null ? o.t0 : (S.rIn || 0)));
    S.t1 = Math.max(S.t0 + 0.1, Math.min(p.duration, o.t1 != null ? o.t1 : (S.rOut == null ? p.duration : S.rOut)));
    S.state = 'rendering'; S.project = p;
    S.fps = Math.max(10, Math.min(30, o.fps || p.fps || 30));
    S.n = Math.floor((S.t1 - S.t0) * S.fps) + 1;
    S.blobs = new Array(S.n); S.lastIdx = -1; S.pending = 0; S.bytes = 0; S.cw = 0;
    S.prevLoop = Boolean(app.loop); app.loop = false;
    if (typeof updateLoopUI === 'function') updateLoopUI();
    app.kfMute = true;
    app.playing = false; stopAllMediaPlayback();
    app.time = S.t0; evaluateAll();
    app.playing = true; app.lastTick = performance.now();
    if (typeof updatePlayBtnUI === 'function') updatePlayBtnUI();
    if (typeof primeActiveMediaPlayback === 'function') primeActiveMediaPlayback();
    if (!S.px && typeof applyPreviewQuality === 'function') applyPreviewQuality(true);   // full quality while saving frames
    pillShow(0);
    if (!S.px) toast('Pre-rendering - keep this screen open');
  };

  S.finalize = function () {
    if (S.state !== 'finishing') return;
    const n = S.n, b = S.blobs;
    let prev = null;
    for (let i = 0; i < n; i++) { if (b[i]) prev = b[i]; else if (prev) b[i] = prev; }
    let nxt = null;
    for (let i = n - 1; i >= 0; i--) { if (b[i]) nxt = b[i]; else if (nxt) b[i] = nxt; }
    if (!b[0]) { S.cancel('Pre-render failed - try again'); return; }
    restoreAfterRun();
    app.playing = false; stopAllMediaPlayback();
    app.time = S.t0; evaluateAll();
    if (typeof updateTimeReadoutAndClips === 'function') updateTimeReadoutAndClips();
    if (typeof syncDrawerSliders === 'function') syncDrawerSliders();
    if (typeof updatePlayBtnUI === 'function') updatePlayBtnUI();
    if (!S.px && typeof applyPreviewQuality === 'function') applyPreviewQuality(false);
    S.sig = kfSig();
    S.state = 'ready';
    ensureOverlay();
    S.ov.width = S.cw; S.ov.height = S.ch;
    if (!S.px) S.bpf = S.bytes / Math.max(1, S.n);
    S.pct = 100;
    if (S.px) { const f = S.onDone; S.onDone = null; if (f) f(); return; }
    pillShow(100, 'Pre-render ready');
    pillHide(1800);
    toast('Pre-render ready (' + (S.bytes / 1048576).toFixed(1) + ' MB) - Play now uses saved frames');
  };

  /* ---------- capture (called from tick right after the live render) ---------- */
  S.afterRender = function () {
    if (S.state !== 'rendering' && S.state !== 'finishing') return;
    const dur = S.t1 - S.t0, src = renderer.domElement;
    const idx = Math.min(S.n - 1, Math.max(0, Math.round((app.time - S.t0) * S.fps)));
    if (idx > S.lastIdx && S.pending < 4 && src.width > 0 && src.height > 0) {
      if (!S.cv) { S.cv = document.createElement('canvas'); S.cx = S.cv.getContext('2d'); }
      if (!S.cw) {
        const sc = Math.min(1, (S.maxSide || MAX_LONG_SIDE) / Math.max(src.width, src.height));
        S.cw = Math.max(2, Math.round(src.width * sc)); S.ch = Math.max(2, Math.round(src.height * sc));
        S.cv.width = S.cw; S.cv.height = S.ch;
      }
      S.cx.drawImage(src, 0, 0, S.cw, S.ch);       // same task as render, so the WebGL buffer is still valid
      if (S.px) {   // pre-export: slow the clock when frames get skipped, so none are missed
        if (idx - S.lastIdx > 1) { S.spd = Math.max(0.3, S.spd * 0.7); S.good = 0; }
        else if (++S.good > 25) { S.spd = Math.min(1, S.spd * 1.15); S.good = 0; }
      }
      S.lastIdx = idx; S.pending++;
      const run = S.run;
      S.cv.toBlob(blob => {
        S.pending--;
        if (run === S.run && blob && S.blobs) { S.blobs[idx] = blob; S.bytes += blob.size; }
        if (run === S.run && S.bytes > (S.maxBytes || MAX_BYTES)) { S.cancel('Project too long to pre-render on this phone'); return; }
        if (run === S.run && S.state === 'finishing' && S.pending === 0) S.finalize();
      }, 'image/jpeg', S.q || JPEG_Q);
    }
    if (S.state === 'rendering') {
      const pct = Math.min(99, Math.max(0, ((app.time - S.t0) / dur) * 100)); S.pct = pct;
      if (Math.round(pct) !== pillPct) { pillPct = Math.round(pct); pillShow(pct); }
    } else if (S.pending === 0) S.finalize();
  };

  /* range helpers (js/16): where playback ends / loops back to, and the pre-render clock speed */
  S.endT = function (dur) { return (S.state === 'rendering' || S.state === 'finishing' || S.cached) ? Math.min(dur, S.t1) : dur; };
  S.startT = function () { return S.cached ? S.t0 : 0; };
  S.clock = function () { return S.state === 'rendering' ? S.spd : 1; };

  /* tick hook: playhead reached the end. true = we handled it (skip loop/stop code) */
  S.atEnd = function (dur) {
    if (S.state !== 'rendering') return false;
    S.state = 'finishing';
    app.time = dur; app.playing = false; stopAllMediaPlayback();
    if (typeof updatePlayBtnUI === 'function') updatePlayBtnUI();
    return true;
  };

  /* ---------- cached playback ---------- */
  S.canUse = function () {
    if (S.state !== 'ready' && S.state !== 'stale') return false;
    if (S.state === 'stale') return false;
    if (S.project !== app.project || app.free3DMode || (exportOpen() && !S.px)) return false;
    if (S.sig !== kfSig()) {
      S.discard(); S.state = 'stale';
      toast('Edits found - playing live. Pre-render again for smooth play');
      return false;
    }
    return true;
  };
  function prep() {
    ensureOverlay();
    S.gen++; S.last = null; S.drawn = null; S.shown = false;
    S.cached = true;
  }
  S.endCached = function () {
    if (!S.cached) return;
    S.cached = false; S.gen++;
    runtimeMedia.forEach(e => { if (e.aEl) { try { e.aEl.pause(); } catch (x) {} } if (app.playing) e.lastPlaySeek = 0; });
    if (typeof evaluateAll === 'function') evaluateAll();   // re-seek the real videos to the playhead
    const t0 = performance.now();
    const wait = () => {
      if (S.cached) return;                                  // a new cached session took over
      let seeking = false;
      runtimeMedia.forEach(e => { if (e.el && e.el.seeking) seeking = true; });
      const dt = performance.now() - t0;
      if ((!seeking && dt > 120) || dt > 900) hideOverlay(); else requestAnimationFrame(wait);
    };
    requestAnimationFrame(wait);
  };
  function feed(cur) {
    const n = S.n;
    for (let i = cur; i <= cur + AHEAD; i++) {
      let k = i;
      if (k >= n) { if (app.loop) k = i - n; else break; }
      if (S.dec.size >= 6) break;
      if (S.bmps.has(k) || S.dec.has(k) || !S.blobs || !S.blobs[k]) continue;
      S.dec.add(k);
      const gen = S.gen;
      createImageBitmap(S.blobs[k]).then(b => {
        S.dec.delete(k);
        if (S.cached && gen === S.gen) S.bmps.set(k, b); else { try { b.close(); } catch (e) {} }
      }).catch(() => { S.dec.delete(k); });
    }
    S.bmps.forEach((b, k) => {
      const fwd = (k - cur + n) % n, back = (cur - k + n) % n;
      if (b !== S.last && fwd > AHEAD + 4 && back > 3) { try { b.close(); } catch (e) {} S.bmps.delete(k); }
    });
  }
  /* audio for video layers while playing from saved frames: a hidden <audio> plays the sound, the heavy <video> stays paused */
  S.audioOnly = function (layer, entry, el, localT, rate) {
    if (layer.type !== 'video') return false;
    if (!el.paused) el.pause();
    const silent = layer.muted || (layer.volume == null ? 1 : layer.volume) <= 0;
    let a = entry.aEl;
    if (silent) { if (a && !a.paused) a.pause(); return true; }
    if (!a) { a = entry.aEl = new Audio(); a.preload = 'auto'; a.src = entry.src; }
    if (S.px && window._kfAudioBus && !entry._aSrc2) {   // pre-export: send this sound into the recorder
      try { entry._aSrc2 = window._kfAudioBus.ctx.createMediaElementSource(a); entry._aSrc2.connect(window._kfAudioBus.mix); } catch (e) {}
    }
    a.volume = Math.max(0, Math.min(1, layer.volume == null ? 1 : layer.volume));
    a.playbackRate = rate;
    const d = a.duration || 0;
    if (d > 0 && localT >= d - 0.05) { if (!a.paused) a.pause(); return true; }
    if (a.readyState >= 1 && !a.seeking && Math.abs(localT - a.currentTime) > (S.px ? 0.08 : 0.25)) { try { a.currentTime = localT; } catch (e) {} }
    if (a.paused && !a.seeking) a.play().catch(() => {});
    return true;
  };

  /* tick hook. true = we drew the frame (skip the live WebGL render) */
  S.tick = function () {
    if (S.state !== 'idle' && S.project !== app.project) {
      if (S.state === 'rendering' || S.state === 'finishing') S.cancel(); else { S.discard(); S.state = 'idle'; }
    }
    const playing = Boolean(app.playing);
    if (playing && !S.wasPlaying) {
      S.wasPlaying = true;
      if (S.state === 'ready' && S.canUse() && app.time >= S.t0 - 0.03 && app.time < S.t1 - 0.02) prep();
    } else if (!playing && S.wasPlaying) {
      S.wasPlaying = false;
      if (S.state === 'rendering') S.cancel('Pre-render stopped');
      S.endCached();
    }
    if (!S.cached) return false;
    const cur = Math.min(S.n - 1, Math.max(0, Math.round((app.time - S.t0) * S.fps)));
    feed(cur);
    let b = S.bmps.get(cur) || S.last;
    if (!b) return false;                        // first frames still decoding: draw live this tick
    S.last = b;
    if (S.drawn !== b) {
      try { S.ox.drawImage(b, 0, 0); S.drawn = b; } catch (e) { S.last = null; return false; }
    }
    if (!S.shown) { S.ov.style.display = 'block'; S.shown = true; }
    return true;
  };

  /* ---------- long-press menu ---------- */
  const ICON_PLAY = '<svg width="14" height="14" viewBox="0 0 24 24" style="fill:currentColor;stroke:none"><polygon points="8,5 19,12 8,19"/></svg>';
  const ICON_PRE = '<svg width="20" height="20" viewBox="0 0 24 24" style="fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round"><polygon points="8,4 18,10 8,16" style="fill:currentColor;stroke:none"/><path d="M4 20h16"/></svg>';
  const ICON_LOOP = '<svg width="20" height="20" viewBox="0 0 24 24" style="fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round"><path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/></svg>';
  let menu = null;

  function preSub() {
    if (S.state === 'rendering' || S.state === 'finishing') return 'Tap to cancel';
    if (S.state === 'ready' && S.project === app.project) return 'Ready';
    if (S.state === 'stale') return 'Edited';
    return '';
  }
  function buildMenu() {
    if (menu) return menu;
    menu = document.createElement('div');
    menu.id = 'kfPRMenu'; menu.className = 'kfpr-menu';
    menu.innerHTML =
      '<button class="kfpr-item" data-act="play"><span class="kfpr-ico kfpr-ico-play">' + ICON_PLAY + '</span><span class="kfpr-lbl">Play</span></button>' +
      '<i class="kfpr-sep"></i>' +
      '<button class="kfpr-item" data-act="pre"><span class="kfpr-ico">' + ICON_PRE + '</span><span class="kfpr-lbl">Pre-render<small id="kfprSub"></small></span></button>' +
      '<i class="kfpr-sep"></i>' +
      '<button class="kfpr-item" data-act="loop"><span class="kfpr-ico">' + ICON_LOOP + '</span><span class="kfpr-lbl">Loop<small id="kfprLoop"></small></span></button>';
    document.body.appendChild(menu);
    menu.addEventListener('click', e => {
      const btn = e.target.closest('.kfpr-item'); if (!btn) return;
      const act = btn.dataset.act;
      S.closeMenu();
      if (act === 'play') { if (!app.playing && typeof playPauseBtn !== 'undefined') playPauseBtn.onclick(); }
      else if (act === 'pre') {
        if (S.state === 'rendering' || S.state === 'finishing') S.cancel('Pre-render cancelled'); else if (S.openBar) S.openBar(); else S.start();
      } else if (act === 'loop') {
        if (S.state === 'rendering' || S.state === 'finishing') { toast('Wait for pre-render to finish'); return; }
        app.loop = !app.loop;
        if (typeof updateLoopUI === 'function') updateLoopUI();
        toast(app.loop ? 'Loop ON' : 'Loop OFF');
      }
    });
    document.addEventListener('pointerdown', e => {
      if (menu.classList.contains('open') && !menu.contains(e.target)) S.closeMenu();
    }, true);
    return menu;
  }
  S.openMenu = function () {
    if (typeof playPauseBtn === 'undefined') return false;
    const m = buildMenu();
    $('kfprSub').textContent = preSub();
    $('kfprLoop').textContent = app.loop ? 'On' : 'Off';
    m.style.visibility = 'hidden'; m.classList.add('open');
    const r = playPauseBtn.getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight;
    const left = Math.max(8, Math.min(window.innerWidth - mw - 8, r.left + r.width / 2 - mw / 2));
    m.style.left = left + 'px';
    m.style.top = Math.max(8, r.top - mh - 14) + 'px';
    m.style.setProperty('--ax', Math.max(18, Math.min(mw - 18, r.left + r.width / 2 - left)) + 'px');
    m.style.visibility = '';
    return true;
  };
  S.closeMenu = function () { if (menu) menu.classList.remove('open'); };

  /* ---------- edits make saved frames out of date ---------- */
  ['pushHistory', 'undo', 'redo', 'rebuildEntireScene'].forEach(name => {
    const fn = window[name];
    if (typeof fn !== 'function') return;
    window[name] = function () { try { S.markStale(); } catch (e) {} return fn.apply(this, arguments); };
  });
})();
