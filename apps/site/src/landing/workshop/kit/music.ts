/**
 * The radio's music, made as it plays: a handful of tracks, each a loop the radio turns through
 * chord by chord, played on one kit of instruments. The radio plays one track at a time, from its
 * first bar, and says where its beat is, so the speakers thump and the robots can dance to it.
 */
export interface Music {
  /** Schedules the notes due in the next moment; call it every frame while the radio plays. */
  readonly play: () => void;
  /** Starts the track again from its first bar, as when the radio is turned on. */
  readonly restart: () => void;
  /** Where the beat is: 1 as the kick lands, falling to 0 by the next. */
  readonly beat: () => number;
  /** How many beats have gone by since the track started, counting the one under way as a share; 0 before it starts. */
  readonly beats: () => number;
  /** Turns to another track, wrapping round the list, and plays it from its first bar, cutting off what the last one had queued. */
  readonly choose: (index: number) => void;
  /** Which track is playing, by its place in the list. */
  readonly track: () => number;
}

/** A chord a track turns through: the bass's root, and the notes its keys, stabs and pads play, as semitones above A2. */
export interface Chord {
  readonly root: number;
  readonly notes: ReadonlyArray<number>;
}

/** A track's echo: how many sixteenths it repeats after, how much of each repeat comes back, how loud it is, and the low-pass and high-pass each repeat goes through. */
export interface Echo {
  readonly sixteenths: number;
  readonly feedback: number;
  readonly wet: number;
  readonly dark: number;
  readonly thin: number;
}

/** Where a track is as a sixteenth falls: which sixteenth of its bar, which bar from the start, the chord over it, when it plays, and how long a sixteenth lasts. */
export interface Moment {
  readonly step: number;
  readonly bar: number;
  readonly chord: Chord;
  readonly at: number;
  readonly sixteenth: number;
}

/** A kick's sound: how loud, the pitch it falls from and to and how fast, how long it rings, and how far the bass, keys and pads duck under it. */
export interface KickSound {
  readonly peak?: number;
  readonly high?: number;
  readonly low?: number;
  readonly drop?: number;
  readonly decay?: number;
  readonly duck?: number;
}

/** A burst of noise, for a hat, a clap, a shaker or a crackle: its filter and where, how loud and how long, and how much goes into the echo. */
export interface BurstSound {
  readonly type: BiquadFilterType;
  readonly frequency: number;
  readonly peak: number;
  readonly seconds: number;
  readonly send: number;
}

/**
 * A bass note's sound: its waves, each as its type and its pitch against the note's, how loud,
 * how many sixteenths it lasts, and its low-pass: where it starts, opens to as it's struck, closes
 * to, and how much it rings.
 */
export interface BassSound {
  readonly waves?: ReadonlyArray<readonly [OscillatorType, number]>;
  readonly peak?: number;
  readonly length?: number;
  readonly low?: number;
  readonly open?: number;
  readonly close?: number;
  readonly q?: number;
}

/** A chord stab's sound: how loud, how much goes into the echo, its low-pass closing from `open` to `close`, how long it lasts, how much the filter rings, and its wave. */
export interface StabSound {
  readonly peak?: number;
  readonly send?: number;
  readonly open?: number;
  readonly close?: number;
  readonly seconds?: number;
  readonly q?: number;
  readonly type?: OscillatorType;
}

/** A pad's sound: how long it lasts, how loud it swells, and how dark its low-pass. */
export interface PadSound {
  readonly seconds: number;
  readonly peak?: number;
  readonly bright?: number;
}

/** A sound that lasts a while at one loudness: how long, and how loud. */
export interface HeldSound {
  readonly seconds: number;
  readonly peak: number;
}

/** A robot's sung blip: its pitch from and to, how long, how loud, and the two formants it moves between, as from-and-to pairs, so it sounds like "bee-boo" or "boo-wee". */
export interface BlipSound {
  readonly from: number;
  readonly to: number;
  readonly seconds: number;
  readonly peak: number;
  readonly first: readonly [number, number];
  readonly second: readonly [number, number];
}

