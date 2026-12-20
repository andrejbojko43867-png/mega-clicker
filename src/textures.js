// Canvas-texture factories for Матрёшка РП
import * as THREE from 'three';

const cache = new Map();

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function toTexture(canvas, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function cached(key, fn) {
  if (!cache.has(key)) cache.set(key, fn());
  return cache.get(key);
}

function rnd(a, b) { return a + Math.random() * (b - a); }
function ri(a, b) { return Math.floor(rnd(a, b + 1)); }

/* ============================================================
   МАТРЁШКА: texture for the lathe body.
   Layout: canvas top = doll top (v=1), bottom = doll bottom (v=0).
   Head/scarf zone: top 31.25% (profile indices 11..16).
   Face is drawn at horizontal center (u = 0.5 = front, phiStart = PI).
   ============================================================ */
export function dollTexture(opts = {}) {
  const o = {
    dress: '#d8352a',
    scarf: '#ffd166',
    apron: '#fff3d6',
    hair: '#4a2c14',
    skin: '#ffe3c8',
    pattern: 'classic',
    ...opts,
  };
  const key = 'doll:' + JSON.stringify(o);
  return cached(key, () => {
    const W = 1024, H = 1024;
    const c = makeCanvas(W, H);
    const g = c.getContext('2d');
    const HEAD = Math.round(H * 0.3125); // scarf zone bottom
    const CX = W / 2;

    // ---- dress base
    g.fillStyle = o.dress;
    g.fillRect(0, 0, W, H);

    // subtle vertical tone bands (helps read the round body)
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, 'rgba(255,255,255,0.06)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.16)');
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);

    // ---- scarf (head zone)
    g.fillStyle = o.scarf;
    g.fillRect(0, 0, W, HEAD);
    // scarf shading
    const sg = g.createLinearGradient(0, 0, 0, HEAD);
    sg.addColorStop(0, 'rgba(0,0,0,0.22)');
    sg.addColorStop(0.55, 'rgba(0,0,0,0.0)');
    sg.addColorStop(1, 'rgba(0,0,0,0.12)');
    g.fillStyle = sg;
    g.fillRect(0, 0, W, HEAD);
    // scarf dots
    g.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 70; i++) {
      const x = rnd(0, W), y = rnd(6, HEAD - 8);
      g.beginPath(); g.arc(x, y, rnd(2, 5), 0, 7); g.fill();
    }
    g.fillStyle = 'rgba(0,0,0,0.14)';
    for (let i = 0; i < 40; i++) {
      const x = rnd(0, W), y = rnd(6, HEAD - 8);
      g.beginPath(); g.arc(x, y, rnd(2, 4), 0, 7); g.fill();
    }

    // ---- face oval
    const fx = CX, fy = Math.round(H * 0.152);
    const rx = Math.round(W * 0.078), ry = Math.round(H * 0.125);
    g.save();
    g.beginPath(); g.ellipse(fx, fy, rx, ry, 0, 0, 7); g.clip();
    g.fillStyle = o.skin;
    g.fillRect(fx - rx, fy - ry, rx * 2, ry * 2);
    // soft chin shade
    const fg = g.createRadialGradient(fx, fy - ry * 0.4, ry * 0.2, fx, fy, ry);
    fg.addColorStop(0, 'rgba(255,255,255,0.35)');
    fg.addColorStop(1, 'rgba(190,120,80,0.18)');
    g.fillStyle = fg;
    g.fillRect(fx - rx, fy - ry, rx * 2, ry * 2);
    // hair fringe
    g.fillStyle = o.hair;
    g.beginPath();
    g.ellipse(fx, fy - ry * 0.78, rx * 1.05, ry * 0.5, 0, 0, 7);
    g.fill();
    g.beginPath();
    g.ellipse(fx - rx * 0.72, fy - ry * 0.3, rx * 0.34, ry * 0.55, 0.3, 0, 7);
    g.fill();
    g.beginPath();
    g.ellipse(fx + rx * 0.72, fy - ry * 0.3, rx * 0.34, ry * 0.55, -0.3, 0, 7);
    g.fill();
    // eyes
    const eyeY = fy + ry * 0.06, eyeDX = rx * 0.42;
    for (const s of [-1, 1]) {
      const ex = fx + s * eyeDX;
      g.fillStyle = '#fff';
      g.beginPath(); g.ellipse(ex, eyeY, 16, 18, 0, 0, 7); g.fill();
      g.fillStyle = '#2b4a8a';
      g.beginPath(); g.arc(ex + s * 2, eyeY + 2, 10, 0, 7); g.fill();
      g.fillStyle = '#101418';
      g.beginPath(); g.arc(ex + s * 2, eyeY + 2, 5.5, 0, 7); g.fill();
      g.fillStyle = '#fff';
      g.beginPath(); g.arc(ex + s * 5, eyeY - 3, 3.4, 0, 7); g.fill();
      // lashes / lid
      g.strokeStyle = '#3a2410'; g.lineWidth = 3.4; g.lineCap = 'round';
      g.beginPath(); g.arc(ex, eyeY - 2, 15, Math.PI * 1.12, Math.PI * 1.88); g.stroke();
      // brow
      g.strokeStyle = o.hair; g.lineWidth = 4;
      g.beginPath();
      g.arc(ex, eyeY - 26, 17, Math.PI * 1.15, Math.PI * 1.85);
      g.stroke();
    }
    // nose
    g.strokeStyle = 'rgba(180,110,80,0.65)'; g.lineWidth = 3;
    g.beginPath(); g.arc(fx, fy + ry * 0.26, 7, 0.3, Math.PI - 0.3); g.stroke();
    // cheeks
    g.fillStyle = 'rgba(255,120,130,0.4)';
    g.beginPath(); g.ellipse(fx - rx * 0.6, fy + ry * 0.34, 20, 14, 0, 0, 7); g.fill();
    g.beginPath(); g.ellipse(fx + rx * 0.6, fy + ry * 0.34, 20, 14, 0, 0, 7); g.fill();
    // smile
    g.strokeStyle = '#c22a3a'; g.lineWidth = 4.5; g.lineCap = 'round';
    g.beginPath(); g.arc(fx, fy + ry * 0.42, 18, 0.35, Math.PI - 0.35); g.stroke();
    g.fillStyle = '#c22a3a';
    g.beginPath(); g.ellipse(fx, fy + ry * 0.5, 14, 8, 0, 0, 7); g.fill();
    g.restore();

    // scarf edge around face + knot under chin
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 5;
    g.beginPath(); g.ellipse(fx, fy, rx + 4, ry + 4, 0, 0, 7); g.stroke();
    const knotY = fy + ry + 16;
    g.fillStyle = o.scarf;
    g.beginPath(); g.ellipse(fx - 26, knotY, 26, 18, 0.4, 0, 7); g.fill();
    g.beginPath(); g.ellipse(fx + 26, knotY, 26, 18, -0.4, 0, 7); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.beginPath(); g.arc(fx, knotY, 11, 0, 7); g.fill();

    // ---- wavy scarf hem over shoulders
    g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 6;
    g.beginPath();
    for (let x = 0; x <= W; x += 8) {
      const y = HEAD - 10 + Math.sin(x / 34) * 7;
      x === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
    }
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 3;
    g.beginPath();
    for (let x = 0; x <= W; x += 8) {
      const y = HEAD - 18 + Math.sin(x / 34) * 7;
      x === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
    }
    g.stroke();

    // ---- apron (front)
    const ax0 = CX - 268, ax1 = CX + 268;
    const ay0 = HEAD + 46, ay1 = H - 34;
    g.save();
    roundRect(g, ax0, ay0, ax1 - ax0, ay1 - ay0, 60);
    g.fillStyle = o.apron;
    g.fill();
    g.clip();
    const ag = g.createLinearGradient(0, ay0, 0, ay1);
    ag.addColorStop(0, 'rgba(0,0,0,0.05)');
    ag.addColorStop(1, 'rgba(0,0,0,0.12)');
    g.fillStyle = ag;
    g.fillRect(ax0, ay0, ax1 - ax0, ay1 - ay0);
    drawPattern(g, o.pattern, {
      x: ax0, y: ay0, w: ax1 - ax0, h: ay1 - ay0,
      accent: o.dress, accent2: o.scarf, cx: CX,
    });
    g.restore();
    // apron border
    g.strokeStyle = 'rgba(180,130,40,0.85)'; g.lineWidth = 7;
    roundRect(g, ax0, ay0, ax1 - ax0, ay1 - ay0, 60);
    g.stroke();

    // ---- motifs on the sides / back of the dress
    g.save();
    g.globalAlpha = 0.95;
    for (const region of [
      { x: 0, w: ax0 - 10 },
      { x: ax1 + 10, w: W - ax1 - 10 },
    ]) {
      for (let i = 0; i < 9; i++) {
        const x = region.x + rnd(24, Math.max(30, region.w - 24));
        const y = rnd(HEAD + 70, H - 70);
        flower(g, x, y, rnd(14, 24), o.apron, o.scarf, o.pattern);
      }
    }
    g.restore();

    // ---- collar band
    g.fillStyle = 'rgba(255,255,255,0.25)';
    g.fillRect(0, HEAD + 12, W, 10);

    // ---- wooden base rim (bottom)
    g.fillStyle = '#caa06a';
    g.fillRect(0, H - 16, W, 16);
    g.fillStyle = 'rgba(90,55,25,0.5)';
    g.fillRect(0, H - 16, W, 4);

    const tex = toTexture(c);
    return tex;
  });
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function flower(g, x, y, r, petal, center, style = 'classic') {
  g.save();
  g.translate(x, y);
  if (style === 'dots') {
    g.fillStyle = petal;
    g.beginPath(); g.arc(0, 0, r * 0.7, 0, 7); g.fill();
  } else if (style === 'geo') {
    g.fillStyle = petal;
    g.rotate(Math.PI / 4);
    g.fillRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4);
  } else if (style === 'stripes') {
    g.fillStyle = petal;
    g.fillRect(-r, -r * 0.3, r * 2, r * 0.6);
  } else if (style === 'berry') {
    // rowan cluster
    g.fillStyle = '#e0452a';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.beginPath(); g.arc(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.34, 0, 7); g.fill();
    }
    g.fillStyle = '#2f7d3a';
    g.beginPath(); g.ellipse(0, -r * 0.9, r * 0.7, r * 0.32, -0.4, 0, 7); g.fill();
  } else {
    // classic 6-petal flower
    g.fillStyle = petal;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.save();
      g.rotate(a);
      g.beginPath(); g.ellipse(0, -r * 0.62, r * 0.36, r * 0.6, 0, 0, 7); g.fill();
      g.restore();
    }
    g.fillStyle = center;
    g.beginPath(); g.arc(0, 0, r * 0.42, 0, 7); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.2)';
    g.beginPath(); g.arc(0, 0, r * 0.42, 0, 7); g.globalAlpha = 0.25; g.fill();
    g.globalAlpha = 1;
  }
  g.restore();
}

