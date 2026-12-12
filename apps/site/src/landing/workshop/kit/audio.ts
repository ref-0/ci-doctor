import { type Music, musicOf, tracks } from './music';
import type { Say } from './drawings';

/**
 * A sound the workshop makes, by what made it: an arm lifting a build or setting it down, the gate
 * starting a check and how it ends, the cache press's stamp, the kicker, a build landing in the
 * bin, the bin's elevator starting down, a switch thrown and the lights coming on or going off, a
 * robot's voice, two gloves clapping, a skill's book taken to read, the money catching fire and the fire put out, an upgrade seated or broken by
 * new code, and ci-doctor's cheer when the line is fixed.
 */
export type Cue =
  | 'lift'
  | 'set'
  | 'scan'
  | 'pass'
  | 'fail'
  | 'flake'
  | 'stamp'
  | 'kick'
  | 'merge'
  | 'lower'
  | 'book'
  | 'ignite'
  | 'douse'
  | 'lever'
  | 'lightsOn'
  | 'lightsOff'
  | 'voice'
  | 'clap'
  | 'fit'
  | 'break'
  | 'cheer';

/**
 * One sound, as the workshop heard it: its cue, where across the bench it came from, and, for a
 * robot's voice, what it said and which robot, so each robot keeps its own pitch.
 */
export interface Heard {
  readonly cue: Cue;
  readonly x: number;
  readonly say?: Exclude<Say, null>;
  readonly robot?: number;
}

/**
 * What hums on under the workshop's sounds, each from 0, silent, to 1: the belt and the retry
 * loop running, robots welding, the lamps over the line buzzing, the money burning, the
 * extinguisher spraying, the elevator's siren, and how much it's day, for the birds outside by day
 * and the crickets by night.
 */
export interface Hum {
  readonly belt: number;
  readonly loop: number;
  readonly weld: number;
  readonly buzz: number;
  readonly fire: number;
  readonly spray: number;
  readonly siren: number;
  readonly day: number;
}

/**
 * The radio's music, as its buttons work it: whether it's meant to play, which it does by
 * default, though only while the workshop's sound is on; playing or pausing it alone, leaving the
 * workshop's other sounds as they are; which track it's on; turning to another, from its first
 * bar, remembered even before the sound is first turned on; and how many beats have gone by in
 * the track, or null while it can't be heard.
 */
export interface Radio {
  readonly on: () => boolean;
  readonly set: (on: boolean) => void;
  readonly track: () => number;
  readonly choose: (index: number) => void;
  readonly beats: () => number | null;
}

/** The highest pitch the workshop's sounds keep when nothing muffles them, in hertz. */
const clearest = 18000;

/**
 * The workshop's sounds, made as they play with the Web Audio API, so there's nothing to download.
 * Silent until the visitor turns them on, which a browser lets a page do only from a click or a
 * key, and then the radio plays its music too. `play` makes one sound, `hum` keeps the steady ones
 * and the music going, `extra` makes the sounds only the scene knows of, `beat` says where the
 * music's beat is, for the radio's speakers, 0 while it can't be heard, `below` muffles and hushes
 * it all as the camera goes down to the stop under the workshop, 0 not at all to 1 down there,
 * where `deep` makes a sound clear, `slow` lowers, stretches and muffles them at the rate the
 * visitor has slowed time to, 1 at its own pace, `music` works the radio,
 * `rest` fades it all out and suspends it while the workshop is out of sight, and back in once it
 * shows again, and `dispose` closes it all.
 */
export interface Sounds {
  readonly on: () => boolean;
  readonly turn: (on: boolean) => void;
  readonly play: (heard: Heard) => void;
  readonly extra: (sound: Extra, x: number, loud?: number) => void;
  readonly deep: (sound: Extra, x: number, loud?: number) => void;
  readonly below: (share: number) => void;
  readonly slow: (rate: number) => void;
  readonly hum: (hum: Hum, seconds: number) => void;
  readonly beat: () => number;
  readonly music: Radio;
  readonly rest: (away: boolean) => void;
  readonly dispose: () => void;
}

/**
 * The sounds only the scene knows of: a hard landing, the blacksmith's hammer, a machine's button
 * pressed, a robot picked up, a drone knocking into something, a drone blowing up, and the
 * charger's plug clicking into a robot's head and charging up; and what the visitor's tools make
 * in their hand: the hammer bonking a robot's head, the wrench's ratchet, the screwdriver's whirr,
 * the magnifier's glint, the oil can's squirt, a build rattling as it's shaken, a robot's giggle,
 * tickled, a drone's rotors whining up, the scanner's beam sweeping, and the camera drone's
 * shutter; what breaks: glass cracking, a cracked robot's wiring zapping, and a robot tickled too
 * hard, fizzing before it blows; a robot talking, a soft tick for each letter it types out; the overlord in
 * ci-doctor's hologram decreeing, a low buzz for each of its letters; a robot dropped down the
 * elevator's shaft, a slide whistle falling away; the steam vent hissing, a short soft puff, or
 * at full loudness a merge's long blast with the valve's clunk; a heavy box slamming down on the
 * floor, the hauler's repulsors spooling up as it rises to set off, its two-note honk, and its
 * beam humming up as it lifts the box; a sheet of
 * paper rustling as it's picked up to read or put down; a robot splashing into the paddling
 * pool, or out of it; the overlord's roar as it swells in a rage; ci-doctor's rubber duck
 * squeaking; and a robot's feet skidding on spilled oil.
 */
