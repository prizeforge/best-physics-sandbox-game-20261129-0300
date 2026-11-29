// Synthesized sound, no audio files: every effect is a small WebAudio patch
// built on the first user gesture, so the game stays silent until played.
let audioCtx = null;
let muted = false;
let lastThud = 0;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function ctx() {
  if (!audioCtx) {
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return null;
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function noiseBuffer(ac, seconds) {
  const buffer = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function burst(ac, buffer, filterFreq, gainValue, seconds, when = 0) {
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(gainValue, ac.currentTime + when);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + when + seconds);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ac.destination);
  src.start(ac.currentTime + when);
  src.stop(ac.currentTime + when + seconds);
}

function tone(ac, freq, endFreq, gainValue, seconds, type = 'sine', when = 0) {
  const osc = ac.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime + when);
  if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(endFreq, ac.currentTime + when + seconds);
  const gain = ac.createGain();
  gain.gain.setValueAtTime(gainValue, ac.currentTime + when);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + when + seconds);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(ac.currentTime + when);
  osc.stop(ac.currentTime + when + seconds);
}

export function playThud(strength = 0.5) {
  const now = performance.now();
  if (now - lastThud < 90) return; // one thud per impact cluster, not per contact
  lastThud = now;
  if (muted) return;
  const ac = ctx();
  if (!ac) return;
  burst(ac, noiseBuffer(ac, 0.12), 320, Math.min(0.5, strength), 0.12);
  tone(ac, 90, 55, Math.min(0.4, strength * 0.7), 0.1, 'sine');
}

export function playPop() {
  if (muted) return;
  const ac = ctx();
  if (!ac) return;
  tone(ac, 520, 880, 0.18, 0.09, 'triangle');
}

export function playBoom() {
  if (muted) return;
  const ac = ctx();
  if (!ac) return;
  burst(ac, noiseBuffer(ac, 0.7), 900, 0.6, 0.7);
  tone(ac, 160, 38, 0.55, 0.6, 'sine');
}

export function playScore() {
  if (muted) return;
  const ac = ctx();
  if (!ac) return;
  tone(ac, 660, 660, 0.14, 0.08, 'triangle');
  tone(ac, 880, 880, 0.14, 0.1, 'triangle', 0.08);
}

export function playWin() {
  if (muted) return;
  const ac = ctx();
  if (!ac) return;
  const notes = [523, 659, 784, 1047];
  notes.forEach((n, i) => tone(ac, n, n, 0.2, 0.22, 'triangle', i * 0.11));
}

export function playLose() {
  if (muted) return;
  const ac = ctx();
  if (!ac) return;
  tone(ac, 392, 392, 0.18, 0.2, 'triangle');
  tone(ac, 330, 330, 0.18, 0.2, 'triangle', 0.18);
  tone(ac, 262, 247, 0.2, 0.4, 'triangle', 0.36);
}

export function playClick() {
  if (muted) return;
  const ac = ctx();
  if (!ac) return;
  tone(ac, 700, 700, 0.1, 0.05, 'square');
}
