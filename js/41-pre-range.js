/* ==========================================================
   41. PRE-RENDER RANGE BAR + PRE-EXPORT
   - Range bar (In / Out / Full / Go In / Go Out / Loop / Clear) for js/40
   - Play-button ring, green range line on the ruler
   - Pre-export: pre-render the frames, then record them smooth (hooks js/35)
   Needs js/40 (kfPR) and js/35 (kfXP). Loads after both.
   ========================================================== */
(function () {
  'use strict';
  const S = window.kfPR;
  if (!S) return;
  const $ = id => document.getElementById(id);
  const toast = m => { if (typeof showToast === 'function') showToast(m); };
  const durOf = () => (app.project && app.project.duration) || 0;
  const tc = t => formatTimecode(t, (app.project && app.project.fps) || 30);
  const busy = () => S.state === 'rendering' || S.state === 'finishing';
  const effIn = () => Math.max(0, Math.min(durOf() - 0.1, S.rIn || 0));
  const effOut = () => { const d = durOf(); return Math.max(effIn() + 0.1, Math.min(d, S.rOut == null ? d : S.rOut)); };
  const sameRange = (a, b) => Math.abs(a - S.t0) < 0.02 && Math.abs(b - S.t1) < 0.02;

  /* how many seconds of saved frames fit in the memory budget */
  function fitsSec() {
    const fps = Math.max(10, Math.min(30, (app.project && app.project.fps) || 30));
    let bpf = S.bpf;
    if (!bpf) {
      const c = renderer.domElement, m = Math.max(1, c.width, c.height), sc = Math.min(1, S.MAXSIDE / m);
      bpf = Math.max(8000, c.width * sc * c.height * sc * 0.11);
    }
    return Math.max(1, Math.floor(S.MAXB / (bpf * fps) * 10) / 10);
  }

  /* ---------- range bar (replaces the dock while open) ---------- */
  const bar = document.createElement('div');
  bar.id = 'kfPRBar'; bar.className = 'kfpr-bar';
  bar.innerHTML =
    '<div class="kfpr-row"><b>Pre-render</b><span id="kfprRng"></span><em id="kfprFit"></em></div>' +
    '<div class="kfpr-stat" id="kfprStat"></div>' +
    '<div class="kfpr-btns"><div class="kfpr-scroll">' +
    '<button data-a="in">In</button><button data-a="out">Out</button><button data-a="full">Full</button>' +
    '<button data-a="goin">Go In</button><button data-a="goout">Go Out</button>' +
    '<button data-a="loop" id="kfprLoopB">Loop</button><button data-a="clear">Clear</button></div>' +
    '<button class="kfpr-x" data-a="close" aria-label="Close">\u2715</button></div>';
  (document.getElementById('editorScreen') || document.body).appendChild(bar);

  function goTo(t) {
    if (app.playing) { app.playing = false; stopAllMediaPlayback(); if (typeof updatePlayBtnUI === 'function') updatePlayBtnUI(); }
    app.time = Math.max(0, Math.min(durOf(), t));
    evaluateAll();
    if (typeof updateTimeReadoutAndClips === 'function') updateTimeReadoutAndClips();
    if (typeof syncDrawerSliders === 'function') syncDrawerSliders();
  }

  bar.addEventListener('click', e => {
    const btn = e.target.closest('button[data-a]'); if (!btn || !app.project) return;
    const a = btn.dataset.a;
    if (a === 'close') { bar.classList.remove('open'); refresh(); return; }
    if (busy()) { toast('Tap the stop button first'); return; }
    if (a === 'in') {
      if (app.time >= effOut() - 0.1) { toast('In must be before Out'); return; }
      S.rIn = app.time;
    } else if (a === 'out') {
      if (app.time <= effIn() + 0.1) { toast('Out must be after In'); return; }
      S.rOut = app.time >= durOf() - 0.02 ? null : app.time;
    } else if (a === 'full') { S.rIn = 0; S.rOut = null; }
    else if (a === 'goin') goTo(effIn());
    else if (a === 'goout') goTo(effOut());
    else if (a === 'loop') {
      app.loop = !app.loop;
      if (typeof updateLoopUI === 'function') updateLoopUI();
    } else if (a === 'clear') {
      S.discard(); S.state = 'idle'; S.rIn = 0; S.rOut = null; S.bpf = 0;
      toast('Pre-render cleared');
    }
    refresh();
  });

  S.openBar = function () {
    if (!app.project || !(durOf() > 0)) { toast('Add a layer first'); return; }
    lastProj = app.project; bar.classList.add('open'); refresh();
  };

  function startFromBar() {
    const a = effIn(); let b = effOut();
    const fits = fitsSec();
    if (b - a > fits) { b = a + fits; S.rOut = b; toast('Range trimmed to fit memory (~' + fits.toFixed(1) + 's)'); }
    S.start({ t0: a, t1: b });
    if (S.state !== 'rendering') S.autoplay = false;
  }

  /* called first thing in the Play button click (js/15). true = handled */
  S.onPlayTap = function () {
    if (busy()) { S.autoplay = false; S.cancel('Pre-render stopped'); return true; }
    if (app.playing) return false;
    const p = app.project; if (!p || !(p.duration > 0)) return false;
    const a = effIn(), b = effOut(), open = bar.classList.contains('open');
    const restart = () => {
      app.time = S.t0; evaluateAll();
      if (typeof updateTimeReadoutAndClips === 'function') updateTimeReadoutAndClips();
    };
    if (open) {
      if (S.state === 'ready' && S.canUse() && sameRange(a, b)) {
        if (app.time < S.t0 - 0.02 || app.time >= S.t1 - 0.03) restart();
        return false;
      }
      S.autoplay = true; startFromBar();
      return true;
    }
    if (S.state === 'ready' && S.canUse() && app.time >= S.t1 - 0.03 && app.time <= S.t1 + 0.06) restart();
    return false;
  };

  /* ---------- play button: stop square + progress ring ---------- */
  const upd = window.updatePlayBtnUI;
  if (typeof upd === 'function') {
    window.updatePlayBtnUI = function () {
      const r = upd.apply(this, arguments);
      if (busy()) playIcon.innerHTML = '<rect x="6" y="6" width="12" height="12" rx="2"/>';
      return r;
    };
  }

  /* ---------- green range line on the ruler ---------- */
  function rangeLine() {
    const rc = $('rulerCanvas'); if (!rc) return;
    let el = rc.querySelector('.kfpr-rbar');
    const open = bar.classList.contains('open');
    if (!(durOf() > 0) || !(open || S.state === 'ready' || busy())) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.className = 'kfpr-rbar'; el.innerHTML = '<i></i>'; rc.appendChild(el); }
    const a = open ? effIn() : S.t0, b = open ? effOut() : S.t1;
    const f = busy() ? (S.pct || 0) / 100 : (S.state === 'ready' && sameRange(a, b) ? 1 : 0);
    el.style.left = Math.round(a * PX_PER_SEC) + 'px';
    el.style.width = Math.max(2, Math.round((b - a) * PX_PER_SEC)) + 'px';
    el.firstChild.style.width = (f * 100) + '%';
  }
  const rr = window.renderRuler;
  if (typeof rr === 'function') {
    window.renderRuler = function () { const r = rr.apply(this, arguments); try { rangeLine(); } catch (e) {} return r; };
  }

  /* ---------- refresh (10x per second, cheap) ---------- */
  let key = '', lastProj = null;
  function statusText(a, b) {
    if (S.state === 'rendering') return 'Rendering ' + Math.round(S.pct || 0) + '% \u00B7 tap \u25A0 to stop';
    if (S.state === 'finishing') return 'Saving last frames\u2026';
    if (S.state === 'ready' && sameRange(a, b)) return 'Ready \u00B7 Play uses saved frames';
    if (S.state === 'ready') return 'Range changed \u00B7 tap \u25B6 to pre-render again';
    if (S.state === 'stale') return 'Edited \u00B7 tap \u25B6 to pre-render again';
    return 'Tap \u25B6 to pre-render this range';
  }
  function refresh() {
    if (!app.project) return;
    if (lastProj !== app.project) { lastProj = app.project; S.rIn = 0; S.rOut = null; bar.classList.remove('open'); }
    const open = bar.classList.contains('open');
    if (open) {
      const a = effIn(), b = effOut();
      $('kfprRng').textContent = tc(a) + ' \u2192 ' + tc(b) + ' \u00B7 ' + (b - a).toFixed(1) + 's';
      $('kfprFit').textContent = 'fits ~' + fitsSec().toFixed(1) + 's';
      $('kfprStat').textContent = statusText(a, b);
      $('kfprLoopB').classList.toggle('on', Boolean(app.loop));
    }
    const k = S.state + '|' + S.cached + '|' + app.playing;
    if (k !== key) { key = k; if (typeof updatePlayBtnUI === 'function') updatePlayBtnUI(); }
    const ring = busy() || Boolean(S.cached);
    playPauseBtn.classList.toggle('kfpr-ring', ring);
    if (ring) playPauseBtn.style.setProperty('--pr', (busy() ? Math.round(S.pct || 0) : 100) + '%');
    if (S.state === 'ready' && S.autoplay) { S.autoplay = false; if (!app.playing) playPauseBtn.onclick(); }
    else if (S.state === 'idle' || S.state === 'stale') S.autoplay = false;
    if (S.cached && window._kfAudioBus && window._kfAudioBus.ctx.state === 'suspended') window._kfAudioBus.ctx.resume().catch(() => {});
    rangeLine();
  }
  setInterval(refresh, 150);

  /* ==========================================================
     PRE-EXPORT  (Export screen: render frames first, then record them smooth)
     ========================================================== */
  const X = window.kfXP;
  const PX_MAX = 320 * 1024 * 1024, PX_Q = 0.8, PX_BPP = 0.14;
  const px = window.kfPX = { on: true };
  px.wants = () => px.on;

  function pxPlan() {
    const o = X.outSize(), fps = Math.min(X.st.fps, 30), a = effIn(), b = effOut();
    const n = Math.floor((b - a) * fps) + 1, bpf = o.w * o.h * PX_BPP;
    return { w: o.w, h: o.h, fps: fps, a: a, b: b, n: n, need: n * bpf, fitsSec: PX_MAX / (bpf * fps) };
  }

  async function run() {
    const st = X.st, p = app.project;
    if (!p || !(p.duration > 0) || busy()) return false;
    const pl = pxPlan();
    if (pl.need > PX_MAX) { toast('Too long for pre-export at this size - exporting live'); return false; }
    X.getExportAudioBus();                        // unlock audio inside the tap
    st.running = true; st.cancel = false; st.w = pl.w; st.h = pl.h;
    X.show('xpProgress'); X.setProg(0, 'Pre-export: preparing\u2026');
    app.playing = false; stopAllMediaPlayback();
    S.discard(); S.state = 'idle';
    const restore = X.prepareCanvas(pl.w, pl.h);
    px._restore = restore;
    const fin = () => { S.discard(); S.state = 'idle'; S.px = false; restore(); st.running = false; px._restore = null; };
    const back = msg => { X.show('xpSettings'); X.renderSettings(); if (msg) toast(msg); };
    app.time = pl.a; evaluateAll(); renderer.render(scene, mainCamera);
    await X.wait(300);
    if (st.cancel) { fin(); back(); return true; }

    /* phase 1: save the frames at export size */
    let result = '';
    S.start({ px: true, t0: pl.a, t1: pl.b, fps: pl.fps, maxSide: 100000, q: PX_Q, maxBytes: PX_MAX,
      onDone: () => { result = 'ok'; }, onFail: () => { result = result || 'fail'; } });
    if (S.state !== 'rendering' && !result) result = 'fail';
    while (!result) {
      if (st.cancel) { S.cancel(); break; }
      const pc = Math.round(S.pct || 0);
      X.setProg(2 + pc * 0.55, 'Pre-export: rendering frames (' + pc + '%)\u2026', 'Keep this screen open');
      await X.wait(120);
    }
    if (st.cancel) { fin(); back('Export cancelled'); return true; }
    if (result !== 'ok') { fin(); back('Pre-export failed - exporting live'); return false; }

    /* phase 2: play the saved frames and record them */
    X.setProg(58, 'Pre-export: starting recorder\u2026');
    const ov = S.ov;
    if (!ov || !ov.captureStream) { fin(); back('Pre-export not supported here - exporting live'); return false; }
    const fps = st.fps, bps = Math.round(X.mbps() * 1e6), dur = pl.b - pl.a;
    const stream = ov.captureStream(fps);
    const hasAudio = X.attachExportAudio(stream);
    if (hasAudio) { try { await window._kfAudioBus.ctx.resume(); } catch (e) {} }
    const abus = hasAudio ? window._kfAudioBus : null, abuf = abus ? new Uint8Array(abus.an.fftSize) : null;
    let apeak = 0;
    const mime = X.pickMime(hasAudio), opts = { videoBitsPerSecond: bps };
    if (mime) opts.mimeType = mime;
    if (hasAudio) opts.audioBitsPerSecond = 128000;
    let rec;
    try { rec = new MediaRecorder(stream, opts); }
    catch (e) { try { rec = new MediaRecorder(stream); } catch (e2) { rec = null; } }
    if (!rec) { stream.getVideoTracks().forEach(t => t.stop()); fin(); back("This phone can't export at these settings"); return true; }
    const chunks = [];
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    const stopped = new Promise(r => { rec.onstop = r; });

    app.time = pl.a; app.lastTick = performance.now(); app.playing = true;
    if (typeof updatePlayBtnUI === 'function') updatePlayBtnUI();
    const w0 = performance.now();
    while (!(S.cached && S.shown) && performance.now() - w0 < 1000 && !st.cancel) await X.wait(16);
    app.time = pl.a; app.lastTick = performance.now();      // first saved frame is on screen: start from the top
    rec.start(500);
    try { S.ox.drawImage(ov, 0, 0); } catch (e) {}           // makes sure the recorder gets the first frame
    const t0 = performance.now();
    await new Promise(res => {
      const loop = () => {
        if (st.cancel) return res();
        if (abus) { abus.an.getByteTimeDomainData(abuf); for (let i = 0; i < abuf.length; i++) { const d = Math.abs(abuf[i] - 128); if (d > apeak) apeak = d; } }
        const done = Math.max(0, Math.min(1, (app.time - pl.a) / dur)), left = Math.max(0, pl.b - app.time);
        X.setProg(60 + done * 35, 'Recording smooth frames (' + Math.round(done * 100) + '%)\u2026', left > 0.5 ? 'About ' + Math.ceil(left) + ' sec left' : '');
        if ((!app.playing && app.time >= pl.b - 0.001) || performance.now() - t0 > dur * 3000 + 8000) return setTimeout(res, 300);
        requestAnimationFrame(loop);
      };
      loop();
    });
    X.setProg(97, 'Compressing video\u2026');
    app.playing = false;
    if (rec.state !== 'inactive') rec.stop();
    await stopped;
    stream.getVideoTracks().forEach(t => t.stop());
    stopAllMediaPlayback(); fin();
    if (st.cancel) { back('Export cancelled'); return true; }
    if (!chunks.length) { back('Export failed - no frames recorded'); return true; }
    X.setProg(100, 'Done', '');
    const type = rec.mimeType || mime || 'video/webm';
    st.blob = new Blob(chunks, { type: type }); st.ext = type.indexOf('mp4') >= 0 ? 'mp4' : 'webm';
    st.url = URL.createObjectURL(st.blob);
    st.audioNote = !hasAudio ? 'no audio layers' : (apeak > 1 ? 'audio OK' : 'audio was silent');
    X.showVideoPreview(dur, fps);
    return true;
  }
  px.run = async function () {
    try { return await run(); }
    catch (e) {
      console.error('pre-export', e);
      try { S.discard(); S.state = 'idle'; S.px = false; if (px._restore) px._restore(); px._restore = null; } catch (e2) {}
      if (X) { X.st.running = false; X.show('xpSettings'); X.renderSettings(); }
      toast('Pre-export failed');
      return true;
    }
  };

  /* Pre-export On/Off row in the Export settings */
  if (X) {
    const note = X.root.querySelector('#xpNote');
    if (note) {
      const wrap = document.createElement('div');
      wrap.innerHTML = '<div class="xp-label">Pre-export (smooth)</div><div class="xp-grid3" id="xpPX"></div><div class="xp-note" id="xpPXNote"></div>';
      while (wrap.firstChild) note.parentNode.insertBefore(wrap.firstChild, note);
      const draw = () => {
        const g = $('xpPX'), n = $('xpPXNote'); if (!g || !n || !app.project) return;
        g.innerHTML = ['On', 'Off'].map(l => '<button class="xp-chip' + ((l === 'On') === px.on ? ' on' : '') + '" data-k="' + l + '">' + l + '</button>').join('');
        if (!px.on) { n.textContent = 'Off: records live while playing (can lag on heavy projects).'; return; }
        const pl = pxPlan(), full = pl.a < 0.02 && pl.b > durOf() - 0.02;
        n.textContent = 'Saves the frames first, then records them smooth. Range ' + tc(pl.a) + ' \u2192 ' + tc(pl.b) + (full ? ' (full)' : ' (from Pre-render In/Out)') +
          (pl.need > PX_MAX ? '. Too long for this size, so it will export live at ' + X.st.fps + ' FPS (pre-export fits ~' + Math.floor(pl.fitsSec) + 's here).' : '.') +
          (pl.need <= PX_MAX && X.st.fps > 30 ? ' Smooth at 30 FPS.' : '');
      };
      $('xpPX').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { px.on = b.dataset.k === 'On'; draw(); } };
      X.root.addEventListener('click', () => setTimeout(draw, 0));
      new MutationObserver(draw).observe(X.root, { attributes: true, attributeFilter: ['class'] });
    }
  }
})();
