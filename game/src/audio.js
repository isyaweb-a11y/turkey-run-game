// All sound is synthesised with WebAudio: no audio files are shipped, nothing loads over
// the network, and the game stays silent until the player first interacts with the page.
export function createAudio() {
  let context = null;
  let muted = false;
  let master = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
    } catch {
      context = null;
    }
    return context;
  }

  /** A short tone that slides from `from` Hz to `to` Hz over `seconds`, shaped `type`. */
  function tone(from, to, seconds, type, when = 0) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const start = ctx.currentTime + when;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + seconds);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(1, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.05);
  }

  function noise(seconds, when = 0) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const start = ctx.currentTime + when;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.5, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    source.connect(gain);
    gain.connect(master);
    source.start(start);
  }

  return {
    /** Call from any user gesture so the browser lets sound play. */
    unlock() {
      const ctx = ensure();
      if (ctx !== null && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    gobble() {
      // Two quick descending clucks, the turkey's hello.
      tone(520, 300, 0.09, 'square');
      tone(430, 260, 0.11, 'square', 0.1);
    },
    jump() {
      tone(300, 640, 0.16, 'sine');
    },
    collect() {
      tone(880, 880, 0.07, 'triangle');
      tone(1318, 1318, 0.1, 'triangle', 0.07);
    },
    feather() {
      tone(660, 990, 0.1, 'triangle');
      tone(990, 1320, 0.1, 'triangle', 0.09);
      tone(1320, 1760, 0.14, 'triangle', 0.18);
    },
    hit() {
      noise(0.22);
      tone(160, 55, 0.28, 'sawtooth');
    },
    alarm() {
      // The farmer is right behind you: two warning blasts.
      tone(740, 740, 0.12, 'square');
      tone(740, 740, 0.12, 'square', 0.16);
    },
    caught() {
      tone(392, 392, 0.16, 'triangle');
      tone(330, 330, 0.16, 'triangle', 0.16);
      tone(262, 196, 0.34, 'triangle', 0.32);
    },
    escaped() {
      // A little fanfare for the bird that got away.
      const notes = [523, 659, 784, 1047];
      notes.forEach((note, index) => tone(note, note, 0.18, 'triangle', index * 0.13));
      tone(1319, 1319, 0.4, 'triangle', 0.52);
    },
  };
}
