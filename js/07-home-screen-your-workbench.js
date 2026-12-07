    /* =====================================================
       7. HOME SCREEN ("Your workbench")
    ===================================================== */
    const homeScreen = document.getElementById('homeScreen');
    const editorScreen = document.getElementById('editorScreen');
    const projectList = document.getElementById('projectList');

    function escapeHtml(s) {
      return String(s).replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
    }

    let homeRatioFilter = 'all';
const KNOWN_RATIOS = ['16:9', '9:16', '1:1', '4:5', '4:3', '3:4', '3:2', '21:9'];
const WB_PALETTE = [
  { bg: '#7EE8C4', fg: '#0E4A39' },
  { bg: '#F3DF8E', fg: '#5C4A05' },
  { bg: '#F0A3A3', fg: '#6B1F1F' },
  { bg: '#CFCFCA', fg: '#2B2B29' }
];

function cardColorFor(id) {
  let h = 0;
  const str = String(id || '');
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return WB_PALETTE[Math.abs(h) % WB_PALETTE.length];
}

function wbDateLabel(id) {
  const t = +String(id).replace(/\D/g, '');
  if (!t || t < 1e12) return '';
  const d = new Date(t), n = new Date();
  const days = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function cardShapeFor(p) {
  const aspect = (p.ratioW || 16) / (p.ratioH || 9);
  if (aspect > 1.15) return { cls: 'card-wide', est: 134 };
  if (aspect >= 0.85) return { cls: 'card-sq', est: 184 };
  if (aspect >= 0.65) return { cls: 'card-port', est: 224 };
  return { cls: 'card-tall', est: 268 };
}

const wbFiltersEl = document.getElementById('wbFilters');
function wbFadeSync() {
  const f = wbFiltersEl; if (!f) return;
  f.classList.toggle('fade-l', f.scrollLeft > 2);
  f.classList.toggle('fade-r', f.scrollLeft + f.clientWidth < f.scrollWidth - 2);
}
if (wbFiltersEl) {
  wbFiltersEl.addEventListener('scroll', wbFadeSync, { passive: true });
  window.addEventListener('resize', wbFadeSync);
  window.addEventListener('load', wbFadeSync);
  requestAnimationFrame(wbFadeSync);
}
if (wbFiltersEl && !wbFiltersEl.dataset.bound) {
  wbFiltersEl.dataset.bound = '1';
  wbFiltersEl.addEventListener('click', e => {
    const btn = e.target.closest('.wb-chip');
    if (!btn) return;
    homeRatioFilter = btn.dataset.filter || 'all';
    wbFiltersEl.querySelectorAll('.wb-chip').forEach(b => b.classList.toggle('active', b === btn));
    btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    renderHome();
  });
}

function deleteProjectAnimated(p) {
  const target = projectList.querySelector(`.proj-card[data-pid="${CSS.escape(String(p.id))}"]`);
  const commitWithFlip = () => {
    const scrollTop = projectList.scrollTop;
    const before = new Map();
    projectList.querySelectorAll('.proj-card[data-pid]').forEach(el => {
      if (el.dataset.pid !== String(p.id)) before.set(el.dataset.pid, el.getBoundingClientRect());
    });

    app.projects = app.projects.filter(x => x.id !== p.id);
    try {
      const used = new Set();
      app.projects.forEach(q => (q.layers || []).forEach(l => { if (l && l.mediaKey) used.add(l.mediaKey); }));
      (p.layers || []).forEach(l => { if (l && l.mediaKey && !used.has(l.mediaKey)) mediaDB.del(l.mediaKey); });
    } catch (e) {}
    saveProjects();
    renderHome(true);
    projectList.scrollTop = scrollTop;

    const moved = [];
    projectList.querySelectorAll('.proj-card[data-pid]').forEach(el => {
      const prev = before.get(el.dataset.pid);
      if (!prev) return;
      const next = el.getBoundingClientRect();
      const dx = prev.left - next.left;
      const dy = prev.top - next.top;
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
        el.classList.add('pc-flip-init');
        el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
        moved.push(el);
      }
    });

    if (moved.length) {
      projectList.offsetHeight;
      requestAnimationFrame(() => {
        moved.forEach(el => {
          el.classList.remove('pc-flip-init');
          el.classList.add('pc-flip-run');
          el.style.transform = 'translate3d(0, 0, 0)';
        });
        setTimeout(() => {
          moved.forEach(el => {
            el.classList.remove('pc-flip-run');
            el.style.removeProperty('transform');
          });
          projectList.classList.remove('wb-no-enter');
        }, 380);
      });
    } else {
      projectList.classList.remove('wb-no-enter');
    }
  };

  if (!target) { commitWithFlip(); return; }
  target.classList.add('pc-deleting');
  if (navigator.vibrate) navigator.vibrate(14);
  setTimeout(commitWithFlip, 240);
}