/** The instruments every track plays on, each scheduled at a time in the audio context's seconds. */
export interface Kit {
  readonly kick: (at: number, sound?: KickSound) => void;
  readonly burst: (at: number, sound: BurstSound) => void;
  readonly bass: (at: number, frequency: number, sound?: BassSound) => void;
  readonly stab: (at: number, notes: ReadonlyArray<number>, sound?: StabSound) => void;
  readonly pad: (at: number, notes: ReadonlyArray<number>, sound: PadSound) => void;
  readonly keys: (at: number, notes: ReadonlyArray<number>, sound: HeldSound) => void;
  readonly lead: (at: number, frequency: number, sound: HeldSound) => void;
  readonly cowbell: (at: number, peak: number) => void;
  readonly blip: (at: number, sound: BlipSound) => void;
}

/**
 * A track: its name, whether robots dance to it, its tempo in beats a minute, how far it swings
 * each off sixteenth late, as a share of a sixteenth, its echo, the chords it turns through and
 * how many bars each lasts, and what it plays on each sixteenth.
 */
export interface Track {
  readonly name: string;
  readonly dance: boolean;
  readonly tempo: number;
  readonly swing: number;
  readonly echo: Echo;
  readonly chords: ReadonlyArray<Chord>;
  readonly bars: number;
  readonly plays: (kit: Kit, moment: Moment) => void;
}

/** How far ahead notes are scheduled, in seconds. */
const ahead = 0.3;

/** A note's frequency, from its number of semitones above A2. */
const pitch = (semitones: number) => 110 * 2 ** (semitones / 12);

/** A bass's waves unless a track says otherwise: a saw, and a sine an octave under it. */
const sawAndSub: ReadonlyArray<readonly [OscillatorType, number]> = [
  ['sawtooth', 1],
  ['sine', 0.5],
];

/** A sixteenth note's length in seconds at a track's tempo. */
const sixteenthOf = (track: Track) => 60 / track.tempo / 4;

/** A closed hat on the off-beat, and a quiet ghost hat, for the techno tracks. */
const hat = { type: 'highpass', frequency: 7200, peak: 0.05, seconds: 0.07, send: 0.15 } as const;

const ghost = { type: 'highpass', frequency: 8800, peak: 0.016, seconds: 0.03, send: 0 } as const;

/**
 * Calm techno, at 118: a soft four-on-the-floor kick, hats on the off-beats with quiet ghosts
 * between, a hushed clap on two and four, a rolling off-beat bass, a dub chord stab echoing
 * through a delay, and a pad that swells over each two bars, the pad and bass ducking under the
 * kick. A minor 9, F major 9, C major 7, G 6, two bars each.
 */
const calm: Track = {
  name: 'Calm techno',
  dance: false,
  tempo: 118,
  swing: 0,
  echo: { sixteenths: 3, feedback: 0.42, wet: 0.55, dark: 2200, thin: 260 },
  bars: 2,
  chords: [
    { root: -12, notes: [12, 15, 19, 22, 26] },
    { root: -16, notes: [8, 12, 15, 19, 22] },
    { root: -9, notes: [15, 19, 22, 26] },
    { root: -14, notes: [10, 14, 17, 19] },
  ],
  plays: (kit, { step, bar, chord, at, sixteenth }) => {
    if (step % 4 === 0) kit.kick(at);

    if (step % 4 === 2) kit.burst(at, hat);
    else if (step % 2 === 1 && Math.random() < 0.4) kit.burst(at, ghost);

    if ((step === 4 || step === 12) && bar % 4 !== 0)
      kit.burst(at, { type: 'bandpass', frequency: 1500, peak: 0.03, seconds: 0.14, send: 0.4 });

    if (step % 4 === 2) kit.bass(at, pitch(chord.root + (step === 14 && bar % 2 === 1 ? 12 : 0)));

    if (step === (bar % 2 === 0 ? 3 : 10)) kit.stab(at, chord.notes);

    if (step === 0 && bar % 2 === 0) kit.pad(at, chord.notes, { seconds: sixteenth * 32 });
  },
};

