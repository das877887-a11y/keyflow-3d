/* ClayTabs(el, tabs, onChange). tabs = [{id,label}], or null to adopt existing buttons */
(function () {
  const mem = {}, made = new WeakMap(), rm = matchMedia('(prefers-reduced-motion: reduce)');
  const ro = new ResizeObserver(() => queue());
  let raf = 0;
  const btns = el => [...el.children].filter(c => c.tagName === 'BUTTON');
  const on = b => b.matches('.active,.is-active');
  function sync(el) {
    const api = made.get(el);
    let t = el.querySelector(':scope>.ct-thumb');
    if (!t) { t = document.createElement('span'); t.className = 'ct-thumb'; t.setAttribute('aria-hidden', 'true'); el.prepend(t); }
    const list = btns(el), a = list.find(on);
    list.forEach(b => b.setAttribute('aria-pressed', on(b)));
    const key = el.dataset.claytabs || api.id, sig = list.map(b => b.textContent.trim()).join('|');
    if (!a) { t.style.opacity = 0; delete mem[key]; return; }
    if (!a.offsetWidth) return;
    const now = { sig, i: list.indexOf(a), x: a.offsetLeft, y: a.offsetTop, w: a.offsetWidth, h: a.offsetHeight };
    const old = mem[key] && mem[key].sig === sig ? mem[key] : null;
    const put = r => Object.assign(t.style, { opacity: 1, width: r.w + 'px', height: r.h + 'px', transform: `translate(${r.x}px,${r.y}px)` });
    if (!t.dataset.set) { t.style.transition = 'none'; put(old || now); void t.offsetWidth; t.style.transition = ''; t.dataset.set = 1; }
    put(now);
    mem[key] = now;
    const sel = el.dataset.claytabsPanel, p = sel && document.querySelector(sel);
    if (p && old && old.i !== now.i && !rm.matches)
      p.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'ease-out' });
  }
  function ClayTabs(el, tabs, onChange) {
    if (made.has(el)) return made.get(el);
    el.dataset.claytabs = el.dataset.claytabs || el.id || '';
    if (tabs) el.replaceChildren(...tabs.map((x, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.ctId = x.id; b.textContent = x.label;
      if (!i) b.className = 'active';
      return b;
    }));
    const api = { id: 'ct' + Math.random().toString(36).slice(2), select(id) {
      btns(el).forEach(b => b.classList.toggle('active', b.dataset.ctId === id));
      sync(el);
    } };
    made.set(el, api);
    el.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || b.parentElement !== el) return;
      if (tabs) api.select(b.dataset.ctId);
      if (onChange) onChange(b.dataset.ctId || b.textContent.trim());
    });
    ro.observe(el);
    sync(el);
    return api;
  }
  function scan() {
    raf = 0;
    document.querySelectorAll('[data-claytabs]').forEach(el => made.has(el) ? sync(el) : ClayTabs(el));
  }
  function queue() { if (!raf) raf = requestAnimationFrame(scan); }
  new MutationObserver(queue).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  window.ClayTabs = ClayTabs;
  scan();
})();
