// Starfall Survey — synthesized sound effects (WebAudio, no audio files).
// One job: every beep, ping and rumble the game makes, built from
// oscillators at run time. Silent until the player first interacts, and
// safe to call before the audio context exists (headless runs, screenshots).
var SF = window.SF || (window.SF = {});

SF.audio = (function buildAudio() {
  let ctx = null;
  let muted = false;
  let thrustNodes = null;

  /** Create the context on first user gesture; returns null when unavailable. */
  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch (err) {
      ctx = null;
    }
    return ctx;
  }

  /** A short tone: frequency slides from `from` to `to` over `seconds`. */
  function tone(from, to, seconds, type, gainValue, when) {
    const ac = ensure();
    if (!ac || muted) return;
    try {
      const t0 = ac.currentTime + (when || 0);
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(from, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + seconds);
      gain.gain.setValueAtTime(gainValue || 0.12, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + seconds + 0.02);
    } catch (err) {
      // Sound is garnish; a failed beep never breaks the game.
    }
  }

  return {
    /** Call from any user gesture so later sounds are allowed to play. */
    unlock: function unlock() {
      const ac = ensure();
      if (ac && ac.state === 'suspended') ac.resume().catch(function () {});
    },
    toggleMute: function toggleMute() {
      muted = !muted;
      if (muted) this.stopThrust();
      return muted;
    },
    isMuted: function isMuted() { return muted; },

    click: function click() { tone(660, 520, 0.07, 'triangle', 0.08); },
    scanStart: function scanStart() { tone(880, 1320, 0.35, 'sine', 0.10); },
    scanDone: function scanDone() {
      tone(1046, 1046, 0.12, 'sine', 0.12);
      tone(1318, 1318, 0.18, 'sine', 0.12, 0.12);
    },
    land: function land() {
      tone(392, 392, 0.15, 'triangle', 0.12);
      tone(523, 523, 0.2, 'triangle', 0.12, 0.14);
    },
    pickup: function pickup() {
      tone(523, 784, 0.12, 'sine', 0.12);
      tone(784, 1046, 0.16, 'sine', 0.12, 0.1);
    },
    dock: function dock() { tone(330, 494, 0.4, 'sine', 0.10); },
    alarm: function alarm() { tone(220, 180, 0.25, 'square', 0.07); },
    crash: function crash() { tone(160, 50, 0.35, 'sawtooth', 0.14); },
    win: function win() {
      [523, 659, 784, 1046].forEach(function (f, i) {
        tone(f, f, 0.22, 'triangle', 0.12, i * 0.16);
      });
    },
    lose: function lose() {
      [392, 330, 262, 196].forEach(function (f, i) {
        tone(f, f * 0.9, 0.3, 'triangle', 0.1, i * 0.2);
      });
    },

    /** A low looped rumble while the main engine burns. */
    startThrust: function startThrust() {
      const ac = ensure();
      if (!ac || muted || thrustNodes) return;
      try {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        const filter = ac.createBiquadFilter();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(70, ac.currentTime);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(320, ac.currentTime);
        gain.gain.setValueAtTime(0.05, ac.currentTime);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ac.destination);
        osc.start();
        thrustNodes = { osc: osc, gain: gain };
      } catch (err) {
        thrustNodes = null;
      }
    },
    stopThrust: function stopThrust() {
      if (!thrustNodes) return;
      try {
        thrustNodes.gain.gain.setValueAtTime(0.0001, thrustNodes.osc.context.currentTime);
        thrustNodes.osc.stop(thrustNodes.osc.context.currentTime + 0.1);
      } catch (err) {
        // Already stopped; nothing to do.
      }
      thrustNodes = null;
    },
  };
})();