export type Extra =
  | 'swoop'
  | 'joint'
  | 'brake'
  | 'roll'
  | 'doors'
  | 'thud'
  | 'strike'
  | 'button'
  | 'grab'
  | 'clank'
  | 'boom'
  | 'plug'
  | 'bonk'
  | 'ratchet'
  | 'whirr'
  | 'glint'
  | 'squirt'
  | 'rattle'
  | 'giggle'
  | 'whine'
  | 'scan'
  | 'shutter'
  | 'fizz'
  | 'crack'
  | 'zap'
  | 'chatter'
  | 'decree'
  | 'whee'
  | 'steam'
  | 'slam'
  | 'honk'
  | 'lift'
  | 'beam'
  | 'rustle'
  | 'splash'
  | 'roar'
  | 'squeak'
  | 'skid';

/** How loud everything plays together, and how wide the bench spreads it across the speakers. */
const loudness = 0.42;

const spread = 7.5;

/** Each robot's voice, a little higher or lower than the next, so they don't all sound alike. */
const pitches = [1, 1.12, 0.9, 1.06, 0.84, 1.2] as const;

/** A pitch a little off true, up to a twelfth either way, so a thud or a ring struck again doesn't sound the same twice. */
const varied = () => 1 + (Math.random() - 0.5) * 0.17;

/** A note's frequency, from its number of semitones above A4. */
const note = (semitones: number) => 440 * 2 ** (semitones / 12);

/**
 * The workshop's sounds, not yet made: they start the first time the visitor turns them on.
 * `radioAt` is how far across the bench the radio stands, its music panned from there.
 */