/**
 * Night shift, at 112: deep, slow dub techno. A long soft kick, dark off-beat hats, a rimshot now
 * and then lost in the echo, a warm sub bass held under each half bar, and one dub chord a bar
 * echoing a long way out over a dark pad. D minor 9, held four bars, then G minor 11 and B♭
 * major 7.
 */
const night: Track = {
  name: 'Night shift',
  dance: false,
  tempo: 112,
  swing: 0,
  echo: { sixteenths: 3, feedback: 0.58, wet: 0.75, dark: 1500, thin: 320 },
  bars: 2,
  chords: [
    { root: -7, notes: [8, 12, 15, 19] },
    { root: -7, notes: [8, 12, 15, 19] },
    { root: -2, notes: [8, 13, 15, 17] },
    { root: -11, notes: [8, 12, 13, 17] },
  ],
  plays: (kit, { step, bar, chord, at, sixteenth }) => {
    if (step % 4 === 0) kit.kick(at, { peak: 0.5, high: 120, low: 42, decay: 0.55, duck: 0.3 });

    if (step % 4 === 2)
      kit.burst(at, { type: 'highpass', frequency: 6000, peak: 0.032, seconds: 0.06, send: 0.35 });
    else if (step % 2 === 1 && Math.random() < 0.2) kit.burst(at, { ...ghost, peak: 0.01 });

    if (step === 12 && bar % 2 === 1)
      kit.burst(at, { type: 'bandpass', frequency: 1200, peak: 0.024, seconds: 0.16, send: 0.9 });

    if (step === 2 || step === 10)
      kit.bass(at, pitch(chord.root), {
        waves: [
          ['sine', 1],
          ['sawtooth', 1],
        ],
        peak: 0.16,
        length: 6,
        low: 120,
        open: 380,
        close: 150,
        q: 1,
      });

    if (step === 6 || (step === 14 && bar % 2 === 1))
      kit.stab(at, chord.notes, { peak: 0.045, send: 2.2, open: 1400, close: 300, seconds: 0.3 });

    if (step === 0 && bar % 2 === 0)
      kit.pad(at, chord.notes, { seconds: sixteenth * 32, peak: 0.018, bright: 650 });
  },
};

/** When Sunrise's keys play in a bar, by the sixteenth they start on, and how many sixteenths each holds: one rhythm on even bars, another on odd. */
const sunriseKeys: readonly [ReadonlyMap<number, number>, ReadonlyMap<number, number>] = [
  new Map([
    [0, 5],
    [6, 3],
    [10, 5],
  ]),
  new Map([
    [3, 3],
    [6, 5],
    [12, 3],
  ]),
];

/** Sunrise's bass line through a bar: by sixteenth, the note against the chord's root, and how many sixteenths it holds. */
const sunriseBass: ReadonlyMap<number, readonly [number, number]> = new Map([
  [0, [0, 3]],
  [3, [0, 1]],
  [6, [7, 2]],
  [10, [12, 2]],
  [14, [0, 2]],
]);

/**
 * Sunrise, at 120, swung: warm lo-fi house. A round kick, a soft clap on two and four, closed
 * hats on the off-beats, a shaker on every sixteenth, vinyl crackle, electric-piano chords that
 * shimmer as they ring, a round bass, a faint pad, and a few high notes picked out every fourth
 * bar. F major 9, E minor 9, D minor 9, C major 9, two bars each.
 */