function openProjectOptions(p) {
  openSheetModal(p.name, [
    { label: 'Duplicate Project', sub: 'Create an editable copy', icon: 'copy', tone: 'apricot', fn: () => {
      const copy = JSON.parse(JSON.stringify(p));
      copy.id = 'proj-' + Date.now();
      copy.name = p.name + ' (2)';
      app.projects.unshift(copy); saveProjects(); renderHome();
    }},
    { label: 'Export Project File', sub: 'Save .json backup or share', icon: 'export', tone: 'gold', fn: () => downloadProjectJson(p) },
    { label: 'Delete Project', sub: 'Remove permanently from device', icon: 'trash', danger: true, fn: () => deleteProjectAnimated(p) }
  ]);
}

function renderHome(skipEnter) {
  projectList.classList.toggle('wb-no-enter', !!skipEnter);
  projectList.innerHTML = '';
  const wbc = document.getElementById('wbCount');
  if (wbc) wbc.textContent = app.projects.length + (app.projects.length === 1 ? ' project' : ' projects') + ' \u00b7 saved on this device';

  if (!app.projects.length) {
    projectList.innerHTML = `<div class="wb-empty">Your workbench is empty.<br>Tap <strong>+ New Project</strong> below to begin.</div>`;
    return;
  }

  const list = app.projects.filter(p => {
    const r = p.ratioLabel || '16:9';
    if (homeRatioFilter === 'all') return true;
    if (homeRatioFilter === 'other') return !KNOWN_RATIOS.includes(r);
    return r === homeRatioFilter;
  });

  if (!list.length) {
    projectList.innerHTML = `<div class="wb-empty">No <strong>${escapeHtml(homeRatioFilter)}</strong> projects yet.</div>`;
    return;
  }

  const grid = document.createElement('div');
  grid.className = 'wb-masonry';
  const colL = document.createElement('div'); colL.className = 'wb-col';
  const colR = document.createElement('div'); colR.className = 'wb-col';
  grid.append(colL, colR);

  let hL = 0, hR = 0;

  list.forEach((p, idx) => {
    const card = document.createElement('div');
    const shape = cardShapeFor(p);
    const coverSrc = safeImgUrl(p.coverThumb || (p.layers.find(l => l.thumbSrc) || {}).thumbSrc);
    const pal = cardColorFor(p.id);

    card.className = `proj-row proj-card ${shape.cls}` + (coverSrc ? ' has-cover' : '');
    card.dataset.pid = String(p.id);
    card.style.setProperty('--i', Math.min(idx, 12));
    if (coverSrc) card.style.setProperty('--cover', `url(${coverSrc})`);

    const ratioTxt = escapeHtml(p.ratioLabel || '16:9');
    card.innerHTML = `
      <div class="pc-thumb"><div class="pc-img" style="aspect-ratio:${Number(p.ratioW) || 16}/${Number(p.ratioH) || 9}"><span class="pc-ratio">${ratioTxt}</span></div></div>
      <div class="pc-meta"><div class="pc-name">${escapeHtml(p.name)}</div><div class="pc-date">${wbDateLabel(p.id)}</div></div>
    `;

    // Tactile press ripple + 450ms hold menu + spring tap open
    let holdTimer = null, longPressed = false, opening = false, sx = 0, sy = 0;
    const cancelHold = () => {
      if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
      card.classList.remove('holding');
    };
    card.addEventListener('pointerdown', e => {
      if (e.button && e.button !== 0) return;
      sx = e.clientX; sy = e.clientY; longPressed = false;
      const r = card.getBoundingClientRect();
      const px = e.clientX - r.left, py = e.clientY - r.top;

      const rip = document.createElement('span');
      rip.className = 'pc-ripple';
      const sz = Math.max(r.width, r.height) * 1.9;
      rip.style.cssText = `width:${sz}px;height:${sz}px;left:${px}px;top:${py}px`;
      card.appendChild(rip);
      rip.addEventListener('animationend', () => rip.remove(), { once: true });

      card.classList.remove('popping');
      card.classList.add('holding');
      holdTimer = setTimeout(() => {
        holdTimer = null;
        longPressed = true;
        cancelHold();
        card.classList.add('popping');
        setTimeout(() => card.classList.remove('popping'), 240);
        if (navigator.vibrate) navigator.vibrate(22);
        openProjectOptions(p);
      }, 450);
    });
    card.addEventListener('pointermove', e => {
      if (holdTimer && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) cancelHold();
    });
    card.addEventListener('pointerup', cancelHold);
    card.addEventListener('pointercancel', cancelHold);
    card.addEventListener('pointerleave', cancelHold);
    card.addEventListener('contextmenu', e => e.preventDefault());
    card.addEventListener('click', () => {
      if (longPressed || opening) { longPressed = false; return; }
      opening = true;
      if (navigator.vibrate) navigator.vibrate(8);
      card.classList.add('popping');
      setTimeout(() => {
        card.classList.remove('popping');
        opening = false;
        openProject(p.id);
      }, 130);
    });

    if (hL <= hR) { colL.appendChild(card); hL += shape.est + 14; }
    else { colR.appendChild(card); hR += shape.est + 14; }
  });

  projectList.appendChild(grid);
}

