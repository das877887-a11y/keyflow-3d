/* Luma landscape 3D panel: left clay panel while a 3D view (Custom/Top/Left) is on.
   Camera logic stays in js/17; this only drives app.freeOrbit through cvApply(). */
(function () {
  const ed = document.getElementById('editorScreen');
  const stage = document.getElementById('viewportStage');
  const tl = document.getElementById('timelineArea');
  const panel = document.getElementById('cvPanel');
  const chip = document.getElementById('viewChip');
  if (!ed || !stage || !tl || !panel || typeof setViewMode !== 'function' || !window.matchMedia) return;
  const mq = window.matchMedia('(orientation: landscape)');
  const VIEWS = [['camera', 'Camera'], ['custom', 'Custom'], ['top', 'Top'], ['left', 'Left']];
  const R = {
    h: { label: 'Rotate horizontal', min: 0, max: 360, step: 5, fmt: v => (Math.round(v) % 360) + '°',
      get: () => ((app.freeOrbit.yaw / DEG) % 360 + 360) % 360, set: v => { app.freeOrbit.yaw = (((v % 360) + 360) % 360) * DEG; } },
    v: { label: 'Rotate vertical', min: -89, max: 89, step: 5, fmt: v => Math.round(v) + '°',
      get: () => app.freeOrbit.pitch / DEG, set: v => { app.freeOrbit.pitch = clamp(v, -89, 89) * DEG; } },
    d: { label: 'Distance', min: 50, max: 400, step: 10, fmt: v => Math.round(v) + '%',
      get: () => app.freeOrbit.dist / 6.25 * 100, set: v => { app.freeOrbit.dist = clamp(v, 50, 400) / 100 * 6.25; } }
  };
  panel.insertAdjacentHTML('beforeend', '<div class="mv-main p3d-main"><div class="mv-tabs">' +
    VIEWS.map(v => '<button type="button" class="mv-tab" data-view="' + v[0] + '"' + (v[0] === 'camera' ? ' title="Active Camera"' : '') + '>' + v[1] + '</button>').join('') + '</div>' +
    '<div class="p3d-body mv-body">' + Object.keys(R).map(k => '<div class="mv-row"><div class="mv-dial" data-k="' + k + '"></div></div>').join('') +
    '<button type="button" class="k-btn p3d-reset" id="p3dReset">Reset</button></div></div>');
  const main = panel.querySelector('.p3d-main'), body = panel.querySelector('.p3d-body');
  const DIAL = { h: { wrap: true, fmt: v => String(Math.round(v) % 360), tick: u => (((u % 360) + 360) % 360) + '\u00b0' },
    v: { min: -89, max: 89, fmt: v => Math.round(v) + '\u00b0', tick: u => u + '\u00b0' },
    d: { min: 50, max: 400, fmt: v => Math.round(v) + '%', tick: u => u + '%' } };
  const dials = Object.keys(R).map(k => createSmoothDial(body.querySelector('.mv-dial[data-k="' + k + '"]'),
    Object.assign({ label: R[k].label, clsPrefix: 'mv', ppu: 3.6, major: 10, mid: 5, get: R[k].get, set: v => { R[k].set(v); apply(); }, onEnd: () => {} }, DIAL[k])));
  let drag = null, raf = 0;

  function fit() { /* throttled: setSize + camera.aspect + updateProjectionMatrix live in resizeViewport() */
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      try { resizeViewport(); renderer.render(scene, app.free3DMode ? orbitCamera : mainCamera); } catch (e) {}
    });
  }
  function sync() {
    panel.dataset.view = cvMode();
    main.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === cvMode()));
    body.querySelectorAll('.mv-row').forEach(r => r.classList.toggle('dim', cvMode() === 'top' || cvMode() === 'left'));
    dials.forEach(d => d.render());
    const o = app.freeOrbit, yd = ((o.yaw / DEG) % 360 + 360) % 360;
    const changed = Math.abs(yd - cvDefault.yaw / DEG) > 0.5 || Math.abs(o.pitch - cvDefault.pitch) > 0.01 || Math.abs(o.dist - cvDefault.dist) > 0.05;
    document.getElementById('p3dReset').classList.toggle('is-idle', !changed);
  }
  function layout() {
    if (chip) chip.classList.toggle('is-3d', !!app.free3DMode);
    const on = mq.matches && ed.classList.contains('ls-mode') && ed.classList.contains('active') && !!app.free3DMode &&
      !(typeof sc3dState !== 'undefined' && sc3dState.enteredSceneId);
    if (on === ed.classList.contains('ls-3d')) { if (on) sync(); return; }
    ed.classList.toggle('ls-3d', on);
    if (on) sync();
    else { /* leaving: --preview-h and the saved ratio were never touched, so dropping our vars restores the old sizes */
      ed.classList.remove('p3d-tl-open'); ed.style.removeProperty('--p3d-h'); ed.style.removeProperty('--p3d-tl');
    }
    fit();
  }
  const apply = () => { cvApply(); sync(); };

  main.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.view) { setViewMode(b.dataset.view); return; }
    if (b.id === 'p3dReset') cvResetBtn.click();
  });

  /* timeline: compact strip, tap = expand, chevron = collapse */
  const chev = document.createElement('button');
  chev.type = 'button'; chev.className = 'p3d-tl-chev'; chev.title = 'Expand / collapse timeline';
  chev.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg>';
  tl.appendChild(chev);
  const setOpen = o => { ed.classList.toggle('p3d-tl-open', o); fit(); };
  chev.addEventListener('click', e => { e.stopPropagation(); setOpen(!ed.classList.contains('p3d-tl-open')); });
  tl.addEventListener('click', e => {
    if (ed.classList.contains('ls-3d') && !ed.classList.contains('p3d-tl-open')) { e.stopPropagation(); e.preventDefault(); setOpen(true); }
  }, true);

  /* hooks: js/17 funnels every mode change through updateViewChip / cvRefresh */
  const _chip = window.updateViewChip, _ref = window.cvRefresh;
  window.updateViewChip = function () { const r = _chip.apply(this, arguments); layout(); return r; };
  window.cvRefresh = function () { const r = _ref.apply(this, arguments); sync(); return r; };
  new MutationObserver(layout).observe(ed, { attributes: true, attributeFilter: ['class'] });
  if (mq.addEventListener) mq.addEventListener('change', layout); else mq.addListener(layout);
  window.addEventListener('resize', () => { if (panel.classList.contains('open') || ed.classList.contains('ls-3d')) { sync(); fit(); } });
  if (window.ResizeObserver) new ResizeObserver(fit).observe(stage); /* keeps the canvas matched during the 220ms transition */
  layout();
})();
