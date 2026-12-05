/* 49. CLAY COLOR WHEEL - reusable picker replacing every native <input type="color">.
   API: window.kfColorPicker.open({ value, title, input, onInput, onChange, onCancel })
   Opt out on an input with data-kcp-skip. */
(function () {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function parseHex(str) {
    if (!str) return null;
    let s = String(str).trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{3}$/.test(s)) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    if (!/^[0-9a-fA-F]{6}$/.test(s)) return null;
    return '#' + s.toLowerCase();
  }

  function hexToRgb(hex) {
    const h = parseHex(hex) || '#000000';
    return {
      r: parseInt(h.slice(1, 3), 16),
      g: parseInt(h.slice(3, 5), 16),
      b: parseInt(h.slice(5, 7), 16)
    };
  }

  function rgbToHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0;
    if (d !== 0) {
      if (max === r) h = 60 * (((g - b) / d) % 6);
      else if (max === g) h = 60 * ((b - r) / d + 2);
      else h = 60 * ((r - g) / d + 4);
    }
    if (h < 0) h += 360;
    return { h, s: max === 0 ? 0 : d / max, v: max };
  }

  function hsvToRgb(h, s, v) {
    h = ((h % 360) + 360) % 360;
    const c = v * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = v - c;
    let r1 = 0, g1 = 0, b1 = 0;
    if (h < 60) { r1 = c; g1 = x; }
    else if (h < 120) { r1 = x; g1 = c; }
    else if (h < 180) { g1 = c; b1 = x; }
    else if (h < 240) { g1 = x; b1 = c; }
    else if (h < 300) { r1 = x; b1 = c; }
    else { r1 = c; b1 = x; }
    return {
      r: Math.round((r1 + m) * 255),
      g: Math.round((g1 + m) * 255),
      b: Math.round((b1 + m) * 255)
    };
  }

  function hsvToHex(h, s, v) {
    const { r, g, b } = hsvToRgb(h, s, v);
    const p = n => n.toString(16).padStart(2, '0');
    return '#' + p(r) + p(g) + p(b);
  }

  let ui = null;
  let st = null;

  function drawWheel(canvas) {
    const cssSize = 212;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const px = Math.round(cssSize * dpr);
    canvas.width = px;
    canvas.height = px;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(px, px);
    const data = img.data;
    const R = px * 0.5;
    for (let y = 0; y < px; y++) {
      const dy = y - R + 0.5;
      for (let x = 0; x < px; x++) {
        const dx = x - R + 0.5;
        const dist = Math.hypot(dx, dy);
        if (dist > R + 0.5) continue;
        const h = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
        const s = Math.min(1, dist / R);
        const { r, g, b } = hsvToRgb(h, s, 1);
        const a = Math.round(clamp(R + 0.5 - dist, 0, 1) * 255);
        const i = (y * px + x) * 4;
        data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = a;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  function ensureUI() {
    if (ui) return ui;
    const back = document.createElement('div');
    back.className = 'kcp-backdrop';
    back.innerHTML = `
      <div class="kcp-card k-card" role="dialog" aria-modal="true" aria-label="Select Color">
        <div class="kcp-head">
          <span class="kcp-title">Select Color</span>
          <div class="kcp-swatches">
            <span class="kcp-prev-old" title="Original color"></span>
            <span class="kcp-prev-new" title="New color"></span>
          </div>
        </div>
        <div class="kcp-wheel-stage">
          <div class="kcp-wheel-wrap">
            <canvas class="kcp-wheel-cv"></canvas>
            <div class="kcp-wheel-thumb"></div>
          </div>
        </div>
        <div class="kcp-val-block">
          <div class="kcp-val-head">
            <span class="k-label">Brightness</span>
            <span class="kcp-val-pct">100%</span>
          </div>
          <div class="kcp-val-bar k-well">
            <div class="kcp-val-fill"></div>
            <div class="kcp-val-thumb"></div>
          </div>
        </div>
        <div class="kcp-hex-row">
          <span class="kcp-preview k-well"></span>
          <input type="text" class="kcp-hex k-well" maxlength="7" spellcheck="false" autocomplete="off" autocapitalize="characters" aria-label="Hex color">
        </div>
        <div class="kcp-actions">
          <button type="button" class="k-btn kcp-cancel">Cancel</button>
          <button type="button" class="k-btn primary kcp-set">Set</button>
        </div>
      </div>
    `;
    document.body.appendChild(back);

    const card = back.querySelector('.kcp-card');
    const titleEl = back.querySelector('.kcp-title');
    const oldSw = back.querySelector('.kcp-prev-old');
    const newSw = back.querySelector('.kcp-prev-new');
    const wheelWrap = back.querySelector('.kcp-wheel-wrap');
    const wheelCv = back.querySelector('.kcp-wheel-cv');
    const wheelThumb = back.querySelector('.kcp-wheel-thumb');
    const valPct = back.querySelector('.kcp-val-pct');
    const valBar = back.querySelector('.kcp-val-bar');
    const valFill = back.querySelector('.kcp-val-fill');
    const valThumb = back.querySelector('.kcp-val-thumb');
    const previewEl = back.querySelector('.kcp-preview');
    const hexInp = back.querySelector('.kcp-hex');
    const cancelBtn = back.querySelector('.kcp-cancel');
    const setBtn = back.querySelector('.kcp-set');

    drawWheel(wheelCv);

    // Block background scroll while modal is open
    back.addEventListener('touchmove', e => {
      if (e.target !== hexInp) e.preventDefault();
    }, { passive: false });

    back.addEventListener('pointerdown', e => {
      if (e.target === back) close(false);
    });

    function pickWheel(clientX, clientY) {
      if (!st) return;
      const r = wheelWrap.getBoundingClientRect();
      const rad = r.width * 0.5;
      if (rad <= 0) return;
      const dx = clientX - (r.left + rad);
      const dy = clientY - (r.top + rad);
      const dist = Math.hypot(dx, dy);
      const s = clamp(dist / rad, 0, 1);
      const h = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
      st.h = h;
      st.s = s;
      // Lift pure black when user picks a color on the wheel so feedback is immediate
      if (st.v === 0 && s > 0.02) st.v = 1;
      syncUI(true);
    }

    let wheelPid = null;
    wheelWrap.addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      wheelPid = e.pointerId;
      try { wheelWrap.setPointerCapture(e.pointerId); } catch {}
      pickWheel(e.clientX, e.clientY);
    });
    wheelWrap.addEventListener('pointermove', e => {
      if (wheelPid !== e.pointerId) return;
      e.preventDefault();
      pickWheel(e.clientX, e.clientY);
    });
    const endWheel = e => { if (wheelPid === e.pointerId) wheelPid = null; };
    wheelWrap.addEventListener('pointerup', endWheel);
    wheelWrap.addEventListener('pointercancel', endWheel);

    function pickVal(clientX) {
      if (!st) return;
      const r = valBar.getBoundingClientRect();
      if (r.width <= 0) return;
      st.v = clamp((clientX - r.left) / r.width, 0, 1);
      syncUI(true);
    }

    let valPid = null;
    valBar.addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      valPid = e.pointerId;
      try { valBar.setPointerCapture(e.pointerId); } catch {}
      pickVal(e.clientX);
    });
    valBar.addEventListener('pointermove', e => {
      if (valPid !== e.pointerId) return;
      e.preventDefault();
      pickVal(e.clientX);
    });
    const endVal = e => { if (valPid === e.pointerId) valPid = null; };
    valBar.addEventListener('pointerup', endVal);
    valBar.addEventListener('pointercancel', endVal);

    hexInp.addEventListener('input', () => {
      if (!st) return;
      const raw = hexInp.value.trim().replace(/^#/, '');
      if (raw.length === 6) {
        const parsed = parseHex(raw);
        if (parsed) {
          const { r, g, b } = hexToRgb(parsed);
          const hsv = rgbToHsv(r, g, b);
          st.h = hsv.h; st.s = hsv.s; st.v = hsv.v;
          syncUI(true, true);
        }
      }
    });
    hexInp.addEventListener('blur', () => {
      if (!st) return;
      const parsed = parseHex(hexInp.value);
      if (parsed) {
        const { r, g, b } = hexToRgb(parsed);
        const hsv = rgbToHsv(r, g, b);
        st.h = hsv.h; st.s = hsv.s; st.v = hsv.v;
        syncUI(true, false);
      } else {
        hexInp.value = hsvToHex(st.h, st.s, st.v).toUpperCase();
      }
    });
    hexInp.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); hexInp.blur(); }
    });

    oldSw.addEventListener('click', () => {
      if (!st) return;
      const { r, g, b } = hexToRgb(st.orig);
      const hsv = rgbToHsv(r, g, b);
      st.h = hsv.h; st.s = hsv.s; st.v = hsv.v;
      syncUI(true);
    });

    cancelBtn.addEventListener('click', () => close(false));
    setBtn.addEventListener('click', () => close(true));

    document.addEventListener('keydown', e => {
      if (!st) return;
      if (e.key === 'Escape') { e.preventDefault(); close(false); }
    });

    ui = { back, card, titleEl, oldSw, newSw, wheelWrap, wheelThumb, valPct, valBar, valFill, valThumb, previewEl, hexInp };
    return ui;
  }

  function resolveInput(inp, id) {
    if (inp && inp.isConnected) return inp;
    return id ? document.getElementById(id) : inp;
  }

  function emitLive(hex) {
    if (!st || hex === st.lastEmitted) return;
    st.lastEmitted = hex;
    const inp = resolveInput(st.input, st.inputId);
    if (inp) {
      inp.value = hex;
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (typeof st.onInput === 'function') st.onInput(hex);
  }

  function syncUI(emit, keepHexText) {
    if (!st || !ui) return;
    const hex = hsvToHex(st.h, st.s, st.v);
    const fullHue = hsvToHex(st.h, st.s, 1);

    const rad = st.h * Math.PI / 180;
    const xp = 50 + Math.cos(rad) * st.s * 50;
    const yp = 50 + Math.sin(rad) * st.s * 50;
    ui.wheelThumb.style.left = xp + '%';
    ui.wheelThumb.style.top = yp + '%';
    ui.wheelThumb.style.background = hex;

    ui.valFill.style.background = `linear-gradient(to right, #000000, ${fullHue})`;
    ui.valThumb.style.left = (st.v * 100) + '%';
    ui.valThumb.style.background = hex;
    ui.valPct.textContent = Math.round(st.v * 100) + '%';

    ui.newSw.style.background = hex;
    ui.previewEl.style.background = hex;
    if (!keepHexText) ui.hexInp.value = hex.toUpperCase();

    if (emit) emitLive(hex);
  }

  function open(opts) {
    const u = ensureUI();
    const o = opts || {};
    const inp = o.input || null;
    const orig = parseHex(o.value || (inp && inp.value)) || '#000000';
    const { r, g, b } = hexToRgb(orig);
    const hsv = rgbToHsv(r, g, b);

    st = {
      orig,
      h: hsv.h, s: hsv.s, v: hsv.v,
      input: inp,
      inputId: inp && inp.id ? inp.id : null,
      onInput: o.onInput || null,
      onChange: o.onChange || null,
      onCancel: o.onCancel || null,
      lastEmitted: orig
    };

    u.titleEl.textContent = o.title || 'Select Color';
    u.oldSw.style.background = orig;
    syncUI(false);
    u.back.classList.add('open');
  }

  function close(commit) {
    if (!st || !ui) return;
    const cur = st;
    st = null;
    ui.back.classList.remove('open');
    const inp = resolveInput(cur.input, cur.inputId);

    if (commit) {
      const hex = hsvToHex(cur.h, cur.s, cur.v);
      if (inp) {
        inp.value = hex;
        if (hex !== cur.lastEmitted) inp.dispatchEvent(new Event('input', { bubbles: true }));
        inp.dispatchEvent(new Event('change', { bubbles: true }));
      }
      if (typeof cur.onChange === 'function') cur.onChange(hex);
    } else {
      if (cur.lastEmitted !== cur.orig) {
        if (inp) {
          inp.value = cur.orig;
          inp.dispatchEvent(new Event('input', { bubbles: true }));
          inp.dispatchEvent(new Event('change', { bubbles: true }));
        }
        if (typeof cur.onInput === 'function') cur.onInput(cur.orig);
      }
      if (typeof cur.onCancel === 'function') cur.onCancel(cur.orig);
    }
  }

  function inferTitle(inp) {
    const row = inp.closest('.ps-row, .color-box, .s3d-rowbox, .lt-row');
    const lbl = row && row.querySelector('.ps-label, span');
    const txt = lbl && lbl.textContent ? lbl.textContent.trim() : '';
    return txt ? txt + ' Color' : 'Select Color';
  }

  document.addEventListener('click', e => {
    const t = e.target;
    if (t && t.tagName === 'INPUT' && t.type === 'color' && !t.hasAttribute('data-kcp-skip')) {
      e.preventDefault();
      e.stopPropagation();
      open({ input: t, value: t.value, title: inferTitle(t) });
    }
  }, true);

  document.addEventListener('keydown', e => {
    const t = e.target;
    if ((e.key === ' ' || e.key === 'Enter') && t && t.tagName === 'INPUT' && t.type === 'color' && !t.hasAttribute('data-kcp-skip')) {
      e.preventDefault();
      open({ input: t, value: t.value, title: inferTitle(t) });
    }
  }, true);

  window.kfColorPicker = { open, close };
})();
