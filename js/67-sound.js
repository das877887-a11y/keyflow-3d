/* 67. Premium Web Audio tactile sound engine (D major pentatonic, no audio files) */
(function () {
  'use strict';

  var SCALE = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33]; // D4, E4, F#4, A4, B4, D5
  var TAP_NOTES = [440.0, 493.88, 587.33]; // A4, B4, D5
  var MAX_VOICES = 6;

  var ctx = null;
  var masterGain = null;
  var compressor = null;
  var convolver = null;
  var reverbLP = null;
  var noiseBuf = null;
  var activeVoices = 0;
  var lastTickAt = 0;
  var lastHapticAt = 0;

  function clamp01(v) {
    v = Number(v);
    return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
  }

  function isMuted() {
    try {
      return localStorage.getItem('kf_tap_snd') === '0';
    } catch (e) {
      return false;
    }
  }

  function getVol() {
    try {
      var raw = localStorage.getItem('kf_snd_vol');
      if (raw === null || raw === '') return 0.7;
      var n = parseFloat(raw);
      return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0.7;
    } catch (e) {
      return 0.7;
    }
  }

  function buildNoise(c, sec, decayPow) {
    var len = Math.max(1, Math.floor(c.sampleRate * sec));
    var buf = c.createBuffer(1, len, c.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) {
      var env = decayPow > 0 ? Math.pow(1 - i / len, decayPow) : 1;
      data[i] = (Math.random() * 2 - 1) * env;
    }
    return buf;
  }

  function ensureAudio() {
    try {
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();

        masterGain = ctx.createGain();
        masterGain.gain.value = 0.55 * getVol();

        compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -18;
        compressor.ratio.value = 4;
        compressor.knee.value = 12;
        compressor.attack.value = 0.003;
        compressor.release.value = 0.12;

        convolver = ctx.createConvolver();
        convolver.buffer = buildNoise(ctx, 0.18, 3.2);

        reverbLP = ctx.createBiquadFilter();
        reverbLP.type = 'lowpass';
        reverbLP.frequency.value = 4000;

        convolver.connect(reverbLP);
        reverbLP.connect(masterGain);
        masterGain.connect(compressor);
        compressor.connect(ctx.destination);

        noiseBuf = buildNoise(ctx, 0.22, 0);
      }
      if (masterGain) {
        masterGain.gain.setValueAtTime(0.55 * getVol(), ctx.currentTime);
      }
      if (ctx.state === 'suspended') {
        var p = ctx.resume();
        if (p && p.catch) p.catch(function () {});
      }
    } catch (e) {
      return null;
    }
    return ctx;
  }

  function jitterPitch() {
    return 1 + (Math.random() * 0.03 - 0.015); // +-1.5%
  }

  function jitterGain() {
    return 1 + (Math.random() * 0.16 - 0.08); // +-8%
  }

  function trackVoice(node, cleanup, fallbackMs) {
    activeVoices++;
    var done = false;
    function end() {
      if (done) return;
      done = true;
      activeVoices = Math.max(0, activeVoices - 1);
      try { cleanup(); } catch (e) {}
    }
    node.onended = end;
    setTimeout(end, fallbackMs);
  }

  function connectVoice(c, srcNode, wetLevel) {
    var dry = c.createGain();
    dry.gain.value = 1;
    srcNode.connect(dry);
    dry.connect(masterGain);

    var wet = null;
    if (convolver && wetLevel > 0) {
      wet = c.createGain();
      wet.gain.value = wetLevel;
      srcNode.connect(wet);
      wet.connect(convolver);
    }
    return function () {
      dry.disconnect();
      if (wet) wet.disconnect();
    };
  }

  function playPluck(c, t, baseFreq, decaySec, wetLevel, gainScale) {
    if (activeVoices >= MAX_VOICES) return;
    var note = baseFreq * jitterPitch();
    var gScale = (gainScale || 1) * jitterGain();

    // 1. 6 ms highpass (3 kHz) noise transient at 0.05
    if (noiseBuf && activeVoices < MAX_VOICES) {
      var nSrc = c.createBufferSource();
      nSrc.buffer = noiseBuf;
      var hp = c.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(3000, t);
      var ng = c.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.linearRampToValueAtTime(Math.max(0.0002, 0.05 * gScale), t + 0.002);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.008);
      nSrc.connect(hp);
      hp.connect(ng);
      var cleanN = connectVoice(c, ng, wetLevel);
      trackVoice(nSrc, function () { nSrc.disconnect(); hp.disconnect(); ng.disconnect(); cleanN(); }, 40);
      nSrc.start(t);
      nSrc.stop(t + 0.01);
    }

    // 2. Triangle body through lowpass (1800 Hz) at note * 0.5 with 6% pitch drop over 40 ms, gain 0.07
    if (activeVoices < MAX_VOICES) {
      var osc = c.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note * 0.5, t);
      osc.frequency.exponentialRampToValueAtTime(note * 0.5 * 0.94, t + 0.04);
      var lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1800, t);
      var bg = c.createGain();
      bg.gain.setValueAtTime(0.0001, t);
      bg.gain.linearRampToValueAtTime(Math.max(0.0002, 0.07 * gScale), t + 0.002);
      bg.gain.exponentialRampToValueAtTime(0.0001, t + decaySec);
      osc.connect(lp);
      lp.connect(bg);
      var cleanB = connectVoice(c, bg, wetLevel);
      trackVoice(osc, function () { osc.disconnect(); lp.disconnect(); bg.disconnect(); cleanB(); }, Math.ceil((decaySec + 0.04) * 1000));
      osc.start(t);
      osc.stop(t + decaySec + 0.01);
    }

    // 3. Sine glint at note * 4, gain 0.012, decaying over 60 ms
    if (activeVoices < MAX_VOICES) {
      var gl = c.createOscillator();
      gl.type = 'sine';
      gl.frequency.setValueAtTime(note * 4, t);
      var gg = c.createGain();
      gg.gain.setValueAtTime(0.0001, t);
      gg.gain.linearRampToValueAtTime(Math.max(0.0002, 0.012 * gScale), t + 0.002);
      gg.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
      gl.connect(gg);
      var cleanG = connectVoice(c, gg, wetLevel);
      trackVoice(gl, function () { gl.disconnect(); gg.disconnect(); cleanG(); }, 100);
      gl.start(t);
      gl.stop(t + 0.065);
    }
  }

  function playTone(c, t, freq, type, durSec, peakGain, lpFreq, wetLevel) {
    if (activeVoices >= MAX_VOICES) return;
    var osc = c.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq * jitterPitch(), t);

    var tail = osc;
    var lp = null;
    if (lpFreq) {
      lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(lpFreq, t);
      osc.connect(lp);
      tail = lp;
    }

    var g = c.createGain();
    var pk = Math.max(0.0002, peakGain * jitterGain());
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(pk, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + durSec);
    tail.connect(g);

    var clean = connectVoice(c, g, wetLevel);
    trackVoice(osc, function () {
      osc.disconnect();
      if (lp) lp.disconnect();
      g.disconnect();
      clean();
    }, Math.ceil((durSec + 0.05) * 1000));

    osc.start(t);
    osc.stop(t + durSec + 0.01);
  }

  function playNoiseSweep(c, t, fStart, fEnd, durSec, peakGain, wetLevel) {
    if (!noiseBuf || activeVoices >= MAX_VOICES) return;
    var src = c.createBufferSource();
    src.buffer = noiseBuf;
    var bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.setValueAtTime(2.4, t);
    bp.frequency.setValueAtTime(fStart * jitterPitch(), t);
    bp.frequency.exponentialRampToValueAtTime(fEnd * jitterPitch(), t + durSec);

    var g = c.createGain();
    var pk = Math.max(0.0002, peakGain * jitterGain());
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(pk, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + durSec);

    src.connect(bp);
    bp.connect(g);
    var clean = connectVoice(c, g, wetLevel);
    trackVoice(src, function () { src.disconnect(); bp.disconnect(); g.disconnect(); clean(); }, Math.ceil((durSec + 0.05) * 1000));
    src.start(t);
    src.stop(t + durSec + 0.01);
  }

  function triggerHaptic(role, skipIfRecent) {
    var now = performance.now();
    if (skipIfRecent && now - lastHapticAt < 50) return;
    lastHapticAt = now;
    try {
      var H = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.Haptics;
      if (H) {
        if (role === 'tap' || role === 'select') {
          if (H.impact) { H.impact({ style: 'LIGHT' }); return; }
        } else if (role === 'error' && H.notification) {
          H.notification({ type: 'ERROR' });
          return;
        } else if (role === 'success' && H.notification) {
          H.notification({ type: 'SUCCESS' });
          return;
        } else if (H.vibrate) {
          H.vibrate({ duration: role === 'error' ? 90 : 35 });
          return;
        }
      }
    } catch (e) {}
    if (!navigator.vibrate) return;
    try {
      if (role === 'tap' || role === 'select') navigator.vibrate(8);
      else if (role === 'toggleOn' || role === 'toggleOff') navigator.vibrate([6, 30, 10]);
      else if (role === 'success') navigator.vibrate([10, 40, 10, 40, 20]);
      else if (role === 'error') navigator.vibrate([30, 40, 30]);
    } catch (e) {}
  }

  function play(role, v) {
    if (document.hidden) return;
    role = role || 'tap';

    if (role === 'tap' || role === 'select' || role === 'toggleOn' || role === 'toggleOff' || role === 'success' || role === 'error') {
      triggerHaptic(role, role === 'tap' || role === 'select');
    }

    if (isMuted()) return;
    var c = ensureAudio();
    if (!c) return;

    var t = c.currentTime;
    if (role === 'tap') {
      var rnd = TAP_NOTES[Math.floor(Math.random() * TAP_NOTES.length)];
      playPluck(c, t, rnd, 0.12, 0.12, 1);
    } else if (role === 'select') {
      playPluck(c, t, 369.99, 0.14, 0.12, 1); // fixed F#4, 140 ms decay
    } else if (role === 'toggleOn') {
      playTone(c, t, 440.0, 'triangle', 0.11, 0.065, 2200, 0.12);        // A4
      playTone(c, t + 0.045, 587.33, 'triangle', 0.13, 0.07, 2400, 0.12); // D5
    } else if (role === 'toggleOff') {
      playTone(c, t, 587.33, 'triangle', 0.11, 0.065 * 0.7, 2200, 0.12);  // D5 (70% gain)
      playTone(c, t + 0.045, 440.0, 'triangle', 0.13, 0.07 * 0.7, 2000, 0.12); // A4 (70% gain)
    } else if (role === 'tick') {
      var now = performance.now();
      if (now - lastTickAt < 35) return;
      lastTickAt = now;
      var idx = Math.max(0, Math.min(SCALE.length - 1, Math.floor(clamp01(v) * (SCALE.length - 0.001))));
      playTone(c, t, SCALE[idx], 'sine', 0.018, 0.03, null, 0.12);
    } else if (role === 'open') {
      playNoiseSweep(c, t, 400, 2400, 0.14, 0.03, 0.12);
    } else if (role === 'close') {
      playNoiseSweep(c, t, 2400, 400, 0.10, 0.03, 0.12);
    } else if (role === 'success') {
      playTone(c, t, 587.33, 'triangle', 0.18, 0.07, 2800, 0.25);        // D5
      playTone(c, t + 0.06, 739.98, 'triangle', 0.18, 0.07, 3000, 0.25); // F#5
      playTone(c, t + 0.12, 880.0, 'triangle', 0.24, 0.075, 3200, 0.25); // A5
    } else if (role === 'error') {
      playTone(c, t, 92.50, 'sine', 0.09, 0.08, 600, 0.12); // F#2, 90 ms, LP 600 Hz
    }
  }

  function roleFor(el) {
    if (!el || !el.matches) return 'tap';
    if (el.id === 's3dDone') return 'success';
    if (el.matches('.mini-switch, .mk-switch, input[type="checkbox"], [role="switch"]')) return null;
    if (el.matches('.s3d-sub, .s3d-mode, .dock-item, .seg-btn, .wb-chip')) return 'select';
    return 'tap';
  }

  // Resume/unlock AudioContext on first pointerdown
  document.addEventListener('pointerdown', function () {
    if (!isMuted()) ensureAudio();
  }, { capture: true, passive: true });

  // Delegated select role for tabs/modes/chips not owned by js/65-press-feedback.js
  var selDown = null;
  document.addEventListener('pointerdown', function (e) {
    if (!e.isPrimary || (e.button && e.button !== 0)) return;
    if (window.kfPress && kfPress.owns(e.target)) return;
    var el = e.target && e.target.closest ? e.target.closest('.s3d-sub, .s3d-mode, .dock-item, .seg-btn, .wb-chip') : null;
    if (!el || el.disabled) { selDown = null; return; }
    selDown = { el: el, x: e.clientX, y: e.clientY, id: e.pointerId };
  }, { capture: true, passive: true });

  document.addEventListener('pointerup', function (e) {
    var d = selDown;
    selDown = null;
    if (!d || e.pointerId !== d.id) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) <= 8) play('select');
  }, { capture: true, passive: true });

  document.addEventListener('pointercancel', function () { selDown = null; }, { capture: true, passive: true });

  // Delegated switches & toggles -> toggleOn / toggleOff
  var swDown = null;
  document.addEventListener('pointerdown', function (e) {
    var sw = e.target && e.target.closest ? e.target.closest('.mini-switch, .mk-switch') : null;
    if (!sw || sw.disabled) { swDown = null; return; }
    swDown = { el: sw, id: sw.id, wasOn: sw.classList.contains('on') };
  }, { capture: true, passive: true });

  document.addEventListener('click', function (e) {
    var sw = e.target && e.target.closest ? e.target.closest('.mini-switch, .mk-switch') : null;
    if (!sw || sw.disabled) return;
    var wasOn = (swDown && (swDown.el === sw || (swDown.id && swDown.id === sw.id))) ? swDown.wasOn : sw.classList.contains('on');
    swDown = null;
    play(!wasOn ? 'toggleOn' : 'toggleOff');
  }, { capture: true, passive: true });

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t && t.matches && t.matches('input[type="checkbox"]')) {
      play(t.checked ? 'toggleOn' : 'toggleOff');
    }
  }, { capture: true, passive: true });

  // Every input[type=range] & custom kit dials -> tick on input
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (!t || !t.matches || !t.matches('input[type="range"]')) return;
    var min = parseFloat(t.min), max = parseFloat(t.max), val = parseFloat(t.value);
    if (!Number.isFinite(min)) min = 0;
    if (!Number.isFinite(max)) max = 100;
    if (!Number.isFinite(val)) val = min;
    var frac = max > min ? (val - min) / (max - min) : 0;
    play('tick', frac);
  }, { capture: true, passive: true });

  // Wrap createSmoothDial if present so non-input custom dials also tick
  if (typeof window.createSmoothDial === 'function' && !window.createSmoothDial._kfSoundWrapped) {
    var origDial = window.createSmoothDial;
    window.createSmoothDial = function (el, opts) {
      if (opts && typeof opts.set === 'function' && !opts._kfSnd) {
        opts._kfSnd = true;
        var origSet = opts.set;
        opts.set = function (val) {
          var lo = Number.isFinite(opts.min) ? opts.min : 0;
          var hi = Number.isFinite(opts.max) ? opts.max : 100;
          play('tick', hi > lo ? (val - lo) / (hi - lo) : 0);
          return origSet.apply(this, arguments);
        };
      }
      return origDial.apply(this, arguments);
    };
    window.createSmoothDial._kfSoundWrapped = true;
  }

  // Menus & flyouts (.layers-menu, #d3Menu) -> open / close, and export #xpDone -> success
  function watchOpenClass(el, onOpen, onClose) {
    if (!el || el._kfSndObs) return;
    el._kfSndObs = true;
    var prev = el.classList.contains('open') || el.classList.contains('on');
    new MutationObserver(function () {
      var cur = el.classList.contains('open') || el.classList.contains('on');
      if (cur === prev) return;
      prev = cur;
      if (cur && onOpen) onOpen();
      if (!cur && onClose) onClose();
    }).observe(el, { attributes: true, attributeFilter: ['class'] });
  }

  function wireObservers() {
    document.querySelectorAll('.layers-menu, #d3Menu').forEach(function (m) {
      watchOpenClass(m, function () { play('open'); }, function () { play('close'); });
    });
    var xpDone = document.getElementById('xpDone');
    if (xpDone) watchOpenClass(xpDone, function () { play('success'); }, null);
  }

  // 3D studio Done button -> success (when not handled by js/65)
  document.addEventListener('click', function (e) {
    var doneBtn = e.target && e.target.closest ? e.target.closest('#s3dDone') : null;
    if (!doneBtn) return;
    if (window.kfPress && kfPress.owns(doneBtn)) return;
    play('success');
  }, { capture: true, passive: true });

  // Blocked actions with an error toast -> error
  var ERR_RE = /cannot|can['’]t|error|fail|invalid|not supported|unavailable|blocked|no layers|no file|add a layer|add at least|select a |select visual|tap a range|storage full|not available|missing/i;
  if (typeof window.showToast === 'function' && !window.showToast._kfSoundWrapped) {
    var origToast = window.showToast;
    window.showToast = function (msg) {
      if (typeof msg === 'string' && ERR_RE.test(msg)) play('error');
      return origToast.apply(this, arguments);
    };
    window.showToast._kfSoundWrapped = true;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', wireObservers);
  } else {
    wireObservers();
  }
  new MutationObserver(wireObservers).observe(document.body || document.documentElement, { childList: true, subtree: true });

  // Specular tilt (--hx, --hy in +-6% range, rAF throttled)
  var tiltRm = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var tiltRaf = 0, targetHx = 0, targetHy = 0;
  function flushTilt() {
    tiltRaf = 0;
    if (!document.documentElement) return;
    document.documentElement.style.setProperty('--hx', targetHx.toFixed(2) + '%');
    document.documentElement.style.setProperty('--hy', targetHy.toFixed(2) + '%');
  }
  if (typeof window.DeviceOrientationEvent !== 'undefined') {
    window.addEventListener('deviceorientation', function (e) {
      if (tiltRm && tiltRm.matches) {
        targetHx = 0; targetHy = 0;
        if (!tiltRaf) tiltRaf = requestAnimationFrame(flushTilt);
        return;
      }
      var g = typeof e.gamma === 'number' ? e.gamma : 0;
      var b = typeof e.beta === 'number' ? (e.beta - 45) : 0;
      targetHx = Math.max(-6, Math.min(6, (g / 30) * 6));
      targetHy = Math.max(-6, Math.min(6, (b / 30) * 6));
      if (!tiltRaf) tiltRaf = requestAnimationFrame(flushTilt);
    }, { passive: true });
  }

  window.kfSound = {
    play: play,
    roleFor: roleFor
  };
})();
