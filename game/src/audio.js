// All sound is synthesized with WebAudio: engine hum, countdown beeps, pickups,
// rockets, spins and the finish fanfare. No audio files, no network.

let ctx = null;
let master = null;
let engineOsc = null;
let engineGain = null;
export let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  // Little two-stroke engine: sawtooth + sub sine through a lowpass.
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineOsc.frequency.value = 70;
  const sub = ctx.createOscillator();
  sub.type = 'square';
  sub.frequency.value = 35;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(filter);
  sub.connect(filter);
  filter.connect(engineGain);
  engineGain.connect(master);
  engineOsc.start();
  sub.start();
  engineOsc._sub = sub;
}

export function setEngine(speedFrac, racing) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  const f = 65 + speedFrac * 215;
  engineOsc.frequency.setTargetAtTime(f, t, 0.05);
  engineOsc._sub.frequency.setTargetAtTime(f / 2, t, 0.05);
  engineGain.gain.setTargetAtTime(muted || !racing ? 0 : 0.045 + speedFrac * 0.05, t, 0.08);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function tone(freq, dur, type = 'sine', vol = 0.22, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, vol = 0.25, freq = 1200, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(t0);
}

export const sfx = {
  countBeep() { tone(440, 0.16, 'square', 0.16); },
  goBeep() { tone(880, 0.5, 'square', 0.2); tone(1320, 0.5, 'sine', 0.12); },
  pickup() { tone(660, 0.09, 'sine', 0.2); tone(990, 0.12, 'sine', 0.2, null, 0.07); tone(1320, 0.16, 'sine', 0.16, null, 0.14); },
  boost() { noiseBurst(0.5, 0.3, 700); tone(220, 0.45, 'sawtooth', 0.1, 660); },
  rocket() { noiseBurst(0.7, 0.28, 1600); tone(500, 0.6, 'sawtooth', 0.08, 1400); },
  boom() { noiseBurst(0.45, 0.45, 300); tone(120, 0.4, 'sine', 0.35, 40); },
  spin() { tone(700, 0.5, 'triangle', 0.2, 180); },
  oil() { tone(300, 0.25, 'sine', 0.16, 120); },
  shield() { tone(520, 0.2, 'sine', 0.16, 780); tone(1040, 0.25, 'sine', 0.1, null, 0.1); },
  bump() { noiseBurst(0.12, 0.25, 500); },
  driftBoost() { noiseBurst(0.35, 0.25, 900); tone(330, 0.3, 'sawtooth', 0.09, 770); },
  lap() { tone(784, 0.14, 'triangle', 0.2); tone(1047, 0.22, 'triangle', 0.2, null, 0.12); },
  finalLap() { [659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.2, null, i * 0.13)); },
  wrongWay() { tone(392, 0.15, 'square', 0.12); tone(392, 0.15, 'square', 0.12, null, 0.2); },
  fanfare() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.32, 'triangle', 0.22, null, i * 0.16)); },
  click() { tone(700, 0.06, 'sine', 0.14); },
};
