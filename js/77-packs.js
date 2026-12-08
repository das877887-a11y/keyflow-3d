/* ===== 77. DOWNLOADABLE PACKS (DATA-ONLY ZIPS + CAPACITOR FS + SHADER CACHE) ===== */
(function () {
  const PACKS_URL = 'packs/index.json';
  const META_KEY = 'luma_packs_meta_v1';
  const QUAL_KEY = 'luma_packs_auto_qual_v1';
  const FS_ROOT = 'luma_packs';
  const ALLOWED_TYPES = new Set(['shader', 'scene', 'model', 'effects']);
  const TEXT_EXT = /\.(json|glsl|vert|frag|vs|fs|txt)$/i;
  const BLOCKED_EXT = /\.(js|mjs|cjs|html|htm|svg|wasm)$/i;

  const state = {
    remote: [],
    offline: false,
    installed: loadMeta(),   // id -> { manifest, quality, bytes, compiledSig, installedAt }
    activeProg: {},          // id -> 0..1
    loaded: new Map(),       // id -> { manifest, files, compiled }
    autoQuality: null
  };

  /* ---- Meta Storage ---- */
  function loadMeta() {
    try { return JSON.parse(localStorage.getItem(META_KEY) || '{}') || {}; } catch (_) { return {}; }
  }
  function saveMeta() {
    try { localStorage.setItem(META_KEY, JSON.stringify(state.installed)); } catch (_) {}
  }

  /* ---- Version Compare ---- */
  function cmpVer(a, b) {
    const pa = String(a || '0').split('.').map(n => parseInt(n, 10) || 0);
    const pb = String(b || '0').split('.').map(n => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const d = (pa[i] || 0) - (pb[i] || 0);
      if (d) return d;
    }
    return 0;
  }

  /* ---- Auto GPU Benchmark (first run) ---- */
  function runGpuBenchmark() {
    const saved = localStorage.getItem(QUAL_KEY);
    if (saved && ['low', 'med', 'high'].includes(saved)) {
      state.autoQuality = saved;
      return saved;
    }
    let pick = 'med';
    try {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 256;
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (gl) {
        const vs = gl.createShader(gl.VERTEX_SHADER);
        gl.shaderSource(vs, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.0,1.0);}');
        gl.compileShader(vs);
        const fs = gl.createShader(gl.FRAGMENT_SHADER);
        gl.shaderSource(fs, 'precision mediump float;uniform float u;void main(){vec2 uv=gl_FragCoord.xy/256.0;float v=0.0;for(int i=0;i<24;i++){v+=sin(uv.x*float(i+1)+u)*cos(uv.y*float(i+1)-u);}gl_FragColor=vec4(v*0.04+0.5,0.4,0.6,1.0);}');
        gl.compileShader(fs);
        const prog = gl.createProgram();
        gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog); gl.useProgram(prog);
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(prog, 'p');
        gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        const uLoc = gl.getUniformLocation(prog, 'u');
        const t0 = performance.now();
        for (let i = 0; i < 18; i++) { gl.uniform1f(uLoc, i * 0.2); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
        gl.finish();
        const ms = performance.now() - t0;
        const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 2048;
        const mem = navigator.deviceMemory || 4;
        if (ms > 42 || maxTex < 4096 || mem <= 2) pick = 'low';
        else if (ms < 14 && maxTex >= 4096 && mem >= 6) pick = 'high';
        else pick = 'med';
        gl.deleteBuffer(buf); gl.deleteProgram(prog); gl.deleteShader(vs); gl.deleteShader(fs);
      }
    } catch (_) { pick = 'med'; }
    state.autoQuality = pick;
    try { localStorage.setItem(QUAL_KEY, pick); } catch (_) {}
    return pick;
  }

  /* ---- Capacitor Filesystem + IndexedDB Fallback ---- */
  function capFS() {
    return window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Filesystem || null;
  }
  function idbOpen() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('luma_packs_db', 1);
      r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('files')) r.result.createObjectStore('files'); };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function idbPut(key, val) {
    const db = await idbOpen();
    return new Promise((res, rej) => {
      const tx = db.transaction('files', 'readwrite');
      tx.objectStore('files').put(val, key);
      tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error);
    });
  }
  async function idbGet(key) {
    const db = await idbOpen();
    return new Promise((res, rej) => {
      const tx = db.transaction('files', 'readonly');
      const req = tx.objectStore('files').get(key);
      req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error);
    });
  }
  async function idbDelPrefix(prefix) {
    const db = await idbOpen();
    return new Promise((res, rej) => {
      const tx = db.transaction('files', 'readwrite');
      const st = tx.objectStore('files');
      const cur = st.openCursor();
      cur.onsuccess = () => {
        const c = cur.result;
        if (!c) return;
        if (String(c.key).startsWith(prefix)) c.delete();
        c.continue();
      };
      tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error);
    });
  }
  function u8ToB64(u8) {
    let s = '';
    for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function b64ToU8(b64) {
    const bin = atob(b64), out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function storePackFile(packId, relPath, u8) {
    const fs = capFS();
    if (fs) {
      await fs.writeFile({
        path: `${FS_ROOT}/${packId}/${relPath}`,
        data: u8ToB64(u8),
        directory: 'DATA',
        recursive: true
      });
    } else {
      await idbPut(`${packId}/${relPath}`, u8);
    }
  }
  async function readPackFile(packId, relPath) {
    const fs = capFS();
    if (fs) {
      const r = await fs.readFile({ path: `${FS_ROOT}/${packId}/${relPath}`, directory: 'DATA' });
      return b64ToU8(r.data);
    }
    const v = await idbGet(`${packId}/${relPath}`);
    return v ? (v instanceof Uint8Array ? v : new Uint8Array(v)) : null;
  }
  async function deletePackFiles(packId) {
    const fs = capFS();
    if (fs) {
      try { await fs.rmdir({ path: `${FS_ROOT}/${packId}`, directory: 'DATA', recursive: true }); } catch (_) {}
    } else {
      await idbDelPrefix(`${packId}/`);
    }
  }

  /* ---- Minimal Data-Only ZIP Unpacker (Store + Deflate) ---- */
  async function inflateRaw(u8) {
    if (typeof DecompressionStream === 'undefined') throw new Error('Browser missing DecompressionStream');
    const ds = new DecompressionStream('deflate-raw');
    const w = ds.writable.getWriter();
    w.write(u8); w.close();
    return new Uint8Array(await new Response(ds.readable).arrayBuffer());
  }
  async function unzipBytes(buf) {
    const u8 = new Uint8Array(buf);
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65558); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('Invalid ZIP archive');
    const total = dv.getUint16(eocd + 10, true);
    let off = dv.getUint32(eocd + 16, true);
    const dec = new TextDecoder();
    const out = {};
    for (let n = 0; n < total; n++) {
      if (dv.getUint32(off, true) !== 0x02014b50) break;
      const method = dv.getUint16(off + 10, true);
      const compSz = dv.getUint32(off + 20, true);
      const nameLen = dv.getUint16(off + 28, true);
      const extraLen = dv.getUint16(off + 30, true);
      const commLen = dv.getUint16(off + 32, true);
      const lhOff = dv.getUint32(off + 42, true);
      const name = dec.decode(u8.subarray(off + 46, off + 46 + nameLen)).replace(/^\/+/, '');
      off += 46 + nameLen + extraLen + commLen;
      if (!name || name.endsWith('/') || name.includes('..')) continue;
      if (BLOCKED_EXT.test(name)) throw new Error('Blocked executable file in pack: ' + name);
      const lName = dv.getUint16(lhOff + 26, true);
      const lExtra = dv.getUint16(lhOff + 28, true);
      const dStart = lhOff + 30 + lName + lExtra;
      const slice = u8.subarray(dStart, dStart + compSz);
      if (method === 0) out[name] = new Uint8Array(slice);
      else if (method === 8) out[name] = await inflateRaw(slice);
      else throw new Error('Unsupported ZIP compression: ' + method);
    }
    return out;
  }

  /* ---- Shader Pre-Compile & Validation Once at Install ---- */
  function compileAndCacheShaders(manifest, files) {
    const compiled = {};
    const dec = new TextDecoder();
    const gl = (typeof renderer !== 'undefined' && renderer && renderer.getContext) ? renderer.getContext() : null;
    const skyVert = 'precision highp float;attribute vec3 position;uniform mat4 modelViewMatrix,projectionMatrix;varying vec3 vDir;void main(){vDir=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';

    const paramsRaw = files['params.json'] ? JSON.parse(dec.decode(files['params.json'])) : {};
    const shMap = paramsRaw.shaders || {};
    Object.entries(shMap).forEach(([role, fname]) => {
      if (!files[fname]) return;
      const src = dec.decode(files[fname]);
      compiled[role] = src;
      if (gl && role === 'skyFrag') {
        const vs = gl.createShader(gl.VERTEX_SHADER);
        gl.shaderSource(vs, skyVert); gl.compileShader(vs);
        const fs = gl.createShader(gl.FRAGMENT_SHADER);
        gl.shaderSource(fs, 'precision highp float;\n' + src); gl.compileShader(fs);
        const ok = gl.getShaderParameter(fs, gl.COMPILE_STATUS);
        const log = ok ? '' : gl.getShaderInfoLog(fs);
        gl.deleteShader(vs); gl.deleteShader(fs);
        if (!ok) throw new Error('Pack shader compile error: ' + (log || fname));
      }
    });
    return { params: paramsRaw, shaders: compiled, sig: `${manifest.id}@${manifest.version}:${Object.keys(compiled).join(',')}` };
  }

  /* ---- Register Loaded Pack Data into Engine Registries ---- */
  function registerPackRuntime(packId, manifest, files, compiled) {
    const rec = { id: packId, manifest, files, compiled, quality: (state.installed[packId] && state.installed[packId].quality) || state.autoQuality || 'med' };
    state.loaded.set(packId, rec);
    if (compiled.params && Array.isArray(compiled.params.effects) && window.kfFX && typeof kfFX.registerPack === 'function') {
      kfFX.registerPack(packId, compiled.params.effects);
    }
    if ((manifest.type === 'scene' || manifest.type === 'shader') && window.kfW3D && typeof kfW3D.registerPack === 'function') {
      kfW3D.registerPack(packId, rec);
    }
  }

  function unregisterPackRuntime(packId) {
    state.loaded.delete(packId);
    if (window.kfFX && typeof kfFX.unregisterPack === 'function') kfFX.unregisterPack(packId);
    if (window.kfW3D && typeof kfW3D.unregisterPack === 'function') kfW3D.unregisterPack(packId);
  }

  /* ---- Load Already-Installed Packs Offline on Launch ---- */
  async function loadInstalledPacks() {
    const ids = Object.keys(state.installed);
    for (const id of ids) {
      const entry = state.installed[id];
      if (!entry || !entry.manifest || !Array.isArray(entry.manifest.files)) continue;
      try {
        const files = {};
        for (const f of entry.manifest.files) {
          const u8 = await readPackFile(id, f);
          if (u8) files[f] = u8;
        }
        if (!files['manifest.json']) continue;
        const compiled = compileAndCacheShaders(entry.manifest, files);
        registerPackRuntime(id, entry.manifest, files, compiled);
      } catch (e) { console.warn('Pack load skipped:', id, e); }
    }
  }

  /* ---- Remote Index Fetch (Offline-Safe) ---- */
  async function fetchIndex() {
    try {
      const r = await fetch(PACKS_URL, { cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const data = await r.json();
      state.remote = Array.isArray(data.packs) ? data.packs : [];
      state.offline = false;
    } catch (_) {
      state.offline = true;
    }
    renderScreen();
  }

  /* ---- Download / Install / Update Pack ---- */
  async function installPack(item) {
    if (!item || !item.url || state.activeProg[item.id] !== undefined) return;
    state.activeProg[item.id] = 0.05;
    renderScreen();
    try {
      const resp = await fetch(item.url, { cache: 'no-store' });
      if (!resp.ok) throw new Error('Download failed (' + resp.status + ')');
      const total = Number(resp.headers.get('content-length')) || Math.max(1, (item.sizeMB || 0.05) * 1024 * 1024);
      let buf;
      if (resp.body && resp.body.getReader) {
        const reader = resp.body.getReader();
        const chunks = []; let got = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value); got += value.byteLength;
          state.activeProg[item.id] = Math.min(0.75, (got / total) * 0.75);
          updateCardProgress(item.id);
        }
        buf = new Uint8Array(got);
        let pos = 0;
        for (const c of chunks) { buf.set(c, pos); pos += c.byteLength; }
      } else {
        buf = new Uint8Array(await resp.arrayBuffer());
      }
      state.activeProg[item.id] = 0.82; updateCardProgress(item.id);

      const files = await unzipBytes(buf);
      if (!files['manifest.json']) throw new Error('Pack missing manifest.json');
      const manifest = JSON.parse(new TextDecoder().decode(files['manifest.json']));
      if (!manifest.id || !ALLOWED_TYPES.has(manifest.type) || !Array.isArray(manifest.files)) {
        throw new Error('Invalid manifest.json');
      }
      const compiled = compileAndCacheShaders(manifest, files);
      state.activeProg[item.id] = 0.92; updateCardProgress(item.id);

      let bytes = 0;
      for (const f of manifest.files) {
        if (!files[f]) continue;
        bytes += files[f].byteLength;
        await storePackFile(manifest.id, f, files[f]);
      }

      const prevQ = state.installed[manifest.id] && state.installed[manifest.id].quality;
      state.installed[manifest.id] = {
        manifest,
        quality: prevQ || state.autoQuality || 'med',
        bytes,
        compiledSig: compiled.sig,
        installedAt: Date.now()
      };
      saveMeta();
      registerPackRuntime(manifest.id, manifest, files, compiled);
      delete state.activeProg[item.id];
      renderScreen();
      if (typeof showToast === 'function') showToast(`${manifest.name} installed — works offline`);
    } catch (e) {
      delete state.activeProg[item.id];
      renderScreen();
      if (typeof showToast === 'function') showToast(e.message || 'Pack install failed');
    }
  }

  async function removePack(id) {
    await deletePackFiles(id);
    delete state.installed[id];
    saveMeta();
    unregisterPackRuntime(id);
    renderScreen();
    if (typeof showToast === 'function') showToast('Pack deleted');
  }

  function setPackQuality(id, q) {
    if (!['low', 'med', 'high'].includes(q)) return;
    if (state.installed[id]) {
      state.installed[id].quality = q;
      saveMeta();
    }
    const rec = state.loaded.get(id);
    if (rec) {
      rec.quality = q;
      if (window.kfW3D && typeof kfW3D.onPackQuality === 'function') kfW3D.onPackQuality(id, q);
    }
  }

  /* ---- UI Screen (Clay Cards + ClayTabs + CSS Vars Only) ---- */
  function fmtBytes(b) {
    if (!b) return '0 MB';
    if (b < 1024 * 1024) return Math.max(1, Math.round(b / 1024)) + ' KB';
    return (b / (1024 * 1024)).toFixed(2) + ' MB';
  }
  function updateCardProgress(id) {
    const scr = document.getElementById('packsScreen');
    if (!scr || !scr.classList.contains('open')) return;
    const bar = scr.querySelector(`[data-pk-prog="${id}"]`);
    if (bar) bar.style.width = Math.round((state.activeProg[id] || 0) * 100) + '%';
  }

  function mergedPackList() {
    const map = new Map();
    state.remote.forEach(p => map.set(p.id, { remote: p, local: state.installed[p.id] || null }));
    Object.values(state.installed).forEach(loc => {
      const id = loc.manifest && loc.manifest.id;
      if (id && !map.has(id)) map.set(id, { remote: null, local: loc });
    });
    return Array.from(map.values());
  }

  function renderScreen() {
    const scr = document.getElementById('packsScreen');
    if (!scr || !scr.classList.contains('open')) return;
    const totalBytes = Object.values(state.installed).reduce((a, x) => a + (x.bytes || 0), 0);
    const list = mergedPackList();

    scr.innerHTML = `
      <header class="pk-head">
        <button class="k-btn pk-back" id="pkCloseBtn" aria-label="Back">
          <svg width="20" height="20" viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>
        </button>
        <div class="pk-titles">
          <h2 class="pk-title">Packs</h2>
          <div class="pk-sub" id="pkStorage">Storage used: ${fmtBytes(totalBytes)} · Auto quality: ${(state.autoQuality || 'med').toUpperCase()}${state.offline ? ' · Offline' : ''}</div>
        </div>
        <button class="k-btn pk-ref" id="pkRefreshBtn" aria-label="Refresh">
          <svg width="18" height="18" viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>
        </button>
      </header>
      <div class="pk-body" id="pkBody"></div>
    `;

    scr.querySelector('#pkCloseBtn').onclick = closeScreen;
    scr.querySelector('#pkRefreshBtn').onclick = () => fetchIndex();

    const body = scr.querySelector('#pkBody');
    if (!list.length) {
      body.innerHTML = '<div class="k-card pk-empty">No packs available yet. Check connection and tap refresh.</div>';
      return;
    }

    list.forEach(({ remote, local }) => {
      const m = (remote || (local && local.manifest));
      const id = m.id;
      const isInst = Boolean(local);
      const hasUpd = Boolean(isInst && remote && cmpVer(remote.version, local.manifest.version) > 0);
      const prog = state.activeProg[id];
      const busy = prog !== undefined;
      const sizeTxt = local ? fmtBytes(local.bytes) : (m.sizeMB >= 1 ? m.sizeMB.toFixed(1) + ' MB' : Math.max(10, Math.round((m.sizeMB || 0.02) * 1024)) + ' KB');
      const curQ = (local && local.quality) || state.autoQuality || 'med';

      const card = document.createElement('div');
      card.className = 'k-card pk-card';
      card.innerHTML = `
        <div class="pk-row">
          <div class="pk-info">
            <div class="pk-name">${escapeHtml(m.name)}</div>
            <div class="pk-meta">${escapeHtml(m.type)} · v${escapeHtml(isInst ? local.manifest.version : m.version)} · ${sizeTxt}</div>
          </div>
          ${isInst ? '<span class="pk-badge">Works offline</span>' : ''}
        </div>
        ${m.summary ? `<div class="pk-desc">${escapeHtml(m.summary)}</div>` : ''}
        ${busy ? `<div class="k-well pk-bar"><div class="pk-fill" data-pk-prog="${escapeHtml(id)}" style="width:${Math.round(prog * 100)}%"></div></div>` : ''}
        ${Array.isArray(m.quality) && m.quality.length > 1 ? `<div class="pk-qrow"><span class="k-label">Quality</span><div class="w3d-ct pk-qct" data-claytabs="pk-q-${escapeHtml(id)}"></div></div>` : ''}
        <div class="pk-acts">
          ${!isInst && remote ? `<button class="k-btn primary" data-act="dl"${busy ? ' disabled' : ''}>${busy ? 'Downloading…' : 'Download'}</button>` : ''}
          ${hasUpd ? `<button class="k-btn primary" data-act="dl"${busy ? ' disabled' : ''}>${busy ? 'Updating…' : 'Update to v' + escapeHtml(remote.version)}</button>` : ''}
          ${isInst && !hasUpd ? `<button class="k-btn" disabled>Installed</button>` : ''}
          ${isInst ? `<button class="k-btn danger" data-act="del"${busy ? ' disabled' : ''}>Delete</button>` : ''}
        </div>
      `;

      const qHost = card.querySelector('.pk-qct');
      if (qHost && typeof ClayTabs === 'function') {
        const qCt = ClayTabs(qHost, m.quality.map(k => ({ id: k, label: k[0].toUpperCase() + k.slice(1) })), q => {
          setPackQuality(id, q);
          if (typeof showToast === 'function') showToast(`${m.name} quality: ${q}`);
        });
        qCt.select(curQ);
      }

      const dlBtn = card.querySelector('[data-act="dl"]');
      if (dlBtn) dlBtn.onclick = () => installPack(remote);
      const delBtn = card.querySelector('[data-act="del"]');
      if (delBtn) delBtn.onclick = () => removePack(id);

      body.appendChild(card);
    });
  }

  function openScreen() {
    const scr = document.getElementById('packsScreen');
    if (!scr) return;
    scr.classList.add('open');
    renderScreen();
    fetchIndex();
  }
  function closeScreen() {
    const scr = document.getElementById('packsScreen');
    if (scr) scr.classList.remove('open');
  }

  /* ---- Startup ---- */
  runGpuBenchmark();
  (async () => {
    await loadInstalledPacks();
    await fetchIndex();
    const updCount = state.remote.filter(r => state.installed[r.id] && cmpVer(r.version, state.installed[r.id].manifest.version) > 0).length;
    const dot = document.getElementById('packsUpdDot');
    if (dot) dot.classList.toggle('show', updCount > 0);
  })();

  const openBtn = document.getElementById('homePacksBtn');
  if (openBtn) openBtn.onclick = openScreen;

  async function saveLocalPack(meta, filesMap) {
    const fileNames = Object.keys(filesMap);
    let bytes = 0;
    for (const k of fileNames) {
      bytes += filesMap[k].byteLength;
      await storePackFile(meta.id, k, filesMap[k]);
    }
    const manifest = {
      id: meta.id, name: meta.name, version: '1.0.0',
      sizeMB: Number(Math.max(0.01, bytes / (1024 * 1024)).toFixed(2)),
      type: meta.type || 'scene', quality: ['low', 'med', 'high'],
      files: ['manifest.json', ...fileNames],
      summary: meta.summary || '', local: true, envPack: Boolean(meta.envPack)
    };
    const mBytes = new TextEncoder().encode(JSON.stringify(manifest));
    await storePackFile(meta.id, 'manifest.json', mBytes);
    state.installed[meta.id] = {
      manifest, quality: state.autoQuality || 'med', bytes: bytes + mBytes.byteLength,
      thumb: meta.thumb || '', envCfg: meta.envCfg || {}, installedAt: Date.now()
    };
    saveMeta();
    renderScreen();
    return manifest;
  }
  function renameLocalPack(id, newName) {
    if (!state.installed[id] || !state.installed[id].manifest) return;
    state.installed[id].manifest.name = newName;
    saveMeta();
    renderScreen();
  }
  function listLocalScenePacks() {
    return Object.values(state.installed).filter(x => x && x.manifest && x.manifest.envPack);
  }

  window.kfPacks = {
    PACKS_URL,
    open: openScreen,
    close: closeScreen,
    getAutoQuality: () => state.autoQuality || runGpuBenchmark(),
    getPack: id => state.loaded.get(id) || null,
    getInstalled: () => state.installed,
    installPack,
    removePack,
    fetchIndex,
    unzipBytes,
    storePackFile,
    readPackFile,
    deletePackFiles,
    saveLocalPack,
    renameLocalPack,
    listLocalScenePacks
  };
})();
