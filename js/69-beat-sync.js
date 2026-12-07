/* 69. Luma Beat Sync: OfflineAudioContext low-pass onset detection -> markers + Snap to Beats */
(function () {
  'use strict';

  var SNAP_KEY = 'luma_snap_to_beats';
  var snapOn = false;
  try { snapOn = localStorage.getItem(SNAP_KEY) === '1'; } catch (e) {}

  var lastSnappedKey = null;
  var analyzing = false;

  function syncBtnBadge() {
    var btn = document.getElementById('markerBtn');
    if (btn) btn.classList.toggle('beat-snap-on', snapOn);
  }

  function isSnapOn() { return snapOn; }

  function setSnapOn(v) {
    snapOn = !!v;
    try { localStorage.setItem(SNAP_KEY, snapOn ? '1' : '0'); } catch (e) {}
    syncBtnBadge();
    if (window.kfSound && typeof kfSound.play === 'function') {
      kfSound.play(snapOn ? 'toggleOn' : 'toggleOff');
    }
    if (typeof showToast === 'function') {
      showToast(snapOn ? 'Snap to beats ON' : 'Snap to beats OFF');
    }
  }

  function snapFeedback(snappedTime) {
    var dur = (app && app.project && app.project.duration) || 5;
    var frac = Math.max(0, Math.min(1, snappedTime / Math.max(0.1, dur)));
    if (window.kfSound && typeof kfSound.play === 'function') {
      kfSound.play('tick', frac);
    }
    try {
      var H = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.Haptics;
      if (H && H.impact) { H.impact({ style: 'LIGHT' }); return; }
    } catch (e) {}
    if (navigator.vibrate) {
      try { navigator.vibrate(6); } catch (e) {}
    }
  }

  function resetSnapLatch() { lastSnappedKey = null; }

  function snapTime(t, thresholdSec) {
    if (!snapOn || !app || !app.project) return t;
    var list = typeof ensureProjectMarkers === 'function' ? ensureProjectMarkers() : (app.project.markers || []);
    if (!list.length) return t;
    var thr = thresholdSec || 0.12;
    var best = null, bestDist = thr;
    for (var i = 0; i < list.length; i++) {
      var d = Math.abs(list[i].time - t);
      if (d <= bestDist) { bestDist = d; best = list[i]; }
    }
    if (!best) {
      lastSnappedKey = null;
      return t;
    }
    var key = best.id || String(best.time);
    if (lastSnappedKey !== key) {
      lastSnappedKey = key;
      snapFeedback(best.time);
    }
    return best.time;
  }

  function pickAudioLayer() {
    if (!app || !app.project || !Array.isArray(app.project.layers)) return null;
    var sel = typeof getSelectedLayer === 'function' ? getSelectedLayer() : null;
    if (sel && (sel.type === 'audio' || sel.type === 'video') && sel.mediaSrc) return sel;
    return app.project.layers.find(function (l) {
      return (l.type === 'audio' || l.type === 'video') && l.mediaSrc;
    }) || null;
  }

  function detectOnsetsFromPCM(pcm, sr) {
    var frameSize = Math.max(256, Math.round(sr * 0.023));
    var hop = Math.max(128, Math.round(sr * 0.01));
    var numFrames = Math.floor((pcm.length - frameSize) / hop);
    if (numFrames < 8) return [];

    var energies = new Float32Array(numFrames);
    var maxE = 0;
    for (var f = 0; f < numFrames; f++) {
      var off = f * hop, sum = 0;
      for (var j = 0; j < frameSize; j++) {
        var s = pcm[off + j];
        sum += s * s;
      }
      var rms = Math.sqrt(sum / frameSize);
      energies[f] = rms;
      if (rms > maxE) maxE = rms;
    }
    if (maxE < 1e-4) return [];

    // Positive energy flux (onset strength)
    var flux = new Float32Array(numFrames);
    for (var i = 1; i < numFrames; i++) {
      var diff = energies[i] - energies[i - 1];
      flux[i] = diff > 0 ? diff : 0;
    }

    var win = 42; // ~0.42s local average window
    var minGapFrames = Math.round(0.24 / (hop / sr)); // max ~250 BPM
    var beats = [];
    var lastPeak = -minGapFrames;

    for (var k = 2; k < numFrames - 2; k++) {
      var lo = Math.max(0, k - win);
      var hi = Math.min(numFrames - 1, k + win);
      var avg = 0;
      for (var m = lo; m <= hi; m++) avg += flux[m];
      avg /= (hi - lo + 1);

      var val = flux[k];
      if (
        val > avg * 1.65 &&
        val > maxE * 0.08 &&
        val >= flux[k - 1] &&
        val >= flux[k + 1] &&
        (k - lastPeak) >= minGapFrames
      ) {
        beats.push((k * hop) / sr);
        lastPeak = k;
      }
    }
    return beats;
  }

  async function analyze(targetLayer) {
    if (analyzing) return;
    if (!app || !app.project) return;
    var layer = targetLayer || pickAudioLayer();
    if (!layer) {
      if (typeof showToast === 'function') showToast('Add an audio or video clip with sound first');
      return;
    }

    var AC = window.AudioContext || window.webkitAudioContext;
    var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!AC || !OAC) {
      if (typeof showToast === 'function') showToast('Offline audio analysis not supported here');
      return;
    }

    analyzing = true;
    if (typeof showToast === 'function') showToast('Analyzing beats...');

    var decCtx = null;
    try {
      var entry = typeof runtimeMedia !== 'undefined' ? runtimeMedia.get(layer.id) : null;
      var src = (entry && entry.el && (entry.el.currentSrc || entry.el.src)) || layer.mediaSrc;
      var res = await fetch(src);
      var arrBuf = await res.arrayBuffer();

      decCtx = new AC();
      var decoded = await decCtx.decodeAudioData(arrBuf.slice(0));
      var sr = Math.min(decoded.sampleRate || 44100, 44100);
      var maxAnalyzeSec = Math.min(decoded.duration, 180);
      var lengthSamples = Math.max(1, Math.floor(maxAnalyzeSec * sr));

      // OfflineAudioContext low-pass filter to isolate kick/bass beat energy
      var offline = new OAC(1, lengthSamples, sr);
      var srcNode = offline.createBufferSource();
      srcNode.buffer = decoded;
      var lp = offline.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 180;
      lp.Q.value = 0.8;
      srcNode.connect(lp);
      lp.connect(offline.destination);
      srcNode.start(0);

      var rendered = await offline.startRendering();
      var pcm = rendered.getChannelData(0);
      var rawBeats = detectOnsetsFromPCM(pcm, rendered.sampleRate);

      var lStart = layer.start || 0;
      var lEnd = layer.end != null ? layer.end : (app.project.duration || maxAnalyzeSec);
      var lOff = layer.mediaOffset || 0;
      var lSpeed = Math.max(0.1, layer.speed || 1);

      var existing = (typeof ensureProjectMarkers === 'function' ? ensureProjectMarkers() : [])
        .filter(function (m) { return !m.beatSync; });

      var added = [];
      for (var i = 0; i < rawBeats.length; i++) {
        var tlTime = lStart + (rawBeats[i] - lOff) / lSpeed;
        if (tlTime < lStart - 0.01 || tlTime > lEnd + 0.01) continue;
        var tRounded = Number(Math.max(0, tlTime).toFixed(2));
        added.push({
          id: 'mk-beat-' + Date.now() + '-' + (i + 1),
          time: tRounded,
          label: 'Beat ' + (added.length + 1),
          color: (added.length % 4 === 0) ? '#7EE8C4' : '#38bdf8',
          beatSync: true
        });
        if (added.length >= 240) break;
      }

      if (!added.length) {
        if (typeof showToast === 'function') showToast('No clear beats detected in this clip');
        return;
      }

      app.project.markers = existing.concat(added).sort(function (a, b) { return a.time - b.time; });
      if (typeof saveProjects === 'function') saveProjects();
      if (typeof renderRulerMarkers === 'function') renderRulerMarkers();
      if (window.kfSound && typeof kfSound.play === 'function') kfSound.play('success');
      if (typeof showToast === 'function') showToast('Beat Sync: added ' + added.length + ' beat markers');
    } catch (err) {
      if (typeof showToast === 'function') showToast('Could not analyze audio for beats');
    } finally {
      analyzing = false;
      if (decCtx && decCtx.close) { try { decCtx.close(); } catch (e) {} }
    }
  }

  // Snap keyframes when dragging .kf-diamond or dropping a keyframe in the graph editor
  var kfDragTarget = null;
  document.addEventListener('pointerdown', function (e) {
    if (!snapOn) return;
    resetSnapLatch();
    var el = e.target && e.target.closest ? e.target.closest('.kf-diamond, #geCanvas') : null;
    if (el) kfDragTarget = el;
  }, true);

  document.addEventListener('pointerup', function () {
    if (!snapOn || !kfDragTarget || !app || !app.project) { kfDragTarget = null; return; }
    kfDragTarget = null;
    var sel = typeof getSelectedLayer === 'function' ? getSelectedLayer() : null;
    if (!sel) return;
    var changed = false;
    var snapList = function (arr) {
      if (!Array.isArray(arr)) return;
      for (var i = 0; i < arr.length; i++) {
        var k = arr[i];
        if (!k || typeof k.time !== 'number') continue;
        var s = snapTime(k.time, 0.12);
        if (s !== k.time) { k.time = s; changed = true; }
      }
      if (changed) arr.sort(function (a, b) { return a.time - b.time; });
    };
    if (Array.isArray(sel.keyframes)) snapList(sel.keyframes);
    if (sel.animators) {
      sel.animators.forEach(function (a) {
        if (a && a.strengthKfs) snapList(a.strengthKfs);
        if (a && a.propKfs) Object.values(a.propKfs).forEach(snapList);
      });
    }
    if (changed) {
      if (typeof renderTimeline === 'function') renderTimeline();
      if (typeof saveProjects === 'function') saveProjects();
    }
  }, true);

  // Snap playhead on timeline scrub release so new keyframes drop right onto beats
  document.addEventListener('pointerup', function (e) {
    if (!snapOn || !app || !app.project) return;
    var inTl = e.target && e.target.closest && e.target.closest('#rulerCanvas, #tracksScroll');
    if (!inTl || app.playing) return;
    var snapped = snapTime(app.time, 0.10);
    if (snapped !== app.time) {
      app.time = snapped;
      if (typeof evaluateAll === 'function') evaluateAll();
      if (typeof updateTimeReadoutAndClips === 'function') updateTimeReadoutAndClips();
    }
  }, false);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', syncBtnBadge);
  } else {
    syncBtnBadge();
  }

  window.kfBeatSync = {
    analyze: analyze,
    isSnapOn: isSnapOn,
    setSnapOn: setSnapOn,
    snapTime: snapTime,
    resetSnapLatch: resetSnapLatch
  };
})();
