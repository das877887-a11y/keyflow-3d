    /* =====================================================
       7. HOME SCREEN ("Your workbench")
    ===================================================== */
    const homeScreen = document.getElementById('homeScreen');
    const editorScreen = document.getElementById('editorScreen');
    const projectList = document.getElementById('projectList');

    function escapeHtml(s) {
      return String(s).replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
    }

    function renderHome() {
      projectList.innerHTML = '';
      const wbc = document.getElementById('wbCount');
      if (wbc) wbc.textContent = app.projects.length + (app.projects.length === 1 ? ' project' : ' projects') + ' \u00b7 saved on this device';
      if (!app.projects.length) {
        projectList.innerHTML = `<div class="wb-empty">Your workbench is empty.<br>Tap <strong>+ NEW PROJECT</strong> below to begin.</div>`;
        return;
      }

      app.projects.forEach((p, idx) => {
        const row = document.createElement('div');
        row.className = 'proj-row';
        row.style.setProperty('--i', Math.min(idx, 12));

        const aspect = (p.ratioW || 16) / (p.ratioH || 9);
        let tw = 42, th = 42;
        if (aspect > 1) { tw = 46; th = Math.max(20, Math.round(46 / aspect)); }
        else if (aspect < 1) { th = 42; tw = Math.max(20, Math.round(42 * aspect)); }

        const imgLayer = p.layers.find(l => l.thumbSrc);
        const previewTxt = imgLayer ? '' : (p.layers.find(l => l.type === 'text')?.text?.split('\n')[0]?.slice(0, 6) || '');
        const thumbBg = imgLayer ? `url(${imgLayer.thumbSrc})` : (p.bg || '#17191d');

        row.innerHTML = `
          <button class="proj-dots" title="Options">
            <svg width="16" height="16" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="19" r="1.6" fill="currentColor"/></svg>
          </button>
          <div class="proj-idx">${String(idx + 1).padStart(2, '0')}</div>
          <div class="proj-info">
            <div class="proj-title">${escapeHtml(p.name)}</div>
            <div class="proj-meta">${p.resolution || '1080p'} &nbsp;·&nbsp; ${p.fps || 30} FPS &nbsp;·&nbsp; ${escapeHtml(p.ratioLabel || '16:9')}</div>
          </div>
          <div class="proj-thumb-slot">
            <div class="proj-thumb" style="width:${tw}px;height:${th}px;background:${thumbBg};background-size:cover;background-position:center">${escapeHtml(previewTxt)}</div>
          </div>
        `;
        row.onclick = e => { if (!e.target.closest('.proj-dots')) openProject(p.id); };
        row.querySelector('.proj-dots').onclick = e => {
          e.stopPropagation();
          openSheetModal(p.name, [
            { label: 'Duplicate Project', sub: 'Make a copy', fn: () => {
              const copy = JSON.parse(JSON.stringify(p));
              copy.id = 'proj-' + Date.now();
              copy.name = p.name + ' (2)';
              app.projects.unshift(copy); saveProjects(); renderHome();
            }},
            { label: 'Export Project File (.json)', sub: 'Backup or share', fn: () => downloadProjectJson(p) },
            { label: 'Delete Project', sub: 'Permanent', danger: true, fn: () => {
              app.projects = app.projects.filter(x => x.id !== p.id);
              saveProjects(); renderHome();
            }}
          ]);
        };
        projectList.appendChild(row);
      });
    }

    function downloadProjectJson(proj) {
      const blob = new Blob([JSON.stringify(proj, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${proj.name.replace(/\s+/g, '_')}.keyflow.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      showToast('Project file saved');
    }

    const importProjectInput = document.getElementById('importProjectInput');
    importProjectInput.addEventListener('change', e => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const data = JSON.parse(r.result);
          if (!data || !Array.isArray(data.layers)) throw new Error();
          data.id = 'proj-' + Date.now();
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
          app.projects = []; saveProjects(); renderHome();
        }}
      ]);
    };
    document.getElementById('freeBadgeBtn').onclick = () => showToast('Keyflow 3D Local Studio');
