/* Luma view switcher: round button on the landscape rail. No camera logic here: it calls setViewMode / cvMode (js/17). */
(function () {
  const ed = document.getElementById('editorScreen'), wrap = ed && ed.querySelector('.bottom-dock-wrap');
  if (!ed || !wrap || typeof setViewMode !== 'function' || typeof cvMode !== 'function') return;
  const NAMES = [['camera', 'Camera View'], ['custom', 'Custom View'], ['top', 'Top'], ['left', 'Left']];
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'k-btn kf-view-btn'; btn.id = 'kfViewBtn';
  btn.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24"><path d="M21 12a9 9 0 0 0-9-9M3 12a9 9 0 0 0 9 9" stroke-width="1.6"/><text x="12" y="15.2" text-anchor="middle" font-size="8.5" font-weight="800" fill="currentColor" stroke="none">3D</text></svg>';
  const menu = document.createElement('div');
  menu.className = 'k-card kf-view-menu'; menu.id = 'kfViewMenu';
  menu.innerHTML = NAMES.map(n => '<button type="button" class="k-btn" data-v="' + n[0] + '">' + n[1] + '</button>').join('');
  wrap.appendChild(btn); ed.appendChild(menu);

  function sync() {
    const m = cvMode(), is3 = m !== 'camera', nm = (NAMES.find(n => n[0] === m) || NAMES[0])[1];
    btn.classList.toggle('on', is3);
    btn.querySelector('text').textContent = is3 ? '3D' : '2D';
    btn.title = 'View: ' + nm; btn.setAttribute('aria-label', 'View: ' + nm);
    menu.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.v === m));
  }
  function place() {
    const E = ed.getBoundingClientRect(), R = wrap.getBoundingClientRect(), A = btn.getBoundingClientRect();
    const hd = [...ed.querySelectorAll('.ed-header')].find(h => h.offsetParent);
    const top0 = (hd ? hd.getBoundingClientRect().bottom : E.top) + 6, h = menu.offsetHeight, cy = A.top + A.height / 2;
    const top = Math.max(top0, Math.min(cy - h / 2, E.bottom - h - 8));
    menu.style.left = (R.right - E.left + 14) + 'px'; menu.style.top = (top - E.top) + 'px';
  }
  const close = () => menu.classList.remove('open');
  function open() {
    try { if (typeof close3DMenu === 'function') close3DMenu(); if (typeof closeShapeBar === 'function') closeShapeBar(); } catch (e) {}
    sync(); menu.classList.add('open'); place();
  }
  btn.addEventListener('click', e => { e.stopPropagation(); menu.classList.contains('open') ? close() : open(); });
  menu.addEventListener('click', e => {
    const b = e.target.closest('button[data-v]'); if (!b) return;
    e.stopPropagation(); close(); setViewMode(b.dataset.v); sync(); /* stays in the current layer + panel */
  });
  document.addEventListener('pointerdown', e => { if (!menu.contains(e.target) && !btn.contains(e.target)) close(); }, true);
  window.addEventListener('resize', () => { if (menu.classList.contains('open')) place(); });
  new MutationObserver(() => { if (!ed.classList.contains('ls-mode')) close(); sync(); }).observe(ed, { attributes: true, attributeFilter: ['class'] });

  const _chip = window.updateViewChip; /* js/17 funnels every mode change through updateViewChip */
  window.updateViewChip = function () { const r = _chip.apply(this, arguments); sync(); return r; };
  sync();
})();
