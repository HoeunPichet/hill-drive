import type { BiomeId } from '../../shared/types';

export interface MusicPlayer {
  setBiome: (biome: BiomeId) => void;
  /** 0 is a calm drive, 1 is a race or an active Rush. */
  setEnergy: (energy: number) => void;
  /** Schedules the next notes. Cheap to call every step; it only works when a new beat is due. */
  tick: (playing: boolean) => void;
  dispose: () => void;
}

interface Song {
  root: number;
  /** Semitones above the root, one chord for each bar. */
  chords: number[][];
  tempo: number;
  lead: OscillatorType;
}

const MINOR = [0, 3, 7];
const MAJOR = [0, 4, 7];
const shift = (chord: number[], by: number) => chord.map((note) => note + by);

const SONGS: Record<BiomeId, Song> = {
  countryside: { root: 110, chords: [MAJOR, shift(MAJOR, 7), shift(MINOR, 9), shift(MAJOR, 5)], tempo: 104, lead: 'triangle' },
  desert: { root: 98, chords: [MINOR, shift(MAJOR, 1), MINOR, shift(MAJOR, -2)], tempo: 98, lead: 'triangle' },
  snow: { root: 123.5, chords: [MINOR, shift(MAJOR, 8), shift(MAJOR, 3), shift(MAJOR, 10)], tempo: 100, lead: 'sine' },
  jungle: { root: 92.5, chords: [MINOR, shift(MAJOR, 5), MINOR, shift(MAJOR, 3)], tempo: 108, lead: 'triangle' },
  volcanic: { root: 82.4, chords: [MINOR, MINOR, shift(MAJOR, 8), shift(MAJOR, 7)], tempo: 112, lead: 'sawtooth' },
};

/** Which chord note the lead plays on each eighth of a bar. -1 rests. */
const LEAD = [0, -1, 1, 2, -1, 1, 2, -1];
const LOOKAHEAD = 0.18;

/**
 * A small generated score: bass, chord, lead, and light percussion, different for each environment.
 * Notes are scheduled from the game loop, so a paused run is silent and nothing keeps a timer alive.
 */
export function createMusic(ctx: AudioContext, out: AudioNode): MusicPlayer {
  let song = SONGS.countryside;
  let energy = 0;
  let step = 0;
  let next = 0;
  const bus = ctx.createGain();
  const soft = ctx.createBiquadFilter();
  soft.type = 'lowpass';
  soft.frequency.value = 1800;
  bus.gain.value = 0.9;
  bus.connect(soft);
  soft.connect(out);

  const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.06), ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i += 1) samples[i] = Math.sin(i * 12.9898) * 43758.5453 % 1;

  const note = (freq: number, at: number, length: number, type: OscillatorType, gainValue: number) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(gainValue, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(at);
    osc.stop(at + length + 0.02);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  };

  const hat = (at: number, gainValue: number) => {
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = noise;
    gain.gain.setValueAtTime(gainValue, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
    source.connect(gain);
    gain.connect(out);
    source.start(at);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
    };
  };

  const pitch = (semitone: number, octave = 0) => song.root * 2 ** (semitone / 12 + octave);

  const play = (at: number, eighth: number) => {
    const bar = Math.floor(step / 8) % song.chords.length;
    const chord = song.chords[bar]!;
    const inBar = step % 8;
    if (inBar === 0) for (const tone of chord) note(pitch(tone, 1), at, eighth * 7.6, 'sine', 0.022);
    if (inBar % 2 === 0 || energy > 0.5) note(pitch(chord[0]!), at, eighth * 0.9, 'triangle', inBar % 4 === 0 ? 0.07 : 0.042);
    const lead = LEAD[(inBar + bar * 3) % 8]!;
    if (lead >= 0 && (Math.floor(step / 32) % 2 === 1 || energy > 0.5)) note(pitch(chord[lead]!, 2), at, eighth * 1.6, song.lead, song.lead === 'sawtooth' ? 0.01 : 0.02);
    if (inBar % 4 === 0) note(58, at, 0.12, 'sine', 0.09);
    if (inBar % 2 === 1) hat(at, energy > 0.5 ? 0.022 : 0.012);
  };

  return {
    setBiome(biome) {
      song = SONGS[biome];
      step = 0;
      next = 0;
    },
    setEnergy(value) {
      energy = value;
    },
    tick(playing) {
      if (!playing || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      // After a pause the clock has moved on. Start from now instead of playing everything that was missed.
      if (next < now) next = now + 0.03;
      while (next < now + LOOKAHEAD) {
        const eighth = 30 / (song.tempo * (1 + energy * 0.14));
        play(next, eighth);
        next += eighth;
        step += 1;
      }
    },
    dispose() {
      bus.disconnect();
      soft.disconnect();
    },
  };
}
