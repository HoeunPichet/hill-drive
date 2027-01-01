import type { BiomeId, SurfaceId } from '../../shared/types';

export interface AudioEngine {
  unlock: () => Promise<void>;
  setVolume: (master: number, mute: boolean, music?: number, effects?: number) => void;
  setBiome: (biome: BiomeId) => void;
  engine: (speed: number, throttle: number, playing: boolean, slip?: number, brake?: number, surface?: SurfaceId) => void;
  pickup: (kind: 'coin' | 'fuel') => void;
  land: (impact: number) => void;
  rush: () => void;
  ui: () => void;
  setPlaying: (playing: boolean) => void;
  dispose: () => void;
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
  let musicOsc: OscillatorNode | null = null;
  let musicGain: GainNode | null = null;
  let ambienceOsc: OscillatorNode | null = null;
  let ambienceGain: GainNode | null = null;
  let volume = 0.7;
  let musicVolume = 0.45;
  let effectsVolume = 0.8;
  let mute = false;
  let playing = false;
  let biome: BiomeId = 'countryside';
  let voices = 0;
  const maxVoices = 6;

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

    musicOsc = ctx.createOscillator();
    musicGain = ctx.createGain();
    musicOsc.type = 'sine';
    musicOsc.frequency.value = 110;
    musicGain.gain.value = 0;
    musicOsc.connect(musicGain);
    musicGain.connect(musicBus);
    musicOsc.start();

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

  const beep = (freq: number, duration: number, type: OscillatorType, gainValue: number) => {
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
    const now = audio.currentTime;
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
      biome = next;
      const audio = ensure();
      if (!audio || !ambienceOsc) return;
      ambienceOsc.frequency.setTargetAtTime(BIOME_AMBIENCE[biome], audio.currentTime, 0.2);
    },
    engine(speed, throttle, isPlaying, slip = 0, brake = 0, surface = 'grass') {
      const audio = ensure();
      if (!audio || !engineOsc || !engineHarmonic || !engineGain || !slipOsc || !slipGain || !musicGain || !brakeGain || !brakeOsc || !ambienceGain) {
        return;
      }
      playing = isPlaying;
      const rpm = 58 + Math.min(108, Math.abs(speed) * 5.1) + throttle * 34;
      engineOsc.frequency.setTargetAtTime(rpm, audio.currentTime, 0.045);
      engineHarmonic.frequency.setTargetAtTime(rpm * 2.02, audio.currentTime, 0.05);
      const target = isPlaying ? 0.014 + throttle * 0.03 + Math.min(0.022, Math.abs(speed) * 0.0011) : 0;
      engineGain.gain.setTargetAtTime(target, audio.currentTime, 0.07);
      slipOsc.frequency.setTargetAtTime(SURFACE_SLIP[surface] + Math.min(40, slip * 3.2), audio.currentTime, 0.08);
      slipGain.gain.setTargetAtTime(isPlaying ? Math.min(0.034, slip * 0.0044) : 0, audio.currentTime, 0.1);
      const braking = isPlaying && brake > 0.2 && Math.abs(speed) > 2.4;
      brakeOsc.frequency.setTargetAtTime(180 + Math.min(90, Math.abs(speed) * 6), audio.currentTime, 0.08);
      brakeGain.gain.setTargetAtTime(braking ? Math.min(0.028, 0.01 + brake * 0.016) : 0, audio.currentTime, 0.06);
      musicGain.gain.setTargetAtTime(isPlaying ? 0.018 : 0.012, audio.currentTime, 0.2);
      ambienceGain.gain.setTargetAtTime(isPlaying ? 0.01 : 0.006, audio.currentTime, 0.25);
    },
    pickup(kind) {
      if (kind === 'coin') beep(880, 0.09, 'triangle', 0.05);
      else beep(420, 0.14, 'square', 0.04);
    },
    land(impact) {
      beep(78 + impact * 16, 0.14, 'sine', Math.min(0.09, 0.024 + impact * 0.011));
      beep(46 + impact * 8, 0.18, 'triangle', Math.min(0.05, 0.012 + impact * 0.006));
    },
    rush() {
      beep(240, 0.08, 'sawtooth', 0.04);
      beep(520, 0.16, 'triangle', 0.045);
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
        musicOsc?.stop();
        ambienceOsc?.stop();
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
      musicOsc?.disconnect();
      musicGain?.disconnect();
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
      musicOsc = null;
      musicGain = null;
      ambienceOsc = null;
      ambienceGain = null;
    },
  };
}
