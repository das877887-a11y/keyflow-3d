/* ==========================================================
   35. EXPORT SCREEN (full-screen: settings -> progress -> preview -> done)
   Overrides the old Export button sheet. Needs css/export.css.
   ========================================================== */
(function () {
  const PREFER_MP4 = true; // set false to always export .webm
  const RES = { '720p': 720, '1080p': 1080, '4K': 2160 };
  const FPS = [24, 30, 60];
  const BPP = { auto: 0.16, low: 0.08, medium: 0.12, high: 0.24, max: 0.32 };
  const BR = ['auto', 'low', 'medium', 'high', 'max', 'custom'];
  const st = { res: '1080p', fps: 30, br: 'auto', custom: 8, running: false, cancel: false, url: null, blob: null, ext: 'webm', view: 'xpSettings', w: 0, h: 0 };

  const I = {
    back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
    dl: '<svg viewBox="0 0 24 24"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>',
    cam: '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><rect x="5" y="4" width="5" height="16" rx="1"/><rect x="14" y="4" width="5" height="16" rx="1"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>',
    ok: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
  };

  const root = document.createElement('div');
  root.id = 'exportScreen';
  root.innerHTML = `
  <header class="xp-head"><button class="xp-back" id="xpBack" aria-label="Back">${I.back}</button>
    <div class="xp-title">Export Project</div><div class="xp-sub" id="xpSub"></div></header>
  <div class="xp-body">
    <section class="xp-view" id="xpSettings">
      <div class="xp-scroll">
        <h2 class="xp-h">Video Output Format</h2>
        <div class="xp-label" style="margin-top:0">Resolution</div><div class="xp-grid3" id="xpRes"></div>
        <div class="xp-label">Frame Rate (FPS)</div><div class="xp-grid3" id="xpFps"></div>
        <div class="xp-label">Bitrate</div><div class="xp-grid3" id="xpBr"></div>
        <div class="xp-custom" id="xpCustom"><input type="range" id="xpRange" min="1" max="50" step="0.5">
          <div class="xp-numwrap"><input class="xp-num" id="xpNum" type="number" min="1" max="100" step="0.5" inputmode="decimal"><span>Mbps</span></div></div>
        <div class="xp-note" id="xpNote"></div>
        <div class="xp-card xp-size"><div><small>Estimated File Size</small><b id="xpSize"></b></div><span class="xp-ico">${I.dl}</span></div>
        <button class="xp-card" id="xpCap"><span class="xp-ico">${I.cam}</span><div><b style="margin:0">Capture Frame (PNG)</b><small id="xpCapSub"></small></div></button>
        <button class="xp-link" id="xpJson">Save project file (.json)</button>
      </div>
      <div class="xp-foot"><button class="xp-btn" id="xpCancel">Cancel</button><button class="xp-btn primary" id="xpGo">Export Project</button></div>
    </section>
    <section class="xp-view xp-center" id="xpProgress">
      <div class="xp-ring"><svg viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="44"/><circle class="fg" id="xpArc" cx="50" cy="50" r="44" transform="rotate(-90 50 50)"/></svg></div>
      <div class="xp-pct" id="xpPct">0%</div><div class="xp-stage" id="xpStage"></div><div class="xp-left" id="xpLeft"></div>
      <button class="xp-pill" id="xpAbort">Cancel</button>
    </section>
    <section class="xp-view" id="xpPreview">
      <div class="xp-scroll xp-prev">
        <h2 class="xp-h c" id="xpPTitle">Preview Export</h2><p>Check the result before saving. Not saved to the gallery yet.</p>
        <div class="xp-media" id="xpMedia"></div>
        <div class="xp-player" id="xpPlayer"><button class="xp-pp" id="xpPP"></button><span id="xpCur">0:00</span>
          <div class="xp-seek" id="xpSeek"><i id="xpFill"></i><u id="xpThumb"></u></div><span id="xpDur">0:00</span></div>
        <div class="xp-meta" id="xpMeta"></div>
      </div>
      <div class="xp-foot"><button class="xp-btn" id="xpDiscard">Discard</button><button class="xp-btn primary" id="xpSave">Save to Gallery</button></div>
    </section>
    <section class="xp-view xp-center" id="xpDone">
      <div class="xp-check">${I.ok}</div><div class="xp-done-t">Export Complete!</div><div class="xp-done-s" id="xpDoneS"></div>
      <button class="xp-btn primary xp-wide" id="xpBackEd">Back to Editor</button>
    </section>
  </div>`;
  document.body.appendChild(root);

  const $ = id => document.getElementById(id);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const mmss = s => { s = Math.max(0, s || 0); return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'); };
  const frameT = s => { s = Math.max(0, s || 0); return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') + '.' + String(Math.floor((s % 1) * 100)).padStart(2, '0'); };
  const baseName = () => ((app.project && app.project.name) || 'project').replace(/[^\w\-]+/g, '_');

  function show(id) {
    st.view = id;
    root.querySelectorAll('.xp-view').forEach(v => v.classList.toggle('on', v.id === id));
  }

  function outSize() {
    const p = app.project || {}, rw = p.ratioW || 16, rh = p.ratioH || 9, S = RES[st.res];
    let w, h; if (rw >= rh) { h = S; w = S * rw / rh; } else { w = S; h = S * rh / rw; }
    const gl = renderer.getContext();
    const lim = Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || 4096, gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096);
    const m = Math.max(w, h); if (m > lim) { w *= lim / m; h *= lim / m; }
    return { w: Math.max(2, Math.round(w / 2) * 2), h: Math.max(2, Math.round(h / 2) * 2) };
  }
  function mbps() {
    if (st.br === 'custom') return st.custom;
    const { w, h } = outSize();
    return Math.round(w * h * st.fps * BPP[st.br] / 1e5) / 10;
  }

  function renderSettings() {
    const chip = (label, on, k) => `<button class="xp-chip${on ? ' on' : ''}" data-k="${k}">${label}</button>`;
    $('xpRes').innerHTML = Object.keys(RES).map(k => chip(k, st.res === k, k)).join('');
    $('xpFps').innerHTML = FPS.map(f => chip(f + ' FPS', st.fps === f, f)).join('');
    $('xpBr').innerHTML = BR.map(b => chip(b[0].toUpperCase() + b.slice(1), st.br === b, b)).join('');
    const cu = st.br === 'custom';
    $('xpCustom').classList.toggle('on', cu);
    if (cu) {
      $('xpRange').value = Math.min(50, st.custom);
      $('xpRange').style.setProperty('--p', (Math.min(50, st.custom) - 1) / 49 * 100 + '%');
      if (document.activeElement !== $('xpNum')) $('xpNum').value = st.custom;
    }
    const mb = mbps(), dur = (app.project && app.project.duration) || 0, o = outSize();
    $('xpNote').textContent = `The encoder will use ${mb} Mbps.`;
    $('xpSize').textContent = `Up to ~${(mb * dur / 8).toFixed(2)} MB`;
    $('xpCapSub').textContent = `Frame at ${frameT(app.time)} · ${o.w}×${o.h}`;
  }

  $('xpRes').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { st.res = b.dataset.k; renderSettings(); } };
  $('xpFps').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { st.fps = +b.dataset.k; renderSettings(); } };
  $('xpBr').onclick = e => {
    const b = e.target.closest('[data-k]'); if (!b) return;
    if (b.dataset.k === 'custom' && st.br !== 'custom') st.custom = Math.max(1, mbps());
    st.br = b.dataset.k; renderSettings();
  };
  $('xpRange').oninput = e => { st.custom = +e.target.value; $('xpNum').value = st.custom; renderSettings(); };
  $('xpNum').oninput = e => { const v = parseFloat(e.target.value); if (v > 0) { st.custom = Math.min(100, v); renderSettings(); } };

  function openExport() {
    if (!app.project) return;
    app.playing = false; if (typeof updatePlayBtnUI === 'function') updatePlayBtnUI();
    $('xpSub').textContent = app.project.name || '';
    show('xpSettings'); renderSettings(); root.classList.add('open');
  }
  function closeExport() { if (st.running) return; clearResult(); root.classList.remove('open'); }
  function clearResult() {
    if (st.url) { URL.revokeObjectURL(st.url); st.url = null; }
    st.blob = null; $('xpMedia').innerHTML = '';
  }

  function saveBlob(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  /* hide grid/selection, size the canvas to the output size; returns restore() */
  function prepareCanvas(w, h) {
    const prev = { grid: app.showGrid, free: app.free3DMode, sel: app.selectedId, loop: app.loop };
    app.showGrid = false; app.free3DMode = false; app.selectedId = null; app.loop = false; updateLoopUI();
    renderEditor(); syncHierarchyAndTransforms();
    renderer.setPixelRatio(1); renderer.setSize(w, h, false);
    return function restore() {
      app.showGrid = prev.grid; app.free3DMode = prev.free; app.selectedId = prev.sel; app.loop = prev.loop;
      updateLoopUI(); applyPreviewQuality(false); resizeViewport();
      renderEditor(); syncHierarchyAndTransforms(); updatePlayBtnUI();
    };
  }

  /* ---------- progress ---------- */
  function setProg(p, stage, left) {
    p = Math.max(0, Math.min(100, Math.round(p)));
    $('xpPct').textContent = p + '%';
    $('xpArc').style.strokeDashoffset = 276.46 * (1 - p / 100);
    $('xpStage').textContent = stage; $('xpLeft').textContent = left || '';
  }
  $('xpAbort').onclick = () => { st.cancel = true; };
  window.kfXP = { st, root, show, setProg, outSize, mbps, prepareCanvas, attachExportAudio, getExportAudioBus, pickMime, showVideoPreview, renderSettings, wait };

  function getExportAudioBus() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!window._kfAudioBus) {
      const ctx = new AC();
      const dest = ctx.createMediaStreamDestination();
      const mix = ctx.createGain(), an = ctx.createAnalyser();
      an.fftSize = 1024;
      mix.connect(ctx.destination); mix.connect(dest); mix.connect(an);
      window._kfAudioBus = { ctx, dest, mix, an };
    }
    if (window._kfAudioBus.ctx.state !== 'running') {
      window._kfAudioBus.ctx.resume().catch(() => {});
    }
    return window._kfAudioBus;
  }

  function attachExportAudio(stream) {
    if (typeof runtimeMedia === 'undefined' || !runtimeMedia.size) return false;
    const bus = getExportAudioBus();
    if (!bus) return false;
    let wired = 0;
    runtimeMedia.forEach(entry => {
      if (!entry || !entry.el) return;
      if (!entry._audioSrc) {
        try {
          entry._audioSrc = bus.ctx.createMediaElementSource(entry.el);
          entry._audioSrc.connect(bus.mix);
        } catch (err) { console.warn('export audio wire failed', err); return; }
      }
      wired++;
    });
    if (!wired) return false;
    bus.dest.stream.getAudioTracks().forEach(t => { if (!stream.getTracks().includes(t)) stream.addTrack(t); });
    return stream.getAudioTracks().length > 0;
  }

  function pickMime(hasAudio) {
    const c = [];
    if (hasAudio) {
      if (PREFER_MP4) c.push('video/mp4;codecs=avc1,mp4a.40.2');
      c.push('video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus');
    }
    if (PREFER_MP4) c.push('video/mp4;codecs=avc1', 'video/mp4');
    c.push('video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm');
    return c.find(m => MediaRecorder.isTypeSupported(m)) || '';
  }

  async function startExport() {
    if (st.running) return;
    const p = app.project;
    if (!p || !(p.duration > 0)) { showToast('Add a layer before exporting'); return; }
    if (typeof MediaRecorder === 'undefined' || !renderer.domElement.captureStream) { showToast('Video export not supported here'); return; }
    if (window.kfPX && kfPX.wants() && await kfPX.run()) return;
    const { w, h } = outSize(), fps = st.fps, bps = Math.round(mbps() * 1e6), dur = p.duration;
    getExportAudioBus(); // unlock AudioContext synchronously inside tap gesture
    st.running = true; st.cancel = false; st.w = w; st.h = h;
    show('xpProgress'); setProg(0, 'Preparing assets…');
    app.playing = false; stopAllMediaPlayback();
    const restore = prepareCanvas(w, h);
    app.time = 0; evaluateAll(); renderer.render(scene, mainCamera);
    await wait(300);
    if (st.cancel) { restore(); st.running = false; show('xpSettings'); renderSettings(); return; }

    const stream = renderer.domElement.captureStream(fps);
    const hasAudio = attachExportAudio(stream);
    if (hasAudio) { try { await window._kfAudioBus.ctx.resume(); } catch {} }
    const abus = hasAudio ? window._kfAudioBus : null;
    const abuf = abus ? new Uint8Array(abus.an.fftSize) : null;
    let apeak = 0;
    const mime = pickMime(hasAudio);
    const opts = { videoBitsPerSecond: bps }; if (mime) opts.mimeType = mime;
    if (hasAudio) opts.audioBitsPerSecond = 128000;
    let rec;
    try { rec = new MediaRecorder(stream, opts); }
    catch (e) { try { rec = new MediaRecorder(stream); } catch (e2) { rec = null; } }
    if (!rec) {
      stream.getVideoTracks().forEach(t => t.stop()); restore(); st.running = false;
      showToast("This phone can't export at these settings"); show('xpSettings'); renderSettings(); return;
    }
    const chunks = [];
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    const stopped = new Promise(r => { rec.onstop = r; });
    app.time = 0; app.playing = true; app.lastTick = performance.now(); updatePlayBtnUI();
    if (typeof primeActiveMediaPlayback === 'function') primeActiveMediaPlayback();
    rec.start(500);
    const t0 = performance.now();
    await new Promise(res => {
      const loop = () => {
        if (st.cancel) return res();
        if (abus) { abus.an.getByteTimeDomainData(abuf); for (let i = 0; i < abuf.length; i++) { const d = Math.abs(abuf[i] - 128); if (d > apeak) apeak = d; } }
        const left = Math.max(0, dur - app.time);
        setProg(2 + Math.min(1, app.time / dur) * 93, `Recording live (${Math.round(Math.min(1, app.time / dur) * 100)}%)…`,
          left > 0.5 ? `About ${Math.ceil(left)} sec left` : '');
        if ((!app.playing && app.time >= dur - 0.001) || performance.now() - t0 > dur * 5000 + 8000) return setTimeout(res, 300);
        requestAnimationFrame(loop);
      };
      loop();
    });
    setProg(97, 'Compressing video…');
    app.playing = false;
    if (rec.state !== 'inactive') rec.stop();
    await stopped;
    stream.getVideoTracks().forEach(t => t.stop());
    stopAllMediaPlayback(); restore();
    st.running = false;
    if (st.cancel) { show('xpSettings'); renderSettings(); showToast('Export cancelled'); return; }
    if (!chunks.length) { show('xpSettings'); renderSettings(); showToast('Export failed — no frames recorded'); return; }
    setProg(100, 'Done', '');
    const type = rec.mimeType || mime || 'video/webm';
    st.blob = new Blob(chunks, { type }); st.ext = type.includes('mp4') ? 'mp4' : 'webm';
    st.url = URL.createObjectURL(st.blob);
    st.audioNote = !hasAudio ? 'no audio layers' : (apeak > 1 ? 'audio OK' : 'audio was silent');
    showVideoPreview(dur, fps);
  }

  /* ---------- video preview ---------- */
  let pv = null;
  function showVideoPreview(dur, fps) {
    $('xpPTitle').textContent = 'Preview Export';
    $('xpMedia').innerHTML = '';
    const v = document.createElement('video');
    v.src = st.url; v.loop = true; v.muted = false; v.playsInline = true; pv = v;
    const sp = document.createElement('div'); sp.className = 'xp-spin'; $('xpMedia').appendChild(sp);
    v.style.opacity = '0'; v.style.transition = 'opacity .2s';
    v.addEventListener('loadeddata', () => { v.style.opacity = '1'; sp.remove(); }, { once: true });
    $('xpMedia').appendChild(v);
    v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
    $('xpPlayer').classList.add('on');
    $('xpMeta').textContent = `${st.w}×${st.h} @ ${fps} FPS · ${st.audioNote || ''}`;
    $('xpDur').textContent = mmss(dur);
    $('xpSave').onclick = saveVideo; $('xpDiscard').onclick = discard;
    const D = () => (isFinite(v.duration) && v.duration > 0) ? v.duration : dur;
    const upd = () => {
      const f = Math.min(1, v.currentTime / D());
      $('xpFill').style.width = f * 100 + '%'; $('xpThumb').style.left = f * 100 + '%';
      $('xpCur').textContent = mmss(v.currentTime);
    };
    const icon = () => { $('xpPP').innerHTML = v.paused ? I.play : I.pause; };
    v.ontimeupdate = upd; v.onplay = icon; v.onpause = icon; icon();
    v.onloadedmetadata = () => { /* webm has no duration: force the browser to compute it */
      if (!isFinite(v.duration)) {
        const fix = () => { v.removeEventListener('timeupdate', fix); v.currentTime = 0; v.play().catch(() => {}); };
        v.addEventListener('timeupdate', fix); v.currentTime = 1e101;
      } else $('xpDur').textContent = mmss(v.duration);
    };
    $('xpPP').onclick = () => { v.muted = false; v.paused ? v.play().catch(() => {}) : v.pause(); };
    const seek = e => { const r = $('xpSeek').getBoundingClientRect(); v.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * D(); upd(); };
    $('xpSeek').onpointerdown = e => { $('xpSeek').setPointerCapture(e.pointerId); seek(e); $('xpSeek').onpointermove = seek; };
    $('xpSeek').onpointerup = () => { $('xpSeek').onpointermove = null; };
    show('xpPreview'); upd();
  }

  function discard() { if (pv) { pv.pause(); pv = null; } clearResult(); $('xpSave').disabled = false; $('xpPlayer').classList.remove('on'); show('xpSettings'); renderSettings(); }
  function saveVideo() {
    if (!st.blob) return;
    if (pv) pv.pause();
    saveBlob(st.blob, `${baseName()}.${st.ext}`);
    $('xpDoneS').textContent = `Video saved to your device at ${st.w}×${st.h} @ ${st.fps} FPS.`;
    show('xpDone');
  }

  /* ---------- capture frame (PNG) ---------- */
  async function captureFrame() {
    if (st.running) return;
    app.playing = false; stopAllMediaPlayback(); updatePlayBtnUI();
    const { w, h } = outSize(), t = app.time;
    $('xpPTitle').textContent = 'Preview Capture';
    $('xpPlayer').classList.remove('on'); $('xpMeta').textContent = '';
    $('xpMedia').innerHTML = '<div class="xp-spin"></div>';
    $('xpSave').disabled = true; $('xpDiscard').onclick = discard; $('xpSave').onclick = null;
    show('xpPreview');
    await wait(80);
    let blob = null;
    const restore = prepareCanvas(w, h);
    try {
      renderer.render(scene, mainCamera);
      blob = await new Promise(r => renderer.domElement.toBlob(r, 'image/png'));
    } catch (e) { blob = null; }
    restore();
    if (!blob) { show('xpSettings'); renderSettings(); showToast('Capture failed at this size'); return; }
    st.blob = blob; st.url = URL.createObjectURL(blob);
    $('xpMedia').innerHTML = `<img src="${st.url}" alt="">`;
    $('xpMeta').textContent = `${w}×${h} PNG · ${mmss(t)}:${String(Math.floor((t % 1) * (app.project.fps || 30))).padStart(2, '0')}`;
    $('xpSave').disabled = false;
    $('xpSave').onclick = () => {
      saveBlob(st.blob, `${baseName()}_${w}x${h}.png`);
      showToast('Frame saved'); discard();
    };
  }

  /* ---------- wiring ---------- */
  $('xpGo').onclick = startExport;
  $('xpCap').onclick = captureFrame;
  $('xpCancel').onclick = closeExport;
  $('xpBack').onclick = () => { if (st.running) return; st.view === 'xpSettings' ? closeExport() : (st.view === 'xpDone' ? closeExport() : discard()); };
  $('xpBackEd').onclick = closeExport;
  $('xpJson').onclick = () => { if (app.project) downloadProjectJson(app.project); };
  document.getElementById('exportBtn').onclick = openExport;
})();
