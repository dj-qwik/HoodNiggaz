/* ================= sound ================= */
// A bumping beat under the riot that gets louder as time runs out; everything else is quick
// synth sounds plus the recorded effects shared with the other levels (sfx/*.mp3).
let AC = null, master = null, muted = false;
try { muted = localStorage.getItem('blackfriday.muted') === '1'; } catch (e) {}
if (EMB) muted = !!EMB.mute;
function setMuted(m, fromMenu) {
  muted = !!m; try { if (!EMB) localStorage.setItem('blackfriday.muted', m ? '1' : '0'); } catch (e) {}
  if (master) master.gain.value = muted ? 0 : 0.5;
  $('#musicBtn').setAttribute('aria-pressed', String(!muted));
  if (EMB && !fromMenu) embPost({ t: 'mute', m: !!m });
}
function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume().catch(() => {}); return; }
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(AC.destination); } catch (e) { AC = null; return; }
  loadSamples();
  MUSIC.unlocked = true;
}
const on = () => AC && AC.state === 'running';
function tone(f, d, type = 'sine', v = 0.08, f2, delay = 0) {
  if (!on()) return;
  const t = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + d + 0.02);
}
const NOISE = {};
function noise(d, v, freq, type = 'lowpass', delay = 0) {
  if (!on()) return;
  const key = Math.round(d * 20);
  if (!NOISE[key]) { const n = AC.sampleRate * d | 0, b = AC.createBuffer(1, n, AC.sampleRate), ch = b.getChannelData(0); for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n); NOISE[key] = b; }
  const s = AC.createBufferSource(); s.buffer = NOISE[key]; const f = AC.createBiquadFilter(); f.type = type; f.frequency.value = freq;
  const g = AC.createGain(); g.gain.value = v; s.connect(f); f.connect(g); g.connect(master); s.start(AC.currentTime + delay);
}
const SAMPLES = {}, sampleAt = {};
const SAMPLE_GAIN = { grab: 0.6, jump: 0.45, dive: 0.6, steal: 0.7, window: 0.8, pickup: 0.7, panic: 0.6, screech: 0.7, engine: 0.7, slam: 0.6, tick: 0.6, go: 0.7, boing: 0.6, splat: 0.6 };
const SAMPLE_HOLD = { panic: 2.5, screech: 1.0, window: 0.15, grab: 0.05, pickup: 0.08 };
let samplesAsked = false;
function loadSamples() {
  if (samplesAsked || !AC) return; samplesAsked = true;
  Object.keys(SAMPLE_GAIN).forEach(n => {
    fetch('sfx/' + n + '.mp3').then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => new Promise((ok, no) => AC.decodeAudioData(b, ok, no))).then(buf => { SAMPLES[n] = buf; }).catch(() => {});
  });
}
function sample(n, gain = 1, rate = 0) {
  const buf = SAMPLES[n]; if (!buf || !on()) return false;
  const now = AC.currentTime; if (SAMPLE_HOLD[n] && now - (sampleAt[n] || -9) < SAMPLE_HOLD[n]) return true;
  sampleAt[n] = now;
  const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = buf; g.gain.value = (SAMPLE_GAIN[n] || 0.7) * gain;
  s.playbackRate.value = rate || (0.92 + Math.random() * 0.16);
  s.connect(g); g.connect(master); s.start(); return true;
}
const SFX = {
  gun: () => { if (!sample('shot', 0.9, 1.25 + Math.random() * 0.15)) { noise(0.08, 0.28, 3000); tone(190, 0.08, 'square', 0.05, 70); } noise(0.03, 0.12, 6000, 'highpass'); if (Math.random() < 0.15) sample('casings', 0.6); },
  empty: () => tone(1400, 0.03, 'square', 0.04),
  reload: () => { tone(500, 0.05, 'square', 0.05); noise(0.05, 0.15, 2500, 'highpass', 0.35); tone(300, 0.08, 'square', 0.06, 200, 0.7); },
  enemyGun: d => { const v = clamp(1 - d / 60, 0.05, 0.6); noise(0.06, 0.18 * v, 2200); tone(150, 0.06, 'square', 0.03 * v, 60); },
  flesh: () => { if (!sample('splat', 0.7)) noise(0.1, 0.2, 900); },
  thud: () => { tone(90, 0.2, 'sine', 0.08, 45); noise(0.12, 0.1, 380); },
  scream: () => { if (!sample('panic', 0.6)) tone(900, 0.4, 'sawtooth', 0.02, 1300); },
  tink: () => { tone(2200, 0.08, 'triangle', 0.05, 1700); tone(3100, 0.05, 'sine', 0.03); },
  metal: () => { tone(700 + Math.random() * 300, 0.07, 'square', 0.04, 400); noise(0.05, 0.15, 3500, 'highpass'); },
  boom: () => { noise(1.2, 0.55, 300); tone(70, 0.9, 'sine', 0.22, 30); noise(0.3, 0.3, 1500, 'lowpass', 0.05); },
  pickup: () => { if (!sample('pickup')) [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0.12, 'triangle', 0.06, 0, i * 0.06)); },
  door: () => { if (!sample('slam', 0.5)) tone(160, 0.2, 'square', 0.05, 90); },
  kill: m => tone(660 + Math.min(m, 8) * 70, 0.07, 'triangle', 0.05),
  civ: () => { tone(220, 0.25, 'sawtooth', 0.06, 110); tone(233, 0.25, 'sawtooth', 0.05, 116); },
  gold: () => [1319, 1568, 2093].forEach((f, i) => tone(f, 0.1, 'sine', 0.05, 0, i * 0.05)),
  tick: () => { if (!sample('tick')) tone(660, 0.15, 'square', 0.045); },
  go: () => { if (!sample('go')) tone(990, 0.35, 'square', 0.055, 1320); },
  rev: () => { if (!sample('engine', 0.9)) tone(60, 1.2, 'sawtooth', 0.08, 140); },
  screech: () => sample('screech', 0.55),
  dbl: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.18, 'square', 0.04, 0, i * 0.07)),
  pour: () => noise(0.25, 0.05, 1200, 'bandpass'),
  exhale: () => noise(0.9, 0.12, 900, 'lowpass'),
  flick: () => { tone(2600, 0.03, 'square', 0.03); noise(0.08, 0.08, 4000, 'highpass', 0.04); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'triangle', 0.08, 0, i * 0.12)),
  kick: v => { tone(120, 0.22, 'sine', 0.2 * v, 42); },
  snare: v => { noise(0.14, 0.14 * v, 1800, 'bandpass'); tone(190, 0.08, 'triangle', 0.04 * v); },
  hat: v => noise(0.03, 0.05 * v, 8000, 'highpass'),
  bass: (f, v) => { tone(f, 0.26, 'sawtooth', 0.05 * v, f * 0.98); tone(f / 2, 0.3, 'sine', 0.12 * v); },
};
// the car's sound system: 92 bpm, louder when it's wild
const BEAT = { on: false, loud: 0.3, t: 0, step: 0, thump: 0 };
const BASSLINE = [55, 0, 0, 55, 0, 0, 65.4, 0, 49, 0, 0, 49, 0, 0, 41.2, 46.2];
function beatTick(dt) {
  if (!BEAT.on || !on()) return;
  BEAT.t += dt; const SPB = 60 / 92 / 4;
  while (BEAT.t >= SPB) {
    BEAT.t -= SPB; const s = BEAT.step++ % 16, L = BEAT.loud;
    if (s === 0 || s === 7 || s === 10) { SFX.kick(0.5 + L * 0.6); BEAT.thump = 1; }
    if (BASSLINE[s]) SFX.bass(BASSLINE[s], 0.45 + L * 0.5);
    if (L > 0.25) { if (s === 4 || s === 12) SFX.snare(L); if (s % 2 === 0) SFX.hat(L * (s % 4 ? 0.6 : 1)); }
  }
}
// engine hum that follows the speed
const ENGINE = { o: null };
function engineTick(speed) {
  if (!on()) return;
  if (!ENGINE.o) {
    const o = AC.createOscillator(), o2 = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain();
    o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 220; g.gain.value = 0;
    o.connect(f); o2.connect(f); f.connect(g); g.connect(master); o.start(); o2.start(); Object.assign(ENGINE, { o, o2, g });
  }
  const t = AC.currentTime;
  ENGINE.o.frequency.setTargetAtTime(38 + speed * 3.2, t, 0.2); ENGINE.o2.frequency.setTargetAtTime(19 + speed * 1.6, t, 0.2);
  ENGINE.g.gain.setTargetAtTime(speed > 0.5 ? 0.035 : 0.018, t, 0.3);
}

