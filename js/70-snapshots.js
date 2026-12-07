/* 70. Luma Snapshots: named project save points (IndexedDB + localStorage fallback, 10m & pre-export auto-snapshots) */
(function () {
  'use strict';

  var DB_NAME = 'luma-snapshots';
  var STORE = 'snaps';
  var MAX_AUTO = 10;
  var AUTO_MS = 10 * 60 * 1000;

  var dbPromise = null;
  var popEl = null;
  var isOpen = false;
  var lastAutoHash = '';

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      try {
        if (typeof indexedDB === 'undefined') return reject(new Error('no-idb'));
        var req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = function () {
          var db = req.result;
          if (!db.objectStoreNames.contains(STORE)) {
            var os = db.createObjectStore(STORE, { keyPath: 'id' });
            os.createIndex('projectId', 'projectId', { unique: false });
          }
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error || new Error('idb-err')); };
      } catch (e) {
        reject(e);
      }
    });
    return dbPromise;
  }

  function lsKey(pid) { return 'luma_snaps_' + pid; }

  function lsRead(pid) {
    try {
      var raw = localStorage.getItem(lsKey(pid));
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function lsWrite(pid, arr) {
    var copy = arr.slice();
    while (copy.length >= 0) {
      try {
        localStorage.setItem(lsKey(pid), JSON.stringify(copy));
        return true;
      } catch (e) {
        var idx = -1;
        for (var i = copy.length - 1; i >= 0; i--) {
          if (copy[i].auto) { idx = i; break; }
        }
        if (idx >= 0) copy.splice(idx, 1);
        else if (copy.length > 1) copy.pop();
        else return false;
      }
    }
    return false;
  }

  async function listSnaps(pid) {
    if (!pid) return [];
    try {
      var db = await openDB();
      return await new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, 'readonly');
        var idx = tx.objectStore(STORE).index('projectId');
        var req = idx.getAll(pid);
        req.onsuccess = function () {
          var res = (req.result || []).sort(function (a, b) { return b.createdAt - a.createdAt; });
          resolve(res);
        };
        req.onerror = function () { reject(req.error); };
      });
    } catch (e) {
      return lsRead(pid).sort(function (a, b) { return b.createdAt - a.createdAt; });
    }
  }

  async function putSnap(snap) {
    try {
      var db = await openDB();
      await new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(snap);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error); };
      });
    } catch (e) {
      var arr = lsRead(snap.projectId).filter(function (x) { return x.id !== snap.id; });
      arr.unshift(snap);
      lsWrite(snap.projectId, arr);
    }
  }

  async function removeSnap(pid, id) {
    try {
      var db = await openDB();
      await new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).delete(id);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error); };
      });
    } catch (e) {
      var arr = lsRead(pid).filter(function (x) { return x.id !== id; });
      lsWrite(pid, arr);
    }
  }

  function captureThumb() {
    try {
      var src = (typeof renderer !== 'undefined' && renderer && renderer.domElement)
        ? renderer.domElement
        : document.querySelector('#editorScreen canvas');
      if (!src || !src.width || !src.height) return '';
      if (typeof renderer !== 'undefined' && typeof scene !== 'undefined' && typeof mainCamera !== 'undefined') {
        try { renderer.render(scene, mainCamera); } catch (e) {}
      }
      var c = document.createElement('canvas');
      c.width = 160;
      c.height = 90;
      var ctx = c.getContext('2d');
      var sw = src.width, sh = src.height;
      var scale = Math.max(c.width / sw, c.height / sh);
      var dw = sw * scale, dh = sh * scale;
      ctx.fillStyle = '#1D1E1C';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(src, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
      return c.toDataURL('image/jpeg', 0.65);
    } catch (e) {
      return '';
    }
  }

  function fmtTime(ts) {
    var d = new Date(ts);
    var hh = String(d.getHours()).padStart(2, '0');
    var mm = String(d.getMinutes()).padStart(2, '0');
    var mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
    return mon + ' ' + d.getDate() + ' · ' + hh + ':' + mm;
  }

  async function pruneAuto(pid) {
    var all = await listSnaps(pid);
    var autos = all.filter(function (s) { return s.auto; });
    if (autos.length <= MAX_AUTO) return;
    for (var i = MAX_AUTO; i < autos.length; i++) {
      await removeSnap(pid, autos[i].id);
    }
  }

  async function createSnap(name, isAuto) {
    if (!app || !app.project) return null;
    var p = app.project;
    var jsonStr;
    try { jsonStr = JSON.stringify(p); } catch (e) { return null; }

    var now = Date.now();
    var snap = {
      id: 'snap-' + now + '-' + Math.random().toString(36).slice(2, 6),
      projectId: p.id,
      name: (name && name.trim()) || (isAuto ? ('Auto · ' + fmtTime(now).split('· ')[1]) : ('Snapshot ' + fmtTime(now).split('· ')[1])),
      createdAt: now,
      auto: !!isAuto,
      thumb: captureThumb(),
      data: jsonStr
    };
    await putSnap(snap);
    if (isAuto) {
      lastAutoHash = jsonStr.length + ':' + jsonStr.slice(0, 64) + ':' + jsonStr.slice(-64);
      await pruneAuto(p.id);
    }
    return snap;
  }

  async function restoreSnap(snap) {
    if (!snap || !snap.data || !app || !app.project) return;
    try {
      var parsed = JSON.parse(snap.data);
      if (typeof pushHistory === 'function') pushHistory();
      parsed.id = app.project.id;
      var idx = Array.isArray(app.projects) ? app.projects.findIndex(function (x) { return x.id === app.project.id; }) : -1;
      if (idx >= 0) app.projects[idx] = parsed;
      app.project = parsed;
      if (typeof restoreProjectMedia === 'function') {
        try { await restoreProjectMedia(parsed); } catch (e) {}
      }
      if (typeof saveProjectsNow === 'function') saveProjectsNow();
      else if (typeof saveProjects === 'function') saveProjects();
      if (typeof openProject === 'function') await openProject(parsed.id);
      if (window.kfSound && typeof kfSound.play === 'function') kfSound.play('success');
      if (typeof showToast === 'function') showToast('Restored "' + snap.name + '"');
      closeFlyout();
    } catch (e) {
      if (typeof showToast === 'function') showToast('Could not restore snapshot');
    }
  }

  function ensureFlyout() {
    if (popEl) return popEl;
    popEl = document.createElement('div');
    popEl.className = 'luma-snap-pop';
    popEl.id = 'lumaSnapPop';
    popEl.setAttribute('role', 'dialog');
    popEl.setAttribute('aria-label', 'Snapshots');
    document.body.appendChild(popEl);
    return popEl;
  }

  function positionFlyout() {
    var btn = document.getElementById('snapshotsBtn');
    if (!popEl || !btn) return;
    var r = btn.getBoundingClientRect();
    var pw = Math.min(312, window.innerWidth - 20);
    popEl.style.width = pw + 'px';
    var left = Math.max(10, Math.min(window.innerWidth - pw - 10, r.right - pw));
    var top = Math.min(window.innerHeight - 120, r.bottom + 8);
    popEl.style.left = Math.round(left) + 'px';
    popEl.style.top = Math.round(top) + 'px';
  }

  async function renderFlyout() {
    var el = ensureFlyout();
    if (!app || !app.project) {
      el.innerHTML = '<div class="lsn-empty">Open a project to use Snapshots.</div>';
      return;
    }
    var list = await listSnaps(app.project.id);
    var esc = typeof escapeHtml === 'function' ? escapeHtml : function (s) { return String(s || ''); };

    var itemsHtml = list.length
      ? list.map(function (s) {
          var thumb = s.thumb
            ? '<img class="lsn-thumb" src="' + s.thumb + '" alt="">'
            : '<div class="lsn-thumb lsn-thumb-ph"></div>';
          var tag = s.auto ? '<span class="lsn-auto">Auto</span>' : '';
          return (
            '<div class="lsn-row" data-snap-id="' + esc(s.id) + '">' +
              thumb +
              '<div class="lsn-meta">' +
                '<div class="lsn-name">' + esc(s.name) + tag + '</div>' +
                '<div class="lsn-time">' + esc(fmtTime(s.createdAt)) + '</div>' +
              '</div>' +
              '<div class="lsn-acts">' +
                '<button type="button" class="lsn-act lsn-restore kf-press" data-act="restore" title="Restore">↺</button>' +
                '<button type="button" class="lsn-act kf-press" data-act="rename" title="Rename">✎</button>' +
                '<button type="button" class="lsn-act lsn-del kf-press" data-act="delete" title="Delete">✕</button>' +
              '</div>' +
            '</div>'
          );
        }).join('')
      : '<div class="lsn-empty">No snapshots yet. Save a point before big edits.</div>';

    el.innerHTML =
      '<div class="lsn-head">' +
        '<strong>Snapshots</strong>' +
        '<button type="button" class="lsn-new kf-press" id="lsnCreateBtn">+ Save point</button>' +
      '</div>' +
      '<div class="lsn-list">' + itemsHtml + '</div>';

    var createBtn = el.querySelector('#lsnCreateBtn');
    if (createBtn) {
      createBtn.onclick = async function () {
        var defName = 'Snapshot ' + (list.filter(function (x) { return !x.auto; }).length + 1);
        var nm = window.prompt('Snapshot name:', defName);
        if (nm === null) return;
        await createSnap(nm.trim() || defName, false);
        if (window.kfSound && typeof kfSound.play === 'function') kfSound.play('success');
        if (typeof showToast === 'function') showToast('Snapshot saved');
        renderFlyout();
      };
    }

    el.querySelectorAll('.lsn-row').forEach(function (row) {
      var id = row.dataset.snapId;
      var snap = list.find(function (x) { return x.id === id; });
      if (!snap) return;
      row.querySelector('[data-act="restore"]').onclick = function () { restoreSnap(snap); };
      row.querySelector('[data-act="rename"]').onclick = async function () {
        var next = window.prompt('Rename snapshot:', snap.name || '');
        if (next === null || !next.trim()) return;
        snap.name = next.trim();
        snap.auto = false;
        await putSnap(snap);
        renderFlyout();
      };
      row.querySelector('[data-act="delete"]').onclick = async function () {
        await removeSnap(app.project.id, snap.id);
        renderFlyout();
      };
    });
  }

  function openFlyout() {
    var el = ensureFlyout();
    isOpen = true;
    positionFlyout();
    renderFlyout();
    el.classList.add('open');
    var btn = document.getElementById('snapshotsBtn');
    if (btn) btn.classList.add('active');
    if (window.kfSound && typeof kfSound.play === 'function') kfSound.play('open');
  }

  function closeFlyout() {
    if (!isOpen) return;
    isOpen = false;
    if (popEl) popEl.classList.remove('open');
    var btn = document.getElementById('snapshotsBtn');
    if (btn) btn.classList.remove('active');
    if (window.kfSound && typeof kfSound.play === 'function') kfSound.play('close');
  }

  function wireButton() {
    var btn = document.getElementById('snapshotsBtn');
    if (!btn || btn._lsnWired) return;
    btn._lsnWired = true;
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (isOpen) closeFlyout();
      else openFlyout();
    });
  }

  document.addEventListener('pointerdown', function (e) {
    if (!isOpen) return;
    var t = e.target;
    if (t && t.closest && (t.closest('#lumaSnapPop') || t.closest('#snapshotsBtn'))) return;
    closeFlyout();
  }, true);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && isOpen) closeFlyout();
  });

  window.addEventListener('resize', function () { if (isOpen) positionFlyout(); });

  // Auto-snapshot every 10 minutes while editing (only if project changed)
  setInterval(function () {
    if (document.hidden || !app || !app.project) return;
    var ed = document.getElementById('editorScreen');
    if (!ed || !ed.classList.contains('active')) return;
    try {
      var s = JSON.stringify(app.project);
      var h = s.length + ':' + s.slice(0, 64) + ':' + s.slice(-64);
      if (h === lastAutoHash) return;
      createSnap('', true);
    } catch (e) {}
  }, AUTO_MS);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', wireButton);
  } else {
    wireButton();
  }

  window.kfSnapshots = {
    save: function (name) { return createSnap(name, false); },
    autoSave: function (reason) { return createSnap(reason || '', true); },
    open: openFlyout,
    close: closeFlyout
  };
})();
