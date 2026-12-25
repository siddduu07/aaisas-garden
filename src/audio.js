// A small original music-box piece, synthesised live.
let ac, out, timer, step = 0, next = 0;
const CH = [[45, 57, 60, 64], [41, 53, 57, 60], [48, 55, 60, 64], [43, 55, 59, 62]], MEL = [76, 0, 72, 74, 0, 69, 72, 0, 77, 0, 76, 72, 0, 69, 67, 0, 79, 0, 76, 72, 0, 74, 76, 0, 74, 71, 0, 67, 71, 0, 74, 0];
const hz = m => 440 * 2 ** ((m - 69) / 12);
function tone(type, m, t, a, d, v, dest = out) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = hz(m); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); o.connect(g).connect(dest); o.start(t); o.stop(t + a + d + .05); }
function tick() {
  while (next < ac.currentTime + .4) {
    const b = step % 32, bar = Math.floor(b / 8);
    if (b % 8 === 0) for (const n of CH[bar]) tone('triangle', n, next, .7, 2.6, .05);
    if (b % 2 === 0) tone('sine', CH[bar][1 + (b / 2) % 3] + 12, next, .01, .9, .05);
    if (MEL[b]) { tone('sine', MEL[b], next, .005, 1.5, .11); tone('sine', MEL[b] + 12, next, .005, .7, .035); }
    next += .3; step++;
  }
}
export const audio = {
  muted: false,
  start() { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = this.muted ? 0 : .8; const dl = ac.createDelay(1), fb = ac.createGain(); dl.delayTime.value = .42; fb.gain.value = .34; out.connect(ac.destination); out.connect(dl); dl.connect(fb).connect(dl); fb.connect(ac.destination); }
    ac.resume(); step = 0; next = ac.currentTime + .1; clearInterval(timer); timer = setInterval(tick, 120); } catch (e) { } },
  sparkle() { if (!ac) return; for (let i = 0; i < 16; i++) tone('sine', [72, 76, 79, 81, 84, 88][i % 6] + (i > 7 ? 12 : 0), ac.currentTime + i * .1, .005, .8, .035); },
  bell(p) { if (ac) tone('sine', [72, 76, 79, 81, 84, 88][Math.floor(p * 5.99)], ac.currentTime, .005, 1.4, .09); },
  mute(m) { this.muted = m; if (ac) out.gain.setTargetAtTime(m ? 0 : .8, ac.currentTime, .05); }
};
document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });
