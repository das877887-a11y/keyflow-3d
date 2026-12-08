/* ClayTabs(el, tabs, onChange). tabs = [{id,label}], or null to adopt existing buttons */
(function () {
  const mem = {}, made = new WeakMap(), rm = matchMedia('(prefers-reduced-motion: reduce)');
  const ro = new ResizeObserver(() => queue());
  let raf = 0;
  const ITEMS = '.tx-tab,.mv-tab,.mk-tab,.vc-tab,.sc3d-tab,.ge-tab,.s3d-mode,.s3d-sub,.dock-item,.mk-seg-btn,.mk-mode-btn,.vc-mode-btn,.vc-pt-btn,.tx-align-btn,.tx-case-btn,.tx-w-btn,.tx-fp-pill,.tx-fl-unit,.mv-axis-btn,.mv-preset-btn,.cm-pre-btn,.chip-opt,.s3d-chip,.seg-btn,.am-pill,.wb-chip,.ps-el-tab,.ps-tab-btn,.ps-tool-btn,.g-chip,.xp-chip,.cap-tabs>.k-btn';
  const btns = el => [...el.children].filter(c => c.matches(ITEMS) || c.tagName === 'BUTTON');
  const on = b => b.matches('.active,.is-active,.selected,.on');
  function sync(el) {
    const api = made.get(el);
    let t = el.querySelector(':scope>.ct-thumb');
    if (!t) { t = document.createElement('span'); t.className = 'ct-thumb'; t.setAttribute('aria-hidden', 'true'); el.append(t); }
    const list = btns(el), hits = list.filter(on), a = hits.length === 1 ? hits[0] : null;
    list.forEach(b => b.dataset.ctItem = 1);
    if (el.classList.contains('ct-live') !== !!a) el.classList.toggle('ct-live');
    const cs = getComputedStyle(el);
    el.dataset.ctMode = !cs.display.includes('flex') ? 'grid' : cs.flexDirection.startsWith('column') ? 'col' : 'row';
    list.forEach(b => b.setAttribute('aria-pressed', on(b)));
    const sig = list.map(b => b.textContent.trim()).join('|');
    const key = el.dataset.claytabs || el.className.replace(/ ?ct-live/, '') + sig;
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
      const b = e.target.closest('button,[data-ct-item]');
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
    document.querySelectorAll(ITEMS).forEach(i => {
      const g = i.parentElement;
      if (!made.has(g) && on(i) && btns(g).length > 1) ClayTabs(g);
    });
    document.querySelectorAll('[data-claytabs]').forEach(el => made.has(el) ? sync(el) : ClayTabs(el));
  }
  function queue() { if (!raf) raf = requestAnimationFrame(scan); }
  new MutationObserver(queue).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  ['resize', 'orientationchange'].forEach(n => addEventListener(n, () => { queue(); setTimeout(queue, 350); }));
  ['transitionend', 'animationend'].forEach(n => document.addEventListener(n, e => { if (!e.target.classList.contains('ct-thumb')) queue(); }, true));
  document.fonts.ready.then(queue);
  window.ClayTabs = ClayTabs;
  scan();
})();
