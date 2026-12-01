/* ===== 29. ADD SHAPE LAYER BAR & 28 SHAPE RENDERER ===== */
const shapeBar = document.getElementById('shapeBar');

const SHAPE_DEFS = [
  ['rect', 'Rect'], ['round', 'Round'], ['circle', 'Circle'], ['triangle', 'Triangle'],
  ['diamond', 'Diamond'], ['star5', 'Star 5'], ['star4', 'Star 4'], ['star6', 'Star 6'],
  ['burst', 'Burst'], ['penta', 'Penta'], ['hexagon', 'Hexagon'], ['octagon', 'Octagon'],
  ['gear', 'Gear'], ['flower', 'Flower'], ['seal', 'Seal'], ['blob', 'Blob'],
  ['heart', 'Heart'], ['bolt', 'Bolt'], ['bubble', 'Bubble'], ['wave', 'Wave'],
  ['pie', 'Pie'], ['arc', 'Arc'], ['arrow', 'Arrow'], ['cross', 'Cross'],
  ['ring', 'Ring'], ['trapez', 'Trapez'], ['para', 'Para'], ['line', 'Line']
];

function drawShapeCanvas(ctx, kind, size, fill) {
  const c = size / 2;
  const r = size * 0.41;
  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = fill;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const poly = (n, rot = -Math.PI / 2, rad = r) => {
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = rot + (i * Math.PI * 2) / n;
      const x = c + Math.cos(a) * rad, y = c + Math.sin(a) * rad;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  };

  const star = (pts, innerRatio, rot = -Math.PI / 2) => {
    ctx.beginPath();
    for (let i = 0; i < pts * 2; i++) {
      const a = rot + (i * Math.PI) / pts;
      const rad = i % 2 === 0 ? r : r * innerRatio;
      const x = c + Math.cos(a) * rad, y = c + Math.sin(a) * rad;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  };

  if (kind === 'rect') {
    ctx.fillRect(c - r, c - r, r * 2, r * 2);
  } else if (kind === 'round') {
    const rr = r * 0.38;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(c - r, c - r, r * 2, r * 2, rr);
    else ctx.rect(c - r, c - r, r * 2, r * 2);
    ctx.fill();
  } else if (kind === 'circle') {
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'triangle') {
    ctx.beginPath();
    ctx.moveTo(c, c - r * 0.95);
    ctx.lineTo(c + r * 0.98, c + r * 0.85);
    ctx.lineTo(c - r * 0.98, c + r * 0.85);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'diamond') {
    ctx.beginPath();
    ctx.moveTo(c, c - r);
    ctx.lineTo(c + r * 0.82, c);
    ctx.lineTo(c, c + r);
    ctx.lineTo(c - r * 0.82, c);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'star5') {
    star(5, 0.43);
  } else if (kind === 'star4') {
    star(4, 0.34);
  } else if (kind === 'star6') {
    star(6, 0.48);
  } else if (kind === 'burst') {
    star(12, 0.68);
  } else if (kind === 'penta') {
    poly(5);
  } else if (kind === 'hexagon') {
    poly(6, 0);
  } else if (kind === 'octagon') {
    poly(8, Math.PI / 8);
  } else if (kind === 'gear') {
    const teeth = 8;
    ctx.beginPath();
    for (let i = 0; i < teeth * 4; i++) {
      const a = (i * Math.PI * 2) / (teeth * 4);
      const rad = (i % 4 === 1 || i % 4 === 2) ? r : r * 0.74;
      const x = c + Math.cos(a) * rad, y = c + Math.sin(a) * rad;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.moveTo(c + r * 0.34, c);
    ctx.arc(c, c, r * 0.34, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
  } else if (kind === 'flower') {
    ctx.beginPath();
    const steps = 96;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const rad = r * (0.72 + 0.28 * Math.abs(Math.cos(3 * a)));
      const x = c + Math.cos(a) * rad, y = c + Math.sin(a) * rad;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.moveTo(c + r * 0.25, c);
    ctx.arc(c, c, r * 0.25, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
  } else if (kind === 'seal') {
    ctx.beginPath();
    const steps = 120;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const rad = r * (0.89 + 0.1 * Math.cos(12 * a));
      const x = c + Math.cos(a) * rad, y = c + Math.sin(a) * rad;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'blob') {
    ctx.beginPath();
    const steps = 96;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const rad = r * (0.8 + 0.16 * Math.sin(3 * a + 0.5) + 0.08 * Math.cos(2 * a - 0.8));
      const x = c + Math.cos(a) * rad, y = c + Math.sin(a) * rad;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'heart') {
    const topY = c - r * 0.32;
    ctx.beginPath();
    ctx.moveTo(c, c + r * 0.9);
    ctx.bezierCurveTo(c - r * 1.25, c + r * 0.12, c - r * 0.95, c - r * 0.95, c, topY);
    ctx.bezierCurveTo(c + r * 0.95, c - r * 0.95, c + r * 1.25, c + r * 0.12, c, c + r * 0.9);
    ctx.fill();
  } else if (kind === 'bolt') {
    ctx.beginPath();
    ctx.moveTo(c + r * 0.12, c - r);
    ctx.lineTo(c - r * 0.52, c + r * 0.08);
    ctx.lineTo(c - r * 0.04, c + r * 0.08);
    ctx.lineTo(c - r * 0.18, c + r);
    ctx.lineTo(c + r * 0.54, c - r * 0.08);
    ctx.lineTo(c + r * 0.04, c - r * 0.08);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'bubble') {
    const bw = r * 1.85, bh = r * 1.45, bx = c - bw / 2, by = c - r * 0.88, rr = r * 0.38;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, rr);
    else ctx.rect(bx, by, bw, bh);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(bx + bw * 0.22, by + bh - 1);
    ctx.lineTo(bx + bw * 0.14, c + r * 0.92);
    ctx.lineTo(bx + bw * 0.45, by + bh - 1);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'wave') {
    const amp = r * 0.24, thick = r * 0.44, steps = 40;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = c - r + t * r * 2;
      const y = c - thick / 2 + Math.sin(t * Math.PI * 3) * amp;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    for (let i = steps; i >= 0; i--) {
      const t = i / steps;
      const x = c - r + t * r * 2;
      const y = c + thick / 2 + Math.sin(t * Math.PI * 3) * amp;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'pie') {
    ctx.beginPath();
    ctx.moveTo(c, c);
    ctx.arc(c, c, r, 0.22 * Math.PI, 1.78 * Math.PI);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'arc') {
    ctx.lineCap = 'butt';
    ctx.lineWidth = r * 0.34;
    ctx.beginPath();
    ctx.arc(c, c + r * 0.26, r * 0.78, Math.PI, 0);
    ctx.stroke();
  } else if (kind === 'arrow') {
    ctx.beginPath();
    ctx.moveTo(c - r * 0.92, c - r * 0.34);
    ctx.lineTo(c + r * 0.06, c - r * 0.34);
    ctx.lineTo(c + r * 0.06, c - r * 0.78);
    ctx.lineTo(c + r * 0.95, c);
    ctx.lineTo(c + r * 0.06, c + r * 0.78);
    ctx.lineTo(c + r * 0.06, c + r * 0.34);
    ctx.lineTo(c - r * 0.92, c + r * 0.34);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'cross') {
    const a = r * 0.36;
    ctx.beginPath();
    ctx.moveTo(c - a, c - r); ctx.lineTo(c + a, c - r);
    ctx.lineTo(c + a, c - a); ctx.lineTo(c + r, c - a);
    ctx.lineTo(c + r, c + a); ctx.lineTo(c + a, c + a);
    ctx.lineTo(c + a, c + r); ctx.lineTo(c - a, c + r);
    ctx.lineTo(c - a, c + a); ctx.lineTo(c - r, c + a);
    ctx.lineTo(c - r, c - a); ctx.lineTo(c - a, c - a);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'ring') {
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.arc(c, c, r * 0.56, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
  } else if (kind === 'trapez') {
    ctx.beginPath();
    ctx.moveTo(c - r * 0.56, c - r * 0.68);
    ctx.lineTo(c + r * 0.56, c - r * 0.68);
    ctx.lineTo(c + r * 0.98, c + r * 0.68);
    ctx.lineTo(c - r * 0.98, c + r * 0.68);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'para') {
    ctx.beginPath();
    ctx.moveTo(c - r * 0.52, c - r * 0.65);
    ctx.lineTo(c + r * 0.98, c - r * 0.65);
    ctx.lineTo(c + r * 0.52, c + r * 0.65);
    ctx.lineTo(c - r * 0.98, c + r * 0.65);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'line') {
    const lh = r * 0.2;
    ctx.fillRect(c - r, c - lh / 2, r * 2, lh);
  }
  ctx.restore();
}

function buildShapeTexture(layer) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  drawShapeCanvas(ctx, layer.shapeKind || 'circle', 512, layer.color || '#ffffff');
  return configureNpotTexture(new THREE.CanvasTexture(c));
}

function closeShapeBar() {
  if (shapeBar) shapeBar.classList.remove('open');
}

function toggleShapeBar() {
  if (!shapeBar) return;
  if (shapeBar.classList.contains('open')) {
    closeShapeBar();
    return;
  }
  if (!shapeBar.dataset.built) {
    shapeBar.dataset.built = '1';
    shapeBar.innerHTML = `
      <div class="sb-head">
        <div class="sb-title">Add Shape Layer</div>
        <button class="sb-close" id="sbCloseBtn" title="Close">×</button>
      </div>
      <div class="sb-strip" id="sbStrip"></div>
    `;
    shapeBar.querySelector('#sbCloseBtn').onclick = closeShapeBar;
    const strip = shapeBar.querySelector('#sbStrip');
    SHAPE_DEFS.forEach(([kind, label]) => {
      const btn = document.createElement('button');
      btn.className = 'sb-card';
      const cv = document.createElement('canvas');
      cv.width = 60;
      cv.height = 60;
      drawShapeCanvas(cv.getContext('2d'), kind, 60, '#f4f6f8');
      const sp = document.createElement('span');
      sp.textContent = label;
      btn.append(cv, sp);
      btn.onclick = () => {
        closeShapeBar();
        spawnShape(kind, label, '#ffffff');
      };
      strip.appendChild(btn);
    });
  }
  shapeBar.classList.add('open');
}

document.addEventListener('pointerdown', e => {
  if (shapeBar && shapeBar.classList.contains('open') && !shapeBar.contains(e.target) && !e.target.closest('#bottomDock')) {
    closeShapeBar();
  }
});