export const soundsOf = (radioAt: number): Sounds => {
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  /** What the workshop's sounds pass through, which muffles and hushes them as the camera goes below, and whether the next sound skips it, as one made down there. */
  let upstairs: BiquadFilterNode | null = null;
  let hush: GainNode | null = null;
  let direct = false;
  let noise: AudioBuffer | null = null;
  let layers: {
    readonly belt: GainNode;
    readonly loop: GainNode;
    readonly weld: GainNode;
    readonly buzz: GainNode;
    readonly fire: GainNode;
    readonly crackle: GainNode;
    readonly spray: GainNode;
    readonly siren: GainNode;
    readonly wail: OscillatorNode;
  } | null = null;
  let music: Music | null = null;
  let tuned: GainNode | null = null;
  let musicOn = true;
  let chosen = 0;
  let playing = false;
  let outside = 3;
  /**
   * How far below the camera is, from `below`, and how far each new sound's pitch is from its
   * own, from `slow`: the square root of the rate time runs at, so slowed to a fifth, a sound plays
   * a little over an octave lower and twice as long, and everything, the music too, is muffled by
   * its cube.
   */
  let deep = 0;
  let pitch = 1;

  /** Makes the audio graph: the master level through a gentle limiter, a second of noise to eq, and the steady layers. */
  const make = () => {
    const made = new AudioContext();
    const limiter = made.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 6;
    const level = made.createGain();
    level.gain.value = 0;
    level.connect(limiter).connect(made.destination);
    const muffle = made.createBiquadFilter();
    muffle.type = 'lowpass';
    muffle.frequency.value = clearest;
    const floor = made.createGain();
    muffle.connect(floor).connect(level);

    const buffer = made.createBuffer(1, made.sampleRate, made.sampleRate);
    const samples = buffer.getChannelData(0);

    for (let at = 0; at < samples.length; at++) samples[at] = Math.random() * 2 - 1;

    const loopedNoise = (filter: BiquadFilterType, frequency: number, q = 0.7) => {
      const source = made.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const eq = made.createBiquadFilter();
      eq.type = filter;
      eq.frequency.value = frequency;
      eq.Q.value = q;
      const gain = made.createGain();
      gain.gain.value = 0;
      source.connect(eq).connect(gain).connect(muffle);
      source.start();

      return gain;
    };

    const tone = (type: OscillatorType, frequency: number, filter: number, into: GainNode) => {
      const oscillator = made.createOscillator();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      const eq = made.createBiquadFilter();
      eq.type = 'lowpass';
      eq.frequency.value = filter;
      oscillator.connect(eq).connect(into);
      oscillator.start();
    };

    const room = loopedNoise('lowpass', 160);
    room.gain.value = 0.05;
    const belt = loopedNoise('lowpass', 240);
    tone('sawtooth', 46, 160, belt);
    const loop = loopedNoise('bandpass', 420, 1.2);
    tone('square', 72, 220, loop);
    const weld = loopedNoise('bandpass', 3400, 0.8);
    const buzz = made.createGain();
    buzz.gain.value = 0;
    buzz.connect(muffle);
    tone('sawtooth', 120, 380, buzz);
    const fire = loopedNoise('lowpass', 520, 0.9);
    const crackle = loopedNoise('highpass', 2600, 0.7);
    const spray = loopedNoise('highpass', 1800, 0.6);
    const siren = made.createGain();
    siren.gain.value = 0;
    siren.connect(muffle);
    const wail = made.createOscillator();
    wail.type = 'triangle';
    wail.frequency.value = 660;
    wail.connect(siren);
    wail.start();

    const fromRadio = made.createStereoPanner();
    fromRadio.pan.value = Math.max(-1, Math.min(1, radioAt / spread));
    fromRadio.connect(muffle);
    const radioLevel = made.createGain();
    radioLevel.gain.value = musicOn ? 1 : 0;
    radioLevel.connect(fromRadio);
    music = musicOf(made, radioLevel, buffer);
    music.choose(chosen);
    tuned = radioLevel;

    context = made;
    master = level;
    upstairs = muffle;
    hush = floor;
    noise = buffer;
    layers = { belt, loop, weld, buzz, fire, crackle, spray, siren, wail };
  };

  /** Pans a sound to where it came from across the bench, and sends it out. */
  const out = (x: number) => {
    if (context === null || master === null) return null;

    const pan = context.createStereoPanner();
    pan.pan.value = Math.max(-1, Math.min(1, x / spread));
    pan.connect(direct ? master : (upstairs ?? master));

    return pan;
  };

  /**
   * A pitched blip: a wave gliding from one frequency to another, through a low-pass filter,
   * rising quickly to its level and dying away, starting `after` seconds from now.
   */
  const blip = (
    x: number,
    {
      type = 'sine',
      from,
      to = from,
      seconds,
      level,
      after = 0,
      filter = 6000,
      wobble = 0,
    }: {
      readonly type?: OscillatorType;
      readonly from: number;
      readonly to?: number;
      readonly seconds: number;
      readonly level: number;
      readonly after?: number;
      readonly filter?: number;
      readonly wobble?: number;
    },
  ) => {
    const into = out(x);
    if (context === null || into === null) return;

    const at = context.currentTime + after / pitch;
    const long = seconds / pitch;
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from * pitch, at);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, to * pitch), at + long);
    const eq = context.createBiquadFilter();
    eq.type = 'lowpass';
    eq.frequency.value = filter * pitch;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(level, at + Math.min(0.012, long / 4));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + long);
    oscillator.connect(eq).connect(gain).connect(into);

    if (wobble > 0) {
      const shake = context.createOscillator();
      shake.frequency.value = 14;
      const depth = context.createGain();
      depth.gain.value = wobble;
      shake.connect(depth).connect(oscillator.frequency);
      shake.start(at);
      shake.stop(at + long + 0.05);
    }

    oscillator.start(at);
    oscillator.stop(at + long + 0.05);
  };

  /** A burst of noise through a filter, rising quickly and dying away, starting `after` seconds from now. */
  const hiss = (
    x: number,
    {
      filter,
      frequency,
      seconds,
      level,
      after = 0,
      q = 0.8,
    }: {
      readonly filter: BiquadFilterType;
      readonly frequency: number;
      readonly seconds: number;
      readonly level: number;
      readonly after?: number;
      readonly q?: number;
    },
  ) => {
    const into = out(x);
    if (context === null || noise === null || into === null) return;

    const at = context.currentTime + after / pitch;
    const long = seconds / pitch;
    const source = context.createBufferSource();
    source.buffer = noise;
    source.playbackRate.value = pitch;
    const eq = context.createBiquadFilter();
    eq.type = filter;
    eq.frequency.value = frequency * pitch;
    eq.Q.value = q;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(level, at + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + long);
    source.connect(eq).connect(gain).connect(into);
    source.start(at, Math.random() * 0.5);
    source.stop(at + long + 0.05);
  };

  /** A heavy knock: a low thump that drops in pitch, and a little noise. */
  const thump = (x: number, level: number, low = 140) => {
    const pitch = low * varied();
    blip(x, { from: pitch, to: pitch * 0.4, seconds: 0.16, level });
    hiss(x, { filter: 'lowpass', frequency: 700, seconds: 0.07, level: level * 0.5 });
  };

  /** A struck piece of metal: a handful of partials that don't fit a scale, each dying at its own rate. */
  const ring = (x: number, base: number, level: number) => {
    const pitch = base * varied();
    [1, 1.53, 2.75, 3.77].forEach((ratio, index) =>
      blip(x, {
        from: pitch * ratio,
        seconds: 0.5 / (index + 1) + 0.1,
        level: level / (index + 1),
      }),
    );
  };

  /** A robot saying something, in its own pitch: a short phrase of beeps for each mark over its head. */
  const voice = (x: number, say: Exclude<Say, null>, robot: number) => {
    const pitch = pitches[robot % pitches.length] ?? 1;
    const beep = (from: number, to: number, after: number, seconds = 0.07) =>
      blip(x, {
        type: 'square',
        from: from * pitch,
        to: to * pitch,
        seconds,
        level: 0.022,
        after,
        filter: 2600,
      });

    switch (say) {
      case '!':
        beep(700, 1400, 0);
        beep(900, 1900, 0.08);
        break;
      case '?':
        blip(x, { from: 560 * pitch, to: 1150 * pitch, seconds: 0.26, level: 0.04, wobble: 30 });
        break;
      case '♪':
        [7, 11, 14, 19].forEach((step, index) =>
          blip(x, {
            type: 'triangle',
            from: note(step) * pitch,
            seconds: 0.12,
            level: 0.035,
            after: index * 0.075,
          }),
        );
        break;
      case '…':
        blip(x, { from: 720 * pitch, to: 430 * pitch, seconds: 0.38, level: 0.03 });
        break;
      case '✓':
        beep(1046, 1046, 0, 0.08);
        beep(1568, 1568, 0.09, 0.12);
        break;
      case 'bulb':
        beep(1318, 1318, 0, 0.07);
        beep(1760, 1760, 0.07, 0.07);
        beep(2637, 2637, 0.14, 0.2);
        break;
    }
  };

  /** Plays one sound the workshop heard. */
  const play = (heard: Heard) => {
    if (!playing) return;

    const { x } = heard;

    switch (heard.cue) {
      case 'lift':
        blip(x, { type: 'sawtooth', from: 130, to: 250, seconds: 0.4, level: 0.035, filter: 700 });
        hiss(x, { filter: 'bandpass', frequency: 1300, seconds: 0.3, level: 0.012, q: 2 });
        break;
      case 'set':
        thump(x, 0.11, 170);
        break;
      case 'scan':
        blip(x, { from: 1100, to: 1500, seconds: 0.12, level: 0.03 });
        blip(x, { from: 1500, seconds: 0.08, level: 0.025, after: 0.13 });
        break;
      case 'pass':
        blip(x, { type: 'triangle', from: note(19), seconds: 0.14, level: 0.05 });
        blip(x, { type: 'triangle', from: note(26), seconds: 0.22, level: 0.05, after: 0.09 });
        break;
      case 'fail':
        blip(x, { type: 'square', from: 150, to: 138, seconds: 0.2, level: 0.06, filter: 600 });
        blip(x, {
          type: 'square',
          from: 150,
          to: 132,
          seconds: 0.26,
          level: 0.06,
          filter: 600,
          after: 0.24,
        });
        break;
      case 'flake':
        blip(x, { from: 640, to: 300, seconds: 0.34, level: 0.045, wobble: 70 });
        break;
      case 'stamp':
        hiss(x, { filter: 'highpass', frequency: 3200, seconds: 0.12, level: 0.03 });
        thump(x, 0.22, 120);
        ring(x, 1380, 0.03);
        break;
      case 'kick':
        hiss(x, { filter: 'highpass', frequency: 2200, seconds: 0.18, level: 0.07 });
        thump(x, 0.12, 140);
        break;
      case 'merge':
        hiss(x, { filter: 'bandpass', frequency: 420, seconds: 0.09, level: 0.12, q: 1.5 });
        thump(x, 0.1, 190);
        blip(x, { from: note(27), seconds: 0.5, level: 0.025, after: 0.06 });
        break;
      case 'lower':
        blip(x, { type: 'sawtooth', from: 110, to: 70, seconds: 1.1, level: 0.03, filter: 500 });
        thump(x, 0.12, 80);
        break;
      case 'book':
        hiss(x, { filter: 'bandpass', frequency: 2600, seconds: 0.16, level: 0.03, q: 0.8 });
        hiss(x, { filter: 'bandpass', frequency: 3200, seconds: 0.1, level: 0.02, after: 0.12 });
        break;
      case 'ignite':
        hiss(x, { filter: 'lowpass', frequency: 420, seconds: 0.9, level: 0.14 });
        hiss(x, { filter: 'bandpass', frequency: 1600, seconds: 0.5, level: 0.04, after: 0.08 });
        thump(x, 0.24, 70);
        break;
      case 'douse':
        hiss(x, { filter: 'highpass', frequency: 1200, seconds: 0.7, level: 0.05 });
        [12, 16, 19].forEach((step, index) =>
          blip(x, {
            type: 'triangle',
            from: note(step),
            seconds: 0.18,
            level: 0.04,
            after: 0.5 + index * 0.1,
          }),
        );
        break;
      case 'lever':
        hiss(x, { filter: 'highpass', frequency: 4200, seconds: 0.02, level: 0.08 });
        thump(x, 0.16, 100);
        break;
      case 'lightsOn':
        hiss(x, { filter: 'bandpass', frequency: 900, seconds: 0.05, level: 0.07, after: 0.05 });
        blip(x, { type: 'sawtooth', from: 60, to: 120, seconds: 0.3, level: 0.025, filter: 420 });
        break;
      case 'lightsOff':
        blip(x, { from: 300, to: 80, seconds: 0.26, level: 0.03 });
        break;
      case 'voice':
        if (heard.say !== undefined) voice(x, heard.say, heard.robot ?? 0);
        break;
      case 'clap':
        thump(x, 0.075, 320);
        hiss(x, { filter: 'bandpass', frequency: 1900, seconds: 0.055, level: 0.08 });
        ring(x, 1150, 0.008);
        break;
      case 'fit':
        hiss(x, { filter: 'highpass', frequency: 3800, seconds: 0.02, level: 0.06 });
        thump(x, 0.09, 200);
        blip(x, { type: 'triangle', from: note(14), seconds: 0.12, level: 0.04, after: 0.05 });
        blip(x, { type: 'triangle', from: note(21), seconds: 0.2, level: 0.04, after: 0.12 });
        break;
      case 'break':
        blip(x, { type: 'sawtooth', from: 240, to: 90, seconds: 0.3, level: 0.035, filter: 1800 });
        hiss(x, { filter: 'bandpass', frequency: 2400, seconds: 0.22, level: 0.04, q: 3 });
        break;
      case 'cheer':
        [3, 7, 10, 15].forEach((step, index) =>
          blip(x, {
            type: 'triangle',
            from: note(step),
            seconds: index === 3 ? 0.5 : 0.14,
            level: 0.05,
            after: index * 0.11,
          }),
        );
        break;
    }
  };

  /** Plays a sound only the scene knows of. */
  const extra = (sound: Extra, x: number, loud = 1) => {
    if (!playing) return;

    switch (sound) {
      case 'swoop':
        hiss(x, { filter: 'bandpass', frequency: 960, seconds: 0.47, level: 0.095, q: 0.63 });
        blip(x, { from: 417, to: 96, seconds: 0.31, level: 0.029 });
        break;
      case 'joint':
        thump(x, 0.078, 133);
        blip(x, { from: 158, to: 64, seconds: 0.12, level: 0.062, after: 0.065 });
        hiss(x, {
          filter: 'bandpass',
          frequency: 2160,
          seconds: 0.119,
          level: 0.047,
          after: 0.064,
        });
        break;
      case 'brake':
        hiss(x, { filter: 'bandpass', frequency: 2281, seconds: 0.94, level: 0.082, q: 0.8 });
        blip(x, { from: 1134, to: 846, seconds: 1.24, level: 0.016, wobble: 7 });
        blip(x, { from: 543, to: 371, seconds: 0.81, level: 0.014, after: 0.23, wobble: 4 });
        break;
      case 'roll':
        blip(x, {
          type: 'triangle',
          from: 67,
          to: 116,
          seconds: 1.88,
          level: 0.098,
          filter: 490,
          wobble: 2,
        });
        hiss(x, { filter: 'lowpass', frequency: 543, seconds: 1.81, level: 0.193 });
        break;
      case 'doors':
        for (const [from, after] of [
          [784, 0],
          [659, 0.168],
        ] as const) {
          blip(x, { from, after, seconds: 0.74, level: 0.04 * loud });
          blip(x, { from: from * 2.018, after, seconds: 0.38, level: 0.009 * loud });
        }

        hiss(x, { filter: 'bandpass', frequency: 1431, seconds: 0.53, level: 0.089, after: 0.056 });
        blip(x, { from: 157, to: 94, seconds: 0.15, level: 0.081, after: 0.42 * loud });
        break;
      case 'thud':
        thump(x, 0.22 * loud, 90);
        break;
      case 'strike':
        hiss(x, { filter: 'highpass', frequency: 5000, seconds: 0.02, level: 0.05 });
        ring(x, 840, 0.05);
        break;
      case 'button':
        hiss(x, { filter: 'highpass', frequency: 3600, seconds: 0.015, level: 0.07 });
        blip(x, { from: 520, to: 780, seconds: 0.14, level: 0.05, after: 0.02 });
        break;
      case 'decree':
        blip(x, {
          type: 'sawtooth',
          from: 150 + Math.random() * 40,
          seconds: 0.06,
          level: 0.014,
          filter: 900,
        });
        break;
      case 'chatter':
        blip(x, {
          type: 'square',
          from: 640 + Math.random() * 180,
          seconds: 0.035,
          level: 0.01,
          filter: 1800,
        });
        break;
      case 'grab':
        blip(x, { type: 'square', from: 1200, to: 1700, seconds: 0.06, level: 0.02, filter: 2600 });
        break;
      case 'clank':
        thump(x, 0.12 * loud, 160);
        ring(x, 620, 0.03 * loud);
        break;
      case 'boom':
        thump(x, 0.6 * loud, 60);
        hiss(x, { filter: 'lowpass', frequency: 900, seconds: 1.1, level: 0.3 * loud });
        hiss(x, { filter: 'highpass', frequency: 2400, seconds: 0.25, level: 0.08 * loud });
        ring(x, 310, 0.04 * loud);
        break;
      case 'plug':
        hiss(x, { filter: 'highpass', frequency: 4200, seconds: 0.012, level: 0.08 });
        thump(x, 0.05, 240);
        blip(x, { from: 380, to: 1240, seconds: 0.55, level: 0.03, after: 0.1 });
        break;
      case 'bonk': {
        const pitch = varied();
        blip(x, {
          type: 'triangle',
          from: 760 * pitch,
          to: 300 * pitch,
          seconds: 0.24,
          level: 0.08,
        });
        hiss(x, { filter: 'bandpass', frequency: 2200, seconds: 0.03, level: 0.05 });
        ring(x, 1180, 0.02);
        break;
      }

      case 'ratchet':
        [0, 1, 2].forEach((click) => {
          hiss(x, {
            filter: 'highpass',
            frequency: 3200,
            seconds: 0.012,
            level: 0.06,
            after: click * 0.026,
          });
          blip(x, {
            type: 'square',
            from: 2400,
            seconds: 0.01,
            level: 0.008,
            after: click * 0.026,
          });
        });
        break;
      case 'whirr':
        blip(x, {
          type: 'sawtooth',
          from: 180,
          to: 320,
          seconds: 0.55,
          level: 0.018,
          filter: 1400,
          wobble: 30,
        });
        hiss(x, { filter: 'bandpass', frequency: 1800, seconds: 0.5, level: 0.015 });
        break;
      case 'glint':
        blip(x, { from: 2600, to: 3400, seconds: 0.35, level: 0.025 });
        blip(x, { from: 3900, seconds: 0.25, level: 0.012, after: 0.06 });
        break;
      case 'squirt':
        hiss(x, { filter: 'bandpass', frequency: 1400, seconds: 0.09, level: 0.06, q: 2 });
        blip(x, { from: 420, to: 260, seconds: 0.08, level: 0.025 });
        break;
      case 'rattle':
        [0, 1, 2, 3, 4].forEach((knock) => {
          const after = knock * 0.07 + Math.random() * 0.02;
          hiss(x, {
            filter: 'bandpass',
            frequency: 900 + knock * 130,
            seconds: 0.04,
            level: 0.05,
            after,
            q: 1.5,
          });
          blip(x, {
            type: 'square',
            from: 260 + knock * 20,
            seconds: 0.03,
            level: 0.012,
            filter: 1200,
            after,
          });
        });
        break;
      case 'giggle':
        [0, 1, 2, 3].forEach((note) =>
          blip(x, {
            type: 'triangle',
            from: 820 + note * 90,
            to: 1150 + note * 90,
            seconds: 0.07,
            level: 0.035,
            after: note * 0.085,
          }),
        );
        break;
      case 'whine':
        blip(x, { type: 'sawtooth', from: 320, to: 1300, seconds: 0.6, level: 0.02, filter: 2400 });
        hiss(x, { filter: 'lowpass', frequency: 600, seconds: 0.5, level: 0.06 });
        break;
      case 'scan':
        blip(x, { from: 900, to: 1900, seconds: 0.5, level: 0.025, wobble: 40 });
        blip(x, { from: 2400, seconds: 0.08, level: 0.015, after: 0.5 });
        break;
      case 'shutter':
        hiss(x, { filter: 'highpass', frequency: 4600, seconds: 0.018, level: 0.09 });
        hiss(x, { filter: 'highpass', frequency: 3800, seconds: 0.02, level: 0.06, after: 0.07 });
        blip(x, { from: 2200, to: 5200, seconds: 0.3, level: 0.008, after: 0.1 });
        break;
      case 'fizz':
        hiss(x, {
          filter: 'bandpass',
          frequency: 3000 + Math.random() * 1500,
          seconds: 0.2,
          level: 0.05 * loud,
          q: 1.2,
        });
        blip(x, {
          type: 'square',
          from: 900 * loud,
          to: 1400 * loud,
          seconds: 0.12,
          level: 0.012,
          filter: 2600,
        });
        break;
      case 'crack':
        hiss(x, { filter: 'highpass', frequency: 3800, seconds: 0.05, level: 0.1 });
        hiss(x, { filter: 'bandpass', frequency: 6200, seconds: 0.12, level: 0.05, after: 0.03 });
        [0.02, 0.06, 0.11].forEach((after, index) => {
          blip(x, {
            type: 'triangle',
            from: 4200 - index * 700,
            seconds: 0.05,
            level: 0.012,
            after,
          });
        });
        break;
      case 'whee':
        blip(x, { type: 'sine', from: 1500, to: 340, seconds: 0.75, level: 0.05 });
        break;
      case 'zap':
        blip(x, { type: 'sawtooth', from: 118, to: 96, seconds: 0.18, level: 0.025, filter: 3200 });
        [0, 0.03, 0.07, 0.12].forEach((after) => {
          hiss(x, { filter: 'highpass', frequency: 5200, seconds: 0.02, level: 0.06, after });
        });
        break;
      case 'steam': {
        const layers = Math.round(3 + loud * 9);
        if (loud > 0.5) thump(x, 0.14 * loud, 70);

        for (let layer = 0; layer < layers; layer++) {
          const [after, fade] = [layer * 0.11, 1 - layer / (layers + 2)];
          hiss(x, {
            filter: 'highpass',
            frequency: 2400,
            seconds: 0.45,
            level: 0.1 * loud * fade,
            after,
          });
          hiss(x, {
            filter: 'bandpass',
            frequency: 850,
            seconds: 0.45,
            level: 0.05 * loud * fade,
            after,
            q: 0.6,
          });
        }

        break;
      }

      case 'slam':
        thump(x, 0.7 * loud, 48);
        thump(x, 0.3 * loud, 110);
        hiss(x, { filter: 'lowpass', frequency: 700, seconds: 0.7, level: 0.22 * loud });
        ring(x, 190, 0.035 * loud);
        [0, 1, 2].forEach((knock) => {
          hiss(x, {
            filter: 'bandpass',
            frequency: 1600 + knock * 500,
            seconds: 0.03,
            level: 0.05 * loud,
            after: 0.08 + knock * 0.06,
          });
        });
        break;
      case 'honk':
        [0, 1].forEach((beep) => {
          blip(x, {
            type: 'square',
            from: 560,
            seconds: 0.12,
            level: 0.022,
            filter: 2200,
            after: beep * 0.17,
          });
          blip(x, {
            type: 'square',
            from: 700,
            seconds: 0.12,
            level: 0.016,
            filter: 2200,
            after: beep * 0.17,
          });
        });
        break;
      case 'roar':
        thump(x, 0.5 * loud, 52);
        blip(x, {
          type: 'sawtooth',
          from: 132,
          to: 58,
          seconds: 1.1,
          level: 0.11 * loud,
          filter: 900,
          wobble: 9,
        });
        hiss(x, { filter: 'lowpass', frequency: 520, seconds: 1.2, level: 0.22 * loud });
        break;
      case 'squeak':
        blip(x, { from: 1500, to: 2300, seconds: 0.07, level: 0.07 * loud });
        blip(x, { from: 2300, to: 1250, seconds: 0.13, level: 0.06 * loud, after: 0.08 });
        break;
      case 'skid':
        hiss(x, { filter: 'bandpass', frequency: 2600, seconds: 0.42, level: 0.09 * loud, q: 2.5 });
        blip(x, { from: 980, to: 420, seconds: 0.4, level: 0.035 * loud });
        break;
      case 'splash':
        thump(x, 0.16 * loud, 120);
        hiss(x, { filter: 'bandpass', frequency: 1700, seconds: 0.32, level: 0.1 * loud, q: 0.7 });
        hiss(x, {
          filter: 'highpass',
          frequency: 4200,
          seconds: 0.5,
          level: 0.04 * loud,
          after: 0.05,
        });
        [0.14, 0.23, 0.35].forEach((after, drop) => {
          blip(x, {
            from: 560 + drop * 150,
            to: 940 + drop * 170,
            seconds: 0.06,
            level: 0.022 * loud,
            after,
          });
        });
        break;
      case 'rustle':
        for (let crackle = 0; crackle < 8; crackle++)
          hiss(x, {
            filter: 'bandpass',
            frequency: 2400 + Math.random() * 3800,
            seconds: 0.03 + Math.random() * 0.07,
            level: (0.04 + Math.random() * 0.05) * loud,
            after: Math.random() * 0.34,
            q: 0.9,
          });
        break;
      case 'lift':
        blip(x, {
          type: 'triangle',
          from: 70,
          to: 150,
          seconds: 0.9,
          level: 0.035,
          filter: 900,
          wobble: 6,
        });
        blip(x, { from: 280, to: 620, seconds: 0.8, level: 0.012, wobble: 10, after: 0.05 });
        hiss(x, { filter: 'lowpass', frequency: 700, seconds: 0.7, level: 0.03, after: 0.05 });
        break;
      case 'beam':
        blip(x, { from: 220, to: 660, seconds: 1.2, level: 0.03, wobble: 14 });
        blip(x, { from: 440, to: 1320, seconds: 1.2, level: 0.012, wobble: 22, after: 0.05 });
        hiss(x, { filter: 'bandpass', frequency: 3200, seconds: 1, level: 0.02, after: 0.1, q: 3 });
        break;
    }
  };

  /** A bird outside, by day: a few quick chirps, or a cricket's trill, by night. */
  const outdoors = (day: number) => {
    const x = (Math.random() - 0.5) * spread;

    if (day > 0.5) {
      const high = 2600 + Math.random() * 900;
      const chirps = 3 + Math.floor(Math.random() * 3);

      for (let chirp = 0; chirp < chirps; chirp++)
        blip(x, {
          from: high,
          to: high * 1.25,
          seconds: 0.05,
          level: 0.012,
          after: chirp * 0.09,
        });

      return;
    }

    for (let chirp = 0; chirp < 5; chirp++)
      blip(x, { from: 4400, seconds: 0.035, level: 0.006, after: chirp * 0.06 });
  };

  /** Keeps the steady sounds and the music going, while the radio's on: each layer eases toward its level, welding crackles, and now and then something outside. */
  const hum = (levels: Hum, seconds: number) => {
    if (!playing || context === null || layers === null) return;

    if (musicOn) music?.play();
    const now = context.currentTime;
    layers.belt.gain.setTargetAtTime(levels.belt * 0.07, now, 0.2);
    layers.loop.gain.setTargetAtTime(levels.loop * 0.03, now, 0.2);
    layers.buzz.gain.setTargetAtTime(levels.buzz * 0.006, now, 0.3);
    const crackle = levels.weld > 0 ? levels.weld * (0.01 + Math.random() ** 3 * 0.09) : 0;
    layers.weld.gain.setTargetAtTime(crackle, now, 0.012);
    layers.fire.gain.setTargetAtTime(levels.fire * 0.09, now, 0.25);
    const pops = levels.fire > 0 ? levels.fire * Math.random() ** 6 * 0.12 : 0;
    layers.crackle.gain.setTargetAtTime(pops, now, 0.01);
    layers.spray.gain.setTargetAtTime(levels.spray * 0.06, now, 0.05);
    layers.siren.gain.setTargetAtTime(levels.siren * 0.018, now, 0.08);
    layers.wail.frequency.setTargetAtTime(
      levels.siren > 0 ? 620 + 220 * Math.sin(now * 7) : 620,
      now,
      0.02,
    );
    outside -= seconds;

    if (outside > 0) return;

    outside = 3 + Math.random() * 6;
    outdoors(levels.day);
  };

  /** The wait, once the sound fades out, before the context is suspended so it stops using the CPU. */
  let resting: ReturnType<typeof setTimeout> | undefined;

  /** Whether the workshop is out of sight, scrolled away or in a hidden tab, so nothing should sound. */
  let away = false;

  /** Fades the sound to `level` and, when that's silence, suspends the context once it has faded; or resumes it. */
  const fadeTo = (level: number) => {
    if (context === null || master === null) return;

    const now = context.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(level, now, 0.08);
    clearTimeout(resting);

    if (level > 0) void context.resume();
    else resting = setTimeout(() => void context?.suspend(), 500);
  };

  return {
    on: () => playing,
    turn: (on) => {
      if (on && context === null) {
        try {
          make();
        } catch {
          return;
        }
      }

      if (context === null || master === null) return;

      playing = on;
      fadeTo(on && !away ? loudness : 0);

      if (on) music?.restart();
    },
    rest: (out) => {
      if (out === away) return;

      away = out;

      if (playing) fadeTo(out ? 0 : loudness);
    },
    play,
    extra,
    deep: (sound, x, loud) => {
      direct = true;
      extra(sound, x, loud);
      direct = false;
    },
    below: (share) => {
      deep = share;

      if (context === null || upstairs === null || hush === null) return;

      const now = context.currentTime;
      upstairs.frequency.setTargetAtTime(clearest * 0.015 ** share * pitch ** 3, now, 0.08);
      hush.gain.setTargetAtTime(1 - share * 0.85, now, 0.08);
    },
    slow: (rate) => {
      const next = Math.round(Math.sqrt(rate) * 500) / 500;
      if (next === pitch) return;

      pitch = next;

      if (context === null || upstairs === null) return;

      upstairs.frequency.setTargetAtTime(
        clearest * 0.015 ** deep * pitch ** 3,
        context.currentTime,
        0.05,
      );
    },
    hum,
    beat: () => (playing && musicOn && music !== null ? music.beat() : 0),
    music: {
      on: () => musicOn,
      set: (on) => {
        musicOn = on;

        if (context === null || tuned === null) return;

        tuned.gain.setTargetAtTime(on ? 1 : 0, context.currentTime, 0.04);

        if (on) music?.restart();
      },
      track: () => chosen,
      choose: (index) => {
        chosen = ((index % tracks.length) + tracks.length) % tracks.length;
        music?.choose(chosen);
      },
      beats: () => (playing && musicOn && music !== null ? music.beats() : null),
    },
    dispose: () => {
      playing = false;
      clearTimeout(resting);
      void context?.close();
      context = null;
    },
  };
};