const sunrise: Track = {
  name: 'Sunrise',
  dance: false,
  tempo: 120,
  swing: 0.2,
  echo: { sixteenths: 3, feedback: 0.3, wet: 0.35, dark: 2600, thin: 300 },
  bars: 2,
  chords: [
    { root: -4, notes: [12, 15, 19, 22] },
    { root: -5, notes: [10, 14, 17, 21] },
    { root: -7, notes: [8, 12, 15, 19] },
    { root: -9, notes: [7, 10, 14, 17] },
  ],
  plays: (kit, { step, bar, chord, at, sixteenth }) => {
    if (step % 4 === 0) kit.kick(at, { peak: 0.48, high: 130, low: 50, decay: 0.32, duck: 0.55 });

    if (step === 4 || step === 12)
      kit.burst(at, { type: 'bandpass', frequency: 1900, peak: 0.034, seconds: 0.12, send: 0.25 });

    if (step % 4 === 2)
      kit.burst(at, { type: 'highpass', frequency: 7800, peak: 0.03, seconds: 0.05, send: 0.1 });

    kit.burst(at, {
      type: 'highpass',
      frequency: 5200,
      peak: step % 2 === 1 ? 0.012 : 0.007,
      seconds: 0.045,
      send: 0,
    });

    if (Math.random() < 0.3)
      kit.burst(at + Math.random() * sixteenth, {
        type: 'highpass',
        frequency: 3000,
        peak: 0.006 + Math.random() * 0.01,
        seconds: 0.006,
        send: 0,
      });

    const held = sunriseKeys[bar % 2]?.get(step);
    if (held !== undefined) kit.keys(at, chord.notes, { seconds: held * sixteenth, peak: 0.03 });

    const bass = sunriseBass.get(step);
    if (bass !== undefined)
      kit.bass(at, pitch(chord.root + bass[0]), {
        waves: [
          ['sine', 1],
          ['triangle', 1],
        ],
        peak: 0.13,
        length: bass[1],
        low: 220,
        open: 500,
        close: 240,
        q: 1,
      });

    const high = chord.notes[step % chord.notes.length];
    if (bar % 4 === 3 && (step === 8 || step === 11 || step === 14) && high !== undefined)
      kit.keys(at, [high + 12], { seconds: sixteenth * 2, peak: 0.022 });

    if (step === 0 && bar % 2 === 0)
      kit.pad(at, chord.notes, { seconds: sixteenth * 32, peak: 0.01, bright: 800 });
  },
};

/** Robot boogie's bass through a bar: by sixteenth, the note against the chord's root, jumping octaves, with a flat seventh to lead into the next bar. */
const boogieBass: ReadonlyMap<number, number> = new Map([
  [0, 0],
  [2, 12],
  [4, 0],
  [6, 12],
  [8, 0],
  [10, 12],
  [11, 7],
  [12, 0],
  [14, 12],
  [15, 10],
]);

/** Robot boogie's lead riff over two bars: by sixteenth from the first, its note as semitones above A2, and how many sixteenths it holds. */
const boogieRiff: ReadonlyMap<number, readonly [number, number]> = new Map([
  [0, [31, 1]],
  [2, [34, 1]],
  [3, [31, 1]],
  [6, [29, 1]],
  [7, [27, 2]],
  [10, [24, 1]],
  [11, [27, 1]],
  [12, [29, 2]],
  [16, [31, 1]],
  [18, [34, 1]],
  [19, [36, 1]],
  [20, [34, 2]],
  [24, [31, 1]],
  [26, [29, 1]],
  [27, [27, 1]],
  [30, [24, 2]],
]);

/** The formants of a robot singing "ee" and "oo". */
const ee = [300, 2300] as const;

const oo = [320, 800] as const;

/**
 * Robot boogie, at 126: the silly one the robots dance to. A punchy kick, open hats on the
 * off-beats, ghost hats between, claps on two and four with a flam to end every fourth bar, a
 * disco bass jumping octaves, bright funky stabs, a cowbell, and, by turns, the robots singing
 * "bee-boo" and a catchy square-wave riff. C, A minor 7, F, G, a bar each.
 */