function drawPattern(g, style, box) {
  const { x, y, w, h, accent, accent2, cx } = box;
  if (style === 'dots') {
    g.fillStyle = accent;
    const step = 64;
    let row = 0;
    for (let yy = y + 30; yy < y + h - 20; yy += step, row++) {
      for (let xx = x + 30 + (row % 2 ? step / 2 : 0); xx < x + w - 20; xx += step) {
        g.beginPath(); g.arc(xx, yy, 15, 0, 7); g.fill();
      }
    }
  } else if (style === 'geo') {
    for (let yy = y + 26; yy < y + h - 10; yy += 58) {
      for (let xx = x + 26; xx < x + w - 10; xx += 58) {
        g.save(); g.translate(xx, yy); g.rotate(Math.PI / 4);
        g.fillStyle = ((xx + yy) / 58) % 2 < 1 ? accent : accent2;
        g.fillRect(-13, -13, 26, 26);
        g.restore();
      }
    }
  } else if (style === 'stripes') {
    g.strokeStyle = accent; g.lineWidth = 16;
    for (let yy = y + 34; yy < y + h; yy += 56) {
      g.beginPath();
      for (let xx = x; xx <= x + w; xx += 10) {
        const yyy = yy + Math.sin(xx / 40) * 8;
        xx === x ? g.moveTo(xx, yyy) : g.lineTo(xx, yyy);
      }
      g.stroke();
    }
    g.strokeStyle = accent2; g.lineWidth = 6;
    for (let yy = y + 62; yy < y + h; yy += 56) {
      g.beginPath();
      for (let xx = x; xx <= x + w; xx += 10) {
        const yyy = yy + Math.sin(xx / 40) * 8;
        xx === x ? g.moveTo(xx, yyy) : g.lineTo(xx, yyy);
      }
      g.stroke();
    }
  } else if (style === 'berry') {
    for (let i = 0; i < 12; i++) {
      flower(g, x + rnd(40, w - 40), y + rnd(40, h - 40), rnd(20, 34), accent, accent2, 'berry');
    }
  } else if (style === 'zharts') {
    // жар-цвет: flame tongues + gold sparks
    g.fillStyle = '#ff7a1a';
    for (let xx = x + 10; xx < x + w - 10; xx += 58) {
      g.beginPath();
      g.moveTo(xx, y + h);
      g.quadraticCurveTo(xx + 14, y + h * 0.6, xx + 4, y + h * 0.32);
      g.quadraticCurveTo(xx + 26, y + h * 0.5, xx + 30, y + h * 0.75);
      g.quadraticCurveTo(xx + 40, y + h * 0.9, xx + 48, y + h);
      g.closePath();
      g.fill();
    }
    g.fillStyle = '#ffd166';
    for (let i = 0; i < 26; i++) {
      g.beginPath();
      g.arc(x + rnd(20, w - 20), y + rnd(20, h * 0.55), rnd(3, 7), 0, 7);
      g.fill();
    }
    flower(g, cx, y + h * 0.3, 70, '#d8352a', '#ffd166', 'classic');
  } else if (style === 'kuznets') {
    // кузнецкий: steel plate with rivets
    g.fillStyle = '#3a3f4a';
    g.fillRect(x, y, w, h);
    g.strokeStyle = '#565e6e'; g.lineWidth = 6;
    for (let yy = y + 40; yy < y + h; yy += 70) {
      for (let xx = x + 36; xx < x + w - 20; xx += 70) {
        g.save(); g.translate(xx, yy); g.rotate(Math.PI / 4);
        g.strokeRect(-17, -17, 34, 34);
        g.fillStyle = '#8b93a5';
        g.fillRect(-9, -9, 18, 18);
        g.restore();
      }
    }
    g.fillStyle = '#c9cdd6';
    for (let yy = y + 14; yy < y + h; yy += 70) {
      for (let xx = x + 14; xx < x + w; xx += 70) {
        g.beginPath(); g.arc(xx, yy, 5, 0, 7); g.fill();
      }
    }
    flower(g, cx, y + h * 0.46, 84, '#ffb703', '#3a3f4a', 'classic');
  } else if (style === 'venok') {
    // венок: ring of flowers
    const R = Math.min(w, h) * 0.33;
    const cols = ['#ff8fb1', '#ffd166', '#c9a0ff', '#fff', '#ff8fb1', '#ffd166'];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      flower(g, cx + Math.cos(a) * R, y + h * 0.46 + Math.sin(a) * R * 0.92,
        34, cols[i % cols.length], '#fff3d6', 'classic');
    }
    g.strokeStyle = '#2f7d3a'; g.lineWidth = 7;
    g.beginPath();
    g.ellipse(cx, y + h * 0.46, R, R * 0.92, 0, 0, 7);
    g.stroke();
    flower(g, cx, y + h * 0.46, 56, '#ffd166', '#d8352a', 'classic');
  } else if (style === 'pocht') {
    // почтовый: stripes + envelopes
    for (let yy = y, row = 0; yy < y + h; yy += 46, row++) {
      g.fillStyle = row % 2 ? '#2a5db0' : '#fff3d6';
      g.fillRect(x, yy, w, 46);
      if (row % 2) {
        g.fillStyle = '#d8352a';
        g.fillRect(x, yy + 38, w, 8);
      }
    }
    for (let i = 0; i < 6; i++) {
      const ex = x + rnd(30, w - 130), ey = y + rnd(20, h - 90);
      g.fillStyle = '#fffdf4';
      g.fillRect(ex, ey, 100, 64);
      g.strokeStyle = '#2a5db0'; g.lineWidth = 4;
      g.strokeRect(ex, ey, 100, 64);
      g.beginPath();
      g.moveTo(ex, ey); g.lineTo(ex + 50, ey + 36); g.lineTo(ex + 100, ey);
      g.stroke();
      g.fillStyle = '#d8352a';
      g.beginPath(); g.arc(ex + 82, ey + 48, 9, 0, 7); g.fill();
    }
  } else if (style === 'secret') {
    // секретный: night sky with stars
    g.fillStyle = '#1b2340';
    g.fillRect(x, y, w, h);
    for (let i = 0; i < 60; i++) {
      const sx = x + rnd(12, w - 12), sy = y + rnd(12, h - 12), sr = rnd(2, 5.5);
      g.fillStyle = Math.random() < 0.3 ? '#ffd166' : '#eef2ff';
      g.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const rr = k % 2 === 0 ? sr * 1.9 : sr * 0.7;
        const px = sx + Math.cos(a) * rr, py = sy + Math.sin(a) * rr;
        k === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
      }
      g.closePath(); g.fill();
    }
    // crescent moon
    const mx = cx, my = y + h * 0.4;
    g.fillStyle = '#ffe9a0';
    g.beginPath(); g.arc(mx, my, 62, 0, 7); g.fill();
    g.fillStyle = '#1b2340';
    g.beginPath(); g.arc(mx + 26, my - 8, 54, 0, 7); g.fill();
    g.fillStyle = '#ffd166';
    g.beginPath(); g.arc(mx - 10, my + 96, 12, 0, 7); g.fill();
  } else {
    // classic: big centrepiece flower + scattered small ones
    flower(g, cx, y + h * 0.44, 96, accent, accent2, 'classic');
    flower(g, cx - 150, y + h * 0.78, 44, accent2, accent, 'classic');
    flower(g, cx + 150, y + h * 0.78, 44, accent2, accent, 'classic');
    flower(g, cx - 140, y + h * 0.18, 38, accent2, accent, 'classic');
    flower(g, cx + 140, y + h * 0.18, 38, accent2, accent, 'classic');
    // leaves
    g.fillStyle = '#2f7d3a';
    for (const [lx, ly, a] of [
      [cx - 90, y + h * 0.44, 0.6], [cx + 90, y + h * 0.44, -0.6],
      [cx, y + h * 0.24, 0.1], [cx, y + h * 0.64, 3.0],
    ]) {
      g.save(); g.translate(lx, ly); g.rotate(a);
      g.beginPath(); g.ellipse(0, 0, 34, 14, 0, 0, 7); g.fill();
      g.restore();
    }
  }
}