async function downloadProjectJson(proj) {
      showToast('Packing project...');
      try {
        const copy = JSON.parse(JSON.stringify(proj));
        copy.layers.forEach(l => { if (l && l.mediaSrc && l.mediaSrc.startsWith('blob:')) l.mediaSrc = ''; });
        const media = {};
        const keys = new Set(copy.layers.map(l => l && l.mediaKey).filter(Boolean));
        for (const k of keys) {
          const b = await mediaDB.get(k);
          if (!b) continue;
          media[k] = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(b); });
        }
        if (Object.keys(media).length) copy._media = media;
        const blob = new Blob([JSON.stringify(copy)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `${proj.name.replace(/\s+/g, '_')}.keyflow.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1500);
        showToast('Project file saved');
      } catch (e) { showToast('Export failed (file too big?)'); }
    }

    async function restoreImportedMedia(data) {
      const m = data._media; delete data._media;
      if (!m) return;
      const map = {};
      for (const k of Object.keys(m)) {
        try { map[k] = saveMediaBlob(await (await fetch(m[k])).blob()); } catch (e) {}
      }
      data.layers.forEach(l => { if (l.mediaKey && map[l.mediaKey]) l.mediaKey = map[l.mediaKey]; });
    }

    const importProjectInput = document.getElementById('importProjectInput');
    importProjectInput.addEventListener('change', e => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const r = new FileReader();
      r.onload = async () => {
        try {
          const data = JSON.parse(r.result);
          if (!data || !Array.isArray(data.layers)) throw new Error();
          data.id = 'proj-' + Date.now(); data.layers = data.layers.filter(l => l && typeof l === 'object' && l.id); sanitizeParentLinks(data.layers);
          data.fps = Math.min(120, Math.max(1, +data.fps || 30)); data.duration = Math.min(3600, Math.max(0.1, +data.duration || 10));
          data.ratioW = Math.min(100, Math.max(1, +data.ratioW || 16)); data.ratioH = Math.min(100, Math.max(1, +data.ratioH || 9));
          await restoreImportedMedia(data);
          app.projects.unshift(data); saveProjects(); renderHome();
          showToast('Imported ' + (data.name || 'Project'));
        } catch { showToast('Invalid project file'); }
        importProjectInput.value = '';
      };
      r.onerror = () => { showToast('Could not read file'); importProjectInput.value = ''; };
      r.readAsText(file);
    });

    document.getElementById('homeSettingsBtn').onclick = () => {
      openSheetModal('Workbench Settings', [
        { label: 'Restore Demo Project', sub: '3D Text + Camera Null sample', fn: () => {
          const d = JSON.parse(JSON.stringify(STARTER_PROJECT));
          d.id = 'proj-' + Date.now();
          app.projects.unshift(d); saveProjects(); renderHome();
        }},
        { label: 'Clear All Projects', sub: 'Reset storage', danger: true, fn: () => {
          if (!confirm('Delete ALL projects? This cannot be undone.')) return; app.projects = []; saveProjects(); renderHome();
        }}
      ]);
      if (window.kfThemes && typeof sheetModalBody !== 'undefined') window.kfThemes.mount(sheetModalBody);
    };
    document.getElementById('freeBadgeBtn').onclick = () => showToast('Luma Local Studio');
