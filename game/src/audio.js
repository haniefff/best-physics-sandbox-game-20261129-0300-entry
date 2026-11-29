// Tumbleworks sound: everything is synthesised with WebAudio — a filtered
// noise thud whose pitch and volume follow impact speed, a soft click when a
// part spawns, and a little chime when a level clears. No audio files, and
// nothing plays until the player first clicks (browsers require a gesture).

export function createAudio() {
  return { ctx: null, muted: false };
}

/** Create the AudioContext on the first user gesture. Safe to call often. */
export function ensureAudio(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') void audio.ctx.resume();
    return;
  }
  try {
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctor) return;
    audio.ctx = new Ctor();
  } catch {
    audio.ctx = null;
  }
}

function noiseBuffer(ctx, seconds) {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** A thud for an impact. Speed 0..~900 maps to volume and low-pass cutoff. */
export function playThud(audio, speed) {
  if (!audio.ctx || audio.muted || speed < 90) return;
  const ctx = audio.ctx;
  const t = ctx.currentTime;
  const strength = Math.min(1, speed / 700);
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx, 0.18);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 220 + strength * 700;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.25 + strength * 0.5, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(t);
  source.stop(t + 0.18);
  // A low sine knock underneath, for weight.
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(120 - strength * 40, t);
  const og = ctx.createGain();
  og.gain.setValueAtTime(0.22 * strength, t);
  og.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  osc.connect(og).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.12);
}

export function playClick(audio) {
  if (!audio.ctx || audio.muted) return;
  const ctx = audio.ctx;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.value = 660;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.07);
}

/** Three rising notes for a cleared level. */
export function playChime(audio) {
  if (!audio.ctx || audio.muted) return;
  const ctx = audio.ctx;
  [523.25, 659.25, 783.99].forEach((freq, i) => {
    const t = ctx.currentTime + i * 0.11;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.3);
  });
}