const boogie: Track = {
  name: 'Robot boogie',
  dance: true,
  tempo: 126,
  swing: 0.08,
  echo: { sixteenths: 2, feedback: 0.25, wet: 0.3, dark: 3200, thin: 400 },
  bars: 1,
  chords: [
    { root: -9, notes: [10, 15, 19, 22] },
    { root: -12, notes: [12, 15, 19, 22] },
    { root: -16, notes: [12, 15, 20, 24] },
    { root: -14, notes: [10, 14, 17, 22] },
  ],
  plays: (kit, { step, bar, chord, at, sixteenth }) => {
    if (step % 4 === 0) kit.kick(at, { peak: 0.58, high: 165, low: 52, decay: 0.3, duck: 0.5 });

    if (step % 4 === 2)
      kit.burst(at, { type: 'highpass', frequency: 6800, peak: 0.04, seconds: 0.2, send: 0.1 });
    else if (step % 2 === 1)
      kit.burst(at, { type: 'highpass', frequency: 9000, peak: 0.014, seconds: 0.03, send: 0 });

    if (step === 4 || step === 12 || (step === 15 && bar % 4 === 3))
      kit.burst(at, { type: 'bandpass', frequency: 1600, peak: 0.04, seconds: 0.13, send: 0.2 });

    const bass = boogieBass.get(step);
    if (bass !== undefined)
      kit.bass(at, pitch(chord.root + bass), {
        waves: [
          ['square', 1],
          ['sawtooth', 1],
        ],
        peak: 0.11,
        length: 1.2,
        low: 200,
        open: 1400,
        close: 260,
        q: 6,
      });

    if (step === 6 || step === 14 || (step === 3 && bar % 2 === 1))
      kit.stab(at, chord.notes, {
        peak: 0.035,
        send: 0.5,
        open: 3600,
        close: 900,
        seconds: 0.14,
        q: 1.5,
      });

    if (step === 10 || (step === 3 && bar % 2 === 0)) kit.cowbell(at, 0.022);

    if (bar % 8 >= 4) {
      const note = boogieRiff.get((bar % 2) * 16 + step);
      if (note !== undefined)
        kit.lead(at, pitch(note[0]), { seconds: note[1] * sixteenth, peak: 0.026 });
    } else if (bar % 2 === 1 && step === 12)
      kit.blip(at, {
        from: pitch(15),
        to: pitch(17),
        seconds: 0.14,
        peak: 0.12,
        first: ee,
        second: oo,
      });
    else if (bar % 2 === 1 && step === 14)
      kit.blip(at, {
        from: pitch(10),
        to: pitch(15),
        seconds: 0.2,
        peak: 0.12,
        first: oo,
        second: ee,
      });
  },
};

/** The radio's tracks, in the order its buttons step through them. */
export const tracks: ReadonlyArray<Track> = [calm, night, sunrise, boogie];

/** A track's run on the radio: where its sound goes out, through its own echo, so it can be cut off as the next starts. */
interface Take {
  readonly out: GainNode;
  readonly duck: GainNode;
  readonly echo: DelayNode;
  readonly loop: GainNode;
}

/**
 * The music, playing into `into` once started: `noise` is a second of white noise for its hats,
 * claps and shakers. It plays the first track until another is chosen.
 */