/* ============================================================
   ДЕРЕВО / архитектурные текстуры
   ============================================================ */
export function woodTexture(base = '#a4682e', dark = '#7a4a1d') {
  return cached('wood:' + base + dark, () => {
    const W = 512, H = 512;
    const c = makeCanvas(W, H); const g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    const rows = 6, rh = H / rows;
    for (let r = 0; r < rows; r++) {
      const y0 = r * rh;
      const lg = g.createLinearGradient(0, y0, 0, y0 + rh);
      lg.addColorStop(0, 'rgba(0,0,0,0.34)');
      lg.addColorStop(0.18, 'rgba(255,255,255,0.16)');
      lg.addColorStop(0.5, 'rgba(255,255,255,0.05)');
      lg.addColorStop(0.85, 'rgba(0,0,0,0.18)');
      lg.addColorStop(1, 'rgba(0,0,0,0.42)');
      g.fillStyle = lg; g.fillRect(0, y0, W, rh);
      // grain
      for (let i = 0; i < 26; i++) {
        g.strokeStyle = `rgba(${Math.random() < 0.5 ? '60,35,12' : '255,225,170'},${rnd(0.04, 0.12)})`;
        g.lineWidth = rnd(1, 2.4);
        const yy = y0 + rnd(6, rh - 6);
        g.beginPath();
        g.moveTo(0, yy);
        for (let x = 0; x <= W; x += 48) g.lineTo(x, yy + Math.sin(x / 40 + i) * 3);
        g.stroke();
      }
      // knots
      if (Math.random() < 0.7) {
        const kx = rnd(20, W - 20), ky = y0 + rnd(12, rh - 12);
        g.strokeStyle = 'rgba(60,35,12,0.5)'; g.lineWidth = 2;
        for (let rr = 4; rr < 14; rr += 3) {
          g.beginPath(); g.ellipse(kx, ky, rr, rr * 0.6, 0, 0, 7); g.stroke();
        }
      }
    }
    return toTexture(c);
  });
}

