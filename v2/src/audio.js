// ===== 소리: 파일 없이 전부 합성. 소리마다 뜻이 하나씩 있음 =====
let ac, master, mus, sfx, noiseB, lp, rainG, on = true, timer, step = 0, next = 0, mood = 'night';
const hz = n => 440 * Math.pow(2, (n - 69) / 12);
export function init() {
  if (ac) { if (ac.state !== 'running') ac.resume(); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A();
  master = ac.createGain(); master.gain.value = on ? .8 : 0; const c = ac.createDynamicsCompressor(); master.connect(c); c.connect(ac.destination);
  mus = ac.createGain(); mus.gain.value = .32; lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; mus.connect(lp); lp.connect(master); sfx = ac.createGain(); sfx.gain.value = .55; sfx.connect(master);
  noiseB = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const rn = ac.createBufferSource(); rn.buffer = noiseB; rn.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = .35; rainG = ac.createGain(); rainG.gain.value = 0; rn.connect(f); f.connect(rainG); rainG.connect(master); rn.start();
  next = ac.currentTime + .1; timer = setInterval(sched, 60);
}
export function mute(v) { on = !v; if (master) master.gain.setTargetAtTime(on ? .8 : 0, ac.currentTime, .05); try { localStorage.setItem('sd2.mute', v ? '1' : ''); } catch (e) { } }
export const muted = () => !on;
export function duck(v) { if (mus) mus.gain.setTargetAtTime(v ? .1 : .32, ac.currentTime, .15); }   // 멈춤 화면에서는 음악을 낮춤
export function sleep(v) { if (ac) v ? ac.suspend() : ac.resume(); }   // 다른 앱으로 가면 소리를 끔
const BUZZ = { tap: 7, no: [18, 40, 18], hit: 28, found: [14, 40, 22], send: 16, lost: 22 };
export function scene(m, rain) { mood = m; if (!ac) return; lp.frequency.setTargetAtTime(m === 'rush' ? 5200 : m === 'day' ? 3200 : 1300, ac.currentTime, .8); rainG.gain.setTargetAtTime(rain ? .05 : 0, ac.currentTime, 1); }
function tone(f, t, d, o = {}) { const v = ac.createOscillator(), g = ac.createGain(); v.type = o.type || 'sine'; v.frequency.setValueAtTime(f, t); if (o.to) v.frequency.exponentialRampToValueAtTime(o.to, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.g || .3, t + (o.a || .005)); g.gain.exponentialRampToValueAtTime(.0008, t + d); v.connect(g); g.connect(o.out || sfx); v.start(t); v.stop(t + d + .05); }
function hiss(t, d, o = {}) { const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); s.buffer = noiseB; f.type = o.type || 'highpass'; f.frequency.value = o.f || 6000; g.gain.setValueAtTime(o.g || .1, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(f); f.connect(g); g.connect(o.out || sfx); s.start(t, Math.random()); s.stop(t + d); }
// 배경 음악: 여덟 마디씩 번갈아 도는 두 가락. 붐비면 드럼이 붙고 필터가 열려 바쁨이 귀로 들림
const CH = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]], CH2 = [[57, 60, 64, 67], [55, 59, 62, 65], [53, 57, 60, 64], [55, 59, 62, 67]], ML = [72, null, 76, null, 79, 76, null, 74, null, 72, null, 69, 71, null, 67, null], ML2 = [76, null, 79, null, 81, 79, null, 76, null, 74, null, 72, 74, null, 71, null];
function sched() {
  const bpm = mood === 'rush' ? 104 : mood === 'day' ? 92 : 74, s8 = 60 / bpm / 2; if (ac.currentTime - next > 1) next = ac.currentTime;
  while (next < ac.currentTime + .2) { const b = step % 8, B2 = Math.floor(step / 64) % 2, c = (B2 ? CH2 : CH)[Math.floor(step / 8) % 4], t = next + (step % 2 ? s8 * .16 : 0);
    if (b === 0 || (b === 5 && mood !== 'night')) c.forEach((n, k) => tone(hz(n), t + k * .012, mood === 'night' ? 2.6 : 1.1, { type: 'triangle', g: .1, a: .02, out: mus })); if (b === 0 || b === 3 || (b === 6 && mood === 'rush')) tone(hz(c[0] - 12), t, .45, { type: 'sine', g: .34, out: mus });
    if (mood !== 'night') { if (b === 0 || b === 4 && mood === 'rush' || b === 5) tone(120, t, .16, { to: 45, g: .42, out: mus }); if (b === 2 || b === 6) hiss(t, .14, { f: 1800, g: .13, out: mus }); hiss(t, .04, { f: 8000, g: step % 2 ? .03 : .055, out: mus }); }
    const n = (B2 ? ML2 : ML)[(step + (Math.floor(step / 32) % 2) * 5) % 16]; if (n && (mood !== 'night' || step % 4 === 0) && Math.floor(step / 32) % 3 !== 2) tone(hz(n), t, .5, { type: 'sine', g: .085, a: .01, out: mus }); step++; next += s8; }
}
export function play(k, v = 0) {
  if (!ac || !on) return; const t = ac.currentTime; if (BUZZ[k] && navigator.vibrate && matchMedia('(pointer:coarse)').matches) navigator.vibrate(BUZZ[k]);
  if (k === 'tap') tone(620, t, .06, { g: .16, to: 760 }); else if (k === 'no') { tone(210, t, .12, { type: 'square', g: .07 }); tone(170, t + .09, .14, { type: 'square', g: .07 }); }
  else if (k === 'chime') { tone(hz(76), t, .5, { g: .15 }); tone(hz(72), t + .2, .7, { g: .15 }); }
  else if (k === 'scan') tone(1850, t, .085, { type: 'square', g: .055 });
  else if (k === 'coin') { const n = Math.min(12, v) ; tone(hz(83 + n), t, .1, { type: 'triangle', g: .2 }); tone(hz(88 + n), t + .07, .32, { type: 'triangle', g: .2 }); }   // 연속 응대일수록 음이 올라감
  else if (k === 'hit') [79, 84, 88, 91].forEach((n, i) => tone(hz(n), t + i * .055, .35, { type: 'triangle', g: .16 }));
  else if (k === 'place') { tone(330 + v * 28, t, .05, { type: 'triangle', g: .15 }); hiss(t, .03, { f: 2500, g: .04 }); }
  else if (k === 'load') { hiss(t, .16, { f: 700, type: 'lowpass', g: .4 }); tone(140, t, .1, { g: .2, to: 90 }); }
  else if (k === 'miss') { tone(392, t, .16, { type: 'triangle', g: .14 }); tone(330, t + .13, .25, { type: 'triangle', g: .14 }); }
  else if (k === 'lost') { tone(300, t, .22, { type: 'triangle', g: .18, to: 220 }); tone(220, t + .18, .4, { type: 'triangle', g: .18, to: 140 }); }
  else if (k === 'found') [64, 68, 71, 76].forEach((n, i) => tone(hz(n), t + i * .09, .5, { type: 'sine', g: .2 }));
  else if (k === 'truck') { tone(90, t, 1.2, { type: 'sawtooth', g: .05, to: 55 }); [0, .45, .9].forEach(d => tone(980, t + 1.4 + d, .2, { type: 'square', g: .025 })); }
  else if (k === 'send') { tone(523, t, .1, { type: 'triangle', g: .2 }); tone(659, t + .08, .1, { type: 'triangle', g: .2 }); tone(1046, t + .16, .4, { type: 'triangle', g: .2 }); }
  else if (k === 'stamp') { tone(95, t, .22, { g: .5, to: 48 }); hiss(t, .1, { f: 900, type: 'lowpass', g: .35 }); } else if (k === 'print') hiss(t, .05, { f: 3200, g: .09 }); else if (k === 'bell') { tone(hz(84), t, 1.1, { g: .16 }); tone(hz(91), t, .8, { g: .08 }); }
  else if (k === 'buy') { tone(hz(72), t, .12, { type: 'triangle', g: .2 }); tone(hz(79), t + .1, .3, { type: 'triangle', g: .2 }); hiss(t, .08, { f: 5000, g: .06 }); }
  else if (k === 'win') [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => tone(hz(n), t + i * .1, .9, { type: 'triangle', g: .18 })); else if (k === 'lose') [67, 63, 60, 55].forEach((n, i) => tone(hz(n), t + i * .2, .8, { type: 'triangle', g: .16 })); else if (k === 'tick') tone(1200, t, .03, { g: .08 });
}
