// audio.js — every sound in STUMP THE BOT is made here, live, by the
// WebAudio API: no audio files, no network, nothing to download.
//
// One shared master bus (high-pass to cut rumble, then a gentle compressor so
// stacked sounds never clip), one reused white-noise buffer, and a small set of
// named sounds. Each repeated sound gets a random pitch wobble of +/-10% so it
// never feels mechanical, and a combo of green tiles climbs in pitch, one step
// per tile, like coins in a row. Sound starts only after the player's first
// click or keypress, because browsers block audio before any interaction.
let audioCtx = null;
let masterBus = null;
let noiseBuffer = null;
let muted = false;

function ensureAudio() {
  if (audioCtx !== null) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  audioCtx = new Ctx();
  const highpass = audioCtx.createBiquadFilter();
  highpass.type = 'highpass';
  highpass.frequency.value = 35;
  const compressor = audioCtx.createDynamicsCompressor();
  compressor.threshold.value = -18;
  compressor.ratio.value = 6;
  masterBus = audioCtx.createGain();
  masterBus.gain.value = 0.5;
  masterBus.connect(highpass);
  highpass.connect(compressor);
  compressor.connect(audioCtx.destination);
  noiseBuffer = audioCtx.createBuffer(1, audioCtx.sampleRate * 2, audioCtx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return audioCtx;
}

function setMuted(value) {
  muted = value;
  if (masterBus !== null) masterBus.gain.value = value ? 0 : 0.5;
}

function isMuted() {
  return muted;
}

// One oscillator blip: a quick attack and an exponential fall to silence.
function tone(freq, dur, type, vol, when) {
  if (muted) return;
  const ctx = ensureAudio();
  if (ctx === null) return;
  const start = ctx.currentTime + (when || 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq * (1 + (Math.random() - 0.5) * 0.2);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(vol, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(gain);
  gain.connect(masterBus);
  osc.start(start);
  osc.stop(start + dur + 0.05);
}

// One burst of filtered white noise: thuds, pops and paper rustles.
function noiseBurst(dur, filterFreq, vol, when, type) {
  if (muted) return;
  const ctx = ensureAudio();
  if (ctx === null) return;
  const start = ctx.currentTime + (when || 0);
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type || 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(vol, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(masterBus);
  src.start(start);
  src.stop(start + dur + 0.05);
}

// The named sounds. Each is one small gesture, never a long clip.
const Sfx = {
  click() { tone(660, 0.06, 'square', 0.12); },
  keyTap() { tone(520, 0.05, 'square', 0.10); },
  flip() { noiseBurst(0.09, 2400, 0.10, 0, 'bandpass'); },
  green(step) {
    // A green tile chimes, climbing one step per green in the row.
    const base = 523.25 * Math.pow(2, (step || 0) / 12);
    tone(base, 0.22, 'sine', 0.22);
    tone(base * 2, 0.12, 'sine', 0.08);
  },
  yellow() { tone(392, 0.14, 'triangle', 0.16); },
  grey() { noiseBurst(0.07, 500, 0.10); },
  invalid() { tone(140, 0.18, 'sawtooth', 0.14); tone(110, 0.2, 'sawtooth', 0.12, 0.05); },
  thinking() { tone(330, 0.08, 'sine', 0.07); tone(392, 0.08, 'sine', 0.07, 0.12); },
  solved() {
    tone(392, 0.18, 'triangle', 0.18);
    tone(311, 0.22, 'triangle', 0.18, 0.12);
    tone(233, 0.4, 'triangle', 0.18, 0.24);
  },
  stump() {
    // A little fanfare: four rising notes, then a bright chord.
    const notes = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < notes.length; i += 1) tone(notes[i], 0.22, 'triangle', 0.2, i * 0.11);
    tone(1318.5, 0.5, 'sine', 0.12, 0.48);
    tone(1568, 0.5, 'sine', 0.08, 0.48);
  },
  roundWin() {
    tone(659.25, 0.16, 'triangle', 0.18);
    tone(987.77, 0.3, 'triangle', 0.16, 0.1);
  },
  pop() { noiseBurst(0.06, 3200, 0.12, 0, 'bandpass'); },
};