export function grassTexture() {
  return cached('grass', () => {
    const W = 512, H = 512;
    const c = makeCanvas(W, H); const g = c.getContext('2d');
    g.fillStyle = '#6fae4a'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 5200; i++) {
      const t = Math.random();
      g.fillStyle = t < 0.4 ? '#5f9c3e' : t < 0.75 ? '#7cbd57' : '#8fcf66';
      g.fillRect(rnd(0, W), rnd(0, H), rnd(1, 3), rnd(1, 4));
    }
    for (let i = 0; i < 700; i++) {
      const x = rnd(0, W), y = rnd(0, H);
      g.strokeStyle = Math.random() < 0.5 ? 'rgba(60,110,40,0.7)' : 'rgba(160,220,110,0.7)';
      g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(-3, 3), y - rnd(4, 9)); g.stroke();
    }
    return toTexture(c, 18, 18);
  });
}

export function dirtTexture() {
  return cached('dirt', () => {
    const W = 256, H = 256;
    const c = makeCanvas(W, H); const g = c.getContext('2d');
    g.fillStyle = '#a57c4b'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2400; i++) {
      const t = Math.random();
      g.fillStyle = t < 0.5 ? 'rgba(120,84,48,0.6)' : 'rgba(196,158,110,0.55)';
      g.fillRect(rnd(0, W), rnd(0, H), rnd(1, 4), rnd(1, 3));
    }
    for (let i = 0; i < 60; i++) {
      g.fillStyle = 'rgba(90,62,34,0.7)';
      g.beginPath(); g.ellipse(rnd(0, W), rnd(0, H), rnd(2, 6), rnd(2, 4), 0, 0, 7); g.fill();
    }
    return toTexture(c, 6, 6);
  });
}

