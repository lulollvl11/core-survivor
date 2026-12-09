window.CS = window.CS || {};

window.CS.Audio = (() => {
  let audioCtx = null;
  let muted = false;

  function unlock() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
  }

  function tone(freq, endFreq, dur, type = "sine", vol = 0.08, delay = 0) {
    if (muted || !audioCtx) return;
    try {
      const now = audioCtx.currentTime + delay;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
      }
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    } catch (e) {}
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted: () => muted,
    shoot() { tone(540, 210, 0.065, "triangle", 0.045); },
    hit() { tone(190, 95, 0.05, "sawtooth", 0.035); },
    kill(boss = false) {
      if (boss) {
        tone(140, 28, 0.55, "sawtooth", 0.16);
        tone(90, 22, 0.65, "square", 0.12, 0.05);
      } else {
        tone(165, 45, 0.14, "sawtooth", 0.07);
      }
    },
    gem(combo = 0) {
      const base = Math.min(1150, 520 + combo * 28);
      tone(base, base * 1.25, 0.07, "sine", 0.05);
    },
    dash() {
      tone(220, 680, 0.16, "sine", 0.1);
      tone(480, 140, 0.22, "triangle", 0.08);
    },
    hurt() {
      tone(130, 55, 0.2, "sawtooth", 0.11);
    },
    levelup() {
      tone(440, 440, 0.1, "triangle", 0.08, 0);
      tone(554, 554, 0.1, "triangle", 0.08, 0.08);
      tone(659, 659, 0.12, "triangle", 0.08, 0.16);
      tone(880, 880, 0.24, "triangle", 0.1, 0.24);
    },
    buy() {
      tone(620, 930, 0.12, "sine", 0.08);
    }
  };
})();
