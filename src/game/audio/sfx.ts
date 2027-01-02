import type { BiomeId, SurfaceId, VehicleArchetype } from '../../shared/types';
import { createMusic, type MusicPlayer } from './music';

export interface AudioEngine {
  unlock: () => Promise<void>;
  setVolume: (master: number, mute: boolean, music?: number, effects?: number) => void;
  setBiome: (biome: BiomeId) => void;
  engine: (speed: number, throttle: number, playing: boolean, slip?: number, brake?: number, surface?: SurfaceId, grounded?: boolean) => void;
  pickup: (kind: 'coin' | 'fuel' | 'item') => void;
  /** Detector ping. Higher when the find is closer. */
  ping: (strength: number) => void;
  /** Something broke, or a racer went out. */
  loss: () => void;
  /** Engine note of the vehicle: combustion with gears, or an electric whine. */
  setVoice: (voice: EngineVoice) => void;
  land: (impact: number) => void;
  /** A landing along the slope. Each one in a row sounds higher. */
  perfect: (streak: number) => void;
  crash: () => void;
  /** Wood or stone under a big wheel. */
  crunch: () => void;
  /** A rival went by. */
  passed: () => void;
  /** Contact with a racer or a boulder. Strength is 0 to 1. */
  contact: (strength: number, stone: boolean) => void;
  /** Something at the roadside goes by. `strength` is 0 to 1 and grows with speed. */
  whoosh: (strength: number) => void;
  /** The ground behind the vehicle moves. 0 is silent, 1 is at the bumper. */
  rumble: (closeness: number) => void;
  rush: () => void;
  /** The Rush meter is full. */
  ready: () => void;
  ability: () => void;
  countdown: (go: boolean) => void;
  goal: (cleared: boolean, streak: number) => void;
  combo: (chains: number) => void;
  overtake: () => void;
  finish: (won: boolean) => void;
  setEnergy: (energy: number) => void;
  ui: () => void;
  setPlaying: (playing: boolean) => void;
  dispose: () => void;
}

export interface EngineVoice {
  /** Multiplies the whole note. Above 1 is a small, high engine. */
  pitch: number;
  /** Speed in m/s at which each gear ends. Empty for an electric motor. */
  gears: number[];
}

export const ENGINE_VOICES: Record<VehicleArchetype, EngineVoice> = {
  jeep: { pitch: 1, gears: [5, 10, 15, 20] },
  buggy: { pitch: 1.18, gears: [5, 9, 13, 18] },
  crawler: { pitch: 0.82, gears: [3.5, 7, 11, 16] },
  rally: { pitch: 1.22, gears: [5, 9, 13, 17, 22] },
  monster: { pitch: 0.66, gears: [6, 12, 18] },
  bike: { pitch: 1.62, gears: [4.5, 8.5, 12.5, 17] },
  'adventure-bike': { pitch: 1.4, gears: [5, 10, 15, 20] },
  modern: { pitch: 1.28, gears: [5.5, 10, 15, 21] },
  suv: { pitch: 0.92, gears: [5.5, 11, 17] },
  pickup: { pitch: 0.76, gears: [5, 10, 15, 20] },
  electric: { pitch: 1.9, gears: [] },
};

/** Engine note in Hz. It climbs through each gear and drops at the change. An electric motor only climbs. */
export function engineNote(voice: EngineVoice, speed: number, throttle: number): number {
  const pace = Math.abs(speed);
  if (voice.gears.length === 0) return voice.pitch * (52 + Math.min(150, pace * 6.2) + throttle * 10);
  const gear = voice.gears.findIndex((end) => pace < end);
  const index = gear < 0 ? voice.gears.length : gear;
  const from = index === 0 ? 0 : voice.gears[index - 1]!;
  const to = voice.gears[index] ?? from + 7;
  const through = Math.min(1, (pace - from) / (to - from));
  return voice.pitch * (58 + index * 9 + through * (index === 0 ? 62 : 48) + throttle * 30);
}

const BIOME_AMBIENCE: Record<BiomeId, number> = {
  countryside: 98,
  desert: 82,
  snow: 124,
  jungle: 73,
  volcanic: 64,
};

const SURFACE_SLIP: Record<SurfaceId, number> = {
  grass: 168,
  sand: 142,
  ice: 228,
  mud: 118,
  rock: 196,
};

/** How bright the tyres sound on each surface, in Hz. */
const TYRE_TONE: Record<SurfaceId, number> = { grass: 190, sand: 150, ice: 330, mud: 120, rock: 260 };