export function birchTexture() {
  return cached('birch', () => {
    const W = 256, H = 256;
    const c = makeCanvas(W, H); const g = c.getContext('2d');
    g.fillStyle = '#efeadd'; g.fillRect(0, 0, W, H);
    const lg = g.createLinearGradient(0, 0, W, 0);
    lg.addColorStop(0, 'rgba(120,110,95,0.35)');
    lg.addColorStop(0.3, 'rgba(255,255,255,0.1)');
    lg.addColorStop(1, 'rgba(90,80,66,0.4)');
    g.fillStyle = lg; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(30,26,22,${rnd(0.5, 0.95)})`;
      const x = rnd(0, W - 30), y = rnd(0, H);
      g.fillRect(x, y, rnd(8, 42), rnd(2.5, 6.5));
      if (Math.random() < 0.4) g.fillRect(x + rnd(2, 8), y + rnd(4, 9), rnd(4, 16), rnd(2, 4));
    }
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(160,150,130,${rnd(0.2, 0.45)})`;
      g.beginPath(); g.ellipse(rnd(0, W), rnd(0, H), rnd(8, 30), rnd(6, 16), 0, 0, 7); g.fill();
    }
    return toTexture(c, 2, 3);
  });
}

export function plankTexture(base = '#b98a4e') {
  return cached('plank:' + base, () => {
    const W = 512, H = 512;
    const c = makeCanvas(W, H); const g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    const rows = 8, rh = H / rows;
    for (let r = 0; r < rows; r++) {
      const y0 = r * rh;
      const shade = `rgba(0,0,0,${rnd(0.05, 0.16)})`;
      g.fillStyle = shade; g.fillRect(0, y0, W, rh);
      g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, y0 + rh - 3, W, 3);
      g.fillStyle = 'rgba(255,240,200,0.14)'; g.fillRect(0, y0 + 2, W, 3);
      for (let i = 0; i < 16; i++) {
        g.strokeStyle = `rgba(90,60,28,${rnd(0.1, 0.3)})`;
        g.lineWidth = rnd(1, 2);
        const yy = y0 + rnd(5, rh - 8);
        g.beginPath(); g.moveTo(0, yy);
        for (let x = 0; x <= W; x += 64) g.lineTo(x, yy + Math.sin(x / 50 + i) * 2.5);
        g.stroke();
      }
      // plank joints
      const joints = 2;
      for (let j = 0; j < joints; j++) {
        const jx = ((r * 137 + j * 251 + 60) % W);
        g.fillStyle = 'rgba(0,0,0,0.4)';
        g.fillRect(jx, y0 + 3, 3, rh - 7);
      }
    }
    return toTexture(c);
  });
}