/* ---------- songs: one for the menu, one for the score card (the ride itself has the car's beat) ----------
   Each file is the song's intro followed by a stretch cut on the bar lines, with the seam crossfaded, so it
   loops through Web Audio with no gap: the intro plays once, then the loop runs forever. */
const SONG_LOOPS = { bf_menu: [16.96007, 55.63943], bf_results: [40.26782, 79.80712] };
const MUSIC = { t: {}, want: null, vol: 0.6, unlocked: false };
function loadSong(n) {
  if (MUSIC.t[n] || !AC) return; const T = MUSIC.t[n] = { buf: null, src: null, g: AC.createGain() };
  T.g.gain.value = 0; T.g.connect(AC.destination);
  fetch('music/' + n + '.mp3').then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => AC.decodeAudioData(b, ok, no))).then(buf => { T.buf = buf; }).catch(() => {});
}
function startSong(n) {
  const T = MUSIC.t[n]; if (!T || !T.buf || T.src) return;
  const s = AC.createBufferSource(), L = SONG_LOOPS[n]; s.buffer = T.buf;
  if (L) { s.loop = true; s.loopStart = L[0]; s.loopEnd = L[1]; }
  s.connect(T.g); s.start(); T.src = s;
}
function stopSong(n) { const T = MUSIC.t[n]; if (T && T.src) { try { T.src.stop(); } catch (e) {} T.src.disconnect(); T.src = null; } }
function playMusic(n, fromTop) {
  if (fromTop && n && MUSIC.want !== n) stopSong(n);
  MUSIC.want = n;
}
function musicTick(dt) {
  if (!AC || !MUSIC.unlocked) return;
  Object.keys(SONG_LOOPS).forEach(loadSong);
  for (const n in MUSIC.t) {
    const T = MUSIC.t[n], want = n === MUSIC.want, target = want && !muted ? MUSIC.vol : 0;
    if (want && !T.src && T.buf) startSong(n);
    const v = T.g.gain.value, nv = clamp(v + clamp(target - v, -dt * 0.7, dt * 0.9), 0, 1);
    T.g.gain.value = nv;
    if (!want && T.src && nv < 0.003) stopSong(n);   // gone quiet: stop, so it starts from the top next time
  }
}