export function createAudioEngine(): AudioEngine {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let musicBus: GainNode | null = null;
  let effectsBus: GainNode | null = null;
  let engineOsc: OscillatorNode | null = null;
  let engineHarmonic: OscillatorNode | null = null;
  let engineGain: GainNode | null = null;
  let slipOsc: OscillatorNode | null = null;
  let slipGain: GainNode | null = null;
  let brakeOsc: OscillatorNode | null = null;
  let brakeGain: GainNode | null = null;
  let air: AudioBuffer | null = null;
  let wind: AudioBufferSourceNode | null = null;
  let windGain: GainNode | null = null;
  let windTone: BiquadFilterNode | null = null;
  let tyreGain: GainNode | null = null;
  let tyreTone: BiquadFilterNode | null = null;
  let voice: EngineVoice = ENGINE_VOICES.jeep;
  let music: MusicPlayer | null = null;
  let ambienceOsc: OscillatorNode | null = null;
  let ambienceGain: GainNode | null = null;
  let volume = 0.7;
  let musicVolume = 0.45;
  let effectsVolume = 0.8;
  let mute = false;
  let playing = false;
  let biome: BiomeId = 'countryside';
  let voices = 0;
  const maxVoices = 10;

  const applyGains = () => {
    if (!master || !musicBus || !effectsBus) return;
    master.gain.value = mute ? 0 : volume;
    musicBus.gain.value = musicVolume;
    effectsBus.gain.value = effectsVolume;
  };

  const ensure = () => {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
    master = ctx.createGain();
    musicBus = ctx.createGain();
    effectsBus = ctx.createGain();
    master.connect(ctx.destination);
    musicBus.connect(master);
    effectsBus.connect(master);

    engineOsc = ctx.createOscillator();
    engineHarmonic = ctx.createOscillator();
    engineGain = ctx.createGain();
    engineOsc.type = 'sawtooth';
    engineHarmonic.type = 'triangle';
    engineOsc.frequency.value = 70;
    engineHarmonic.frequency.value = 140;
    engineGain.gain.value = 0;
    engineOsc.connect(engineGain);
    engineHarmonic.connect(engineGain);
    engineGain.connect(effectsBus);
    engineOsc.start();
    engineHarmonic.start();

    slipOsc = ctx.createOscillator();
    slipGain = ctx.createGain();
    slipOsc.type = 'triangle';
    slipOsc.frequency.value = 180;
    slipGain.gain.value = 0;
    slipOsc.connect(slipGain);
    slipGain.connect(effectsBus);
    slipOsc.start();

    brakeOsc = ctx.createOscillator();
    brakeGain = ctx.createGain();
    brakeOsc.type = 'sawtooth';
    brakeOsc.frequency.value = 240;
    brakeGain.gain.value = 0;
    brakeOsc.connect(brakeGain);
    brakeGain.connect(effectsBus);
    brakeOsc.start();

    // One second of noise in a loop. The air gets louder with speed, which a steady engine note cannot show.
    air = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const samples = air.getChannelData(0);
    for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1;
    wind = ctx.createBufferSource();
    wind.buffer = air;
    wind.loop = true;
    windTone = ctx.createBiquadFilter();
    windTone.type = 'bandpass';
    windTone.frequency.value = 500;
    windTone.Q.value = 0.7;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    wind.connect(windTone);
    windTone.connect(windGain);
    windGain.connect(effectsBus);
    // The same noise, low and dull, is the road under the tyres. It stops in the air, so a jump is heard as well as seen.
    tyreTone = ctx.createBiquadFilter();
    tyreTone.type = 'lowpass';
    tyreTone.frequency.value = 160;
    tyreGain = ctx.createGain();
    tyreGain.gain.value = 0;
    wind.connect(tyreTone);
    tyreTone.connect(tyreGain);
    tyreGain.connect(effectsBus);
    wind.start();

    music = createMusic(ctx, musicBus);
    music.setBiome(biome);

    ambienceOsc = ctx.createOscillator();
    ambienceGain = ctx.createGain();
    ambienceOsc.type = 'sine';
    ambienceOsc.frequency.value = BIOME_AMBIENCE[biome];
    ambienceGain.gain.value = 0;
    ambienceOsc.connect(ambienceGain);
    ambienceGain.connect(musicBus);
    ambienceOsc.start();

    applyGains();
    return ctx;
  };

  const beep = (freq: number, duration: number, type: OscillatorType, gainValue: number, delay = 0) => {
    if (voices >= maxVoices) return;
    const audio = ensure();
    if (!audio || !effectsBus) return;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.value = gainValue;
    osc.connect(gain);
    gain.connect(effectsBus);
    const now = audio.currentTime + delay;
    gain.gain.value = 0;
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    voices += 1;
    osc.start(now);
    osc.stop(now + duration + 0.02);
    osc.onended = () => {
      voices = Math.max(0, voices - 1);
      osc.disconnect();
      gain.disconnect();
    };
  };

  const chime = (notes: number[], gap: number, type: OscillatorType, gainValue: number) => {
    notes.forEach((freq, index) => beep(freq, index === notes.length - 1 ? 0.3 : 0.12, type, gainValue, index * gap));
  };

  return {
    async unlock() {
      const audio = ensure();
      if (audio && audio.state === 'suspended') await audio.resume();
    },
    setVolume(nextVolume, nextMute, nextMusic = musicVolume, nextEffects = effectsVolume) {
      volume = nextVolume;
      mute = nextMute;
      musicVolume = nextMusic;
      effectsVolume = nextEffects;
      applyGains();
    },
    setBiome(next) {
      if (next !== biome) music?.setBiome(next);
      biome = next;
      const audio = ensure();
      if (!audio || !ambienceOsc) return;
      ambienceOsc.frequency.setTargetAtTime(BIOME_AMBIENCE[biome], audio.currentTime, 0.2);
    },
    engine(speed, throttle, isPlaying, slip = 0, brake = 0, surface = 'grass', grounded = true) {
      const audio = ensure();
      if (!audio || !engineOsc || !engineHarmonic || !engineGain || !slipOsc || !slipGain || !brakeGain || !brakeOsc || !ambienceGain) {
        return;
      }
      playing = isPlaying;
      const rpm = engineNote(voice, speed, throttle);
      const rushOfAir = Math.min(1, Math.max(0, Math.abs(speed) - 7) / 18);
      windGain?.gain.setTargetAtTime(isPlaying ? 0.085 * rushOfAir * rushOfAir : 0, audio.currentTime, 0.12);
      windTone?.frequency.setTargetAtTime(380 + rushOfAir * 1100, audio.currentTime, 0.15);
      const roll = Math.min(1, Math.abs(speed) / 22);
      tyreGain?.gain.setTargetAtTime(isPlaying && grounded ? 0.16 * roll * roll : 0, audio.currentTime, 0.05);
      tyreTone?.frequency.setTargetAtTime(TYRE_TONE[surface] * (0.7 + roll * 0.9), audio.currentTime, 0.1);
      engineOsc.frequency.setTargetAtTime(rpm, audio.currentTime, 0.045);
      engineHarmonic.frequency.setTargetAtTime(rpm * 2.02, audio.currentTime, 0.05);
      const target = isPlaying ? 0.014 + throttle * 0.03 + Math.min(0.022, Math.abs(speed) * 0.0011) : 0;
      engineGain.gain.setTargetAtTime(target, audio.currentTime, 0.07);
      slipOsc.frequency.setTargetAtTime(SURFACE_SLIP[surface] + Math.min(40, slip * 3.2), audio.currentTime, 0.08);
      slipGain.gain.setTargetAtTime(isPlaying ? Math.min(0.034, slip * 0.0044) : 0, audio.currentTime, 0.1);
      const braking = isPlaying && brake > 0.2 && Math.abs(speed) > 2.4;
      brakeOsc.frequency.setTargetAtTime(180 + Math.min(90, Math.abs(speed) * 6), audio.currentTime, 0.08);
      brakeGain.gain.setTargetAtTime(braking ? Math.min(0.028, 0.01 + brake * 0.016) : 0, audio.currentTime, 0.06);
      music?.tick(isPlaying);
      ambienceGain.gain.setTargetAtTime(isPlaying ? 0.01 : 0.006, audio.currentTime, 0.25);
    },
    pickup(kind) {
      if (kind === 'coin') beep(880, 0.09, 'triangle', 0.05);
      else if (kind === 'item') {
        beep(660, 0.08, 'triangle', 0.05);
        beep(990, 0.14, 'triangle', 0.04);
      } else beep(420, 0.14, 'square', 0.04);
    },
    ping(strength) {
      beep(520 + strength * 620, 0.06, 'sine', 0.05);
    },
    loss() {
      beep(190, 0.2, 'sawtooth', 0.04);
      beep(120, 0.28, 'triangle', 0.05);
    },
    land(impact) {
      beep(78 + impact * 16, 0.14, 'sine', Math.min(0.09, 0.024 + impact * 0.011));
      beep(46 + impact * 8, 0.18, 'triangle', Math.min(0.05, 0.012 + impact * 0.006));
    },
    setVoice(next) {
      voice = next;
    },
    perfect(streak) {
      const lift = 2 ** (Math.min(8, Math.max(0, streak - 1)) / 12);
      chime([494 * lift, 740 * lift], 0.05, 'triangle', 0.05);
    },
    crash() {
      beep(92, 0.34, 'sawtooth', 0.07);
      beep(61, 0.4, 'triangle', 0.09, 0.02);
      beep(1180, 0.07, 'square', 0.018, 0.09);
      beep(870, 0.09, 'square', 0.016, 0.2);
    },
    crunch() {
      beep(150, 0.09, 'sawtooth', 0.05);
      beep(104, 0.14, 'square', 0.03, 0.03);
    },
    whoosh(strength) {
      if (!ctx || !air || !effectsBus) return;
      const at = ctx.currentTime;
      const source = ctx.createBufferSource();
      const tone = ctx.createBiquadFilter();
      const level = ctx.createGain();
      source.buffer = air;
      tone.type = 'bandpass';
      tone.Q.value = 0.9;
      tone.frequency.setValueAtTime(700 + strength * 900, at);
      tone.frequency.exponentialRampToValueAtTime(260, at + 0.2);
      level.gain.setValueAtTime(0.0001, at);
      level.gain.exponentialRampToValueAtTime(0.012 + strength * 0.05, at + 0.05);
      level.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
      source.connect(tone).connect(level).connect(effectsBus);
      source.start(at, strength * 0.5, 0.24);
    },
    rumble(closeness) {
      beep(38 + closeness * 16, 0.26, 'triangle', 0.02 + closeness * 0.07);
    },
    contact(strength, stone) {
      beep(stone ? 70 : 110, 0.09 + strength * 0.08, 'sawtooth', 0.03 + strength * 0.05);
      beep(stone ? 150 : 320, 0.05, 'square', 0.014 + strength * 0.022);
    },
    passed() {
      chime([440, 330], 0.08, 'sawtooth', 0.022);
    },
    rush() {
      beep(240, 0.08, 'sawtooth', 0.04);
      beep(520, 0.16, 'triangle', 0.045);
    },
    ready() {
      chime([620, 830], 0.09, 'triangle', 0.045);
    },
    ability() {
      chime([330, 440], 0.06, 'square', 0.022);
    },
    countdown(go) {
      beep(go ? 880 : 440, go ? 0.42 : 0.16, 'square', go ? 0.05 : 0.04);
    },
    goal(cleared, streak) {
      if (!cleared) {
        beep(196, 0.16, 'triangle', 0.035);
        return;
      }
      const lift = 2 ** (Math.min(4, Math.max(0, streak - 1)) / 12);
      chime([523 * lift, 659 * lift, 784 * lift], 0.07, 'triangle', 0.055);
    },
    combo(chains) {
      beep(590 * 2 ** (Math.min(7, chains) / 12), 0.16, 'triangle', 0.045);
    },
    overtake() {
      chime([392, 587], 0.06, 'sawtooth', 0.026);
    },
    finish(won) {
      chime(won ? [523, 659, 784, 1046] : [392, 494, 587], 0.13, 'triangle', 0.06);
    },
    setEnergy(energy) {
      music?.setEnergy(energy);
    },
    ui() {
      beep(520, 0.06, 'triangle', 0.035);
    },
    setPlaying(next) {
      playing = next;
      if (!playing) {
        this.engine(0, 0, false, 0);
      }
    },
    dispose() {
      try {
        engineOsc?.stop();
        engineHarmonic?.stop();
        slipOsc?.stop();
        brakeOsc?.stop();
        ambienceOsc?.stop();
        wind?.stop();
      } catch {
        /* already stopped */
      }
      engineOsc?.disconnect();
      engineHarmonic?.disconnect();
      engineGain?.disconnect();
      slipOsc?.disconnect();
      slipGain?.disconnect();
      brakeOsc?.disconnect();
      brakeGain?.disconnect();
      wind?.disconnect();
      windTone?.disconnect();
      windGain?.disconnect();
      tyreTone?.disconnect();
      tyreGain?.disconnect();
      music?.dispose();
      ambienceOsc?.disconnect();
      ambienceGain?.disconnect();
      musicBus?.disconnect();
      effectsBus?.disconnect();
      master?.disconnect();
      void ctx?.close();
      ctx = null;
      master = null;
      musicBus = null;
      effectsBus = null;
      engineOsc = null;
      engineHarmonic = null;
      engineGain = null;
      slipOsc = null;
      slipGain = null;
      brakeOsc = null;
      brakeGain = null;
      wind = null;
      air = null;
      windTone = null;
      windGain = null;
      tyreTone = null;
      tyreGain = null;
      music = null;
      ambienceOsc = null;
      ambienceGain = null;
    },
  };
}
