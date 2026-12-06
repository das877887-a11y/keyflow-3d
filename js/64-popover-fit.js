/* Luma: Guides/Quality popovers stay on screen, open above the bar when short on room, and never close on their own taps. */
(function () {
  if (typeof positionMidPopover !== 'function' || typeof editorScreen === 'undefined') return;
  const base = positionMidPopover, PAD = 8, MIN = 140;
  function fit(menu, anchor) {
    if (!menu.classList.contains('open') || !anchor) return;
    const ed = editorScreen.getBoundingClientRect(); if (!ed.height) return;
    const bar = anchor.closest('.mid-bar') || anchor, bar_r = bar.getBoundingClientRect();
    const belowTop = bar_r.bottom - ed.top + 4, roomBelow = ed.height - belowTop - PAD, roomAbove = bar_r.top - ed.top - 4 - PAD;
    menu.style.maxHeight = '';
    const natural = menu.scrollHeight + (menu.offsetHeight - menu.clientHeight);
    let top, room;
    if (natural <= roomBelow || roomBelow >= roomAbove) { top = belowTop; room = roomBelow; }
    else { room = roomAbove; top = Math.max(PAD, bar_r.top - ed.top - 4 - Math.min(natural, room)); }
    room = Math.max(MIN, Math.floor(room));
    menu.style.maxHeight = room + 'px';
    menu.style.top = Math.round(top) + 'px';
    const a_r = anchor.getBoundingClientRect(), w = menu.offsetWidth || 236;
    menu.style.left = Math.round(Math.max(PAD, Math.min(a_r.left - ed.left - PAD, ed.width - w - PAD))) + 'px';
    menu.scrollTop = 0;
  }
  positionMidPopover = function (menuEl, anchorEl) { base(menuEl, anchorEl); requestAnimationFrame(() => fit(menuEl, anchorEl)); };
  if (typeof renderGuidesMenu === 'function') {
    const rg = renderGuidesMenu;
    renderGuidesMenu = function () {
      const m = document.getElementById('guidesMenu'), y = m ? m.scrollTop : 0, r = rg.apply(this, arguments);
      if (m && y) m.scrollTop = y;
      return r;
    };
  }
  ['guidesMenu', 'qualityMenu'].forEach(id => { const m = document.getElementById(id); if (m) m.addEventListener('click', e => e.stopPropagation()); });
  window.addEventListener('resize', () => {
    const g = document.getElementById('guidesMenu'), q = document.getElementById('qualityMenu');
    if (g && g.classList.contains('open')) fit(g, document.getElementById('gridBtn'));
    if (q && q.classList.contains('open')) fit(q, document.getElementById('fullToggleBtn'));
  });
})();
