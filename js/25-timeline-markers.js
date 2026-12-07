/* ===== 25. TIMELINE MARKERS & BEAT MARKS ===== */
const markerBtnEl = document.getElementById('markerBtn');
const MARKER_COLORS = [
  { name: 'Amber', hex: '#f59e0b' },
  { name: 'Green', hex: '#7EE8C4' },
  { name: 'Blue', hex: '#38bdf8' },
  { name: 'Rose', hex: '#f43f5e' },
  { name: 'Purple', hex: '#a855f7' }
];

function ensureProjectMarkers() {
  if (!app.project) return [];
  if (!Array.isArray(app.project.markers)) app.project.markers = [];
  app.project.markers.sort((a, b) => a.time - b.time);
  return app.project.markers;
}

function findMarkerIndex(time) {
  const list = ensureProjectMarkers();
  return list.findIndex(m => Math.abs(m.time - time) <= 0.08);
}

function syncMarkerBtnUI() {
  if (!markerBtnEl) return;
  const onMarker = app.project && findMarkerIndex(app.time) >= 0;
  markerBtnEl.classList.toggle('has-marker', Boolean(onMarker));
}

function renderRulerMarkers() {
  if (!rulerCanvas || !app.project) return;
  rulerCanvas.querySelectorAll('.ruler-marker').forEach(el => el.remove());
  const list = ensureProjectMarkers();
  list.forEach((m, idx) => {
    const pin = document.createElement('div');
    pin.className = 'ruler-marker';
    pin.style.left = (m.time * PX_PER_SEC) + 'px';
    pin.title = `${m.label || ('Marker ' + (idx + 1))} (${formatTimecode(m.time, app.project.fps || 30)})`;
    const col = safeColor(m.color, '#f59e0b');
    pin.innerHTML = `<div class="ruler-marker-pin" style="background:${col}"></div><div class="ruler-marker-stem" style="background:${col}"></div>`;
    pin.addEventListener('pointerdown', e => {
      e.stopPropagation();
      app.playing = false;
      stopAllMediaPlayback();
      updatePlayBtnUI();
      app.time = clamp(m.time, 0, app.project.duration || 5);
      evaluateAll();
      updateTimeReadoutAndClips();
      syncDrawerSliders();
      showToast(`${m.label || ('Marker ' + (idx + 1))} · ${formatTimecode(m.time, app.project.fps || 30)}`);
    });
    rulerCanvas.appendChild(pin);
  });
  syncMarkerBtnUI();
}

function toggleTimelineMarkerAtPlayhead() {
  if (!app.project) return;
  const list = ensureProjectMarkers();
  const idx = findMarkerIndex(app.time);
  if (idx >= 0) {
    const removed = list.splice(idx, 1)[0];
    saveProjects();
    renderRulerMarkers();
    showToast(`Removed ${removed.label || 'marker'}`);
  } else {
    const t = Number(app.time.toFixed(2));
    const num = list.length + 1;
    list.push({
      id: 'mk-' + Date.now() + '-' + num,
      time: t,
      label: 'Marker ' + num,
      color: '#f59e0b'
    });
    list.sort((a, b) => a.time - b.time);
    saveProjects();
    renderRulerMarkers();
    showToast(`Added Marker ${num} (hold icon for options)`);
  }
}

function generateBeatMarkers() {
  if (!app.project) return;
  const raw = window.prompt('Enter BPM (e.g. 120) or seconds interval (e.g. 0.5s):', '120');
  if (!raw || !raw.trim()) return;
  const s = raw.trim().toLowerCase();
  let stepSec = 0.5;
  if (s.endsWith('s')) {
    stepSec = parseFloat(s.slice(0, -1));
  } else {
    const bpm = parseFloat(s);
    if (bpm > 0) stepSec = 60 / bpm;
  }
  if (!Number.isFinite(stepSec) || stepSec < 0.1 || stepSec > 30) {
    showToast('Invalid BPM or interval');
    return;
  }
  const dur = app.project.duration || 5;
  const list = [];
  let n = 1;
  for (let t = 0; t <= dur + 0.001; t += stepSec) {
    list.push({
      id: 'mk-' + Date.now() + '-' + n,
      time: Number(t.toFixed(2)),
      label: 'Beat ' + n,
      color: n % 4 === 1 ? '#f59e0b' : '#38bdf8'
    });
    n++;
    if (n > 200) break;
  }
  app.project.markers = list;
  saveProjects();
  renderRulerMarkers();
  showToast(`Added ${list.length} beat markers`);
}

