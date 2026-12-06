/* Luma Text panel: slides the mint tab indicator (panel re-renders on every tab tap, so we replay from the old spot) */
(function () {
  const panel = document.getElementById('textPanel');
  if (!panel) return;
  let last = null;
  function place() {
    const bar = panel.querySelector('.tx-tabs');
    const on = bar && bar.querySelector('.tx-tab.active');
    if (!on || !on.offsetWidth) return;
    const cur = { x: on.offsetLeft, w: on.offsetWidth };
    const from = last || cur;
    bar.style.setProperty('--x', from.x + 'px'); bar.style.setProperty('--w', from.w + 'px');
    void bar.offsetWidth; /* commit the old spot, then slide */
    bar.style.setProperty('--x', cur.x + 'px'); bar.style.setProperty('--w', cur.w + 'px');
    last = cur;
  }
  new MutationObserver(place).observe(panel, { childList: true, attributes: true, attributeFilter: ['class'] });
  window.addEventListener('resize', () => { last = null; place(); });
})();
