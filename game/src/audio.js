// Tumbleyard audio: every sound is synthesized with WebAudio.
// No audio files, no network. Created lazily on the first gesture.

let ctx = null;
let master = null;
let muted = false;
let noiseBuffer = null;

function ensureContext() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  const len = ctx.sampleRate * 0.5;
  noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return ctx;
}

export function unlockAudio() {
  ensureContext();
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.5;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const c = ensureContext();
  if (!c) return;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, c.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(slideTo, 1), c.currentTime + dur);
  g.gain.setValueAtTime(vol, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
  osc.connect(g);
  g.connect(master);
  osc.start();
  osc.stop(c.currentTime + dur + 0.02);
}

function noise(dur, vol, filterFreq, type = 'lowpass') {
  if (muted) return;
  const c = ensureContext();
  if (!c) return;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  const filter = c.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
  src.connect(filter);
  filter.connect(g);
  g.connect(master);
  src.start();
  src.stop(c.currentTime + dur + 0.02);
}

// A dull thud scaled by impact speed, 0..1.
export function playThud(strength) {
  const s = Math.min(Math.max(strength, 0), 1);
  if (s < 0.12) return;
  noise(0.09 + s * 0.08, 0.12 + s * 0.5, 300 + s * 500);
  tone(90 + s * 40, 0.1, 'sine', 0.2 + s * 0.35, 55);
}

// Wood cracking when a stack takes a hard hit.
export function playCrack() {
  noise(0.12, 0.4, 1800, 'bandpass');
  tone(220, 0.08, 'square', 0.08, 90);
}

export function playLaunch() {
  noise(0.18, 0.25, 900, 'bandpass');
  tone(180, 0.22, 'sine', 0.2, 420);
}

export function playBoom() {
  noise(0.7, 0.9, 420);
  tone(70, 0.55, 'sine', 0.7, 28);
  noise(0.25, 0.4, 3000, 'highpass');
}

export function playPop() {
  tone(520, 0.09, 'triangle', 0.25, 780);
}

export function playClick() {
  tone(660, 0.05, 'square', 0.08);
}

export function playWin() {
  const notes = [523, 659, 784, 1047, 784, 1047];
  notes.forEach((f, i) => {
    setTimeout(() => tone(f, 0.28, 'triangle', 0.28), i * 110);
  });
}

export function playLose() {
  const notes = [392, 330, 262];
  notes.forEach((f, i) => {
    setTimeout(() => tone(f, 0.32, 'triangle', 0.22), i * 160);
  });
}
