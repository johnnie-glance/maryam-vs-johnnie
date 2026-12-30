// All sound is made in code. Whisper mode keeps everything very low and swaps the cry for a small whimper,
// in case there is a real baby asleep next door.
let AC, master, musicOn = true, soundOn = true, whisper = true, musicGain, tension = 0;
const setVolume = () => { if (AC) master.gain.setTargetAtTime(whisper ? .09 : .5, AC.currentTime, .05); };
function audio() {
  if (AC) { AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = whisper ? .09 : .5; master.connect(AC.destination);
    musicGain = AC.createGain(); musicGain.gain.value = .3; musicGain.connect(master); tune();
  } catch {}
}
function tone(f, d = .2, { type = 'triangle', v = .3, to, at = 0, out } = {}) {
  if (!AC || (!soundOn && !out)) return;
  const t = AC.currentTime + at, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(g).connect(out || master); o.start(t); o.stop(t + d + .05);
}
function hiss(d, f, v = .3, at = 0, q = 1) {
  if (!AC || !soundOn) return;
  const t = AC.currentTime + at, n = AC.sampleRate * d | 0, b = AC.createBuffer(1, n, AC.sampleRate), a = b.getChannelData(0);
  for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n);
  const s = AC.createBufferSource(), l = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = b; l.type = 'bandpass'; l.frequency.value = f; l.Q.value = q; g.gain.value = v; s.connect(l).connect(g).connect(master); s.start(t);
}
function wail(at, v) {
  const t = AC.currentTime + at, o = AC.createOscillator(), l = AC.createOscillator(), lg = AC.createGain(), b = AC.createBiquadFilter(), g = AC.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(380, t); o.frequency.linearRampToValueAtTime(560, t + .2); o.frequency.linearRampToValueAtTime(400, t + .7);
  l.frequency.value = 9; lg.gain.value = 22; l.connect(lg).connect(o.frequency); b.type = 'bandpass'; b.frequency.value = 1150; b.Q.value = 1.4;
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .1); g.gain.linearRampToValueAtTime(.0001, t + .75);
  o.connect(b).connect(g).connect(master); o.start(t); l.start(t); o.stop(t + .8); l.stop(t + .8);
}
const FX = {
  step: n => { tone(330 * 2 ** ([0, 2, 4, 7, 9, 12][n % 6] / 12), .18, { v: .35 }); hiss(.05, 900, .15); },
  back: () => tone(300, .25, { to: 180, v: .3 }),
  Creak: () => { for (let i = 0; i < 7; i++) tone(140 + i * 14 + Math.random() * 30, .06, { type: 'sawtooth', v: .16, at: i * .06 }); },
  Squeak: () => { tone(700, .14, { type: 'square', v: .1, to: 1500 }); tone(1400, .18, { type: 'square', v: .1, to: 600, at: .15 }); },
  Crunch: () => { for (let i = 0; i < 5; i++) hiss(.05, 1800 + Math.random() * 2500, .7, i * .05, 3); },
  cry: () => { if (AC && soundOn) for (let k = 0; k < (whisper ? 1 : 3); k++) wail(k * .85, whisper ? .2 : .4); },
  gasp: () => { hiss(.35, 1500, .4); tone(92, 1.6, { type: 'sawtooth', v: .12, to: 87 }); tone(98, 1.6, { type: 'sawtooth', v: .1, to: 101 }); },
  phew: () => hiss(.9, 700, .35), click: () => { hiss(.04, 3000, .8); tone(180, .05, { type: 'square', v: .2 }); },
  heart: v => { tone(62, .16, { type: 'sine', v, to: 42 }); tone(56, .2, { type: 'sine', v: v * .8, to: 38, at: .19 }); },
  shh: () => hiss(1.1, 4200, .35),
  card: () => [0, 4, 7, 12].forEach((n, i) => tone(392 * 2 ** (n / 12), .3, { at: i * .08, v: .25 })),
  both: () => [0, 4, 7].forEach((n, i) => tone(523 * 2 ** (n / 12), .22, { at: i * .07, v: .25 })),
  one: () => { tone(440, .16, { v: .25 }); tone(587, .22, { at: .1, v: .25 }); },
  none: () => { tone(260, .2, { v: .25 }); tone(196, .35, { at: .16, v: .25 }); },
  win: () => [0, 0, 0, 5, 9, 7, 9, 12, 17].forEach((n, i) => { tone(392 * 2 ** (n / 12), .35, { type: 'square', at: i * .14, v: .12 }); tone(196 * 2 ** (n / 12), .35, { at: i * .14, v: .25 }); }),
  tap: () => tone(620, .07, { v: .2 }) };
// a tiptoeing plucked lullaby loop
const BASS = [0, null, 7, null, 5, null, 7, 4, 2, null, 9, null, 7, null, -1, null], LEAD = [null, null, 12, null, null, 16, 14, null, null, null, 17, null, 16, 14, null, 11];
function tune() {
  let next = AC.currentTime + .1, beat = 0;
  setInterval(() => {
    if (AC.state != 'running') return; if (next < AC.currentTime) next = AC.currentTime + .05;
    while (next < AC.currentTime + .4) {
      if (musicOn) { const at = next - AC.currentTime, i = beat % 16, b = BASS[i], l = LEAD[i];
        if (b != null) tone(110 * 2 ** (b / 12), .22, { at, v: .5, out: musicGain });
        if (l != null && beat % 64 >= 16) tone(220 * 2 ** (l / 12), .3, { type: 'sine', at, v: .35, out: musicGain }); }
      beat++; next += .31 - tension * .12;
    }
  }, 120);
}
