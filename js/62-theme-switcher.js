/* Luma Theme Switcher: Clay (default) + iPhone 27 (Liquid Glass).
   To add a theme: load its css/theme-<id>.css last and add one entry to THEMES below. */
(function () {
  const KEY = 'kf.theme';
  const THEMES = [
    { id: 'clay', name: 'Clay', sub: 'Warm tactile studio', bg: '#E2DAD0', card: '#E7E0D6', accent: '#7EE8C4', ink: '#3A332C' },
    { id: 'iphone', name: 'iPhone 27', sub: 'Liquid Glass', bg: '#EAF0FA', card: '#FFFFFF', accent: '#0A84FF', ink: '#1C1C1E' },
    { id: 'liquid', name: 'Liquid Obsidian', sub: 'Aurora glass, dark', bg: '#05060A', card: '#1B2230', accent: '#34D399', ink: '#F2F6FF' }
  ];

  function valid(id) {
    return THEMES.some(t => t.id === id) ? id : 'clay';
  }

  function get() {
    const cur = document.documentElement.dataset.theme;
    if (cur) return valid(cur);
    try { return valid(localStorage.getItem(KEY)); } catch (e) { return 'clay'; }
  }

  function flashFade() {
    let v = document.getElementById('kfThemeVeil');
    if (!v) {
      v = document.createElement('div');
      v.id = 'kfThemeVeil';
      v.className = 'kf-theme-veil';
      document.body.appendChild(v);
    }
    v.classList.remove('run');
    void v.offsetWidth;
    v.classList.add('run');
  }

  function apply(id, animate) {
    const next = valid(id);
    const prev = get();
    if (animate && next !== prev) flashFade();
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem(KEY, next); } catch (e) {}
    document.querySelectorAll('.th-card[data-theme-id]').forEach(el => {
      const on = el.dataset.themeId === next;
      el.classList.toggle('active', on);
      el.classList.toggle('mint-ring', on);
      el.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    window._kfDirty = true;
    try {
      if (typeof syncHierarchyAndTransforms === 'function' && window.app && app.project) syncHierarchyAndTransforms();
    } catch (e) {}
  }

  function mount(container) {
    if (!container) return;
    const old = container.querySelector('.th-section');
    if (old) old.remove();
    const cur = get();
    const sec = document.createElement('div');
    sec.className = 'th-section';
    sec.innerHTML =
      '<div class="th-head">Theme</div>' +
      '<div class="th-grid">' +
      THEMES.map(t => {
        const on = t.id === cur;
        return (
          '<button type="button" class="k-card th-card' + (on ? ' active mint-ring' : '') + '" data-theme-id="' + t.id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
            '<span class="th-prev" style="background:' + t.bg + '">' +
              '<span class="th-prev-bar" style="background:' + t.card + '"><i style="background:' + t.accent + '"></i><b style="background:' + t.ink + '"></b></span>' +
              '<span class="th-prev-dots"><i style="background:' + t.card + '"></i><i style="background:' + t.accent + '"></i></span>' +
            '</span>' +
            '<span class="th-name">' + t.name + '</span>' +
            '<span class="th-sub">' + t.sub + '</span>' +
          '</button>'
        );
      }).join('') +
      '</div>';
    sec.addEventListener('click', e => {
      const card = e.target.closest('.th-card[data-theme-id]');
      if (!card) return;
      if (navigator.vibrate) try { navigator.vibrate(6); } catch (x) {}
      apply(card.dataset.themeId, true);
    });
    container.prepend(sec);
  }

  apply(get(), false);
  window.kfThemes = { list: THEMES, get, apply, mount };
})();
