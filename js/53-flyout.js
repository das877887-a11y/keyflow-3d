/* Luma landscape flyout: positions the 3D menu beside the rail, tip points at the icon */
(function () {
  const ed = document.getElementById('editorScreen');
  const menu = document.getElementById('d3Menu');
  if (!ed || !menu) return;
  const HINTS = { import: 'GLB, GLTF or OBJ model', text3d: 'Extruded text with depth', light: 'Casts shadows on 3D layers', scene: 'Floor, fog and bloom' };
  let anchor = null, lastTap = null;
  document.addEventListener('pointerdown', e => {
    lastTap = e.target.closest ? e.target.closest('#bottomDock .dock-item') : null;
  }, true);

  function decorate() {
    menu.querySelectorAll('.d3m-item').forEach((b, i) => {
      b.style.setProperty('--i', i);
      if (b.dataset.fly) return;
      b.dataset.fly = '1';
      const svg = b.querySelector('svg'), sp = b.querySelector('span');
      const tile = document.createElement('i'); tile.className = 'fly-tile';
      if (svg) tile.appendChild(svg);
      b.insertBefore(tile, b.firstChild);
      if (sp) { sp.className = 'fly-txt'; sp.innerHTML = '<b>' + sp.textContent + '</b><small>' + (HINTS[b.dataset.d3] || '') + '</small>'; }
    });
  }
  function place() {
    if (!anchor || !anchor.isConnected) return;
    const E = ed.getBoundingClientRect();
    const R = ed.querySelector('.bottom-dock-wrap').getBoundingClientRect();
    const A = anchor.getBoundingClientRect();
    const hd = [...ed.querySelectorAll('.ed-header')].find(h => h.offsetParent);
    const top0 = (hd ? hd.getBoundingClientRect().bottom : E.top) + 6;
    const h = menu.offsetHeight, cy = A.top + A.height / 2;
    let top = cy - h / 2;
    top = Math.max(top0, Math.min(top, E.bottom - h - 8));
    menu.style.left = (R.right - E.left + 14) + 'px';
    menu.style.top = (top - E.top) + 'px';
    menu.style.setProperty('--tip-y', Math.max(22, Math.min(cy - top, h - 22)) + 'px');
  }
  new MutationObserver(() => {
    if (menu.classList.contains('open')) {
      if (!ed.classList.contains('ls-mode')) return;
      const items = [...ed.querySelectorAll('#bottomDock .dock-item')];
      anchor = (lastTap && lastTap.isConnected) ? lastTap : items.find(b => /^\s*3D\s*$/.test(b.textContent));
      decorate(); place();
      if (anchor) anchor.classList.add('fly-active');
      if (typeof closeShapeBar === 'function') closeShapeBar();
    } else if (anchor) { anchor.classList.remove('fly-active'); anchor = null; }
  }).observe(menu, { attributes: true, attributeFilter: ['class'] });
  const sb = document.getElementById('shapeBar');
  if (sb) new MutationObserver(() => {
    if (sb.classList.contains('open') && menu.classList.contains('open') && typeof close3DMenu === 'function') close3DMenu();
  }).observe(sb, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('resize', () => { if (menu.classList.contains('open')) place(); });
})();
