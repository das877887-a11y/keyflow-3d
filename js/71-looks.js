/* 71. Luma Looks: 6 one-tap color looks with live frame preview thumbnails -> new Grade (adjustment) layer */
(function () {
  'use strict';

  var LOOKS = [
    {
      id: 'warm-clay',
      name: 'Warm Clay',
      sub: 'Soft terracotta warmth',
      params: { brightness: 1.04, contrast: 1.08, saturation: 0.92, fxVignette: 0.24, fxRgbSplit: 0, color: '#f3d5b5' },
      tint: 'rgba(243, 213, 181, 0.16)'
    },
    {
      id: 'night-neon',
      name: 'Night Neon',
      sub: 'Deep shadows, mint glow',
      params: { brightness: 0.92, contrast: 1.28, saturation: 1.38, fxVignette: 0.42, fxRgbSplit: 0.18, color: '#7ee8c4' },
      tint: 'rgba(126, 232, 196, 0.18)'
    },
    {
      id: 'film-fade',
      name: 'Film Fade',
      sub: 'Matte lift, soft grain mood',
      params: { brightness: 1.08, contrast: 0.84, saturation: 0.78, fxVignette: 0.30, fxRgbSplit: 0, color: '#e9dec8' },
      tint: 'rgba(233, 222, 200, 0.20)'
    },
    {
      id: 'pastel-pop',
      name: 'Pastel Pop',
      sub: 'Airy, bright & crisp',
      params: { brightness: 1.14, contrast: 0.96, saturation: 1.24, fxVignette: 0.08, fxRgbSplit: 0, color: '#ffd6e7' },
      tint: 'rgba(255, 214, 231, 0.16)'
    },
    {
      id: 'mono-ink',
      name: 'Mono Ink',
      sub: 'High-contrast B&W',
      params: { brightness: 0.98, contrast: 1.34, saturation: 0.0, fxVignette: 0.38, fxRgbSplit: 0, color: '#e5e7eb' },
      tint: 'rgba(229, 231, 235, 0.06)'
    },
    {
      id: 'golden-hour',
      name: 'Golden Hour',
      sub: 'Late-sun amber & contrast',
      params: { brightness: 1.06, contrast: 1.16, saturation: 1.28, fxVignette: 0.26, fxRgbSplit: 0, color: '#f5b963' },
      tint: 'rgba(245, 185, 99, 0.20)'
    }
  ];

  var popEl = null;
  var isOpen = false;

  function captureFrameUrl() {
    try {
      var src = (typeof renderer !== 'undefined' && renderer && renderer.domElement)
        ? renderer.domElement
        : document.querySelector('#editorScreen canvas');
      if (!src || !src.width || !src.height) return '';
      if (typeof renderer !== 'undefined' && typeof scene !== 'undefined' && typeof mainCamera !== 'undefined') {
        try { renderer.render(scene, mainCamera); } catch (e) {}
      }
      var c = document.createElement('canvas');
      c.width = 192;
      c.height = 108;
      var ctx = c.getContext('2d');
      var sw = src.width, sh = src.height;
      var sc = Math.max(c.width / sw, c.height / sh);
      var dw = sw * sc, dh = sh * sc;
      ctx.fillStyle = '#1D1E1C';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(src, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
      return c.toDataURL('image/jpeg', 0.72);
    } catch (e) {
      return '';
    }
  }

  function applyLook(look) {
    if (!app || !app.project) return;
    if (typeof pushHistory === 'function') pushHistory();
    var p = app.project;
    var dur = p.duration || 5;
    var id = 'adj-' + (p.nextLayerId ? p.nextLayerId++ : Date.now());
    var base = {
      id: id,
      type: 'adjustment',
      name: 'Grade · ' + look.name,
      start: 0,
      end: dur,
      brightness: look.params.brightness,
      contrast: look.params.contrast,
      saturation: look.params.saturation,
      fxVignette: look.params.fxVignette,
      fxRgbSplit: look.params.fxRgbSplit,
      color: look.params.color
    };
    var layer = typeof defaultLayerProps === 'function' ? defaultLayerProps(base) : base;
    if (typeof addLayerToProject === 'function') {
      addLayerToProject(layer);
    } else {
      p.layers.push(layer);
      if (typeof syncHierarchyAndTransforms === 'function') syncHierarchyAndTransforms();
      if (typeof evaluateAll === 'function') evaluateAll();
      if (typeof renderEditor === 'function') renderEditor();
      if (typeof saveProjects === 'function') saveProjects();
    }
    if (window.kfSound && typeof kfSound.play === 'function') kfSound.play('success');
    if (typeof showToast === 'function') showToast('Applied ' + look.name + ' look');
    closeFlyout();
  }

  function ensureFlyout() {
    if (popEl) return popEl;
    popEl = document.createElement('div');
    popEl.className = 'luma-looks-pop';
    popEl.id = 'lumaLooksPop';
    popEl.setAttribute('role', 'dialog');
    popEl.setAttribute('aria-label', 'Looks');
    document.body.appendChild(popEl);
    return popEl;
  }

  function positionFlyout() {
    var btn = document.getElementById('looksBtn');
    if (!popEl || !btn) return;
    var r = btn.getBoundingClientRect();
    var pw = Math.min(324, window.innerWidth - 20);
    popEl.style.width = pw + 'px';
    var left = Math.max(10, Math.min(window.innerWidth - pw - 10, r.right - pw));
    var top = Math.min(window.innerHeight - 160, r.bottom + 8);
    popEl.style.left = Math.round(left) + 'px';
    popEl.style.top = Math.round(top) + 'px';
  }

  function renderFlyout() {
    var el = ensureFlyout();
    var frameUrl = captureFrameUrl();
    var cards = LOOKS.map(function (lk, i) {
      var p = lk.params;
      var filt = 'brightness(' + p.brightness + ') contrast(' + p.contrast + ') saturate(' + p.saturation + ')';
      var vig = p.fxVignette > 0
        ? 'radial-gradient(circle,transparent 46%,rgba(0,0,0,' + (p.fxVignette * 0.85).toFixed(2) + ') 100%)'
        : 'none';
      var media = frameUrl
        ? '<img class="llk-img" src="' + frameUrl + '" alt="" style="filter:' + filt + '">'
        : '<div class="llk-img llk-fallback" style="background:linear-gradient(135deg,#2b2b29,' + p.color + ');filter:' + filt + '"></div>';
      return (
        '<button type="button" class="llk-card kf-press" data-look-idx="' + i + '">' +
          '<div class="llk-thumb">' +
            media +
            '<span class="llk-tint" style="background:' + lk.tint + ';background-image:' + vig + '"></span>' +
          '</div>' +
          '<div class="llk-info">' +
            '<strong>' + lk.name + '</strong>' +
            '<small>' + lk.sub + '</small>' +
          '</div>' +
        '</button>'
      );
    }).join('');

    el.innerHTML =
      '<div class="llk-head">' +
        '<strong>Looks</strong>' +
        '<span>Adds a Grade layer</span>' +
      '</div>' +
      '<div class="llk-grid">' + cards + '</div>';

    el.querySelectorAll('.llk-card').forEach(function (card) {
      card.onclick = function () {
        var idx = Number(card.dataset.lookIdx);
        if (LOOKS[idx]) applyLook(LOOKS[idx]);
      };
    });
  }

  function openFlyout() {
    var el = ensureFlyout();
    if (window.kfSnapshots && typeof kfSnapshots.close === 'function') kfSnapshots.close();
    isOpen = true;
    positionFlyout();
    renderFlyout();
    el.classList.add('open');
    var btn = document.getElementById('looksBtn');
    if (btn) btn.classList.add('active');
    if (window.kfSound && typeof kfSound.play === 'function') kfSound.play('open');
  }

  function closeFlyout() {
    if (!isOpen) return;
    isOpen = false;
    if (popEl) popEl.classList.remove('open');
    var btn = document.getElementById('looksBtn');
    if (btn) btn.classList.remove('active');
    if (window.kfSound && typeof kfSound.play === 'function') kfSound.play('close');
  }

  function wireButton() {
    var btn = document.getElementById('looksBtn');
    if (!btn || btn._llkWired) return;
    btn._llkWired = true;
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (isOpen) closeFlyout();
      else openFlyout();
    });
  }

  document.addEventListener('pointerdown', function (e) {
    if (!isOpen) return;
    var t = e.target;
    if (t && t.closest && (t.closest('#lumaLooksPop') || t.closest('#looksBtn'))) return;
    closeFlyout();
  }, true);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && isOpen) closeFlyout();
  });

  window.addEventListener('resize', function () { if (isOpen) positionFlyout(); });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', wireButton);
  } else {
    wireButton();
  }

  window.kfLooks = {
    list: LOOKS,
    apply: function (id) {
      var found = LOOKS.find(function (x) { return x.id === id; });
      if (found) applyLook(found);
    },
    open: openFlyout,
    close: closeFlyout
  };
})();
