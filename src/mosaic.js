// Turns a cut-out picture into petals: position, size and colour for each one.
const STOPS = [[0, 28, 14, 74], [.14, 62, 30, 140], [.28, 128, 36, 142], [.42, 206, 36, 104], [.55, 226, 72, 96], [.68, 240, 118, 84], [.82, 250, 164, 108], [.93, 255, 208, 164], [1, 255, 238, 218]];
function ramp(v) {
  v = Math.min(1, Math.max(0, v));
  for (let i = 1; i < STOPS.length; i++) if (v <= STOPS[i][0]) { const a = STOPS[i - 1], b = STOPS[i], t = (v - a[0]) / (b[0] - a[0]); return [1, 2, 3].map(k => a[k] + (b[k] - a[k]) * t); }
  return STOPS.at(-1).slice(1);
}
function blur(src, w, h, r) { // two box passes, edges clamped
  let a = src;
  for (let p = 0; p < 2; p++) {
    const b = new Float32Array(w * h), c = new Float32Array(w * h), n = 2 * r + 1;
    for (let y = 0; y < h; y++) { let s = 0; for (let i = -r; i <= r; i++) s += a[y * w + Math.min(w - 1, Math.max(0, i))]; for (let x = 0; x < w; x++) { b[y * w + x] = s / n; s += a[y * w + Math.min(w - 1, x + r + 1)] - a[y * w + Math.max(0, x - r)]; } }
    for (let x = 0; x < w; x++) { let s = 0; for (let i = -r; i <= r; i++) s += b[Math.min(h - 1, Math.max(0, i)) * w + x]; for (let y = 0; y < h; y++) { c[y * w + x] = s / n; s += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x]; } }
    a = c;
  }
  return a;
}
export function buildMosaic(img, cols = 78) {
  const w = 500, h = 600, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(img, 0, 0, w, h);
  const d = c.getImageData(0, 0, w, h).data, N = w * h, L = new Float32Array(N), A = new Float32Array(N), LA = new Float32Array(N);
  const list = [];
  for (let i = 0; i < N; i++) { A[i] = d[i * 4 + 3] / 255; L[i] = (.3 * d[i * 4] + .59 * d[i * 4 + 1] + .11 * d[i * 4 + 2]) / 255; LA[i] = L[i] * A[i]; if (A[i] > .6) list.push(L[i]); }
  if (list.length < 50) return null;
  list.sort((a, b) => a - b); const q = p => list[Math.floor(p * (list.length - 1))], lo = q(.02), hi = Math.max(lo + .05, q(.985));
  const med = Math.min(.8, Math.max(.2, (q(.5) - lo) / (hi - lo))), gam = Math.min(1.5, Math.max(.6, Math.log(.52) / Math.log(med)));
  const bw = blur(LA, w, h, 18), ba = blur(A, w, h, 18), V = new Float32Array(N);
  for (let i = 0; i < N; i++) { const n = Math.pow(Math.min(1, Math.max(0, (L[i] - lo) / (hi - lo))), gam); V[i] = n * .94 + .42 * (L[i] - bw[i] / Math.max(.02, ba[i])) / (hi - lo); }
  let seed = 9; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const out = [], cell = w / cols;
  const stat = (x, y, r) => { let s = 0, s2 = 0, a = 0, n = 0, R = 0, G = 0, B = 0;
    for (let j = Math.max(0, Math.floor(y - r)); j <= Math.min(h - 1, y + r); j++) for (let i = Math.max(0, Math.floor(x - r)); i <= Math.min(w - 1, x + r); i++) { const k = j * w + i; n++; a += A[k]; if (A[k] < .3) continue; s += V[k] * A[k]; s2 += V[k] * V[k] * A[k]; R += d[k * 4] * A[k]; G += d[k * 4 + 1] * A[k]; B += d[k * 4 + 2] * A[k]; }
    if (a < .01) return { a: 0 }; const m = s / a; return { a: a / n, v: m, sd: Math.sqrt(Math.max(0, s2 / a - m * m)), rgb: [R / a, G / a, B / a] }; };
  const put = (x, y, size, st) => {
    if (st.a < .08 + rnd() * .75) return;
    let v = st.v + (rnd() - .5) * .07; const p = ramp(v), l = Math.max(12, .3 * st.rgb[0] + .59 * st.rgb[1] + .11 * st.rgb[2]);
    const pl = .3 * p[0] + .59 * p[1] + .11 * p[2]; let col = p.map((q, i) => (q * .52 + Math.min(255, st.rgb[i] / l * pl) * .48) * 1.1);
    const [r, g, bl] = st.rgb, pink = Math.min(1, Math.max(0, (bl / g - .78) * 4)) * Math.min(1, Math.max(0, ((r - g) / r - .27) * 8)); if (l > 40) { const a = .7 * pink, q = Math.min(1.25, l / 105); col[0] += (222 * q - col[0]) * a; col[1] += (92 * q - col[1]) * a; col[2] += (112 * q - col[2]) * a; }
    const j = rnd(); const dark = l < 46; if (dark && v < .3 && j < .2) col = [70, 84, 214].map(q => q * (.5 + v * 1.4)); else if (dark && v < .3 && j < .3) col = [190, 40, 128].map(q => q * (.4 + v * 1.4)); else if (v > .55 && j < .035) col = [255, 176, 92];
    const b = .92 + rnd() * .16; out.push({ x: x / w - .5, y: .5 - y / h, s: size / w, c: col.map(q => Math.min(255, q * b)) });
  };
  const hh = cell * .87;
  for (let r = 0, y = hh / 2; y < h; y += hh, r++) for (let x = (r % 2 ? cell : cell / 2); x < w; x += cell) {
    const px = x + (rnd() - .5) * cell * .28, py = y + (rnd() - .5) * cell * .28, st = stat(px, py, cell * .55);
    if (!st.a) continue;
    if (st.sd > .042 && st.a > .7) for (const [ox, oy] of [[-.25, -.22], [.25, -.22], [-.25, .22], [.25, .22]]) { const qx = px + ox * cell, qy = py + oy * cell; const t = stat(qx, qy, cell * .27); if (t.sd > .055 && t.a > .8) for (const [ux, uy] of [[-.125, -.11], [.125, -.11], [-.125, .11], [.125, .11]]) { const zx = qx + ux * cell, zy = qy + uy * cell; put(zx, zy, cell * .33, stat(zx, zy, cell * .14)); } else put(qx, qy, cell * .62, t); }
    else put(px, py, cell * 1.16, st);
  }
  return out;
}
