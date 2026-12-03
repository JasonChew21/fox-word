const phrase = [62, null, 69, 71, 74, null, 76, 74, 69, null, 67, 64, 62, null, 64, null, 67, 69, 64, null, 62, null, 57, null];

export function createSound(enabled) {
  let on = enabled;
  let context;
  let master;
  let cursor = 0;
  let next = 0;

  function activate() {
    if (!on) return;
    const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Audio) return;
    if (!context) {
      context = new Audio();
      master = context.createGain();
      master.gain.value = 0.64;
      master.connect(context.destination);
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
  }

  function tone(note, when, duration, loudness, type = 'sine') {
    const wave = context.createOscillator();
    wave.type = type;
    wave.frequency.value = 440 * 2 ** ((note - 69) / 12);
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0.0001, when);
    envelope.gain.exponentialRampToValueAtTime(loudness, when + 0.017);
    envelope.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    wave.connect(envelope);
    envelope.connect(master);
    wave.start(when);
    wave.stop(when + duration + 0.01);
  }

  return {
    activate,
    get enabled() { return on; },
    toggle() {
      on = !on;
      if (on) activate();
      if (master) master.gain.setTargetAtTime(on ? 0.64 : 0, context.currentTime, 0.045);
      return on;
    },
    tick(playing) {
      if (!playing || !on || context?.state !== 'running' || context.currentTime < next - 0.11) return;
      const at = Math.max(context.currentTime + 0.025, next);
      const note = phrase[cursor % phrase.length];
      if (note) {
        tone(note, at, 0.81, 0.055, 'triangle');
        tone(note + 12, at, 0.31, 0.016);
        tone(note - 12, at + 0.05, 1.18, 0.025);
      }
      cursor += 1;
      next = at + (cursor % 4 === 0 ? 0.82 : 0.56);
    },
    cue(name) {
      if (!on || context?.state !== 'running') return;
      const now = context.currentTime + 0.01;
      const sequences = {
        order: [43, 59], clash: [35, 31], capture: [55, 62, 67], alarm: [46, 38],
        doctrine: [62, 67, 74], signal: [43, 50, 55, 62], win: [55, 62, 67, 74], loss: [52, 48, 43],
      };
      const sequence = sequences[name];
      if (!sequence) return;
      for (const [index, note] of sequence.entries()) {
        const brief = name === 'order' || name === 'clash' || name === 'alarm';
        tone(note, now + index * (brief ? 0.046 : 0.092), brief ? 0.23 : 0.64, index === 0 ? 0.18 : 0.12, brief ? 'triangle' : 'sine');
      }
    },
  };
}
