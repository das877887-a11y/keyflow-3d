(() => {
  const EXTRA_FONTS = [
    { id: 'Bebas Neue, Impact, sans-serif', label: 'Bebas' },
    { id: 'Anton, Impact, sans-serif', label: 'Anton' },
    { id: 'Barlow Condensed, Anton, sans-serif', label: 'Barlow' },
    { id: 'Montserrat, Plus Jakarta Sans, sans-serif', label: 'Mont' },
    { id: 'Oswald, sans-serif', label: 'Oswald' }
  ];

  const LUT_FILTERS = [
    { id: 'cinema', label: 'Cinema', css: '' },
    { id: 'tealor', label: 'Teal/Org', css: '' },
    { id: 'cyber',  label: 'Cyber', css: '' },
    { id: 'golden', label: 'Golden', css: '' },
    { id: 'matte',  label: 'Matte', css: '' }
  ];

  const LUT_PARAMS = {
    cinema: { contrast: 1.22, saturate: 0.92, tint: [0.95, 1.0, 1.08], lift: [4, 8, 14] },
    tealor: { contrast: 1.2, saturate: 1.25, tint: [1.08, 0.98, 0.92], split: true },
    cyber:  { contrast: 1.26, saturate: 1.45, tint: [1.06, 0.9, 1.16] },
    golden: { contrast: 1.12, saturate: 1.28, tint: [1.1, 1.03, 0.86] },
    matte:  { contrast: 0.86, saturate: 0.88, lift: [14, 14, 18] }
  };

  const SHAPES = [
    { id: 'rect', label: 'Rect' },
    { id: 'circle', label: 'Circle' },
    { id: 'pill', label: 'Pill' },
    { id: 'star', label: 'Star' },
    { id: 'tri', label: 'Triangle' },
    { id: 'arrow', label: 'Arrow' }
  ];

  const STICKERS = [
    { id: 'FIRE', bg: '#ef4444', fg: '#ffffff' },
    { id: 'NEW',  bg: '#8FE3C6', fg: '#042016' },
    { id: '100%', bg: '#facc15', fg: '#111111' },
    { id: 'PRO',  bg: '#38bdf8', fg: '#04121f' },
    { id: 'VS',   bg: '#a855f7', fg: '#ffffff' },
    { id: 'LIVE', bg: '#dc2626', fg: '#ffffff' },
    { id: 'HOT',  bg: '#fb923c', fg: '#1c0a00' },
    { id: 'TOP',  bg: '#22c55e', fg: '#04140a' }
  ];

  function applyExtendedPixels(d, w, h, a, fp) {
    const str = Math.max(0, Math.min(1, (a.strength ?? 100) / 100));
    const temp = (a.temp || 0) * 0.65;
    const hi = (a.highlights || 0) * 0.9;
    const sh = (a.shadows || 0) * 0.9;
    const vig = Math.max(0, Math.min(1, (a.vignette || 0) / 100));
    const grain = (a.grain || 0) * 0.9;
    const lift = fp && fp.lift;
    const split = fp && fp.split;

    if (temp || hi || sh || vig || grain || lift || split) {
      const cx = w * 0.5, cy = h * 0.5, maxD = Math.hypot(cx, cy) || 1;
      for (let y = 0; y < h; y++) {
        const dy = y - cy;
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          let r = d[i], g = d[i + 1], b = d[i + 2];
          if (temp) { r += temp; b -= temp; }
          if (hi || sh) {
            const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
            if (hi && lum > 0.5) { const f = (lum - 0.5) * 2 * hi; r += f; g += f; b += f; }
            if (sh && lum < 0.5) { const f = (0.5 - lum) * 2 * sh; r += f; g += f; b += f; }
          }
          if (split && str > 0) {
            const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
            if (lum < 0.45) { b += 24 * str; g += 8 * str; r -= 10 * str; }
            else { r += 20 * str; g += 6 * str; b -= 12 * str; }
          }
          if (lift && str > 0) {
            r += lift[0] * str; g += lift[1] * str; b += lift[2] * str;
          }
          if (vig > 0) {
            const dist = Math.hypot(x - cx, dy) / maxD;
            const v = Math.max(0, 1 - Math.pow(dist, 2.2) * vig * 1.15);
            r *= v; g *= v; b *= v;
          }
          if (grain > 0) {
            const n = (((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1) - 0.5) * grain;
            r += n; g += n; b += n;
          }
          d[i] = r; d[i + 1] = g; d[i + 2] = b;
        }
      }
    }

    if ((a.sharpen || 0) > 0) {
      const amt = (a.sharpen / 100) * 1.4;
      const src = new Uint8ClampedArray(d);
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const i = (y * w + x) * 4;
          for (let c = 0; c < 3; c++) {
            const center = src[i + c] * 5
              - src[i - 4 + c] - src[i + 4 + c]
              - src[i - w * 4 + c] - src[i + w * 4 + c];
            d[i + c] = src[i + c] + (center - src[i + c]) * amt;
          }
        }
      }
    }
  }

  function paintCutoutStroke(maskCanvas, x0, y0, x1, y1, size, feather, mode) {
    const ctx = maskCanvas.getContext('2d');
    ctx.save();
    ctx.globalCompositeOperation = mode === 'erase' ? 'destination-out' : 'source-over';
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / Math.max(2, size * 0.25)));
    const r = Math.max(4, size);
    const inner = Math.max(0, r * (1 - Math.min(0.95, feather / 100)));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const px = x0 + (x1 - x0) * t;
      const py = y0 + (y1 - y0) * t;
      const g = ctx.createRadialGradient(px, py, inner, px, py, r);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function getCropRect(imW, imH, crop) {
    if (!crop || !crop.ratio || crop.ratio === 'free') return { sx: 0, sy: 0, sw: imW, sh: imH };
    const map = { '16:9': 16 / 9, '1:1': 1, '4:5': 4 / 5, '9:16': 9 / 16 };
    const tr = map[crop.ratio] || (imW / imH);
    let sw = imW, sh = imH;
    if (imW / imH > tr) { sw = imH * tr; } else { sh = imW / tr; }
    const z = Math.max(1, crop.zoom || 1);
    sw /= z; sh /= z;
    const sx = Math.max(0, Math.min(imW - sw, (imW - sw) / 2 + (crop.ox || 0) * (imW - sw) * 0.5));
    const sy = Math.max(0, Math.min(imH - sh, (imH - sh) / 2 + (crop.oy || 0) * (imH - sh) * 0.5));
    return { sx, sy, sw, sh };
  }

  function drawPhotoWithFX(ctx, src, bw, bh, l) {
    const sw0 = src.width || src.naturalWidth, sh0 = src.height || src.naturalHeight;
    let cr = getCropRect(sw0, sh0, l.crop);
    if (l.frameW && l.frameH && (!l.crop || !l.crop.ratio || l.crop.ratio === 'free')) {
      const tr = l.frameW / l.frameH;
      let cw = sw0, ch = sh0;
      if (sw0 / sh0 > tr) cw = sh0 * tr; else ch = sw0 / tr;
      const z = Math.max(1, (l.crop && l.crop.zoom) || 1);
      cw /= z; ch /= z;
      cr = { sx: (sw0 - cw) / 2, sy: (sh0 - ch) / 2, sw: cw, sh: ch };
    }
    const fx = l.fx || {};
    ctx.save();
    // Subject outline via 8-dir alpha stamp
    if (fx.outline && (fx.outlineW || 0) > 0) {
      const ow = fx.outlineW;
      const off = document.createElement('canvas');
      off.width = Math.max(1, Math.round(bw));
      off.height = Math.max(1, Math.round(bh));
      const octx = off.getContext('2d');
      octx.drawImage(src, cr.sx, cr.sy, cr.sw, cr.sh, 0, 0, off.width, off.height);
      octx.globalCompositeOperation = 'source-in';
      octx.fillStyle = fx.outlineColor || '#ffffff';
      octx.fillRect(0, 0, off.width, off.height);
      for (let a = 0; a < 8; a++) {
        const ang = (a / 8) * Math.PI * 2;
        ctx.drawImage(off, -bw / 2 + Math.cos(ang) * ow, -bh / 2 + Math.sin(ang) * ow, bw, bh);
      }
    }
    if (fx.glow && (fx.glowBlur || 0) > 0) {
      ctx.shadowColor = fx.glowColor || '#8FE3C6';
      ctx.shadowBlur = fx.glowBlur;
      ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
    } else if (fx.shadow && (fx.shadowBlur || 0) > 0) {
      ctx.shadowColor = 'rgba(0,0,0,0.75)';
      ctx.shadowBlur = fx.shadowBlur;
      ctx.shadowOffsetY = Math.round(fx.shadowBlur * 0.35);
    }
    ctx.drawImage(src, cr.sx, cr.sy, cr.sw, cr.sh, -bw / 2, -bh / 2, bw, bh);
    ctx.restore();
  }

  function drawShapeOrSticker(ctx, l) {
    const w = l.w || 220, h = l.h || 220;
    ctx.save();
    if (l.kind === 'sticker') {
      const r = h * 0.42;
      ctx.fillStyle = l.color || '#ef4444';
      ctx.beginPath();
      ctx.moveTo(-w / 2 + r, -h / 2);
      ctx.arcTo(w / 2, -h / 2, w / 2, h / 2, r);
      ctx.arcTo(w / 2, h / 2, -w / 2, h / 2, r);
      ctx.arcTo(-w / 2, h / 2, -w / 2, -h / 2, r);
      ctx.arcTo(-w / 2, -h / 2, w / 2, -h / 2, r);
      ctx.closePath(); ctx.fill();
      ctx.lineWidth = 6; ctx.strokeStyle = '#ffffff'; ctx.stroke();
      ctx.fillStyle = l.fg || '#ffffff';
      ctx.font = '800 56px Plus Jakarta Sans';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(l.text || 'NEW', 0, 2);
      ctx.restore();
      return;
    }
    ctx.fillStyle = l.color || '#8FE3C6';
    const sh = l.shape || 'rect';
    ctx.beginPath();
    if (sh === 'circle') {
      ctx.arc(0, 0, Math.min(w, h) / 2, 0, Math.PI * 2);
    } else if (sh === 'pill') {
      const r = h / 2;
      ctx.moveTo(-w / 2 + r, -h / 2);
      ctx.arcTo(w / 2, -h / 2, w / 2, h / 2, r);
      ctx.arcTo(w / 2, h / 2, -w / 2, h / 2, r);
      ctx.arcTo(-w / 2, h / 2, -w / 2, -h / 2, r);
      ctx.arcTo(-w / 2, -h / 2, w / 2, -h / 2, r);
      ctx.closePath();
    } else if (sh === 'tri') {
      ctx.moveTo(0, -h / 2); ctx.lineTo(w / 2, h / 2); ctx.lineTo(-w / 2, h / 2); ctx.closePath();
    } else if (sh === 'star') {
      const spikes = 5, outer = Math.min(w, h) / 2, inner = outer * 0.44;
      for (let i = 0; i < spikes * 2; i++) {
        const rad = i % 2 === 0 ? outer : inner;
        const ang = (i * Math.PI) / spikes - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      }
      ctx.closePath();
    } else if (sh === 'arrow') {
      ctx.moveTo(-w / 2, -h * 0.18); ctx.lineTo(w * 0.1, -h * 0.18);
      ctx.lineTo(w * 0.1, -h * 0.48); ctx.lineTo(w / 2, 0);
      ctx.lineTo(w * 0.1, h * 0.48); ctx.lineTo(w * 0.1, h * 0.18);
      ctx.lineTo(-w / 2, h * 0.18); ctx.closePath();
    } else {
      ctx.rect(-w / 2, -h / 2, w, h);
    }
    ctx.fill();
    ctx.restore();
  }

  function drawCurvedText(ctx, l, fillStyle) {
    const txt = l.text || 'TEXT';
    const fs = l.fontSize || 96;
    const curve = l.curve || 0;
    const radius = Math.max(fs * 1.4, (1400 / Math.max(8, Math.abs(curve))) * (fs / 80));
    const dir = curve >= 0 ? 1 : -1;
    const widths = Array.from(txt).map(ch => ctx.measureText(ch).width + (l.letterSpacing || 0));
    const totalW = widths.reduce((a, b) => a + b, 0) || 1;
    const totalAng = totalW / radius;
    let curAng = -totalAng / 2;

    ctx.save();
    ctx.translate(0, dir * radius);
    for (let i = 0; i < txt.length; i++) {
      const cw = widths[i];
      const a = curAng + (cw / 2) / radius;
      ctx.save();
      ctx.rotate(dir * a);
      ctx.translate(0, -dir * radius);
      if (l.stroke) {
        ctx.lineWidth = l.strokeWidth || 8;
        ctx.strokeStyle = l.strokeColor || '#111111';
        ctx.lineJoin = 'round';
        ctx.strokeText(txt[i], 0, 0);
      }
      ctx.fillStyle = fillStyle;
      ctx.fillText(txt[i], 0, 0);
      ctx.restore();
      curAng += cw / radius;
    }
    ctx.restore();
  }

  function drawSafeAreaOverlay(ctx, w, h) {
    ctx.save();
    ctx.strokeStyle = 'rgba(143,227,198,0.85)';
    ctx.lineWidth = Math.max(2, w / 400);
    ctx.setLineDash([12, 8]);
    const mx = w * 0.06, my = h * 0.08;
    ctx.strokeRect(mx, my, w - mx * 2, h - my * 2);
    // YouTube bottom-right duration badge safe zone
    const bw = w * 0.14, bh = h * 0.11;
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(239,68,68,0.28)';
    ctx.strokeStyle = 'rgba(239,68,68,0.9)';
    ctx.fillRect(w - bw - w * 0.025, h - bh - h * 0.035, bw, bh);
    ctx.strokeRect(w - bw - w * 0.025, h - bh - h * 0.035, bw, bh);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(h * 0.04)}px Plus Jakarta Sans`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('12:34', w - bw / 2 - w * 0.025, h - bh / 2 - h * 0.035);
    ctx.restore();
  }

  window.kfPSP4 = {
    EXTRA_FONTS, LUT_FILTERS, LUT_PARAMS, SHAPES, STICKERS,
    applyExtendedPixels, paintCutoutStroke, getCropRect,
    drawPhotoWithFX, drawShapeOrSticker, drawCurvedText, drawSafeAreaOverlay
  };
})();
