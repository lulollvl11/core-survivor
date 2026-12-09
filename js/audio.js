const SoundFX = (() => {
  let ctx = null;

  function ensureCtx() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }

  function tone(freq, endFreq, dur, type = 'sine', vol = 0.08) {
    try {
      ensureCtx();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), ctx.currentTime + dur);
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch (e) {}
  }

  return {
    shoot: () => tone(520, 180, 0.07, 'triangle', 0.04),
    hit: () => tone(190, 70, 0.06, 'sawtooth', 0.04),
    explosion: () => tone(140, 32, 0.25, 'sawtooth', 0.1),
    pickup: () => tone(660, 990, 0.08, 'sine', 0.05),
    levelUp: () => {
      tone(440, 660, 0.12, 'triangle', 0.08);
      setTimeout(() => tone(660, 880, 0.18, 'triangle', 0.08), 90);
    },
    overdrive: () => {
      tone(120, 780, 0.45, 'sawtooth', 0.12);
      setTimeout(() => tone(300, 60, 0.5, 'sine', 0.14), 120);
    },
    dash: () => tone(380, 140, 0.12, 'sine', 0.07)
  };
})();
