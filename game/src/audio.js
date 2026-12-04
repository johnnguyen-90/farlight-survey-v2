// WebAudio synth — every sound is generated, no audio files.
// Engine hum, scan ping, discovery chime, impact thud, till cha-ching,
// dock clunk and the win fanfare.

export function createAudio() {
  return {
    ctx: null,
    muted: false,
    engineOsc: null,
    engineGain: null,
    enabled: false,
  };
}

function ensure(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    audio.ctx = new Ctx();
    audio.enabled = true;
  } catch (e) {
    audio.enabled = false;
  }
  return audio.ctx;
}

function tone(audio, freq, dur, type, vol, slideTo) {
  if (audio.muted) return;
  const ctx = ensure(audio);
  if (!ctx || !audio.enabled) return;
  if (ctx.state === 'suspended') ctx.resume();
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol || 0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function sfx(audio, name) {
  if (!audio || audio.muted) return;
  switch (name) {
    case 'scan': tone(audio, 880, 0.18, 'sine', 0.08, 1320); break;
    case 'discovery':
      tone(audio, 523, 0.22, 'triangle', 0.12);
      setTimeout(() => tone(audio, 784, 0.3, 'triangle', 0.12), 90);
      break;
    case 'impact': tone(audio, 90, 0.25, 'sawtooth', 0.16, 45); break;
    case 'till':
      tone(audio, 1046, 0.1, 'square', 0.06);
      setTimeout(() => tone(audio, 1318, 0.16, 'square', 0.06), 80);
      break;
    case 'dock': tone(audio, 220, 0.3, 'sine', 0.12, 110); break;
    case 'fanfare':
      [523, 659, 784, 1046].forEach((f, i) =>
        setTimeout(() => tone(audio, f, 0.4, 'triangle', 0.13), i * 130));
      break;
    case 'lose':
      [392, 330, 262].forEach((f, i) =>
        setTimeout(() => tone(audio, f, 0.4, 'sine', 0.11), i * 160));
      break;
    case 'scoop': tone(audio, 330, 0.4, 'sine', 0.05, 660); break;
    default: break;
  }
}

// Continuous engine hum while thrusting; call every frame.
export function engineHum(audio, thrusting) {
  if (audio.muted) { stopHum(audio); return; }
  const ctx = ensure(audio);
  if (!ctx || !audio.enabled) return;
  if (ctx.state === 'suspended') ctx.resume();
  if (thrusting && !audio.engineOsc) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 55;
    gain.gain.value = 0.035;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    audio.engineOsc = osc;
    audio.engineGain = gain;
  } else if (!thrusting && audio.engineOsc) {
    stopHum(audio);
  }
}

function stopHum(audio) {
  if (audio.engineOsc) {
    try { audio.engineOsc.stop(); } catch (e) { /* already stopped */ }
    audio.engineOsc = null;
    audio.engineGain = null;
  }
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.muted) stopHum(audio);
  return audio.muted;
}
