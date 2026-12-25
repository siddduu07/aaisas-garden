// All artwork is painted here at load time, so the page needs no image downloads.
const TAU = Math.PI * 2;
function petal(c, L, W, tip, cols, rim, veins = 5, notch = 0) {
  c.beginPath(); c.moveTo(0, 0);
  c.bezierCurveTo(-W * .55, -L * .18, -W * 1.05, -L * .72, -W * tip, -L * .96);
  c.quadraticCurveTo(-W * tip * .4, -L * 1.05, 0, -L * (1.02 - notch));
  c.quadraticCurveTo(W * tip * .4, -L * 1.05, W * tip, -L * .96);
  c.bezierCurveTo(W * 1.05, -L * .72, W * .55, -L * .18, 0, 0);
  const g = c.createLinearGradient(0, 0, 0, -L);
  cols.forEach((k, i) => g.addColorStop(i / (cols.length - 1), k));
  c.shadowColor = 'rgba(24,0,26,.8)'; c.shadowBlur = 20; c.fillStyle = g; c.fill(); c.shadowBlur = 0;
  c.save(); c.clip(); c.strokeStyle = rim; c.lineWidth = 1.3;
  for (let i = 0; i < veins; i++) {
    const u = (i / (veins - 1) - .5) * 1.5; c.globalAlpha = .3; c.beginPath(); c.moveTo(0, -L * .1);
    c.quadraticCurveTo(W * u * .9, -L * .5, W * u * .72, -L * .97); c.stroke();
  }
  c.restore(); c.globalAlpha = .5; c.strokeStyle = rim; c.lineWidth = 1.8; c.stroke(); c.globalAlpha = 1;
}
function ring(c, n, off, f) { for (let i = 0; i < n; i++) { c.save(); c.rotate(off + i / n * TAU); f(i); c.restore(); } }
function disc(c, r, a, b) {
  const g = c.createRadialGradient(-r * .3, -r * .3, 0, 0, 0, r); g.addColorStop(0, a); g.addColorStop(1, b);
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
}
function stamens(c, n, r, col, s = 3) { ring(c, n, .2, i => { c.fillStyle = col; c.beginPath(); c.arc(0, -r * (.55 + .45 * ((i * 7 % 5) / 5)), s, 0, TAU); c.fill(); }); }
function rose(c, R, dark, mid, light) {
  const layers = [[6, 1, .95], [6, .84, .82], [5, .67, .7], [5, .5, .56], [4, .35, .42], [3, .22, .3]];
  layers.forEach(([n, r, w], k) => ring(c, n, k * .62, () => petal(c, R * r, R * w * .62, .72, [dark, k > 3 ? mid : dark, mid, light], light, 4, .02)));
  c.strokeStyle = light; c.lineWidth = 2.4; c.beginPath();
  for (let a = 0; a < 9; a += .15) { const r = 2 + a * R * .017; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.stroke();
}
export const FLOWERS = 8;
export function flowerAtlas(S = 512) {
  const cv = document.createElement('canvas'); cv.width = S * 4; cv.height = S * 2;
  const c = cv.getContext('2d'), k = S / 512;
  const cell = (i, f) => { c.save(); c.translate((i % 4 + .5) * S, (Math.floor(i / 4) + .5) * S); c.scale(k, k); f(); c.restore(); };
  cell(0, () => { // daisy
    ring(c, 17, 0, () => petal(c, 226, 30, .62, ['#d9b9a0', '#f3e8ee', '#ffffff'], '#fff', 4));
    ring(c, 15, .2, () => petal(c, 190, 28, .62, ['#caa07c', '#f7eef4', '#ffffff'], '#fff', 4));
    disc(c, 58, '#ffd84d', '#d97a08'); stamens(c, 34, 52, '#ffeaa0', 4);
  });
  cell(1, () => rose(c, 222, '#a8430a', '#f39a1e', '#ffe08a'));
  cell(2, () => rose(c, 214, '#8d0730', '#ee2c5e', '#ffa3b4'));
  cell(3, () => { // cosmos
    ring(c, 8, 0, () => petal(c, 224, 74, .8, ['#3b0b78', '#8f2be0', '#d58bff'], '#f0c8ff', 7, .05));
    disc(c, 40, '#ffe27a', '#e08a10'); stamens(c, 22, 56, '#ffd45c', 4);
  });
  cell(4, () => { // forget-me-not
    ring(c, 5, 0, () => petal(c, 214, 108, .72, ['#dff1ff', '#2c62ee', '#5a9bff'], '#b5dcff', 7));
    ring(c, 5, 0, () => { c.fillStyle = '#fff'; c.beginPath(); c.ellipse(0, -46, 9, 24, 0, 0, TAU); c.fill(); });
    disc(c, 30, '#ffe36a', '#e39a12');
  });
  cell(5, () => { // lily
    ring(c, 3, .5, () => petal(c, 232, 66, .16, ['#ffd9a0', '#ff8fae', '#ffd0dc'], '#fff0f4', 6));
    ring(c, 3, .5 + TAU / 6, () => petal(c, 236, 74, .14, ['#ffcf8a', '#ff7aa2', '#ffc3d4'], '#fff0f4', 6));
    ring(c, 6, .3, () => { c.strokeStyle = '#ffe6b0'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(10, -50, 4, -96); c.stroke(); c.fillStyle = '#c8541a'; c.beginPath(); c.ellipse(4, -100, 6, 13, .5, 0, TAU); c.fill(); });
  });
  cell(6, () => { // cluster of tiny white blooms
    let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 46; i++) { const a = i * 2.399, d = Math.sqrt(i / 46) * 188; c.save(); c.translate(Math.cos(a) * d, Math.sin(a) * d); c.rotate(r() * 6); const z = 27 + r() * 13;
      ring(c, 5, 0, () => petal(c, z, z * .5, .7, ['#c9b28c', '#fff8f0', '#fff'], '#fff', 3)); disc(c, z * .2, '#ffe88a', '#d8a020'); c.restore(); }
  });
  cell(7, () => { // peony
    [[10, 218], [9, 180], [8, 142], [7, 104], [6, 68]].forEach(([n, r], j) => ring(c, n, j * .4, () => petal(c, r, r * .4, .85, ['#8c1f8a', '#e557b8', '#ffc0ea'], '#ffe2f6', 5, .08)));
    stamens(c, 12, 28, '#ffe08a', 4);
  });
  return cv;
}
// Wing mask: red = membrane light, green = glowing veins and rim.
export function wingTexture(S = 512) {
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d'); c.scale(S / 512, S / 512);
  const fore = new Path2D('M14 262 C60 170 210 40 420 24 C486 20 500 62 470 118 C440 180 400 236 300 270 C200 296 80 290 14 270Z');
  const hind = new Path2D('M14 268 C120 286 250 280 330 306 C400 332 392 398 340 424 C318 436 312 470 286 494 C262 500 262 462 240 446 C150 440 60 380 14 280Z');
  const wing = (p, ends, ox, oy) => {
    const g = c.createRadialGradient(ox, oy, 10, ox, oy, 460); g.addColorStop(0, 'rgb(255,30,0)'); g.addColorStop(.45, 'rgb(150,0,0)'); g.addColorStop(1, 'rgb(70,0,0)');
    c.fillStyle = g; c.fill(p); c.save(); c.clip(p); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    for (const [x, y, b] of ends) for (const [w, a] of [[9, .22], [3, .85]]) {
      c.strokeStyle = `rgba(30,255,0,${a})`; c.lineWidth = w; c.beginPath(); c.moveTo(ox, oy); c.quadraticCurveTo((ox + x) / 2, (oy + y) / 2 + b, x, y); c.stroke();
    }
    for (const [w, a] of [[34, .22], [18, .45], [8, 1]]) { c.strokeStyle = `rgba(40,255,0,${a})`; c.lineWidth = w; c.stroke(p); }
    c.restore(); c.globalCompositeOperation = 'source-over';
  };
  wing(hind, [[330, 310, 10], [372, 360, 10], [340, 420, 0], [284, 486, -10], [200, 440, -10], [110, 390, -8]], 16, 272);
  wing(fore, [[420, 26, -40], [470, 60, -30], [478, 110, -16], [440, 180, 0], [380, 234, 8], [290, 272, 10]], 16, 262);
  c.fillStyle = 'rgb(90,220,0)'; c.beginPath(); c.ellipse(0, 280, 13, 96, 0, 0, TAU); c.fill();
  c.strokeStyle = 'rgb(60,255,0)'; c.lineWidth = 5; c.beginPath(); c.moveTo(4, 190); c.quadraticCurveTo(24, 110, 78, 78); c.stroke();
  c.beginPath(); c.arc(80, 77, 7, 0, TAU); c.fill();
  return cv;
}
