/* ===== 44. AUDIO REACT (v1: scale) ===== */
window.kfAR = (function () {
  const RATE = 60, cache = new Map(), busy = new Map();

  function envelope(buf) {
    const n = Math.ceil(buf.duration * RATE), hop = buf.sampleRate / RATE, d = buf.getChannelData(0);
    const e = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = Math.floor(i * hop), b = Math.min(d.length, Math.floor((i + 1) * hop));
      let s = 0; for (let j = a; j < b; j++) s += d[j] * d[j];
      e[i] = Math.sqrt(s / Math.max(1, b - a));
    }
    const so = Array.from(e).sort((x, y) => x - y);
    const lo = so[Math.floor(n * 0.1)] || 0, hi = so[Math.floor(n * 0.95)] || 0;
    const range = Math.max(0.0001, hi - lo);
    let prev = 0;
    for (let i = 0; i < n; i++) {
      const v = Math.min(1, Math.max(0, (e[i] - lo) / range));
      prev = Math.max(v, prev * 0.85);
      e[i] = prev;
    }
    return e;
  }

  const keyOf = a => a.mediaKey || a.mediaSrc;

  function analyze(a) {
    const k = keyOf(a);
    if (!k) return Promise.resolve(false);
    if (cache.has(k)) return Promise.resolve(true);
    if (busy.has(k)) return busy.get(k);
    const p = (async () => {
      try {
        let blob = a.mediaKey ? await mediaDB.get(a.mediaKey) : null;
        if (!blob) blob = await (await fetch(a.mediaSrc)).blob();
        const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
        const ctx = new AC(1, 1, 22050);
        const data = await blob.arrayBuffer();
        const buf = await new Promise((ok, no) => ctx.decodeAudioData(data, ok, no));
        cache.set(k, envelope(buf));
        busy.delete(k);
        syncHierarchyAndTransforms();
        return true;
      } catch (err) {
        console.warn('audio react', err);
        showToast('Could not read this audio');
        return false;  // stays in busy, so no retry every frame
      }
    })();
    busy.set(k, p);
    return p;
  }

  function mul(layer) {
    const r = layer.audioReact;
    if (!r || !app.project) return 1;
    const a = app.project.layers.find(l => l.id === r.srcId && l.type === 'audio')
      || app.project.layers.find(l => l.type === 'audio');
    if (!a || a.visible === false) return 1;
    const env = cache.get(keyOf(a));
    if (!env) { analyze(a); return 1; }
    if (app.time < (a.start || 0) || app.time > (a.end ?? app.project.duration)) return 1;
    const t = (app.time - (a.start || 0)) * (a.speed || 1) + (a.mediaOffset || 0);
    return 1 + (r.amount ?? 0.5) * (env[Math.floor(t * RATE)] || 0);
  }

  async function toggle(layer) {
    if (layer.audioReact) {
      pushHistory(); delete layer.audioReact;
      saveProjects(); syncHierarchyAndTransforms(); showToast('Audio react off');
      return;
    }
    const a = app.project.layers.find(l => l.type === 'audio');
    if (!a) { showToast('Add an audio layer first'); return; }
    showToast('Reading audio...');
    if (!(await analyze(a))) { showToast('Could not read this audio'); return; }
    pushHistory(); layer.audioReact = { srcId: a.id, amount: 0.5 };
    saveProjects(); syncHierarchyAndTransforms(); showToast('Audio react on - press Play');
  }

  const baseMenu = renderLayerMoreMenu;
  renderLayerMoreMenu = function () {
    baseMenu();
    const sel = getSelectedLayer(), box = layerMoreMenu.querySelector('.lm-actions');
    if (!sel || !box || ['audio', 'adjustment', 'cameraNull'].includes(sel.type)) return;
    const b = document.createElement('button');
    b.className = 'lm-item' + (sel.audioReact ? ' active' : '');
    b.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24"><path d="M4 10v4M8 6v12M12 9v6M16 4v16M20 10v4"/></svg><span>React to Audio</span>';
    b.onclick = e => { e.stopPropagation(); closeLayerMoreMenu(); toggle(sel); };
    box.appendChild(b);
  };

  return { mul, toggle, analyze };
})();
