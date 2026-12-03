(function () {
  'use strict';

  let context;
  let master;
  let body;
  let impactMix;
  let impactNoise;
  let enabled = false;
  let timer;
  let step = 0;
  let switchId = 0;
  const lastCue = new Map();
  const beat = 510;
  // D minor pentatonic. Each phrase leaves room between the response and the next bass note.
  const melody = [
    [50, 1.8, 38], [57, .85], [60, 1.10], [55, 1.45], [null, 1.35],
    [53, .85], [57, 1.30], [62, 1.60, 43], [60, 1.10], [57, 1.55], [null, 1.10],
    [55, .90], [53, 1.15], [50, 2.10, 38], [null, 1.50],
  ];
  const effects = {
    draw: { notes: [53, 57], space: .05, duration: .26, volume: .12 },
    reroll: { notes: [60, 55, 57], space: .046, duration: .25, volume: .116 },
    'reel-start': { wood: [.78, .96], space: .061, volume: .108 },
    'reel-stop': { wood: [1.03], volume: .24, cooldown: .049 },
    'near-line': { notes: [57, 60], space: .084, duration: .26, volume: .108, type: 'sine' },
    nudge: { wood: [.87], volume: .138, cooldown: .072 },
    'hold-column': { notes: [57], wood: [.84], space: .043, duration: .17, volume: .075 },
    place: { notes: [57], space: .065, duration: .35, volume: .145 },
    undo: { notes: [53, 50], space: .045, duration: .26, volume: .112 },
    feed: { notes: [48, 53, 57, 62], space: .049, duration: .39, volume: .118 },
    gild: { chimes: [62, 69], space: .13, volume: .156 },
    'free-spin': { notes: [60, 67], chimes: [74], space: .083, duration: .30, volume: .105, cooldown: .25 },
    promote: { notes: [50, 57, 62], chimes: [69], space: .071, duration: .35, volume: .122 },
    ward: { notes: [43, 50], chimes: [55], space: .055, duration: .31, volume: .097, cooldown: .32 },
    heal: { notes: [57, 62], space: .053, duration: .25, volume: .074, type: 'sine', cooldown: .32 },
    burst: { notes: [41, 48], wood: [.61], space: .040, duration: .38, volume: .118, cooldown: .27 },
    'attack-mountain': { wood: [.49], volume: .064, cooldown: .095 },
    'attack-wind': { wood: [1.59], volume: .053, cooldown: .065 },
    'attack-water': { notes: [67], volume: .046, duration: .17, type: 'sine', cooldown: .12 },
    'attack-fire': { wood: [.79], notes: [43], volume: .060, duration: .16, type: 'sine', cooldown: .12 },
    'hit-mountain': {
      cooldown: .105,
      impact(time) {
        voice(245, time, .112, .095, 'triangle', .002, 118, impactMix);
        voice(465, time, .057, .027, 'sine', .002, 306, impactMix);
        strikeNoise(time, { frequency: 680, duration: .069, volume: .12 });
      },
    },
    'hit-wind': {
      cooldown: .078,
      impact(time) {
        strikeNoise(time, { frequency: 3980, duration: .046, volume: .17, resonance: .66 });
        voice(1860, time + .004, .048, .045, 'triangle', .0014, 940, impactMix);
      },
    },
    'hit-water': {
      cooldown: .13,
      impact(time) {
        strikeNoise(time, { frequency: 790, duration: .108, volume: .108, attack: .012 });
        voice(418, time, .152, .066, 'sine', .006, 247, impactMix);
        voice(339, time + .046, .137, .024, 'sine', .011, 285, impactMix);
      },
    },
    'hit-fire': {
      cooldown: .103,
      impact(time) {
        strikeNoise(time, { frequency: 1480, duration: .083, volume: .149, resonance: .58 });
        strikeNoise(time + .022, { frequency: 2570, duration: .045, volume: .075 });
        voice(325, time, .065, .058, 'triangle', .002, 123, impactMix);
      },
    },
    'hit-fire-burst': {
      cooldown: .26,
      impact(time) {
        strikeNoise(time, { frequency: 980, duration: .129, volume: .162, resonance: .58 });
        strikeNoise(time + .017, { frequency: 2410, duration: .094, volume: .111, pan: -.62 });
        strikeNoise(time + .033, { frequency: 3170, duration: .113, volume: .106, pan: .62 });
        voice(267, time, .177, .113, 'triangle', .003, 81, impactMix);
      },
    },
    'gear-guard': {
      cooldown: .24,
      impact(time) {
        strikeNoise(time, { frequency: 590, duration: .105, volume: .125, resonance: .72 });
        voice(198, time, .138, .081, 'triangle', .002, 112, impactMix);
        voice(656, time + .012, .167, .048, 'sine', .002, 612, impactMix);
      },
    },
    'gear-bell': {
      cooldown: .18,
      impact(time) {
        strikeNoise(time, { frequency: 3890, duration: .051, volume: .155, resonance: .69 });
        strikeNoise(time + .016, { frequency: 3010, duration: .057, volume: .08, pan: -.48 });
        strikeNoise(time + .031, { frequency: 3390, duration: .054, volume: .085, pan: .48 });
      },
    },
    'gear-ember': {
      cooldown: .17,
      impact(time) {
        strikeNoise(time, { frequency: 1870, duration: .094, volume: .132, resonance: .61 });
        strikeNoise(time + .033, { frequency: 2810, duration: .082, volume: .08 });
        voice(295, time, .106, .080, 'triangle', .002, 151, impactMix);
      },
    },
    'lantern-ward': {
      cooldown: .16,
      impact(time) {
        voice(586, time, .146, .069, 'sine', .003, 492, impactMix);
        voice(1360, time + .006, .066, .030, 'sine', .002, 1130, impactMix);
      },
    },
    'lantern-crack': {
      cooldown: .23,
      impact(time) {
        strikeNoise(time, { frequency: 2670, duration: .072, volume: .103, resonance: .69 });
        strikeNoise(time + .024, { frequency: 1540, duration: .082, volume: .071 });
        voice(605, time + .006, .193, .076, 'triangle', .002, 198, impactMix);
      },
    },
    'hit-enemy': {
      cooldown: .09,
      impact(time) {
        strikeNoise(time, { frequency: 1200, duration: .052, volume: .086, resonance: .68 });
        voice(333, time, .061, .062, 'triangle', .0018, 171, impactMix);
      },
    },
    'hit-enemy-heavy': {
      cooldown: .17,
      impact(time) {
        strikeNoise(time, { frequency: 1040, duration: .095, volume: .151, resonance: .62 });
        voice(179, time, .146, .104, 'triangle', .002, 70, impactMix);
        voice(502, time + .008, .064, .033, 'sine', .003, 303, impactMix);
      },
    },
    surge: { notes: [38, 45, 50], wood: [.62], space: .039, duration: .47, volume: .165 },
    'surge-strike': { notes: [38, 45, 53], wood: [.52], chimes: [62], space: .064, duration: .42, volume: .144, cooldown: .26 },
    start: { notes: [43, 50], space: .09, duration: .46, volume: .167 },
    combo: { notes: [48, 55, 60], space: .068, duration: .52, volume: .16 },
    scarlet: { notes: [50, 60, 65, 69], space: .08, duration: .63, volume: .154 },
    'elite-arrival': { notes: [43, 48, 50], space: .105, duration: .57, volume: .16 },
    'boss-arrival': { notes: [38, 45, 53], space: .125, duration: .74, volume: .185 },
    frenzy: { notes: [41, 48, 55, 60], space: .073, duration: .49, volume: .167 },
    breach: { notes: [40, 38], space: .062, duration: .44, volume: .169 },
    clear: { notes: [53, 57, 62], space: .086, duration: .60, volume: .14 },
    reward: { notes: [60, 67, 72], space: .056, duration: .39, volume: .12 },
    speed: { notes: [57, 62], space: .038, duration: .21, volume: .105 },
    win: { notes: [50, 57, 62, 69], space: .155, duration: .94, volume: .171 },
    loss: { notes: [50, 45, 38], space: .156, duration: .86, volume: .165 },
  };

  function decayGain(time, duration, volume, attack) {
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(.0001, time);
    envelope.gain.exponentialRampToValueAtTime(volume, time + attack);
    envelope.gain.exponentialRampToValueAtTime(.0001, time + duration);
    return envelope;
  }

  function voice(frequency, time, duration, volume, type, attack, finish = frequency, output = body) {
    const tone = context.createOscillator();
    const envelope = decayGain(time, duration, volume, attack);
    tone.type = type;
    tone.frequency.setValueAtTime(frequency, time);
    if (finish !== frequency) tone.frequency.exponentialRampToValueAtTime(finish, time + duration * .75);
    tone.connect(envelope).connect(output);
    tone.onended = () => {
      tone.disconnect();
      envelope.disconnect();
    };
    tone.start(time);
    tone.stop(time + duration + .03);
  }

  function strikeNoise(time, { frequency, duration, volume, attack = .002, resonance = .85, pan = 0 }) {
    if (!impactNoise) {
      const frames = Math.ceil(context.sampleRate * .28);
      impactNoise = context.createBuffer(1, frames, context.sampleRate);
      const samples = impactNoise.getChannelData(0);
      for (let i = 0; i < frames; i++) samples[i] = Math.random() * 2 - 1;
    }
    const source = context.createBufferSource();
    source.buffer = impactNoise;
    const texture = context.createBiquadFilter();
    texture.type = 'bandpass';
    texture.frequency.value = frequency;
    texture.Q.value = resonance;
    const envelope = decayGain(time, duration, volume, attack);
    source.connect(texture).connect(envelope);
    const panner = pan ? context.createStereoPanner() : null;
    if (panner) {
      panner.pan.value = pan;
      envelope.connect(panner).connect(impactMix);
    } else {
      envelope.connect(impactMix);
    }
    source.onended = () => {
      source.disconnect();
      texture.disconnect();
      envelope.disconnect();
      panner?.disconnect();
    };
    source.start(time, Math.random() * .085);
    source.stop(time + duration + .018);
  }

  function pluck(note, time, duration, volume, type = 'triangle') {
    const frequency = 440 * 2 ** ((note - 69) / 12);
    voice(frequency, time, duration, volume, type, .012);
  }

  function woodTap(time, volume, pitch) {
    voice(640 * pitch, time, .056, volume, 'triangle', .002, 309 * pitch);
    voice(1430 * pitch, time, .027, volume * .34, 'sine', .0014, 850 * pitch);
  }

  function chime(note, time, volume) {
    const frequency = 440 * 2 ** ((note - 69) / 12);
    voice(frequency, time, .78, volume, 'sine', .003);
    voice(frequency * 2.49, time, .40, volume * .35, 'sine', .002);
    voice(frequency * 3.88, time, .21, volume * .14, 'sine', .0016);
  }

  function audible() {
    return enabled && !document.hidden && context?.state === 'running';
  }

  function cadence() {
    if (!audible()) return;
    const time = context.currentTime + .014;
    const [note, beats, bass] = melody[step];
    if (note !== null) pluck(note, time, .94, .082);
    if (bass) pluck(bass, time + .045, 1.55, .064, 'sine');
    step = (step + 1) % melody.length;
    timer = window.setTimeout(cadence, beats * beat);
  }

  function syncPlayback() {
    window.clearTimeout(timer);
    if (!context) return;
    const active = audible();
    const now = context.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(active ? .72 : 0, now, .032);
    if (active) timer = window.setTimeout(cadence, 275);
  }

  async function setEnabled(value) {
    const setting = ++switchId;
    if (!value) {
      enabled = false;
      syncPlayback();
      return false;
    }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return false;
    if (!context) {
      context = new Audio();
      master = context.createGain();
      master.gain.value = 0;
      body = context.createBiquadFilter();
      body.type = 'lowpass';
      body.frequency.value = 1560;
      body.connect(master).connect(context.destination);
      // Keep dense hits under control while letting the arrow's transient through.
      impactMix = context.createDynamicsCompressor();
      impactMix.threshold.value = -16;
      impactMix.knee.value = 10;
      impactMix.ratio.value = 5;
      impactMix.attack.value = .002;
      impactMix.release.value = .075;
      impactMix.connect(master);
      context.addEventListener('statechange', syncPlayback);
    }
    try {
      if (context.state !== 'running') await context.resume();
    } catch {
      if (setting === switchId) {
        enabled = false;
        syncPlayback();
      }
      return enabled;
    }
    if (setting !== switchId) return enabled;
    enabled = true;
    syncPlayback();
    return enabled;
  }

  function cue(event) {
    if (!audible() || !Object.hasOwn(effects, event)) return;
    const { notes = [], wood = [], chimes = [], space = 0, duration, volume, type, cooldown = .10, impact } = effects[event];
    const now = context.currentTime;
    if (now - (lastCue.get(event) ?? -1) < cooldown) return;
    lastCue.set(event, now);
    const time = now + .008;
    if (impact) {
      impact(time);
      return;
    }
    for (const [index, note] of notes.entries()) {
      pluck(note, time + index * space, duration, volume, type);
    }
    for (const [index, pitch] of wood.entries()) {
      woodTap(time + index * space, volume, pitch);
    }
    for (const [index, note] of chimes.entries()) {
      chime(note, time + (notes.length + index) * space, volume);
    }
  }

  document.addEventListener('visibilitychange', () => {
    syncPlayback();
    if (enabled && !document.hidden && context.state !== 'running') {
      context.resume().then(syncPlayback).catch(() => {});
    }
  });

  globalThis.InkPassSound = { setEnabled, cue };
})();
