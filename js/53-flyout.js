/* Luma landscape flyout: positions the 3D menu beside the rail, tip points at the icon */
(function () {
  const ed = document.getElementById('editorScreen');
  const menu = document.getElementById('d3Menu');
  if (!ed || !menu) return;
  const HINTS = { import: 'GLB, GLTF or OBJ model', text3d: 'Extruded type with depth', light: 'Casts shadows on 3D layers', scene: 'Floor, fog and stage look' };
  let anchor = null, lastTap = null;
  document.addEventListener('pointerdown', e => {
    lastTap = e.target.closest ? e.target.closest('#bottomDock .dock-item') : null;
  }, true);

  function clampTip(offset, size, pad = 18) {
    return Math.max(pad, Math.min(Math.round(offset), Math.max(pad, Math.round(size - pad))));
  }
  window.kfClampTip = clampTip;
  function findAnchor() {
    const items = [...ed.querySelectorAll('#bottomDock .dock-item')];
    const btn3d = items.find(b => /^\s*(3D|Type in 3D)\s*$/.test(b.textContent));
    return (lastTap && lastTap.isConnected && /3D/i.test(lastTap.textContent)) ? lastTap : (btn3d || lastTap);
  }
  function decorate() {
    let wrap = menu.querySelector('.fly-scroll');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'fly-scroll';
      menu.appendChild(wrap);
    }
    menu.querySelectorAll('.d3m-item').forEach((b, i) => {
      b.style.setProperty('--i', i);
      if (b.parentNode !== wrap) wrap.appendChild(b);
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
    if (!anchor || !anchor.isConnected) anchor = findAnchor();
    if (!anchor || !anchor.isConnected) return;
    const margin = 10, tipPad = 18;
    const E = ed.getBoundingClientRect();
    const A = anchor.getBoundingClientRect();
    const isLs = ed.classList.contains('ls-mode');
    const scrollBox = menu.querySelector('.fly-scroll');
    const availW = Math.max(180, E.width - margin * 2);
    const w = Math.min(menu.offsetWidth || 236, availW);
    const natH = Math.max(scrollBox ? scrollBox.scrollHeight + 16 : menu.scrollHeight, 80);

    if (isLs) {
      const rail = ed.querySelector('.bottom-dock-wrap');
      const R = rail ? rail.getBoundingClientRect() : A;
      const hd = [...ed.querySelectorAll('.ed-header')].find(h => h.offsetParent);
      const minTop = Math.max(margin, hd ? Math.round(hd.getBoundingClientRect().bottom - E.top + 6) : margin);
      const maxBottom = Math.max(minTop + 80, Math.round(E.height - margin));
      const availH = Math.max(80, maxBottom - minTop);
      const h = Math.min(natH, availH);
      const cy = (A.top + A.height / 2) - E.top;
      const top = Math.max(minTop, Math.min(Math.round(cy - h / 2), maxBottom - h));
      const left = Math.max(margin, Math.min(Math.round(R.right - E.left + 14), Math.round(E.width - w - margin)));
      const tipY = clampTip(cy - top, h, tipPad);
      menu.style.left = left + 'px';
      menu.style.top = top + 'px';
      menu.style.bottom = 'auto';
      menu.style.maxHeight = availH + 'px';
      menu.style.setProperty('--tip-y', tipY + 'px');
      menu.style.transformOrigin = 'left ' + tipY + 'px';
    } else {
      const minTop = margin;
      const maxBottom = Math.max(minTop + 80, Math.round(A.top - E.top - 12));
      const availH = Math.max(80, maxBottom - minTop);
      const h = Math.min(natH, availH);
      const top = Math.max(minTop, maxBottom - h);
      const cx = (A.left + A.width / 2) - E.left;
      const left = Math.max(margin, Math.min(Math.round(cx - w / 2), Math.round(E.width - w - margin)));
      const tipX = clampTip(cx - left, w, tipPad);
      menu.style.left = left + 'px';
      menu.style.top = top + 'px';
      menu.style.bottom = 'auto';
      menu.style.maxHeight = availH + 'px';
      menu.style.setProperty('--tip-x', tipX + 'px');
      menu.style.transformOrigin = tipX + 'px bottom';
    }
    anchor.classList.toggle('fly-active', isLs);
  }
  function closeOtherPopups() {
    if (typeof closeLayersMenu === 'function') closeLayersMenu();
    if (typeof closeGuidesMenu === 'function') closeGuidesMenu();
    if (typeof closeQualityMenu === 'function') closeQualityMenu();
    if (typeof closeLayerMoreMenu === 'function') closeLayerMoreMenu();
    if (typeof closePropMoreMenu === 'function') closePropMoreMenu();
    if (typeof closeParentMenu === 'function') closeParentMenu();
    if (typeof closeShapeBar === 'function') closeShapeBar();
  }
  new MutationObserver(() => {
    if (menu.classList.contains('open')) {
      closeOtherPopups();
      anchor = findAnchor();
      decorate();
      place();
    } else if (anchor) { anchor.classList.remove('fly-active'); anchor = null; }
  }).observe(menu, { attributes: true, attributeFilter: ['class'] });
  const sb = document.getElementById('shapeBar');
  if (sb) new MutationObserver(() => {
    if (sb.classList.contains('open') && menu.classList.contains('open') && typeof close3DMenu === 'function') close3DMenu();
  }).observe(sb, { attributes: true, attributeFilter: ['class'] });
  const onMove = () => { if (menu.classList.contains('open')) place(); };
  const dock = ed.querySelector('#bottomDock');
  if (dock) dock.addEventListener('scroll', onMove, { passive: true });
  window.addEventListener('resize', onMove);
  window.addEventListener('orientationchange', () => { if (menu.classList.contains('open')) setTimeout(place, 60); });
})();