export const musicOf = (context: AudioContext, into: AudioNode, noise: AudioBuffer): Music => {
  const level = context.createGain();
  level.gain.value = 0.75;
  level.connect(into);

  let index = 0;
  let next = 0;
  let step = 0;
  let origin = 0;
  let started = false;

  const current = () => tracks[index] ?? calm;

  /** A track's run: its level, the bus that ducks under the kick, and its echo, a delay through a low-pass and a high-pass feeding back into itself. */
  const takeOf = (track: Track): Take => {
    const out = context.createGain();
    out.connect(level);
    const duck = context.createGain();
    duck.connect(out);

    const echo = context.createDelay(1);
    echo.delayTime.value = sixteenthOf(track) * track.echo.sixteenths;
    const loop = context.createGain();
    loop.gain.value = track.echo.feedback;
    const dark = context.createBiquadFilter();
    dark.type = 'lowpass';
    dark.frequency.value = track.echo.dark;
    const thin = context.createBiquadFilter();
    thin.type = 'highpass';
    thin.frequency.value = track.echo.thin;
    echo.connect(dark).connect(thin).connect(loop).connect(echo);
    const wet = context.createGain();
    wet.gain.value = track.echo.wet;
    thin.connect(wet).connect(out);

    return { out, duck, echo, loop };
  };

  let take = takeOf(calm);

  /** Fades a run out fast, cutting off what it had queued and its echo's tail, and lets its nodes go once it's silent. */
  const retire = (gone: Take) => {
    gone.out.gain.setTargetAtTime(0, context.currentTime, 0.03);
    setTimeout(() => {
      gone.out.disconnect();
      gone.loop.disconnect();
    }, 1500);
  };

  /** An envelope on a gain: up to `peak` in `attack` seconds from `at`, then down to silence by `end`. */
  const envelope = (gain: GainNode, at: number, peak: number, attack: number, end: number) => {
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(peak, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
  };

  /** Sends a share of a sound into the echo. */
  const send = (from: AudioNode, share: number) => {
    if (share <= 0) return;

    const sent = context.createGain();
    sent.gain.value = share;
    from.connect(sent).connect(take.echo);
  };

  /** An oscillator at a frequency, started at `at` and stopped at `end`, for the caller to connect. */
  const tone = (type: OscillatorType, frequency: number, at: number, end: number, detune = 0) => {
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    oscillator.detune.value = detune;
    oscillator.start(at);
    oscillator.stop(end);

    return oscillator;
  };

  /** A filter of a type at a frequency, ringing by `q`. */
  const filter = (type: BiquadFilterType, frequency: number, q: number) => {
    const eq = context.createBiquadFilter();
    eq.type = type;
    eq.frequency.value = frequency;
    eq.Q.value = q;

    return eq;
  };

  const kit: Kit = {
    kick: (
      at,
      { peak = 0.55, high = 150, low = 48, drop = 0.12, decay = 0.42, duck = 0.4 } = {},
    ) => {
      const body = context.createOscillator();
      body.frequency.setValueAtTime(high, at);
      body.frequency.exponentialRampToValueAtTime(low, at + drop);
      const gain = context.createGain();
      envelope(gain, at, peak, 0.004, at + decay);
      body.connect(gain).connect(take.out);
      body.start(at);
      body.stop(at + decay + 0.03);

      take.duck.gain.setValueAtTime(duck, at);
      take.duck.gain.linearRampToValueAtTime(1, at + sixteenthOf(current()) * 3);
    },
    burst: (at, { type, frequency, peak, seconds, send: share }) => {
      const source = context.createBufferSource();
      source.buffer = noise;
      const gain = context.createGain();
      envelope(gain, at, peak, 0.002, at + seconds);
      source.connect(filter(type, frequency, type === 'bandpass' ? 1.4 : 0.7)).connect(gain);
      gain.connect(take.out);
      send(gain, share);
      source.start(at, Math.random() * 0.5);
      source.stop(at + seconds + 0.02);
    },
    bass: (
      at,
      frequency,
      {
        waves = sawAndSub,
        peak = 0.2,
        length = 1.8,
        low = 180,
        open = 620,
        close = 160,
        q = 4,
      } = {},
    ) => {
      const end = at + sixteenthOf(current()) * length;
      const eq = filter('lowpass', low, q);
      eq.frequency.setValueAtTime(low, at);
      eq.frequency.exponentialRampToValueAtTime(open, at + 0.03);
      eq.frequency.exponentialRampToValueAtTime(close, at + 0.2);
      const gain = context.createGain();
      envelope(gain, at, peak, 0.006, end);
      eq.connect(gain).connect(take.duck);
      waves.forEach(([type, ratio]) => tone(type, frequency * ratio, at, end + 0.03).connect(eq));
    },
    stab: (
      at,
      notes,
      {
        peak = 0.05,
        send: share = 1.6,
        open = 1800,
        close = 420,
        seconds = 0.22,
        q = 3,
        type = 'sawtooth',
      } = {},
    ) => {
      const eq = filter('lowpass', open, q);
      eq.frequency.setValueAtTime(open, at);
      eq.frequency.exponentialRampToValueAtTime(close, at + seconds * 0.8);
      const gain = context.createGain();
      envelope(gain, at, peak, 0.004, at + seconds);
      eq.connect(gain).connect(take.out);
      send(gain, share);
      notes.forEach((note) => tone(type, pitch(note), at, at + seconds + 0.03).connect(eq));
    },
    pad: (at, notes, { seconds, peak = 0.022, bright = 950 }) => {
      const eq = filter('lowpass', bright, 0.7);
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(peak, at + seconds * 0.35);
      gain.gain.setValueAtTime(peak, at + seconds * 0.75);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds + 0.3);
      eq.connect(gain).connect(take.duck);
      notes.forEach((note) =>
        [-6, 6].forEach((cents) =>
          tone('triangle', pitch(note), at, at + seconds + 0.35, cents).connect(eq),
        ),
      );
    },
    keys: (at, notes, { seconds, peak }) => {
      const end = at + seconds + 0.18;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(peak, at + 0.006);
      gain.gain.exponentialRampToValueAtTime(peak * 0.35, at + Math.min(0.6, seconds));
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      const shimmer = context.createGain();
      gain.connect(shimmer).connect(take.duck);
      send(shimmer, 0.3);
      const depth = context.createGain();
      depth.gain.value = 0.22;
      tone('sine', 5, at, end).connect(depth).connect(shimmer.gain);
      notes.forEach((note) => {
        tone('sine', pitch(note), at, end).connect(gain);
        const tine = context.createGain();
        tine.gain.value = 0.35;
        tine.connect(gain);
        tone('sine', pitch(note) * 2, at, end).connect(tine);
      });
    },
    lead: (at, frequency, { seconds, peak }) => {
      const end = at + seconds;
      const eq = filter('lowpass', 2800, 2);
      eq.frequency.setValueAtTime(2800, at);
      eq.frequency.exponentialRampToValueAtTime(1600, end);
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(peak, at + 0.005);
      gain.gain.setValueAtTime(peak, end - 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, end + 0.06);
      eq.connect(gain).connect(take.out);
      send(gain, 0.25);
      [-7, 7].forEach((cents) => tone('square', frequency, at, end + 0.08, cents).connect(eq));
    },
    cowbell: (at, peak) => {
      const eq = filter('bandpass', 1100, 0.9);
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(peak, at + 0.002);
      gain.gain.exponentialRampToValueAtTime(peak * 0.3, at + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);
      eq.connect(gain).connect(take.out);
      send(gain, 0.2);
      [540, 800].forEach((frequency) => tone('square', frequency, at, at + 0.32).connect(eq));
    },
    blip: (at, { from, to, seconds, peak, first, second }) => {
      const end = at + seconds;
      const gain = context.createGain();
      envelope(gain, at, peak, 0.01, end);
      gain.connect(take.out);
      send(gain, 0.35);
      const voice = tone('sawtooth', from, at, end + 0.02);
      voice.frequency.setValueAtTime(from, at);
      voice.frequency.exponentialRampToValueAtTime(to, end);
      (
        [
          [first[0], second[0]],
          [first[1], second[1]],
        ] as const
      ).forEach(([start, finish]) => {
        const eq = filter('bandpass', start, 6);
        eq.frequency.setValueAtTime(start, at);
        eq.frequency.exponentialRampToValueAtTime(finish, end);
        voice.connect(eq).connect(gain);
      });
    },
  };

  /** Plays the sixteenth `count` from the track's start, at `at`: whatever falls on it. */
  const sixteenthAt = (track: Track, count: number, at: number) => {
    const bar = Math.floor(count / 16);
    const chord = track.chords[Math.floor(bar / track.bars) % track.chords.length];
    if (chord === undefined) return;

    track.plays(kit, { step: count % 16, bar, chord, at, sixteenth: sixteenthOf(track) });
  };

  const restart = () => {
    retire(take);
    take = takeOf(current());
    step = 0;
    next = context.currentTime + 0.1;
    origin = next;
    started = true;
  };

  const beats = () => {
    const elapsed = context.currentTime - origin;

    return started && elapsed > 0 ? elapsed / (sixteenthOf(current()) * 4) : 0;
  };

  return {
    play: () => {
      const track = current();
      const sixteenth = sixteenthOf(track);
      const now = context.currentTime;
      started = true;

      if (next < now) {
        next = now + 0.05;
        origin = next - step * sixteenth;
      }

      for (; next < now + ahead; next += sixteenth, step++)
        sixteenthAt(track, step, next + (step % 2 === 1 ? track.swing * sixteenth : 0));
    },
    restart,
    beat: () => {
      const counted = beats();

      return counted > 0 ? (1 - (counted % 1)) ** 6 : 0;
    },
    beats,
    choose: (chosen) => {
      index = ((chosen % tracks.length) + tracks.length) % tracks.length;
      restart();
    },
    track: () => index,
  };
};