export function roofTexture() {
  return cached('roof', () => {
    const W = 512, H = 512;
    const c = makeCanvas(W, H); const g = c.getContext('2d');
    g.fillStyle = '#8c3b2a'; g.fillRect(0, 0, W, H);
    const rows = 8, rh = H / rows, tw = 64;
    for (let r = 0; r < rows; r++) {
      const y0 = r * rh;
      const off = (r % 2) * tw / 2;
      for (let x = -tw; x < W + tw; x += tw) {
        const xx = x + off;
        const t = Math.random();
        g.fillStyle = t < 0.33 ? '#9c4531' : t < 0.66 ? '#7e3325' : '#a85039';
        roundRect(g, xx + 2, y0 + 2, tw - 4, rh - 6, 7);
        g.fill();
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.fillRect(xx + 2, y0 + rh - 8, tw - 4, 4);
        g.fillStyle = 'rgba(255,220,190,0.12)';
        g.fillRect(xx + 2, y0 + 4, tw - 4, 3);
      }
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, y0, W, 2);
    }
    return toTexture(c, 3, 2);
  });
}

export function stoneTexture() {
  return cached('stone', () => {
    const W = 512, H = 512;
    const c = makeCanvas(W, H); const g = c.getContext('2d');
    g.fillStyle = '#8d8a84'; g.fillRect(0, 0, W, H);
    const rows = 7, rh = H / rows;
    for (let r = 0; r < rows; r++) {
      const y0 = r * rh;
      let x = -rnd(0, 60);
      while (x < W) {
        const w = rnd(50, 110);
        const t = Math.random();
        g.fillStyle = t < 0.33 ? '#9b978f' : t < 0.66 ? '#87837c' : '#a5a199';
        g.fillRect(x + 3, y0 + 3, w - 6, rh - 6);
        g.fillStyle = 'rgba(255,255,255,0.14)';
        g.fillRect(x + 3, y0 + 3, w - 6, 5);
        g.fillStyle = 'rgba(0,0,0,0.2)';
        g.fillRect(x + 3, y0 + rh - 8, w - 6, 5);
        for (let i = 0; i < 8; i++) {
          g.fillStyle = `rgba(0,0,0,${rnd(0.03, 0.1)})`;
          g.fillRect(x + rnd(6, w - 10), y0 + rnd(6, rh - 10), rnd(2, 7), rnd(2, 5));
        }
        x += w;
      }
      g.fillStyle = 'rgba(50,48,44,0.55)';
      g.fillRect(0, y0, W, 3);
    }
    return toTexture(c, 2, 2);
  });
}

