// Sound only: WebAudio beeps and noise, no audio files. Everything is
// synthesised, so the game loads nothing over the network. Audio starts
// only after a user gesture (the browser requires it) and M mutes it.
export function createAudio() {
  let context = null;
  let muted = false;
  let crowdGain = null;

  function ensure() {
    if (context) return context;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      context = new AC();
      crowdGain = context.createGain();
      crowdGain.gain.value = 0.0;
      crowdGain.connect(context.destination);
      // A soft looped crowd bed: filtered noise, kept very quiet.
      const len = context.sampleRate * 2;
      const buffer = context.createBuffer(1, len, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * 0.12;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      source.connect(filter);
      filter.connect(crowdGain);
      source.start();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, dur, type, vol, when = 0) {
    const ac = ensure();
    if (!ac || muted) return;
    try {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(vol, ac.currentTime + when);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + when + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(ac.currentTime + when);
      osc.stop(ac.currentTime + when + dur + 0.02);
    } catch { /* sound is decoration, never fatal */ }
  }

  function noiseBurst(dur, vol) {
    const ac = ensure();
    if (!ac || muted) return;
    try {
      const len = Math.floor(ac.sampleRate * dur);
      const buffer = ac.createBuffer(1, len, ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const source = ac.createBufferSource();
      source.buffer = buffer;
      const gain = ac.createGain();
      gain.gain.value = vol;
      const filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);
      source.start();
    } catch { /* ignore */ }
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    setCrowd(level) {
      if (crowdGain && !muted) {
        try { crowdGain.gain.setTargetAtTime(0.015 + level * 0.05, context.currentTime, 0.4); } catch { /* ignore */ }
      }
    },
    kick() { noiseBurst(0.08, 0.25); tone(140, 0.08, 'sine', 0.25); },
    pass() { tone(320, 0.07, 'triangle', 0.12); },
    whistle(times = 1) {
      for (let i = 0; i < times; i += 1) tone(2350, 0.22, 'square', 0.06, i * 0.3);
    },
    goalCheer() {
      noiseBurst(1.4, 0.5);
      tone(523, 0.35, 'triangle', 0.18);
      tone(659, 0.35, 'triangle', 0.18, 0.12);
      tone(784, 0.5, 'triangle', 0.2, 0.24);
    },
    save() { tone(880, 0.12, 'sine', 0.15); tone(660, 0.16, 'sine', 0.12, 0.1); },
  };
}
