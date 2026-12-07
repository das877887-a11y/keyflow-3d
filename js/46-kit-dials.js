/* 46. KIT DIALS - every <input type="range"> is hidden and replaced by the Move-style ruler dial.
   The original input stays in the DOM as source of truth, so old code keeps working.
   Opt out: add data-kd-skip to the input. New features need NOTHING. */
(function () {
  const SKIP_IDS = { s3dScrub: 1, xpRange: 1 };
  const NICE = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000];

  function labelFor(inp) {
    const al = inp.getAttribute('aria-label') || inp.dataset.label;
    if (al) return al;
    for (let n = inp.previousElementSibling; n; n = n.previousElementSibling) {
      const t = (n.textContent || '').trim();
      if (t) return t;
    }
    return '';
  }

  function upgrade(inp) {
    if (inp.dataset.kd || inp.hasAttribute('data-kd-skip') || SKIP_IDS[inp.id]) return;
    if (typeof createSmoothDial !== 'function') return;
    const parent = inp.parentElement;
    if (!parent) return;
    inp.dataset.kd = '1';

    const min = parseFloat(inp.min), max = parseFloat(inp.max);
    const lo = Number.isFinite(min) ? min : 0, hi = Number.isFinite(max) ? max : 100;
    const stepRaw = parseFloat(inp.step);
    const step = stepRaw > 0 ? stepRaw : 1;
    const k = step < 1 ? Math.round(1 / step) : 1;
    const dec = Math.min(3, (String(step).split('.')[1] || '').length);
    const R = Math.max(1, (hi - lo) * k);
    const ppu = Math.max(0.6, Math.min(12, 560 / R));
    const ts = Math.max(1, Math.ceil((inp.closest('#studio3dScreen') ? 8 : 4) / ppu));
    const major = NICE.find(m => m >= ts && m % ts === 0 && m * ppu >= 45) || ts * 10;
    const mid = major % 2 === 0 && (major / 2) % ts === 0 ? major / 2 : 0;

    const label = labelFor(inp);
    const hideWhole = !parent.querySelector('button') && parent.querySelectorAll('input').length === 1;
    const anchor = hideWhole ? parent : inp;
    const row = document.createElement('div');
    row.className = 'mv-row kd-row' + (parent.classList.contains('dim') ? ' dim' : '');
    const dialEl = document.createElement('div');
    dialEl.className = 'mv-dial';
    row.appendChild(dialEl);
    anchor.classList.add('kd-hide');
    anchor.insertAdjacentElement('afterend', row);

    const proto = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    let dial = null;
    Object.defineProperty(inp, 'value', {
      configurable: true,
      get() { return proto.get.call(this); },
      set(v) { proto.set.call(this, v); if (dial) dial.render(); }
    });

    let pendingOut = null, setRaf = 0;
    const flushSet = () => {
      setRaf = 0;
      if (pendingOut === null) return;
      const out = pendingOut; pendingOut = null;
      if (inp.value === out) return;
      proto.set.call(inp, out);
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    };
    dial = createSmoothDial(dialEl, {
      clsPrefix: 'mv', label: label, ppu: ppu, step: ts, major: major, mid: mid,
      min: lo * k, max: hi * k, int: true, magnets: false,
      allowVerticalScroll: !!inp.closest('.s3d-body, .ps-tab-body, .tx-body, .tx-fl-body, .mv-body, .sl-body, .vc-body, .cm-body, .lt-body, .sc3d-body, .pr-body, .fx-body, .bl-body, .mk-body'),
      get: () => (parseFloat(inp.value) || 0) * k,
      set: v => {
        const out = String(+(v / k).toFixed(dec + 2));
        if (out === (pendingOut !== null ? pendingOut : inp.value)) return;
        pendingOut = out;
        if (!setRaf) setRaf = requestAnimationFrame(flushSet);
      },
      fmt: v => (v / k).toFixed(dec),
      tick: u => String(+(u / k).toFixed(dec)),
      onDown: () => inp.dispatchEvent(new Event('pointerdown', { bubbles: true })),
      onEnd: () => {
        if (setRaf) { cancelAnimationFrame(setRaf); flushSet(); }
        inp.dispatchEvent(new Event('change', { bubbles: true }));
        saveProjects();
      }
    });
    if (window.ResizeObserver) new ResizeObserver(() => dial.render()).observe(dialEl);
    dial.render();
  }

  function scan(root) {
    if (!root.querySelectorAll) return;
    if (root.matches && root.matches('input[type=range]')) upgrade(root);
    root.querySelectorAll('input[type=range]:not([data-kd])').forEach(upgrade);
  }

  const st = document.createElement('style');
  st.textContent = '.kd-hide{display:none!important}';
  document.head.appendChild(st);
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) scan(n); })))
    .observe(document.documentElement, { childList: true, subtree: true });
  scan(document.body);
})();