export function signTexture(text, sub = '') {
  return cached('sign:' + text + sub, () => {
    const W = 512, H = 256;
    const c = makeCanvas(W, H); const g = c.getContext('2d');
    g.fillStyle = '#8a5a2a'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) {
      g.strokeStyle = `rgba(60,35,12,${rnd(0.08, 0.2)})`;
      g.lineWidth = rnd(1, 3);
      const yy = rnd(0, H);
      g.beginPath(); g.moveTo(0, yy);
      for (let x = 0; x <= W; x += 64) g.lineTo(x, yy + Math.sin(x / 45 + i) * 3);
      g.stroke();
    }
    g.strokeStyle = '#4a2c14'; g.lineWidth = 10;
    g.strokeRect(8, 8, W - 16, H - 16);
    g.fillStyle = '#fff3d6';
    g.font = '900 58px Georgia, serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 6; g.shadowOffsetY = 3;
    g.fillText(text, W / 2, sub ? H / 2 - 26 : H / 2);
    if (sub) {
      g.font = '700 30px Georgia, serif';
      g.fillStyle = '#ffd98a';
      g.fillText(sub, W / 2, H / 2 + 36);
    }
    const tex = toTexture(c);
    tex.shadowColor = null;
    return tex;
  });
}

export function clothTexture(base = '#e8dcc8', stripe = '#d8352a') {
  return cached('cloth:' + base + stripe, () => {
    const W = 256, H = 256;
    const c = makeCanvas(W, H); const g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    g.fillStyle = stripe;
    for (let x = 0; x < W; x += 48) g.fillRect(x, 0, 16, H);
    g.strokeStyle = 'rgba(0,0,0,0.08)'; g.lineWidth = 1;
    for (let i = 0; i < W; i += 4) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, H); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(W, i); g.stroke();
    }
    return toTexture(c, 2, 2);
  });
}

export function glowTexture() {
  return cached('glow', () => {
    const S = 128;
    const c = makeCanvas(S, S); const g = c.getContext('2d');
    const gr = g.createRadialGradient(S / 2, S / 2, 2, S / 2, S / 2, S / 2);
    gr.addColorStop(0, 'rgba(255,240,190,1)');
    gr.addColorStop(0.35, 'rgba(255,220,130,0.55)');
    gr.addColorStop(1, 'rgba(255,200,90,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  });
}
