/* 68. Luma Add Orb: reparents create-mode dock buttons into an arc fan (portrait) / right fan (landscape) */
(function () {
  'use strict';
  var ed = document.getElementById('editorScreen');
  var dock = document.getElementById('bottomDock');
  if (!ed || !dock) return;

  var isOpen = false;
  var syncing = false;

  function makeOrb() {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'luma-add-orb kf-press';
    btn.id = 'lumaAddOrb';
    btn.setAttribute('aria-label', 'Add layer');
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML =
      '<span class="luma-add-glow" aria-hidden="true">' +
        '<svg class="luma-add-tri" width="22" height="22" viewBox="0 0 24 24"><polygon points="8,5 20,12 8,19" fill="currentColor"/></svg>' +
      '</span>' +
      '<svg class="luma-add-plus" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      setOpen(!isOpen);
    });
    return btn;
  }

  function layoutFan() {
    var fan = dock.querySelector('.luma-add-fan');
    if (!fan) return;
    var items = Array.prototype.slice.call(fan.querySelectorAll('.dock-item.create-mode'));
    var n = items.length;
    if (!n) return;
    var ls = ed.classList.contains('ls-mode');
    var E = ed.getBoundingClientRect();

    if (!ls) {
      var R = Math.max(108, Math.min(148, Math.floor((E.width - 72) / 2)));
      items.forEach(function (btn, i) {
        var t = n > 1 ? i / (n - 1) : 0.5;
        var a = Math.PI - t * Math.PI;
        var fx = Math.round(Math.cos(a) * R);
        var fy = Math.round(-Math.sin(a) * R - 18);
        btn.style.setProperty('--i', i);
        btn.style.setProperty('--fx', fx + 'px');
        btn.style.setProperty('--fy', fy + 'px');
      });
    } else {
      var innerCount = Math.min(4, n);
      var outerCount = n - innerCount;
      var maxH = Math.max(220, E.height - 64);
      var r2 = Math.min(192, Math.floor(maxH * 0.86));
      var r1 = Math.max(104, r2 - 66);
      items.forEach(function (btn, i) {
        var deg, r;
        if (i < innerCount) {
          var ti = innerCount > 1 ? i / (innerCount - 1) : 0.5;
          deg = 4 + ti * 72;
          r = r1;
        } else {
          var to = outerCount > 1 ? (i - innerCount) / (outerCount - 1) : 0.5;
          deg = 2 + to * 76;
          r = r2;
        }
        var rad = deg * Math.PI / 180;
        var fx = Math.round(Math.cos(rad) * r);
        var fy = Math.round(Math.sin(rad) * r);
        btn.style.setProperty('--i', i);
        btn.style.setProperty('--fx', fx + 'px');
        btn.style.setProperty('--fy', fy + 'px');
      });
    }
  }

  function setOpen(next) {
    var orb = dock.querySelector('.luma-add-orb');
    var fan = dock.querySelector('.luma-add-fan');
    if (!orb || !fan) { isOpen = false; return; }
    next = !!next;
    if (next === isOpen) return;
    isOpen = next;
    if (isOpen) {
      layoutFan();
      if (typeof closeLayersMenu === 'function') closeLayersMenu();
      if (typeof close3DMenu === 'function') close3DMenu();
      if (typeof closeShapeBar === 'function') closeShapeBar();
    }
    dock.classList.toggle('luma-add-open', isOpen);
    orb.classList.toggle('open', isOpen);
    fan.classList.toggle('open', isOpen);
    orb.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    if (window.kfSound && typeof kfSound.play === 'function') {
      kfSound.play(isOpen ? 'open' : 'close');
    }
  }

  function mount() {
    if (syncing) return;
    syncing = true;
    try {
      var createBtns = Array.prototype.slice.call(dock.querySelectorAll('.dock-item.create-mode'));
      if (!createBtns.length) {
        isOpen = false;
        dock.classList.remove('luma-add-mode', 'luma-add-open');
        return;
      }
      dock.classList.add('luma-add-mode');
      var fan = dock.querySelector('.luma-add-fan');
      if (!fan) {
        fan = document.createElement('div');
        fan.className = 'luma-add-fan';
        fan.addEventListener('click', function (e) {
          var item = e.target && e.target.closest ? e.target.closest('.dock-item.create-mode') : null;
          if (!item) return;
          setTimeout(function () { setOpen(false); }, 0);
        });
        dock.appendChild(fan);
      }
      var orb = dock.querySelector('.luma-add-orb');
      if (!orb) {
        orb = makeOrb();
        dock.appendChild(orb);
      }
      // Reparent existing buttons into .luma-add-fan without recreating them
      createBtns.forEach(function (btn) {
        if (btn.parentNode !== fan) fan.appendChild(btn);
      });
      layoutFan();
      if (!isOpen) {
        dock.classList.remove('luma-add-open');
        orb.classList.remove('open');
        fan.classList.remove('open');
        orb.setAttribute('aria-expanded', 'false');
      }
    } finally {
      syncing = false;
    }
  }

  new MutationObserver(mount).observe(dock, { childList: true });
  new MutationObserver(function () { if (isOpen) layoutFan(); }).observe(ed, { attributes: true, attributeFilter: ['class'] });

  document.addEventListener('pointerdown', function (e) {
    if (!isOpen) return;
    var t = e.target;
    if (t && t.closest && (t.closest('.luma-add-orb') || t.closest('.luma-add-fan'))) return;
    setOpen(false);
  }, true);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && isOpen) setOpen(false);
  });

  window.addEventListener('resize', function () { if (isOpen) layoutFan(); });
  window.addEventListener('orientationchange', function () { if (isOpen) setTimeout(layoutFan, 60); });

  mount();
})();
