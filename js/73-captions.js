/* ===== 73. AUTO CAPTIONS (PHASE 1: OFFLINE WHISPER TINY) ===== */
(function () {
  const SR = 16000;
  const MAX_CHUNK_SEC = 28;
  const MIN_CHUNK_SEC = 22;
  const LONG_WARN_SEC = 180;

  const state = {
    clipId: null,
    running: false,
    aborted: false,
    worker: null,
    lang: 'en',
    maxChars: 32,
    pauseBreak: 0.4,
    phase: 'idle',
    pct: 0,
    statusLabel: '',
    errorMsg: '',
    bgHint: false
  };

  function getPanel() { return document.getElementById('captionsPanel'); }

  function getClip() {
    if (!app.project) return null;
    let c = state.clipId ? app.project.layers.find(l => l.id === state.clipId) : null;
    if (!c && typeof getSelectedLayer === 'function') {
      const sel = getSelectedLayer();
      if (sel && (sel.type === 'video' || sel.type === 'audio')) {
        state.clipId = sel.id;
        c = sel;
      }
    }
    if (!c && typeof lmGetSelectedLayers === 'function') {
      const m = lmGetSelectedLayers().find(l => l.type === 'video' || l.type === 'audio');
      if (m) { state.clipId = m.id; c = m; }
    }
    return c || null;
  }

  function existingCaptionsFor(clipId) {
    if (!app.project) return [];
    return app.project.layers.filter(l => l.captionSourceId === clipId);
  }

  function closeOtherPanels() {
    const fns = ['closeMovePanel', 'closeCameraPanel', 'closeTextPanel', 'closeSolidPanel', 'closeVectorPanel', 'closeMaskPanel', 'closeLayerMoreMenu'];
    fns.forEach(fn => { if (typeof window[fn] === 'function') try { window[fn](); } catch (e) {} });
  }

  function stopWorker() {
    if (state.worker) {
      try { state.worker.terminate(); } catch (e) {}
      state.worker = null;
    }
  }

  function setProgress(phase, pct, label) {
    state.phase = phase;
    state.pct = Math.max(0, Math.min(100, Math.round(pct || 0)));
    state.statusLabel = label || '';
    const p = getPanel();
    if (!p || !p.classList.contains('open')) return;
    const lbl = p.querySelector('#capProgLbl');
    const pctEl = p.querySelector('#capProgPct');
    const fill = p.querySelector('#capProgFill');
    if (lbl) lbl.textContent = state.statusLabel;
    if (pctEl) pctEl.textContent = state.pct + '%';
    if (fill) fill.style.width = state.pct + '%';
  }

  function escapeT(s) {
    return String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  async function verifyVendorAssets() {
    const urls = [
      'vendor/transformers/transformers.min.js',
      'vendor/transformers/ort-wasm-simd-threaded.jsep.wasm',
      'vendor/models/Xenova/whisper-small.en/config.json',
      'vendor/models/Xenova/whisper-small.en/onnx/encoder_model_quantized.onnx',
      'vendor/models/Xenova/whisper-small.en/onnx/decoder_model_merged_quantized.onnx'
    ];
    for (const u of urls) {
      let ok = false;
      try {
        const r = await fetch(u, { method: 'HEAD', cache: 'no-store' });
        ok = r.ok;
      } catch (e) { ok = false; }
      if (!ok) {
        throw new Error('Offline Whisper files missing (' + u + '). Run the vendor download command in Termux.');
      }
    }
  }

  async function getLayerBlob(layer) {
    if (layer.mediaKey && typeof mediaDB !== 'undefined' && mediaDB.get) {
      const b = await mediaDB.get(layer.mediaKey);
      if (b) return b;
    }
    if (layer.mediaSrc) {
      const r = await fetch(layer.mediaSrc);
      if (r.ok) return await r.blob();
    }
    return null;
  }

  async function extractMono16k(layer) {
    const blob = await getLayerBlob(layer);
    if (!blob) throw new Error('Clip media not found. Re-import the clip and try again.');

    const clipStart = Number(layer.start) || 0;
    const clipEnd = Number(layer.end) || Number(layer.duration) || (app.project && app.project.duration) || 5;
    const clipDur = Math.max(0.05, clipEnd - clipStart);
    const speed = Math.max(0.0625, Number(layer.speed) || 1);
    const srcStart = Math.max(0, Number(layer.mediaOffset) || 0);
    const wantedSrcDur = clipDur * speed;

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) throw new Error('Web Audio is not supported in this browser.');

    let arrayBuf = await blob.arrayBuffer();
    const ctx = new AudioCtx();
    let decoded = null;
    try {
      decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
    } catch (e) {
      throw new Error('No readable audio track found in this clip.');
    } finally {
      arrayBuf = null;
      try { await ctx.close(); } catch (e) {}
    }

    const availDur = Math.min(wantedSrcDur, Math.max(0, decoded.duration - srcStart));
    if (availDur < 0.05) {
      decoded = null;
      throw new Error('Selected clip trim range has no audio.');
    }

    const frameCount = Math.max(1, Math.ceil(availDur * SR));
    const offline = new OfflineAudioContext(1, frameCount, SR);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start(0, srcStart, availDur);

    const rendered = await offline.startRendering();
    decoded = null;

    const pcm = new Float32Array(rendered.getChannelData(0));
    let peak = 0;
    for (let i = 0; i < pcm.length; i += 4) {
      const a = Math.abs(pcm[i]);
      if (a > peak) peak = a;
    }
    if (peak < 0.002) {
      throw new Error('Audio is silent — no speech detected.');
    }

    return { pcm, clipStart, clipEnd, speed, srcDur: availDur };
  }

  function splitIntoSmartChunks(pcm) {
    const maxS = MAX_CHUNK_SEC * SR;
    const minS = MIN_CHUNK_SEC * SR;
    const win = Math.floor(0.1 * SR);
    const chunks = [];
    let off = 0;

    while (off < pcm.length) {
      let end = Math.min(pcm.length, off + maxS);
      if (end < pcm.length && (end - off) > minS) {
        let bestPos = end;
        let bestEnergy = Infinity;
        for (let pos = off + minS; pos <= end - win; pos += win) {
          let sum = 0;
          for (let j = pos; j < pos + win; j += 8) {
            const v = pcm[j];
            sum += v * v;
          }
          if (sum < bestEnergy) {
            bestEnergy = sum;
            bestPos = pos + (win >> 1);
          }
        }
        end = bestPos;
      }
      chunks.push({ offsetSec: off / SR, audio: pcm.slice(off, end) });
      off = end;
    }
    return chunks;
  }

  function runWorkerChunks(chunks) {
    return new Promise((resolve, reject) => {
      stopWorker();
      let w;
      try {
        w = new Worker('js/72-captions-worker.js', { type: 'module' });
      } catch (e) {
        reject(new Error('Could not start transcription worker: ' + e.message));
        return;
      }
      state.worker = w;
      const allWords = [];
      let nextIdx = 0;
      const total = chunks.length;

      function sendNext() {
        if (state.aborted) { stopWorker(); reject(new Error('__CANCELLED__')); return; }
        if (nextIdx >= total) {
          stopWorker();
          resolve(allWords);
          return;
        }
        const c = chunks[nextIdx];
        const basePct = 15 + Math.round((nextIdx / total) * 78);
        setProgress('listen', basePct, total > 1 ? `Listening… (${nextIdx + 1}/${total})` : 'Listening…');
        const audio = c.audio;
        c.audio = null; // free reference in main thread
        w.postMessage({ type: 'chunk', idx: nextIdx, offsetSec: c.offsetSec, audio }, [audio.buffer]);
      }

      w.onmessage = (e) => {
        if (state.aborted) { stopWorker(); reject(new Error('__CANCELLED__')); return; }
        const msg = e.data || {};
        if (msg.type === 'status') {
          const pct = Math.min(15, Math.round((msg.pct || 0) * 0.15));
          setProgress('model', pct, msg.label || 'Loading Whisper Small…');
        } else if (msg.type === 'ready') {
          sendNext();
        } else if (msg.type === 'chunkDone') {
          if (Array.isArray(msg.words)) allWords.push(...msg.words);
          nextIdx++;
          sendNext();
        } else if (msg.type === 'error') {
          stopWorker();
          reject(new Error(msg.message || 'Transcription failed.'));
        }
      };

      w.onerror = (err) => {
        stopWorker();
        reject(new Error((err && err.message) || 'Worker failed while transcribing.'));
      };

      setProgress('model', 3, 'Loading Whisper Small…');
      w.postMessage({ type: 'init' });
    });
  }

  function normalizeWords(rawWords, clipStart, clipEnd, speed) {
    const merged = [];
    let inTag = false, tagN = 0;
    for (const rw of rawWords) {
      const raw = String(rw.raw || '');
      const trimmed = raw.replace(/[\u266a\u266b]/g, '').trim();
      if (!trimmed) continue;
      if (!inTag && /^[\[(*]/.test(trimmed)) { inTag = true; tagN = 0; }
      if (inTag) {
        tagN++;
        if (/[\])*]$/.test(trimmed) || tagN >= 5) inTag = false;
        continue;
      }
      if (/^\[?\s*(blank_audio|silence|inaudible)\s*\]?$/i.test(trimmed)) continue;

      const tStart = Math.max(clipStart, Math.min(clipEnd, clipStart + (rw.start / speed)));
      const tEnd = Math.max(tStart + 0.04, Math.min(clipEnd, clipStart + (rw.end / speed)));
      const attachPrev = merged.length > 0 && (!raw.startsWith(' ') || /^[.,!?;:'")\]%-]+$/.test(trimmed));

      if (attachPrev) {
        const prev = merged[merged.length - 1];
        prev.text += trimmed;
        prev.end = Math.max(prev.end, tEnd);
      } else {
        merged.push({ text: trimmed, start: tStart, end: tEnd });
      }
    }
    return merged;
  }

  function wrapTwoLines(words, maxChars) {
    const joined = words.map(w => w.text).join(' ');
    const splitThresh = Math.max(16, Math.ceil(maxChars * 0.56));
    if (joined.length <= splitThresh || words.length < 2) return joined;
    const mid = joined.length / 2;
    let bestIdx = 1;
    let bestDist = Infinity;
    let len = 0;
    for (let i = 0; i < words.length - 1; i++) {
      len += words[i].text.length + (i > 0 ? 1 : 0);
      const d = Math.abs(len - mid);
      if (d < bestDist) { bestDist = d; bestIdx = i + 1; }
    }
    const l1 = words.slice(0, bestIdx).map(w => w.text).join(' ');
    const l2 = words.slice(bestIdx).map(w => w.text).join(' ');
    return l1 + '\n' + l2;
  }

  function groupWordsToLines(words, maxChars, pauseBreak, clipStart, clipEnd) {
    if (!words.length) return [];
    const lines = [];
    let cur = [];
    let curChars = 0;

    function flush() {
      if (!cur.length) return;
      const start = cur[0].start;
      const end = Math.max(start + 0.25, cur[cur.length - 1].end);
      lines.push({
        text: wrapTwoLines(cur, maxChars),
        start,
        end: Math.min(clipEnd, end),
        words: cur.map(w => ({
          text: w.text,
          start: Number(w.start.toFixed(3)),
          end: Number(w.end.toFixed(3))
        }))
      });
      cur = [];
      curChars = 0;
    }

    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      if (cur.length) {
        const prev = cur[cur.length - 1];
        const gap = w.start - prev.end;
        const nextChars = curChars + 1 + w.text.length;
        const curDur = w.end - cur[0].start;
        const punctEnd = /[.!?]$/.test(prev.text) && curChars >= 12;
        if (gap > pauseBreak || nextChars > maxChars || curDur > 4.5 || punctEnd) {
          flush();
        }
      }
      cur.push(w);
      curChars = cur.length === 1 ? w.text.length : (curChars + 1 + w.text.length);
    }
    flush();

    for (let i = 0; i < lines.length; i++) {
      lines[i].start = Math.max(clipStart, Math.min(clipEnd - 0.1, lines[i].start));
      if (i + 1 < lines.length && lines[i].end > lines[i + 1].start - 0.02) {
        lines[i].end = Math.max(lines[i].start + 0.15, lines[i + 1].start - 0.02);
      }
      lines[i].end = Math.min(clipEnd, Math.max(lines[i].start + 0.15, lines[i].end));
    }
    return lines;
  }

  function commitCaptionLayers(clipId, lines) {
    if (!app.project) return 0;
    const liveClip = app.project.layers.find(l => l.id === clipId);
    if (!liveClip) throw new Error('Source clip was removed before captions finished.');

    pushHistory(); // ONE undo step for replace + all generated caption layers
    app.project.layers = app.project.layers.filter(l => l.captionSourceId !== clipId);

    for (const line of lines) {
      const id = 'text-' + app.project.nextLayerId++;
      const cleanName = line.text.replace(/\s+/g, ' ').slice(0, 22);
      const layer = defaultLayerProps({
        id,
        type: 'text',
        name: 'CC: ' + cleanName,
        is3D: false,
        start: Number(line.start.toFixed(3)),
        end: Number(line.end.toFixed(3)),
        text: line.text,
        color: '#ffffff',
        glowColor: '#000000',
        font: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        fontName: 'Default',
        fontKind: 'System',
        fontWeight: 700,
        fontSize: 44,
        depth: 6,
        captionSourceId: clipId,
        captionWords: line.words
      });
      app.project.layers.push(layer);
    }

    if (typeof rebuildEntireScene === 'function') rebuildEntireScene();
    if (typeof syncHierarchyAndTransforms === 'function') syncHierarchyAndTransforms();
    if (typeof evaluateAll === 'function') evaluateAll();
    if (typeof saveProjects === 'function') saveProjects();
    if (typeof renderEditor === 'function') renderEditor();
    if (typeof updateUndoRedoUI === 'function') updateUndoRedoUI();
    return lines.length;
  }

  async function runGenerate() {
    if (state.running) return;
    const clip = getClip();
    if (!clip) { const sl = (typeof getSelectedLayer === 'function') ? getSelectedLayer() : null; showToast(sl ? 'Captions need a video or audio clip (selected: ' + sl.type + ')' : 'No clip selected - tap a clip on the timeline'); return; }

    const prevCaps = existingCaptionsFor(clip.id);
    if (prevCaps.length) {
      const ok = window.confirm(`Replace ${prevCaps.length} existing caption${prevCaps.length === 1 ? '' : 's'} for "${clip.name}"?`);
      if (!ok) return;
    }

    const clipDur = Math.max(0.05, (Number(clip.end) || 5) - (Number(clip.start) || 0));
    const estSrcDur = clipDur * Math.max(0.0625, Number(clip.speed) || 1);
    if (estSrcDur > LONG_WARN_SEC) {
      const ok = window.confirm(`This clip is ${Math.round(estSrcDur)}s long and may take a few minutes on phone. Continue?`);
      if (!ok) return;
    }

    if (app.playing) {
      app.playing = false;
      if (typeof updatePlayBtnUI === 'function') updatePlayBtnUI();
    }

    state.running = true;
    state.aborted = false;
    state.errorMsg = '';
    state.bgHint = false;
    renderPanel();

    try {
      setProgress('model', 2, 'Checking offline model…');
      await verifyVendorAssets();
      if (state.aborted) throw new Error('__CANCELLED__');

      setProgress('audio', 8, 'Extracting audio (16 kHz)…');
      const audioInfo = await extractMono16k(clip);
      if (state.aborted) throw new Error('__CANCELLED__');

      const chunks = splitIntoSmartChunks(audioInfo.pcm);
      audioInfo.pcm = null;

      const rawWords = await runWorkerChunks(chunks);
      if (state.aborted) throw new Error('__CANCELLED__');

      setProgress('build', 95, 'Building captions…');
      const words = normalizeWords(rawWords, audioInfo.clipStart, audioInfo.clipEnd, audioInfo.speed);
      if (!words.length) throw new Error('No recognizable speech found in this clip.');

      const lines = groupWordsToLines(words, state.maxChars, state.pauseBreak, audioInfo.clipStart, audioInfo.clipEnd);
      if (!lines.length) throw new Error('Could not build caption lines from transcript.');

      const count = commitCaptionLayers(clip.id, lines);
      setProgress('done', 100, `Added ${count} caption${count === 1 ? '' : 's'}`);
      showToast(`Generated ${count} captions (1 undo step)`);
    } catch (err) {
      if (err && err.message === '__CANCELLED__') {
        state.errorMsg = '';
        showToast('Caption generation cancelled');
      } else {
        state.errorMsg = (err && err.message) ? err.message : String(err);
        showToast(state.errorMsg);
      }
    } finally {
      stopWorker();
      state.running = false;
      renderPanel();
    }
  }

  function parseCaptionFile(text) {
    const t = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    const rows = [];
    const tc = /(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})\s*-->\s*(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})/;
    if (tc.test(t)) {
      t.split(/\n{2,}/).forEach(block => {
        const ls = block.split('\n');
        const i = ls.findIndex(l => tc.test(l));
        if (i < 0) return;
        const m = ls[i].match(tc);
        const a = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number('0.' + m[4]);
        const b = Number(m[5]) * 3600 + Number(m[6]) * 60 + Number(m[7]) + Number('0.' + m[8]);
        const txt = ls.slice(i + 1).join(' ').replace(/<[^>]+>/g, '').replace(/\{[^}]*\}/g, '').replace(/\s+/g, ' ').trim();
        if (txt && b > a) rows.push({ text: txt, start: a, end: b });
      });
      return rows;
    }
    let offset = 0;
    const raw = [];
    t.split('\n').forEach(line => {
      const off = line.match(/^\s*\[offset:\s*([+-]?\d+)\s*\]/i);
      if (off) { offset = Number(off[1]) / 1000; return; }
      const tags = [...line.matchAll(/\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g)];
      if (!tags.length) return;
      const txt = line.replace(/\[[^\]]*\]/g, '').replace(/<\d{1,3}:\d{2}(?:[.:]\d{1,3})?>/g, '').replace(/\s+/g, ' ').trim();
      tags.forEach(g => raw.push({ text: txt, start: Number(g[1]) * 60 + Number(g[2]) + (g[3] ? Number('0.' + g[3]) : 0) }));
    });
    raw.sort((x, y) => x.start - y.start);
    for (let i = 0; i < raw.length; i++) {
      if (!raw[i].text) continue;
      const nxt = raw[i + 1];
      const st = Math.max(0, raw[i].start - offset);
      let en = nxt ? Math.max(0, nxt.start - offset) : st + 3;
      if (en - st > 8) en = st + 8;
      if (en > st) rows.push({ text: raw[i].text, start: st, end: en });
    }
    return rows;
  }

  function importCaptionLines(clip, rows) {
    const clipStart = Number(clip.start) || 0;
    const clipEnd = Number(clip.end) || Number(clip.duration) || (app.project && app.project.duration) || 5;
    const speed = Math.max(0.0625, Number(clip.speed) || 1);
    const srcStart = Math.max(0, Number(clip.mediaOffset) || 0);
    const lines = [];
    for (const r of rows) {
      const s0 = clipStart + (r.start - srcStart) / speed;
      const e0 = clipStart + (r.end - srcStart) / speed;
      if (e0 <= clipStart || s0 >= clipEnd) continue;
      const st = Math.max(clipStart, s0);
      const en = Math.min(clipEnd, Math.max(st + 0.15, e0));
      const toks = r.text.split(' ').filter(Boolean);
      if (!toks.length) continue;
      const total = toks.reduce((n, w) => n + w.length, 0) || 1;
      let cur = st;
      const words = toks.map(w => {
        const d = (en - st) * w.length / total;
        const o = { text: w, start: cur, end: cur + d };
        cur += d;
        return o;
      });
      lines.push({
        text: wrapTwoLines(words, state.maxChars),
        start: st,
        end: en,
        words: words.map(w => ({ text: w.text, start: Number(w.start.toFixed(3)), end: Number(w.end.toFixed(3)) }))
      });
    }
    return lines;
  }

  async function importFromFile(file) {
    if (state.running) return;
    const clip = getClip();
    if (!clip) { showToast('Select a video or audio clip first'); return; }
    let rows;
    try { rows = parseCaptionFile(await file.text()); } catch (e) { showToast('Could not read that file'); return; }
    const lines = importCaptionLines(clip, rows);
    if (!lines.length) { showToast(rows.length ? 'No lines fall inside this clip range' : 'No timed lines found (use .lrc, .srt or .vtt)'); return; }
    const prev = existingCaptionsFor(clip.id);
    if (prev.length && !window.confirm('Replace ' + prev.length + ' existing caption' + (prev.length === 1 ? '' : 's') + ' for "' + clip.name + '"?')) return;
    try {
      const n = commitCaptionLayers(clip.id, lines);
      showToast('Imported ' + n + ' caption' + (n === 1 ? '' : 's') + ' (1 undo step)');
    } catch (e) {
      showToast((e && e.message) || 'Import failed');
    }
    renderPanel();
  }

  function cancel() {
    if (!state.running) return;
    state.aborted = true;
    stopWorker();
    state.running = false;
    renderPanel();
  }

  function renderPanel() {
    const panel = getPanel();
    if (!panel) return;
    const clip = getClip();
    if (!clip) { close(); return; }

    const s = (Number(clip.start) || 0).toFixed(1);
    const e = (Number(clip.end) || 0).toFixed(1);
    const spd = (Number(clip.speed) || 1).toFixed(2).replace(/\.00$/, '');
    const existing = existingCaptionsFor(clip.id).length;

    panel.innerHTML = `
      <div class="mv-rail">
        <div class="mv-rail-top">
          <button class="mv-rail-btn" id="capCloseBtn" title="Close" aria-label="Close">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg>
          </button>
        </div>
      </div>
      <div class="mv-main cap-main">
        <div class="cap-tabs">
          <button class="k-btn active cap-tab" type="button">Generate</button>
          <span class="cap-badge">Whisper Small · Offline</span>
        </div>
        <div class="mv-body cap-body">
          <div class="k-well cap-clip-row">
            <div class="cap-clip-name">${escapeT(clip.name)}</div>
            <div class="cap-clip-meta">${s}s – ${e}s · ${spd}x${existing ? ` · ${existing} captions` : ''}</div>
          </div>

          <div class="cap-group">
            <div class="k-label">Lyrics file (LRC / SRT / VTT)</div>
            <button class="k-btn cap-imp-btn" id="capImportBtn" type="button" ${state.running ? 'disabled' : ''}>Import lyrics file</button>
            <input type="file" id="capFileInp" hidden>
          </div>

          <div class="cap-group">
            <div class="k-label">Language</div>
            <div class="seg-bar cap-seg">
              <button class="seg-btn active" type="button" data-cap-lang="en">English (Small)</button>
            </div>
          </div>

          <div class="cap-dial-wrap">
            <label for="capMaxChars">Max chars / line</label>
            <input id="capMaxChars" type="range" min="16" max="48" step="2" value="${state.maxChars}" ${state.running ? 'disabled' : ''}>
          </div>

          <div class="cap-dial-wrap">
            <label for="capPauseBreak">Pause break (s)</label>
            <input id="capPauseBreak" type="range" min="0.2" max="1.0" step="0.1" value="${state.pauseBreak}" ${state.running ? 'disabled' : ''}>
          </div>
        </div>
        <div class="cap-footer">
          ${state.running ? `
            <div class="k-well cap-prog">
              <div class="cap-prog-top">
                <span id="capProgLbl">${escapeT(state.statusLabel || 'Working…')}</span>
                <span id="capProgPct" class="cap-prog-pct">${state.pct}%</span>
              </div>
              <div class="cap-bar-track"><div id="capProgFill" class="cap-bar-fill" style="width:${state.pct}%"></div></div>
              ${state.bgHint ? '<div class="cap-hint">App returned from background — still running.</div>' : ''}
            </div>
          ` : ''}
          ${state.errorMsg ? `<div class="k-well cap-err">${escapeT(state.errorMsg)}</div>` : ''}
          <div class="cap-actions">
            ${state.running
              ? `<button class="k-btn danger cap-act-btn" id="capCancelBtn" type="button">Cancel</button>`
              : `<button class="k-btn primary cap-act-btn" id="capGoBtn" type="button">${existing ? 'Regenerate Captions' : 'Generate Captions'}</button>`
            }
          </div>
        </div>
      </div>
    `;

    const closeBtn = panel.querySelector('#capCloseBtn');
    if (closeBtn) closeBtn.onclick = () => { close(); app.activeTool = null; if (typeof renderEditor === 'function') renderEditor(); };

    const maxInp = panel.querySelector('#capMaxChars');
    if (maxInp) maxInp.oninput = () => { state.maxChars = Number(maxInp.value) || 32; };

    const pauseInp = panel.querySelector('#capPauseBreak');
    if (pauseInp) pauseInp.oninput = () => { state.pauseBreak = Number(pauseInp.value) || 0.4; };

    const goBtn = panel.querySelector('#capGoBtn');
    if (goBtn) goBtn.onclick = runGenerate;
    const impBtn = panel.querySelector('#capImportBtn');
    const fileInp = panel.querySelector('#capFileInp');
    if (impBtn && fileInp) {
      impBtn.onclick = () => fileInp.click();
      fileInp.onchange = () => { const f = fileInp.files && fileInp.files[0]; fileInp.value = ''; if (f) importFromFile(f); };
    }

    const cancelBtn = panel.querySelector('#capCancelBtn');
    if (cancelBtn) cancelBtn.onclick = cancel;
  }

  function open(layer) {
    const target = layer || (typeof getSelectedLayer === 'function' ? getSelectedLayer() : null);
    if (!target || (target.type !== 'video' && target.type !== 'audio')) {
      close();
      return;
    }
    const panel = getPanel();
    if (!panel) return;
    if (state.running && state.clipId === target.id && panel.classList.contains('open')) return;
    state.clipId = target.id;
    state.errorMsg = '';
    panel.classList.add('open');
    renderPanel();
  }

  function close() {
    if (state.running) { state.aborted = true; stopWorker(); state.running = false; }
    state.clipId = null;
    state.errorMsg = '';
    const panel = getPanel();
    if (panel) { panel.classList.remove('open'); panel.innerHTML = ''; }
  }

  function isOpen() {
    const panel = getPanel();
    return Boolean(panel && panel.classList.contains('open'));
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && state.running) {
      state.bgHint = true;
      renderPanel();
    }
  });

  document.addEventListener('click', (e) => {
    if (!isOpen()) return;
    const topBack = document.getElementById('backWorkbenchBtn');
    if (topBack && topBack.contains(e.target)) { close(); app.activeTool = null; }
  }, true);

  const edScr = document.getElementById('editorScreen');
  if (edScr && typeof MutationObserver !== 'undefined') {
    new MutationObserver(() => { if (!edScr.classList.contains('active') && isOpen()) close(); }).observe(edScr, { attributes: true, attributeFilter: ['class'] });
  }

  window.openCaptionsPanel = () => open();
  window.closeCaptionsPanel = close;
  window.kfCap = { open, close, isOpen, cancel, importFile: importFromFile, parse: parseCaptionFile };
})();