function openMarkersSheet() {
  if (!app.project) return;
  const list = ensureProjectMarkers();
  const curIdx = findMarkerIndex(app.time);
  const fps = app.project.fps || 30;
  const rows = [];

  if (curIdx >= 0) {
    const cur = list[curIdx];
    rows.push({
      label: `Rename "${cur.label || 'Marker'}"`,
      sub: formatTimecode(cur.time, fps),
      fn: () => {
        const next = window.prompt('Marker label:', cur.label || '');
        if (next === null) return;
        cur.label = next.trim() || cur.label;
        saveProjects();
        renderRulerMarkers();
        showToast('Marker renamed');
      }
    });
    rows.push({
      label: 'Cycle Marker Color',
      sub: (MARKER_COLORS.find(c => c.hex === cur.color) || MARKER_COLORS[0]).name,
      fn: () => {
        const i = MARKER_COLORS.findIndex(c => c.hex === (cur.color || '#f59e0b'));
        const nextCol = MARKER_COLORS[(i + 1) % MARKER_COLORS.length];
        cur.color = nextCol.hex;
        saveProjects();
        renderRulerMarkers();
        showToast(`Marker color: ${nextCol.name}`);
      }
    });
    rows.push({
      label: 'Remove Current Marker',
      sub: formatTimecode(cur.time, fps),
      danger: true,
      fn: () => toggleTimelineMarkerAtPlayhead()
    });
  } else {
    rows.push({
      label: 'Add Marker Here',
      sub: formatTimecode(app.time, fps),
      fn: () => toggleTimelineMarkerAtPlayhead()
    });
  }

  rows.push({
    label: 'Beat Sync (Detect from Audio)',
    sub: 'Analyze audio/video track and drop beat markers',
    fn: () => { if (window.kfBeatSync) kfBeatSync.analyze(); }
  });

  const beatSnapOn = !!(window.kfBeatSync && kfBeatSync.isSnapOn());
  rows.push({
    label: 'Snap to Beats: ' + (beatSnapOn ? 'ON' : 'OFF'),
    sub: 'Magnetically snap keyframes & clip edges to beat markers',
    fn: () => { if (window.kfBeatSync) kfBeatSync.setSnapOn(!beatSnapOn); }
  });

  rows.push({
    label: 'Auto Beat Marks (BPM)...',
    sub: 'Place rhythmic markers across timeline',
    fn: generateBeatMarkers
  });

  list.forEach((m, idx) => {
    rows.push({
      label: m.label || `Marker ${idx + 1}`,
      sub: `Jump to ${formatTimecode(m.time, fps)}`,
      fn: () => {
        app.playing = false;
        stopAllMediaPlayback();
        updatePlayBtnUI();
        app.time = clamp(m.time, 0, app.project.duration || 5);
        evaluateAll();
        updateTimeReadoutAndClips();
        syncDrawerSliders();
      }
    });
  });

  if (list.length) {
    rows.push({
      label: 'Clear All Markers',
      sub: `Delete ${list.length} marker${list.length > 1 ? 's' : ''}`,
      danger: true,
      fn: () => {
        app.project.markers = [];
        saveProjects();
        renderRulerMarkers();
        showToast('All markers cleared');
      }
    });
  }

  openSheetModal('Timeline Markers', rows);
}

if (markerBtnEl) {
  let mkHoldTimer = 0;
  let mkHoldFired = false;

  markerBtnEl.addEventListener('pointerdown', () => {
    mkHoldFired = false;
    clearTimeout(mkHoldTimer);
    mkHoldTimer = setTimeout(() => {
      mkHoldFired = true;
      if (navigator.vibrate) navigator.vibrate(18);
      openMarkersSheet();
    }, 450);
  });

  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => {
    markerBtnEl.addEventListener(ev, () => clearTimeout(mkHoldTimer));
  });

  markerBtnEl.addEventListener('contextmenu', e => e.preventDefault());

  markerBtnEl.onclick = e => {
    e.stopPropagation();
    if (mkHoldFired) {
      mkHoldFired = false;
      return;
    }
    toggleTimelineMarkerAtPlayhead();
  };
}
