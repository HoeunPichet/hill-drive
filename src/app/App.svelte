<script lang="ts">
  import { onMount, tick } from 'svelte';
  import type { Game } from '../game/core/Game';
  import type { GaragePreview } from '../game/rendering/garagePreview';
  import {
    CONTROL_LAYOUTS,
    GAME_TITLE,
    PAINTS,
    TUNING_PRESETS,
    UPGRADE_MAX_LEVEL,
    VEHICLES,
    VEHICLE_PERSONALITY,
    WHEEL_STYLES,
    applyUpgrades,
    upgradeCost,
    ROTATION_REWARD,
    WEEKLY_REWARD,
    wantsPerfOverlay,
    wantsDebugOverlay,
  } from '../shared/config';
  import type {
    BiomeId,
    ControlLayout,
    HudSnapshot,
    ModeId,
    PaintId,
    PerfSnapshot,
    DebugSnapshot,
    QualityPreset,
    AccessoryId,
    HelmetId,
    LastPlay,
    OutfitId,
    RaceConfig,
    RaceDifficulty,
    RunResult,
    SaveData,
    ScreenId,
    TuningPreset,
    UpgradeId,
    VehicleId,
    TimeOfDaySetting,
    WheelStyleId,
  } from '../shared/types';
  import {
    buyPaint,
    buyUpgrade,
    buyWheels,
    canBuyPaint,
    canBuyUpgrade,
    canBuyWheels,
    canUnlockVehicle,
    sanitizeFreePlay,
    selectChallenge,
    selectRotation,
    selectWeekly,
    selectTuning,
    selectVehicle,
    settleRun,
    unlockVehicle,
  } from '../game/gameplay/economy';
  import { ACHIEVEMENTS, ACHIEVEMENT_CATEGORIES, achievementProgress, type AchievementCategory } from '../game/progression/achievements';
  import AchievementBadge from './AchievementBadge.svelte';
  import { CAREER_CHALLENGES, challengeUnlocked, nextChallenge } from '../game/progression/career';
  import { makeCustomChallenge, upsertCustomChallenge } from '../game/progression/custom';
  import { localDateKey, localWeekKey, rotationHistory, weeklyChallenge } from '../game/progression/rotation';
  import { MODES } from '../game/modes/modes';
  import {
    BOT_ROSTER,
    RACE_DISTANCE_PRESETS,
    RACE_DIFFICULTIES,
    RACE_DIFFICULTY_COPY,
    RACE_MAX_DISTANCE,
    RACE_MIN_DISTANCE,
    validateRaceDistance,
  } from '../game/race/config';
  import { defaultRaceSeed, pickFreshRaceSeed } from '../game/race/seed';
  import {
    ACADEMY_LESSONS,
    PLAY_MODE_COPY,
    PLAY_MODES,
    applyRacePreset,
    canStartPlay,
    deleteRacePreset,
    playSummary,
    resolveLastPlay,
    saveRacePreset,
  } from '../game/play/hub';
  import { formatRaceStanding, formatRaceTime } from '../game/race/progress';
  import { NAMED_RIVALS } from '../game/race/rivals';
  import {
    abandonChampionship,
    applyChampionshipResult,
    championshipRaceConfig,
    championshipSeed,
    clearCompletedChampionship,
    currentChampionshipEvent,
    rankChampionship,
    startChampionship,
  } from '../game/race/championship';
  import {
    ACCESSORIES,
    HELMETS,
    OUTFITS,
    buyAccessory,
    buyHelmet,
    buyOutfit,
    canBuyAccessory,
    canBuyHelmet,
    canBuyOutfit,
  } from '../game/progression/collection';
  import { TIME_OF_DAY_OPTIONS } from '../game/rendering/atmosphere';
  import { BIOMES, GENERATOR_VERSION, recordKey } from '../game/terrain/biomes';
  import { createSaveStore, type SaveStore } from '../storage/save';
  import { defaultSave } from '../storage/schema';
  import Icon from './Icon.svelte';
  import Logo from './Logo.svelte';
  import BiomeArt from './BiomeArt.svelte';
  import { BIOME_ICONS, MODE_ICONS, UPGRADE_ICONS, VEHICLE_ICONS, iconFor } from './icons';
  import { formatRaceRecordKey, medalLabel } from './format';
  import UiButton from './ui/UiButton.svelte';
  import Meter from './ui/Meter.svelte';
  import Dialog from './ui/Dialog.svelte';
  import StatPips from './ui/StatPips.svelte';
  import RivalPortrait from './RivalPortrait.svelte';

  let screen = $state<ScreenId>('boot');
  let save = $state<SaveData>(defaultSave());
  let store: SaveStore | null = null;
  let persistWarning = $state<string | null>(null);
  let errorMessage = $state<string | null>(null);
  let hud = $state<HudSnapshot>({
    speedKph: 0,
    fuel: 100,
    fuelCapacity: 100,
    distance: 0,
    coins: 0,
    currency: 0,
    airtime: 0,
    flips: 0,
    fps: 0,
    bestDistance: 0,
    elapsed: 0,
    stuntLabel: '',
    stuntChains: 0,
    ghostVisible: false,
    mode: 'adventure',
    biome: 'countryside',
    surface: 'grass',
    weather: 'Clear',
    weatherEffect: '',
    flow: 0,
    flowLabel: '',
    rush: 0,
    rushReady: false,
    rushActive: false,
    rushRemaining: 0,
    rushLabel: '',
    rushEnabled: false,
    abilityEnabled: false,
    abilityName: '',
    abilityEnergy: 0,
    abilityActive: false,
    abilityRemaining: 0,
    abilityReady: false,
    eventWarning: '',
    personality: '',
    objective: '',
    hint: '',
    quality: 'medium',
    racePlace: 0,
    raceField: 0,
    raceRemaining: 0,
    raceCountdown: '',
    raceRevival: 0,
    racePhase: '',
    raceRacers: [],
  });
  let debug = $state<DebugSnapshot | null>(null);
  let perf = $state<PerfSnapshot | null>(null);
  let result = $state<RunResult | null>(null);
  let canvas: HTMLCanvasElement | undefined = $state();
  let garageCanvas: HTMLCanvasElement | undefined = $state();
  let menuCanvas: HTMLCanvasElement | undefined = $state();
  let canvasEpoch = $state(0);
  let game: Game | null = null;
  let engineLive = $state(false);
  let preview: GaragePreview | null = null;
  let throttleHeld = $state(false);
  let brakeHeld = $state(false);
  let rushHeld = $state(false);
  let abilityHeld = $state(false);
  let confirmReset = $state(false);
  let confirmRestart = $state(false);
  let confirmLeave = $state(false);
  let pendingUpgrade = $state<UpgradeId | null>(null);
  let pendingUnlock = $state<VehicleId | null>(null);
  let settingsReturn = $state<ScreenId>('menu');
  let portrait = $state(false);
  let rotateHintDismissed = $state(false);
  let previewVehicle = $state<VehicleId>('ridge-runner');
  let persistQueue: Promise<void> = Promise.resolve();
  let recordBiome = $state<BiomeId | 'all'>('all');
  let recordMode = $state<ModeId | 'all'>('all');
  let customBiome = $state<BiomeId>('countryside');
  let customMode = $state<ModeId>('challenge');
  let customSeed = $state(42);
  let customError = $state<string | null>(null);
  const showPerf = wantsPerfOverlay();
  const showDebug = wantsDebugOverlay();
  let raceDistanceInput = $state('1000');
  let raceDistanceError = $state<string | null>(null);
  let raceDifficulty = $state<RaceDifficulty>('medium');
  let raceOpponents = $state(3);
  let raceBiome = $state<BiomeId>('countryside');
  let raceVehicle = $state<VehicleId>('ridge-runner');
  let garageTab = $state<'vehicles' | 'upgrades' | 'setup' | 'collection'>('vehicles');
  let settingsTab = $state<'audio' | 'graphics' | 'controls' | 'data'>('audio');
  let careerLocalOpen = $state(false);
  let careerHistoryOpen = $state(false);
  let playStep = $state<'modes' | 'config'>('modes');
  let playMode = $state<ModeId>('adventure');
  let playBiome = $state<BiomeId>('countryside');
  let playVehicle = $state<VehicleId>('ridge-runner');
  let playError = $state<string | null>(null);
  let presetName = $state('');
  let presetError = $state<string | null>(null);
  let editingPresetId = $state<string | null>(null);
  let academyActive = $state(false);
  let academyLesson = $state(0);
  let photoOpen = $state(false);
  let photoHudHidden = $state(false);
  let championshipVehicle = $state<VehicleId>('ridge-runner');
  let championshipDifficulty = $state<RaceDifficulty>('medium');
  let championshipError = $state<string | null>(null);
  let cupRace = $state(false);
  let achievementFilter = $state<AchievementCategory | 'all'>('all');
  let garageClass = $state<'all' | 'trail' | 'bike' | 'modern'>('all');

  const upgrades: { id: UpgradeId; label: string; blurb: string }[] = [
    { id: 'engine', label: 'Engine', blurb: 'Stronger pull on climbs' },
    { id: 'grip', label: 'Tires', blurb: 'More traction on loose ground' },
    { id: 'suspension', label: 'Suspension', blurb: 'Softer landings' },
    { id: 'brakes', label: 'Brakes', blurb: 'Shorter stops before reverse' },
    { id: 'fuel', label: 'Fuel tank', blurb: 'Longer runs' },
  ];

  const fuelRatio = $derived(hud.fuel / Math.max(1, hud.fuelCapacity));
  const fuelLow = $derived(fuelRatio <= 0.22);

  function updatePortrait() {
    portrait = window.innerHeight > window.innerWidth && window.innerWidth < 900;
  }

  function releasePedals() {
    throttleHeld = false;
    brakeHeld = false;
    game?.setTouch(false, false);
  }

  async function persist(next: SaveData) {
    save = next;
    if (!store) return;
    const current = store;
    persistQueue = persistQueue.then(async () => {
      try {
        await current.save(next);
      } catch {
        persistWarning = 'Could not write the local save. Progress may not survive a reload.';
      }
    });
    await persistQueue;
  }

  async function boot() {
    store = await createSaveStore();
    persistWarning = store.warning;
    save = sanitizeFreePlay(await store.load());
    previewVehicle = save.selectedVehicle;
    playMode = save.lastPlay?.mode ?? (save.selectedMode === 'practice' ? 'adventure' : save.selectedMode);
    playBiome = save.selectedBiome;
    playVehicle = save.selectedVehicle;
    raceDifficulty = save.raceConfig.difficulty;
    raceDistanceInput = String(save.raceConfig.distance);
    raceOpponents = save.raceConfig.opponents;
    raceBiome = save.unlockedBiomes.includes(save.raceConfig.biome) ? save.raceConfig.biome : save.selectedBiome;
    raceVehicle = save.unlockedVehicles.includes(save.raceConfig.vehicleId) ? save.raceConfig.vehicleId : save.selectedVehicle;
    championshipVehicle = save.championship.vehicleId || save.selectedVehicle;
    championshipDifficulty = save.championship.difficulty;
    screen = 'menu';
    void persist(save);
    void import('../game/rendering/garagePreview');
  }

  async function ensureGame() {
    if (game || !canvas) return;
    screen = 'loading';
    errorMessage = null;
    try {
      const module = await import('../game/core/Game');
      game = new module.Game({
        canvas,
        save,
        showPerf,
        showDebug,
        events: {
          onHud: (next) => {
            hud = next;
          },
          onRunEnd: (runResult) => {
            void handleRunEnd(runResult);
          },
          onPauseRequest: () => {
            if (screen === 'playing') pauseGame();
            else if (screen === 'paused') resumeGame();
          },
          onRestartRequest: () => {
            if (screen === 'playing') pauseGame();
            if (screen === 'paused') confirmRestart = true;
          },
          onPerf: (next) => {
            perf = next;
          },
          onDebug: (next) => {
            debug = next;
          },
        },
      });
      await game.init();
      await game.unlockAudio();
      engineLive = true;
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : 'Failed to start the game engine.';
      screen = 'error';
      disposeGame();
    }
  }

  function disposeGame() {
    game?.dispose();
    game = null;
    engineLive = false;
    canvas = undefined;
    canvasEpoch += 1;
    releasePedals();
  }

  function leaveGameplay(next: ScreenId) {
    if (game) {
      save = game.abandonRun();
      void persist(save);
    }
    disposeGame();
    result = null;
    confirmRestart = false;
    confirmLeave = false;
    photoOpen = false;
    photoHudHidden = false;
    academyActive = false;
    cupRace = false;
    if (next === 'menu') void returnToMenu();
    else if (next === 'play' || next === 'race') {
      if (hud.mode === 'race' || playMode === 'race' || next === 'race') openPlay('config', 'race');
      else openPlay(playStep);
    } else screen = next;
  }

  async function returnToMenu() {
    await persist(sanitizeFreePlay(save));
    screen = 'menu';
  }

  async function startRun() {
    stopPreview();
    confirmRestart = false;
    await tick();
    await ensureGame();
    if (!game) return;
    game.unsuspend();
    game.clearRaceMode();
    game.applySave(save);
    game.restart();
    screen = 'playing';
  }

  function currentRaceConfig(): RaceConfig | null {
    const checked = validateRaceDistance(raceDistanceInput);
    if (!checked.ok) {
      raceDistanceError = checked.error;
      return null;
    }
    raceDistanceError = null;
    return {
      difficulty: raceDifficulty,
      distance: checked.distance,
      opponents: raceOpponents,
      biome: raceBiome,
      vehicleId: raceVehicle,
    };
  }

  function syncRaceFields(config: RaceConfig) {
    raceDifficulty = config.difficulty;
    raceDistanceInput = String(config.distance);
    raceOpponents = config.opponents;
    raceBiome = save.unlockedBiomes.includes(config.biome) ? config.biome : save.selectedBiome;
    raceVehicle = save.unlockedVehicles.includes(config.vehicleId) ? config.vehicleId : save.selectedVehicle;
    raceDistanceError = null;
  }

  function openPlay(step: 'modes' | 'config' = 'modes', mode?: ModeId) {
    playError = null;
    presetError = null;
    if (mode) playMode = mode;
    if (step === 'modes' && !mode) {
      playBiome = save.unlockedBiomes.includes(playBiome) ? playBiome : save.selectedBiome;
      playVehicle = save.unlockedVehicles.includes(playVehicle) ? playVehicle : save.selectedVehicle;
    }
    if (playMode === 'race') syncRaceFields({
      difficulty: raceDifficulty,
      distance: Number(raceDistanceInput) || save.raceConfig.distance,
      opponents: raceOpponents,
      biome: playBiome,
      vehicleId: playVehicle,
    });
    playStep = step;
    screen = 'play';
  }

  function choosePlayMode(mode: ModeId) {
    playMode = mode;
    playError = null;
    if (mode === 'race') {
      raceBiome = playBiome;
      raceVehicle = playVehicle;
    }
    playStep = 'config';
  }

  async function startRace(kind: 'setup' | 'rematch' | 'fresh' = 'setup') {
    const config = kind === 'setup' ? currentRaceConfig() : save.raceConfig;
    if (!config) return;
    const gate = canStartPlay(save, 'race', config.biome, config.vehicleId, config);
    if (!gate.ok) {
      playError = gate.error;
      return;
    }
    stopPreview();
    confirmRestart = false;
    photoOpen = false;
    const nextVehicle = save.unlockedVehicles.includes(config.vehicleId) ? config.vehicleId : save.selectedVehicle;
    const nextBiome = save.unlockedBiomes.includes(config.biome) ? config.biome : save.selectedBiome;
    const cupEvent = cupRace ? currentChampionshipEvent(save.championship) : null;
    const seed =
      cupEvent
        ? championshipSeed(save.championship.seriesId, cupEvent)
        : kind === 'fresh'
          ? pickFreshRaceSeed(nextBiome, save.lastRaceSeed, config.distance)
          : kind === 'rematch'
            ? (save.lastRaceSeed ?? defaultRaceSeed(nextBiome))
            : defaultRaceSeed(nextBiome);
    await persist({
      ...sanitizeFreePlay(save),
      selectedVehicle: nextVehicle,
      selectedBiome: nextBiome,
      raceConfig: { ...config, vehicleId: nextVehicle, biome: nextBiome },
      lastPlay: { mode: 'race', biome: nextBiome, vehicleId: nextVehicle },
      lastRaceSeed: seed,
    });
    await tick();
    await ensureGame();
    if (!game) return;
    game.unsuspend();
    game.applySave(save);
    game.beginRace(save.raceConfig, seed);
    screen = 'playing';
  }

  async function startConfiguredPlay() {
    playError = null;
    const biome = playMode === 'race' ? raceBiome : playBiome;
    const vehicleId = playMode === 'race' ? raceVehicle : playVehicle;
    const race = playMode === 'race' ? currentRaceConfig() : null;
    if (playMode === 'race' && !race) return;
    const gate = canStartPlay(save, playMode, biome, vehicleId, race);
    if (!gate.ok) {
      playError = gate.error;
      return;
    }
    if (playMode === 'race') {
      await startRace('setup');
      return;
    }
    academyActive = false;
    await persist({
      ...sanitizeFreePlay(save),
      selectedBiome: biome,
      selectedMode: playMode,
      selectedVehicle: vehicleId,
      lastPlay: { mode: playMode, biome, vehicleId },
    });
    await startRun();
  }

  async function startQuickPlay() {
    const last = resolveLastPlay(save);
    if (!last) {
      openPlay('modes');
      return;
    }
    playMode = last.mode;
    playBiome = last.biome;
    playVehicle = last.vehicleId;
    if (last.mode === 'race') {
      syncRaceFields(save.raceConfig);
      await startRace('setup');
      return;
    }
    await persist({
      ...sanitizeFreePlay(save),
      selectedBiome: last.biome,
      selectedMode: last.mode,
      selectedVehicle: last.vehicleId,
      lastPlay: last,
    });
    await startRun();
  }

  async function startAcademy() {
    academyActive = true;
    academyLesson = 0;
    playMode = 'practice';
    await persist({
      ...sanitizeFreePlay(save),
      selectedBiome: playBiome,
      selectedMode: 'practice',
      selectedVehicle: playVehicle,
      lastPlay: { mode: 'practice', biome: playBiome, vehicleId: playVehicle },
    });
    await startRun();
  }

  async function persistPreset() {
    const config = currentRaceConfig();
    if (!config) return;
    const resultPreset = saveRacePreset(save, presetName, { ...config, biome: raceBiome, vehicleId: raceVehicle }, editingPresetId);
    if (!resultPreset.ok) {
      presetError = resultPreset.error;
      return;
    }
    presetError = null;
    presetName = '';
    editingPresetId = null;
    await persist(resultPreset.save);
  }

  function restorePreset(id: string) {
    const config = applyRacePreset(save, id);
    if (!config) {
      presetError = 'That preset could not be restored.';
      return;
    }
    syncRaceFields(config);
    playBiome = config.biome;
    playVehicle = config.vehicleId;
    raceBiome = config.biome;
    raceVehicle = config.vehicleId;
    presetError = null;
  }

  function lastPlayLabel(last: LastPlay): string {
    return playSummary(last.mode, last.biome, VEHICLES[last.vehicleId].name, last.mode === 'race' ? save.raceConfig : null);
  }

  function vehicleDelta(id: VehicleId) {
    const current = applyUpgrades(VEHICLES[save.selectedVehicle], save.upgrades, save.tuningPreset);
    const next = applyUpgrades(VEHICLES[id], save.upgrades, save.tuningPreset);
    return {
      speed: next.maxSpeed - current.maxSpeed,
      torque: next.engineForce - current.engineForce,
      grip: next.frictionSlip - current.frictionSlip,
    };
  }

  function formatDelta(value: number, digits = 1): string {
    const rounded = Number(value.toFixed(digits));
    if (rounded === 0) return 'same';
    return `${rounded > 0 ? '+' : ''}${rounded.toFixed(digits)}`;
  }

  function careerMedalCount(): number {
    return Object.values(save.career.medals).filter((medal) => medal && medal !== 'none').length;
  }

  function openPhoto() {
    photoOpen = true;
    confirmRestart = false;
    game?.setPhotoMode(true);
  }

  function closePhoto() {
    photoOpen = false;
    photoHudHidden = false;
    game?.setPhotoMode(false);
  }

  function savePhoto() {
    const data = game?.capturePhoto();
    if (!data) return;
    const link = document.createElement('a');
    link.href = data;
    link.download = `summit-rush-${Date.now()}.png`;
    link.click();
  }

  async function startCareer(id: string) {
    await persist(selectChallenge(save, id));
    await startRun();
  }

  async function startRotation(dateKey: string) {
    await persist(selectRotation(save, dateKey));
    await startRun();
  }

  async function startWeekly(weekKey: string) {
    await persist(selectWeekly(save, weekKey));
    await startRun();
  }

  async function saveAndDriveCustom() {
    customError = null;
    if (!save.unlockedBiomes.includes(customBiome) && customBiome !== 'countryside') {
      customError = 'Unlock that biome before creating a local challenge.';
      return;
    }
    const made = makeCustomChallenge(customBiome, customMode, customSeed);
    if (!made) {
      customError = 'That seed failed terrain validation. Try another seed.';
      return;
    }
    await persist({
      ...save,
      customChallenges: upsertCustomChallenge(save.customChallenges, made),
      selectedCustomId: made.id,
      selectedChallenge: null,
      selectedRotationDate: null,
      selectedWeeklyKey: null,
      selectedBiome: made.biome,
      selectedMode: made.mode,
    });
    await startRun();
  }

  function vehicleStats(id: VehicleId): string {
    const tuned = applyUpgrades(VEHICLES[id], save.upgrades, save.tuningPreset);
    return `${VEHICLE_PERSONALITY[id]} · Speed ${tuned.maxSpeed.toFixed(1)} · Torque ${tuned.engineForce.toFixed(0)} · Grip ${tuned.frictionSlip.toFixed(1)}`;
  }

  function vehicleBars(id: VehicleId) {
    const tuned = applyUpgrades(VEHICLES[id], save.upgrades, save.tuningPreset);
    return {
      speed: Math.max(1, Math.min(5, tuned.maxSpeed / 4.4)),
      torque: Math.max(1, Math.min(5, tuned.engineForce / 150)),
      grip: Math.max(1, Math.min(5, tuned.frictionSlip / 3.4)),
    };
  }

  function paintHex(id: PaintId, vehicleId: VehicleId): string {
    const color = id === 'stock' ? VEHICLES[vehicleId].color : PAINTS[id].color;
    return `#${color.toString(16).padStart(6, '0')}`;
  }

  function upgradePreview(id: UpgradeId): string {
    const vehicle = VEHICLES[save.selectedVehicle];
    const current = applyUpgrades(vehicle, save.upgrades, save.tuningPreset);
    if (save.upgrades[id] >= UPGRADE_MAX_LEVEL) return 'Already at the maximum level.';
    const next = applyUpgrades(vehicle, { ...save.upgrades, [id]: save.upgrades[id] + 1 }, save.tuningPreset);
    if (id === 'engine') return `Torque ${current.engineForce.toFixed(0)} → ${next.engineForce.toFixed(0)}`;
    if (id === 'grip') return `Grip ${current.frictionSlip.toFixed(1)} → ${next.frictionSlip.toFixed(1)}`;
    if (id === 'suspension') return `Suspension ${current.suspensionStiffness.toFixed(0)} → ${next.suspensionStiffness.toFixed(0)}`;
    if (id === 'brakes') return `Brakes ${current.brakeForce.toFixed(0)} → ${next.brakeForce.toFixed(0)}`;
    return `Fuel ${current.fuelCapacity.toFixed(0)} → ${next.fuelCapacity.toFixed(0)}`;
  }

  async function skipTutorial() {
    game?.skipTutorial();
    await persist(game?.currentSave() ?? { ...save, settings: { ...save.settings, tutorialSeen: true, tutorialSkipped: true } });
  }

  function pauseGame() {
    game?.pause();
    releasePedals();
    confirmRestart = false;
    confirmLeave = false;
    if (game) void persist(game.currentSave());
    screen = 'paused';
  }

  function medalTargets(challenge: (typeof CAREER_CHALLENGES)[number]): string {
    if (challenge.objective === 'time' || challenge.objective === 'finish') {
      return `Gold ${challenge.gold}s · Silver ${challenge.silver}s · Bronze ${challenge.bronze}s`;
    }
    if (challenge.objective === 'landings') {
      return `Gold ${challenge.gold} · Silver ${challenge.silver} · Bronze ${challenge.bronze} landings`;
    }
    if (challenge.objective === 'fuel') {
      return `Gold ${challenge.gold} · Silver ${challenge.silver} · Bronze ${challenge.bronze} fuel`;
    }
    return `Gold ${challenge.gold} m · Silver ${challenge.silver} m · Bronze ${challenge.bronze} m`;
  }

  function resumeGame() {
    confirmRestart = false;
    confirmLeave = false;
    photoOpen = false;
    game?.setPhotoMode(false);
    game?.resume();
    screen = 'playing';
  }

  function restartRun() {
    confirmRestart = false;
    photoOpen = false;
    game?.setPhotoMode(false);
    if (hud.mode === 'race') {
      game?.applySave(save);
      game?.beginRace(save.raceConfig, save.lastRaceSeed ?? undefined);
    } else {
      game?.clearRaceMode();
      game?.applySave(save);
      game?.restart();
    }
    screen = 'playing';
  }

  async function handleRunEnd(runResult: RunResult) {
    result = runResult;
    const live = game?.currentSave() ?? save;
    const next =
      live.lastSettledRunId === runResult.runId || runResult.mode === 'race'
        ? live
        : settleRun(live, runResult.runId, runResult.practice ? 0 : runResult.totalAward - runResult.careerBonus - runResult.rotationBonus - runResult.weeklyBonus, runResult.distance, {
            biome: runResult.biome,
            mode: runResult.mode,
            elapsed: runResult.elapsed,
            medal: runResult.medal,
            vehicleId: live.selectedVehicle,
            cleanLandings: runResult.cleanLandings,
            flips: runResult.flips,
            finished: runResult.reason === 'finish',
            fuelLeft: runResult.fuelLeft,
            challengeId: runResult.challengeId,
            practice: runResult.practice,
            rotationDate: live.selectedRotationDate,
            weeklyKey: live.selectedWeeklyKey,
            stuntChains: runResult.stuntChains,
          });
    const withCup =
      runResult.mode === 'race' && cupRace && runResult.raceStandings
        ? applyChampionshipResult(next, runResult.runId, runResult.raceStandings)
        : next;
    await persist(withCup);
    screen = 'results';
  }

  async function beginChampionship() {
    championshipError = null;
    const started = startChampionship(save, championshipVehicle, championshipDifficulty);
    if (!started.ok) {
      championshipError = started.error;
      return;
    }
    await persist(started.save);
    await startChampionshipRace();
  }

  async function startChampionshipRace() {
    const config = championshipRaceConfig(save.championship);
    if (!config) {
      championshipError = 'No championship race is ready.';
      return;
    }
    cupRace = true;
    playMode = 'race';
    syncRaceFields(config);
    raceBiome = config.biome;
    raceVehicle = config.vehicleId;
    await startRace('setup');
  }

  async function abandonCup() {
    cupRace = false;
    await persist(abandonChampionship(save));
    screen = 'championship';
  }

  async function purchase(id: UpgradeId) {
    const next = buyUpgrade(save, id);
    pendingUpgrade = null;
    if (next !== save) await persist(next);
  }

  async function unlock(id: VehicleId) {
    const next = unlockVehicle(save, id);
    pendingUnlock = null;
    if (next !== save) {
      previewVehicle = id;
      await persist(next);
    }
  }

  async function chooseVehicle(id: VehicleId) {
    const next = selectVehicle(save, id);
    previewVehicle = id;
    if (next !== save) await persist(next);
    preview?.show(id, save.cosmetics.paint, save.cosmetics.wheels, save.cosmetics.accessory, save.trophies.length);
  }

  async function choosePaint(id: PaintId) {
    const next = buyPaint(save, id);
    if (next !== save) await persist(next);
    preview?.show(previewVehicle, save.cosmetics.paint, save.cosmetics.wheels, save.cosmetics.accessory, save.trophies.length);
  }

  async function chooseWheels(id: WheelStyleId) {
    const next = buyWheels(save, id);
    if (next !== save) await persist(next);
    preview?.show(previewVehicle, save.cosmetics.paint, save.cosmetics.wheels, save.cosmetics.accessory, save.trophies.length);
  }

  async function chooseTuning(id: TuningPreset) {
    await persist(selectTuning(save, id));
    preview?.show(previewVehicle, save.cosmetics.paint, save.cosmetics.wheels, save.cosmetics.accessory, save.trophies.length);
  }

  async function chooseAccessory(id: AccessoryId) {
    const next = buyAccessory(save, id);
    if (next !== save) await persist(next);
    preview?.show(previewVehicle, save.cosmetics.paint, save.cosmetics.wheels, save.cosmetics.accessory, save.trophies.length);
  }

  async function chooseHelmet(id: HelmetId) {
    const next = buyHelmet(save, id);
    if (next !== save) await persist(next);
  }

  async function chooseOutfit(id: OutfitId) {
    const next = buyOutfit(save, id);
    if (next !== save) await persist(next);
  }

  async function updateSettings(partial: Partial<SaveData['settings']>) {
    const next = { ...save, settings: { ...save.settings, ...partial } };
    await persist(next);
    game?.applySave(next);
  }

  async function resetProgress() {
    const fresh = defaultSave();
    fresh.settings = save.settings;
    await persist(fresh);
    confirmReset = false;
    previewVehicle = fresh.selectedVehicle;
    game?.applySave(fresh);
  }

  function setPedal(kind: 'gas' | 'brake', held: boolean) {
    if (kind === 'gas') throttleHeld = held;
    else brakeHeld = held;
    game?.setTouch(throttleHeld, brakeHeld);
  }

  function setRushHold(held: boolean) {
    rushHeld = held;
    game?.setTouchRush(held);
  }

  function setAbilityHold(held: boolean) {
    abilityHeld = held;
    game?.setTouchAbility(held);
  }

  async function startPreview(target: HTMLCanvasElement, expected: ScreenId) {
    const module = await import('../game/rendering/garagePreview');
    if (screen !== expected) return;
    preview = new module.GaragePreview();
    preview.mount(target);
    preview.setReducedMotion(save.settings.reducedMotion);
    preview.setWorkshop(expected === 'garage');
    preview.show(
      expected === 'menu' ? save.selectedVehicle : expected === 'play' ? (playMode === 'race' ? raceVehicle : playVehicle) : previewVehicle,
      save.cosmetics.paint,
      save.cosmetics.wheels,
      save.cosmetics.accessory,
      save.trophies.length,
    );
    preview.start();
  }

  function stopPreview() {
    preview?.dispose();
    preview = null;
  }

  function recordRows() {
    return Object.entries(save.records)
      .map(([key, value]) => {
        const [biome, mode, gen, vehicle] = key.split(':');
        return { key, biome, mode, gen, vehicle, ...value };
      })
      .filter((row) => (recordBiome === 'all' || row.biome === recordBiome) && (recordMode === 'all' || row.mode === recordMode))
      .sort((a, b) => Number(b.gen === `g${GENERATOR_VERSION}`) - Number(a.gen === `g${GENERATOR_VERSION}`));
  }

  function openSettings(from: ScreenId) {
    settingsReturn = from;
    screen = 'settings';
  }

  $effect(() => {
    if (screen === 'garage' && garageCanvas) {
      void startPreview(garageCanvas, 'garage');
      return () => stopPreview();
    }
    if ((screen === 'menu' || screen === 'play') && menuCanvas) {
      void startPreview(menuCanvas, screen);
      return () => stopPreview();
    }
    return undefined;
  });

  $effect(() => {
    if (screen === 'play' && preview) {
      preview.show(playMode === 'race' ? raceVehicle : playVehicle, save.cosmetics.paint, save.cosmetics.wheels, save.cosmetics.accessory, save.trophies.length);
    }
    if (screen === 'garage' && preview) {
      preview.show(previewVehicle, save.cosmetics.paint, save.cosmetics.wheels, save.cosmetics.accessory, save.trophies.length);
    }
  });

  onMount(() => {
    updatePortrait();
    const onBlur = () => releasePedals();
    const onVisibility = () => {
      if (document.hidden) releasePedals();
    };
    window.addEventListener('resize', updatePortrait);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);
    void boot();
    return () => {
      window.removeEventListener('resize', updatePortrait);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
      stopPreview();
      disposeGame();
    };
  });
</script>

<div class="relative h-full w-full bg-ridge text-sand">
  {#key canvasEpoch}
    <canvas
      bind:this={canvas}
      class={[
        'absolute inset-0 h-full w-full',
        screen === 'menu' || screen === 'boot' || screen === 'garage' || screen === 'settings' || screen === 'maps' || screen === 'play' || screen === 'career' || screen === 'records' || screen === 'race' || screen === 'championship' ? 'opacity-0' : '',
      ]}
      data-testid="game-canvas"
      data-engine-live={engineLive ? 'true' : 'false'}
    ></canvas>
  {/key}

  {#if screen === 'boot' || screen === 'loading'}
    <div class="absolute inset-0 z-20 flex items-center justify-center bg-ridge" data-testid="loading-screen">
      <div class="sr-center-brand">
        <Logo />
        <p class="mt-3 text-lg tracking-wide">{screen === 'boot' ? 'Loading save…' : 'Preparing the ridge…'}</p>
      </div>
    </div>
  {/if}

  {#if persistWarning && screen !== 'playing'}
    <p class="absolute top-3 left-1/2 z-30 w-[min(92vw,36rem)] -translate-x-1/2 border border-danger bg-danger px-3 py-2 text-center text-sm text-white" role="status">
      {persistWarning}
    </p>
  {/if}

  {#if screen === 'menu'}
    <main class="sr-screen sr-menu-screen" data-testid="main-menu">
      <div class="sr-shell sr-menu sr-hub">
        <header class="sr-menu-brand">
          <Logo />
          <h1 class="sr-only">{GAME_TITLE}</h1>
          <p class="sr-kicker mt-2">Adventure Hub · {BIOMES[save.selectedBiome].name}</p>
          <p class="sr-muted sr-menu-lead mt-1">Every race is an adventure. Choose a road, a rival, or the workshop.</p>
        </header>
        <div class="sr-hub-diorama" aria-hidden="true">
          <BiomeArt biome={save.selectedBiome} />
        </div>
        <div class="sr-menu-stage">
          <canvas bind:this={menuCanvas} class="sr-preview" data-testid="menu-preview" aria-label="Selected vehicle preview"></canvas>
        </div>
        <div class="sr-menu-meta">
          <p>{VEHICLES[save.selectedVehicle].name} · Best <span class="sr-num">{save.bestDistance.toFixed(0)}</span> m</p>
          <p class="flex items-center justify-center gap-2"><Icon name="coin" /> <span class="sr-num" data-testid="menu-currency">{save.currency}</span></p>
          {#if save.trophies.includes('summit-cup')}
            <p class="sr-muted">Summit Cup collected</p>
          {/if}
        </div>
        <div class="sr-menu-actions">
          <button class="sr-action-plate" data-testid="start-run" onclick={() => openPlay('modes')}>
            <span>
              <strong>Play</strong>
              <span>Choose a mode, ridge, and vehicle</span>
            </span>
            <Icon name="play" size={28} />
          </button>
        </div>
        <div class="sr-hub-links">
          <button data-testid="hub-race" onclick={() => openPlay('config', 'race')}><Icon name="race" /> Bot Race</button>
          <button data-testid="hub-championship" onclick={() => (screen = 'championship')}><Icon name="championship" /> Championship</button>
          <button data-testid="hub-maps" onclick={() => openPlay('config', 'adventure')}><Icon name="maps" /> Maps</button>
        </div>
        <div class="sr-dock sr-dock-four">
          <button data-testid="open-garage" onclick={() => { garageTab = 'vehicles'; screen = 'garage'; }}><Icon name="garage" /> Garage</button>
          <button data-testid="open-career" onclick={() => (screen = 'career')}><Icon name="career" /> Career</button>
          <button data-testid="open-records" aria-label="Personal Records" onclick={() => (screen = 'records')}><Icon name="records" /> Records</button>
          <button data-testid="open-settings" onclick={() => openSettings('menu')}><Icon name="settings" /> Settings</button>
        </div>
        <div class="sr-menu-foot">
          <p class="sr-muted text-sm">
            {#if save.championship.status === 'active'}Championship race {save.championship.eventIndex + 1} of {save.championship.events.length} · {/if}
            {#if nextChallenge(save)}Next career: {nextChallenge(save)?.name} · {/if}Daily: {rotationHistory()[0]?.challenge.name} · Weekly: {weeklyChallenge(localWeekKey()).name}
          </p>
        </div>
      </div>
    </main>
  {/if}

  {#if screen === 'championship'}
    <main class="sr-screen" data-testid="championship-screen">
      <div class="sr-shell">
        <div class="sr-page-head">
          <p class="sr-kicker">Summit Championship</p>
          <h2 class="sr-heading mt-2 flex items-center justify-center gap-2"><Icon name="championship" size={28} /> Three ridges, one cup</h2>
          <p class="sr-muted text-sm">Four racers. Points 10 / 6 / 4 / 2. Unfinished racers score nothing.</p>
        </div>
        <div class="sr-rival-row">
          {#each NAMED_RIVALS as rival}
            <RivalPortrait name={rival.name} color={rival.color} personality={rival.personality} />
          {/each}
        </div>
        {#if save.championship.status === 'active' || save.championship.status === 'complete'}
          <section class="sr-ticket" data-testid="championship-standings">
            <p class="sr-kicker">{save.championship.status === 'complete' ? 'Final standings' : 'Current standings'}</p>
            {#each rankChampionship(save.championship.standings) as row}
              <p class="sr-row"><span>{row.rank}{row.shared ? '=' : ''} · {row.name}</span><span class="sr-num">{row.points} pts</span></p>
            {/each}
          </section>
          {#if save.championship.status === 'active'}
            <p class="mt-3">Next: {currentChampionshipEvent(save.championship)?.name} · {BIOMES[currentChampionshipEvent(save.championship)?.biome ?? 'countryside'].name}</p>
            <UiButton variant="primary" block testid="championship-continue" onclick={() => void startChampionshipRace()}>Continue championship</UiButton>
            <UiButton block testid="championship-abandon" onclick={() => void abandonCup()}>Abandon series</UiButton>
          {:else}
            <p class="mt-3">{save.championship.trophyAwarded ? 'Summit Cup awarded.' : 'Series complete.'}</p>
            <UiButton block testid="championship-done" onclick={() => { void persist(clearCompletedChampionship(save)); screen = 'menu'; }}>Back to hub</UiButton>
          {/if}
        {:else}
          <fieldset class="mt-3">
            <legend class="sr-kicker">Vehicle</legend>
            <div class="sr-vehicle-strip mt-2">
              {#each save.unlockedVehicles as id}
                <button class={['sr-vehicle-chip', championshipVehicle === id ? 'is-selected' : '']} data-testid={`championship-vehicle-${id}`} onclick={() => (championshipVehicle = id)}>
                  <strong>{VEHICLES[id].name}</strong>
                </button>
              {/each}
            </div>
          </fieldset>
          <fieldset class="mt-3">
            <legend class="sr-kicker">Difficulty</legend>
            <div class="sr-opponent-picks mt-2">
              {#each RACE_DIFFICULTIES as difficulty}
                <button class={['sr-choice', championshipDifficulty === difficulty ? 'is-selected' : '']} data-testid={`championship-difficulty-${difficulty}`} onclick={() => (championshipDifficulty = difficulty)}>
                  <strong>{RACE_DIFFICULTY_COPY[difficulty].name}</strong>
                </button>
              {/each}
            </div>
          </fieldset>
          {#if championshipError}
            <p class="mt-2 text-sm text-amber" data-testid="championship-error">{championshipError}</p>
          {/if}
          <UiButton variant="primary" block testid="championship-start" onclick={() => void beginChampionship()}>Start championship</UiButton>
        {/if}
        <UiButton block onclick={() => (screen = 'menu')}>Back</UiButton>
      </div>
    </main>
  {/if}

  {#if screen === 'play'}
    <main class="sr-screen" data-testid="play-hub">
      {#if playStep === 'modes'}
        <div class="sr-shell sr-play-hub">
          <div class="sr-page-head">
            <p class="sr-kicker">Play Hub</p>
            <h2 class="sr-heading mt-2 flex items-center justify-center gap-2"><Icon name="play" size={28} /> Choose a mode</h2>
            <p class="sr-muted text-sm">Pick the kind of drive first. Environment and vehicle come next.</p>
          </div>
          {#if resolveLastPlay(save)}
            <button class="sr-action-plate" data-testid="play-quick" onclick={() => void startQuickPlay()}>
              <span>
                <strong>Quick Play</strong>
                <span>{lastPlayLabel(resolveLastPlay(save)!)}</span>
              </span>
              <Icon name="restart" size={28} />
            </button>
          {/if}
          <div class="sr-play-modes">
            {#each PLAY_MODES as mode}
              <button
                class={['sr-play-mode', playMode === mode ? 'is-selected' : '']}
                data-testid={`play-mode-${mode}`}
                onclick={() => choosePlayMode(mode)}
              >
                <span class="sr-play-mode-art"><Icon name={iconFor(MODE_ICONS, mode, 'adventure')} size={34} /></span>
                <span>
                  <em>{PLAY_MODE_COPY[mode].kicker}</em>
                  <strong>{MODES[mode].name}</strong>
                  <span>{PLAY_MODE_COPY[mode].summary}</span>
                </span>
              </button>
            {/each}
          </div>
          <button class="sr-ticket sr-academy-entry" data-testid="play-academy" onclick={() => void startAcademy()}>
            <Icon name="academy" size={26} />
            <span>
              <strong>Driving academy</strong>
              <span class="sr-muted">Four short practice lessons. Skip any time.</span>
            </span>
          </button>
          <UiButton block onclick={() => void returnToMenu()}>Back</UiButton>
        </div>
      {:else}
        <div class="sr-shell sr-race-setup" data-testid={playMode === 'race' ? 'race-setup' : 'play-config'}>
          <section>
            <p class="sr-kicker">{PLAY_MODE_COPY[playMode].kicker}</p>
            <h2 class="sr-heading mt-2 flex items-center gap-2"><Icon name={iconFor(MODE_ICONS, playMode, 'adventure')} size={28} /> {MODES[playMode].name}</h2>
            <p class="sr-muted mt-2">{MODES[playMode].blurb}</p>
            <div class="sr-menu-stage mt-4">
              <canvas bind:this={menuCanvas} class="sr-preview" data-testid={playMode === 'race' ? 'race-preview' : 'play-preview'} aria-label="Selected vehicle preview"></canvas>
            </div>
            <p class="mt-3 text-sm">{VEHICLES[playMode === 'race' ? raceVehicle : playVehicle].name} · {BIOMES[playMode === 'race' ? raceBiome : playBiome].name}</p>
            {#if playMode === 'race'}
              <div class="sr-ticket mt-3">
                <p class="sr-kicker">Grid</p>
                <p class="mt-1 flex items-center gap-2"><Icon name="jeep" /> You · {VEHICLES[raceVehicle].name}</p>
                {#each BOT_ROSTER.slice(0, raceOpponents) as bot}
                  <p class="mt-1 flex items-center gap-2 sr-muted"><Icon name="opponent" /> {bot.mark} · {bot.name} · {bot.personality}</p>
                {/each}
                <p class="mt-2 flex items-center gap-2 text-sm"><Icon name="revival" /> Revival 1 s · clock keeps running</p>
              </div>
            {/if}
            <fieldset class="mt-3">
              <legend class="sr-kicker">Environment</legend>
              {#if playMode === 'race'}
                <select class="sr-only" bind:value={raceBiome} data-testid="race-biome" aria-label="Environment">
                  {#each Object.values(BIOMES) as biome}
                    <option value={biome.id} disabled={!save.unlockedBiomes.includes(biome.id)}>{biome.name}</option>
                  {/each}
                </select>
              {/if}
              <div class="sr-map-grid mt-2">
                {#each Object.values(BIOMES) as biome}
                  <button
                    class={['sr-map-card text-left', (playMode === 'race' ? raceBiome : playBiome) === biome.id ? 'is-selected' : '', !save.unlockedBiomes.includes(biome.id) ? 'is-locked' : '']}
                    data-testid={`map-${biome.id}`}
                    disabled={!save.unlockedBiomes.includes(biome.id)}
                    onclick={() => {
                      playBiome = biome.id;
                      if (playMode === 'race') raceBiome = biome.id;
                    }}
                  >
                    <BiomeArt biome={biome.id} locked={!save.unlockedBiomes.includes(biome.id)} />
                    <span class="sr-map-body block">
                      <strong>{biome.name}</strong>
                      {#if !save.unlockedBiomes.includes(biome.id)}
                        <span class="mt-1 flex items-center gap-1 text-sm text-amber"><Icon name="lock" size={16} /> Unlocks at {biome.unlockDistance} m</span>
                      {/if}
                    </span>
                  </button>
                {/each}
              </div>
            </fieldset>
            <fieldset class="mt-3">
              <legend class="sr-kicker">Vehicle</legend>
              {#if playMode === 'race'}
                <select class="sr-only" bind:value={raceVehicle} data-testid="race-vehicle" aria-label="Vehicle">
                  {#each save.unlockedVehicles as id}
                    <option value={id}>{VEHICLES[id].name}</option>
                  {/each}
                </select>
              {/if}
              <div class="sr-vehicle-strip mt-2" style="grid-template-columns: repeat(auto-fill, minmax(8.4rem, 1fr));">
                {#each Object.values(VEHICLES) as vehicle}
                  <button
                    class={['sr-vehicle-chip', (playMode === 'race' ? raceVehicle : playVehicle) === vehicle.id ? 'is-selected' : '']}
                    data-testid={`play-vehicle-${vehicle.id}`}
                    disabled={!save.unlockedVehicles.includes(vehicle.id)}
                    onclick={() => {
                      playVehicle = vehicle.id;
                      if (playMode === 'race') raceVehicle = vehicle.id;
                    }}
                  >
                    <Icon name={iconFor(VEHICLE_ICONS, vehicle.id, 'jeep')} size={26} />
                    <strong>{vehicle.name}</strong>
                    <span class="sr-muted text-xs">{save.unlockedVehicles.includes(vehicle.id) ? 'Owned' : `Locked · ${vehicle.unlockCost}`}</span>
                  </button>
                {/each}
              </div>
            </fieldset>
          </section>
          <section class="flex flex-col gap-4">
            {#if playMode === 'race'}
              <fieldset>
                <legend class="sr-kicker">Distance</legend>
                <div class="mt-2 flex flex-wrap gap-2">
                  {#each RACE_DISTANCE_PRESETS as preset}
                    <button
                      class={['sr-btn', Number(raceDistanceInput) === preset ? 'sr-btn-primary' : '']}
                      data-testid={`race-preset-${preset}`}
                      onclick={() => { raceDistanceInput = String(preset); raceDistanceError = null; }}
                    >
                      {preset.toLocaleString()} m
                    </button>
                  {/each}
                </div>
                <label class="mt-3 flex flex-col gap-2 text-sm">
                  Custom meters
                  <input
                    class="sr-input"
                    data-testid="race-distance"
                    inputmode="numeric"
                    bind:value={raceDistanceInput}
                    oninput={() => {
                      const checked = validateRaceDistance(raceDistanceInput);
                      raceDistanceError = checked.ok ? null : checked.error;
                    }}
                  />
                </label>
                {#if raceDistanceError}
                  <p class="mt-2 text-sm text-amber" data-testid="race-distance-error">{raceDistanceError}</p>
                {:else}
                  <p class="sr-muted mt-2 text-sm">Minimum {RACE_MIN_DISTANCE.toLocaleString()} m · Maximum {RACE_MAX_DISTANCE.toLocaleString()} m</p>
                {/if}
              </fieldset>
              <fieldset>
                <legend class="sr-kicker">Difficulty</legend>
                <div class="sr-opponent-picks mt-2">
                  {#each RACE_DIFFICULTIES as difficulty}
                    <button
                      class={['sr-choice', raceDifficulty === difficulty ? 'is-selected' : '']}
                      data-testid={`race-difficulty-${difficulty}`}
                      onclick={() => (raceDifficulty = difficulty)}
                    >
                      <Icon name={difficulty} />
                      <strong>{RACE_DIFFICULTY_COPY[difficulty].name}</strong>
                    </button>
                  {/each}
                </div>
                <p class="sr-muted mt-2 text-sm">{RACE_DIFFICULTY_COPY[raceDifficulty].blurb}</p>
              </fieldset>
              <fieldset>
                <legend class="sr-kicker">Opponents</legend>
                <div class="sr-opponent-picks mt-2" data-testid="race-opponents">
                  {#each [1, 2, 3] as count}
                    <button
                      class={['sr-choice', raceOpponents === count ? 'is-selected' : '']}
                      data-testid={`race-opponents-${count}`}
                      onclick={() => (raceOpponents = count)}
                    >
                      <strong>{count}</strong>
                      <span>{count === 1 ? 'bot' : 'bots'}</span>
                    </button>
                  {/each}
                </div>
              </fieldset>
              <section class="sr-ticket" data-testid="race-presets">
                <p class="sr-kicker">Saved race presets</p>
                <p class="sr-muted mt-1 text-sm">Keep up to five named setups. Saving never overwrites another name.</p>
                <label class="mt-3 flex flex-col gap-2 text-sm">
                  Preset name
                  <input class="sr-input" data-testid="preset-name" maxlength="24" bind:value={presetName} />
                </label>
                {#if presetError}
                  <p class="mt-2 text-sm text-amber" data-testid="preset-error">{presetError}</p>
                {/if}
                <div class="mt-3">
                  <UiButton testid="preset-save" onclick={() => void persistPreset()}>{editingPresetId ? 'Update preset' : 'Save preset'}</UiButton>
                </div>
                {#each save.racePresets as preset}
                  <div class="sr-row">
                    <p class="text-sm">{preset.name} · {preset.config.distance} m · {preset.config.difficulty}</p>
                    <div class="flex gap-2">
                      <UiButton testid={`preset-load-${preset.id}`} onclick={() => restorePreset(preset.id)}>Load</UiButton>
                      <UiButton testid={`preset-edit-${preset.id}`} onclick={() => { editingPresetId = preset.id; presetName = preset.name; restorePreset(preset.id); }}>Edit</UiButton>
                      <UiButton testid={`preset-delete-${preset.id}`} onclick={() => void persist(deleteRacePreset(save, preset.id))}>Delete</UiButton>
                    </div>
                  </div>
                {:else}
                  <p class="sr-muted mt-2 text-sm">No race presets yet.</p>
                {/each}
              </section>
            {:else}
              <div class="sr-ticket">
                <p class="sr-kicker">This drive</p>
                <p class="mt-1 text-sm">{playSummary(playMode, playBiome, VEHICLES[playVehicle].name)}</p>
                <p class="sr-muted mt-2 text-sm">{MODES[playMode].blurb}</p>
              </div>
            {/if}
            {#if playError}
              <p class="text-sm text-amber" data-testid="play-error">{playError}</p>
            {/if}
            <div class="sr-maps-spacer" aria-hidden="true"></div>
            <div class="sr-sticky-actions">
              {#if playMode === 'race'}
                <UiButton variant="primary" block testid="start-race" disabled={Boolean(raceDistanceError)} onclick={() => void startConfiguredPlay()}>
                  Start Game
                </UiButton>
              {:else}
                <UiButton variant="primary" block testid="play-start" onclick={() => void startConfiguredPlay()}>
                  Start Game
                </UiButton>
              {/if}
              <UiButton block testid="play-back" onclick={() => (playStep = 'modes')}>Back</UiButton>
            </div>
          </section>
        </div>
      {/if}
    </main>
  {/if}

  {#if screen === 'career'}
    <main class="sr-screen" data-testid="career-screen">
      <div class="sr-shell">
        <div class="sr-page-head">
          <h2 class="sr-heading flex items-center justify-center gap-2"><Icon name="career" size={28} /> Career</h2>
          <p class="sr-muted text-sm">Twelve seeded challenges across three chapters. Free play starts from Play.</p>
        </div>
        {#if nextChallenge(save)}
          <section class="sr-ticket" data-testid="career-next">
            <p class="sr-kicker">Next recommended</p>
            <p class="mt-1 text-xl">{nextChallenge(save)?.name}</p>
            <p class="sr-muted">{nextChallenge(save)?.blurb}</p>
            <p class="mt-1 text-sm">Reward {nextChallenge(save)?.reward} · {medalLabel(save.career.medals[nextChallenge(save)?.id ?? ''])}</p>
            <div class="mt-3">
              <UiButton variant="primary" testid="career-next-start" onclick={() => void startCareer(nextChallenge(save)!.id)}>
                Start {nextChallenge(save)?.name}
              </UiButton>
            </div>
          </section>
        {/if}
        <div class="grid gap-3 md:grid-cols-2">
          <section class="sr-ticket" data-testid="weekly-panel">
            <h3 class="flex items-center gap-2 text-xl"><Icon name="weekly" /> Weekly challenge</h3>
            <p class="sr-muted mt-1 text-sm">One seeded course this week. First completion awards {WEEKLY_REWARD} coins.</p>
            <div class="sr-row">
              <p>{weeklyChallenge(localWeekKey()).name}{#if save.weeklyClaimed.includes(localWeekKey())} · claimed{/if}</p>
              <UiButton testid="weekly-current" onclick={() => void startWeekly(localWeekKey())}>
                {save.weeklyClaimed.includes(localWeekKey()) ? 'Replay' : 'Drive'}
              </UiButton>
            </div>
          </section>
          <section class="sr-ticket" data-testid="rotation-panel">
            <h3 class="flex items-center gap-2 text-xl"><Icon name="flag" /> Daily rotation</h3>
            <p class="sr-muted mt-1 text-sm">Today’s course awards {ROTATION_REWARD} coins once.</p>
            {#each rotationHistory().filter((row) => careerHistoryOpen || row.dateKey === localDateKey()) as row}
              <div class="sr-row">
                <p class="text-sm">
                  {row.dateKey === localDateKey() ? 'Today' : row.dateKey} · {row.challenge.name}
                  {#if save.rotationClaimed.includes(row.dateKey)} · claimed{/if}
                </p>
                <UiButton
                  testid={row.dateKey === localDateKey() ? 'rotation-today' : `rotation-${row.dateKey}`}
                  onclick={() => void startRotation(row.dateKey)}
                >
                  {save.rotationClaimed.includes(row.dateKey) ? 'Replay' : 'Drive'}
                </UiButton>
              </div>
            {/each}
            <button class="sr-btn mt-2" onclick={() => (careerHistoryOpen = !careerHistoryOpen)}>
              {careerHistoryOpen ? 'Hide earlier days' : 'Earlier days'}
            </button>
          </section>
        </div>
        {#each ['introductory', 'intermediate', 'advanced'] as tier}
          <section>
            <h3 class="sr-kicker">{tier}</h3>
            <div class="sr-career-nodes mt-2">
              {#each CAREER_CHALLENGES.filter((item) => item.tier === tier) as challenge}
                <article class={['sr-node', !challengeUnlocked(save, challenge) ? 'is-locked' : '', save.career.completed.includes(challenge.id) ? 'is-selected' : '']}>
                  <BiomeArt biome={challenge.biome} locked={!challengeUnlocked(save, challenge)} />
                  <p class="mt-2 flex items-center gap-2 text-lg">
                    <Icon name={iconFor(BIOME_ICONS, challenge.biome, 'countryside')} />
                    {challenge.name}
                    {#if save.career.completed.includes(challenge.id)}<Icon name="check" label="Completed" />{/if}
                    {#if !challengeUnlocked(save, challenge)}<Icon name="lock" size={16} />{/if}
                  </p>
                  <p class="sr-muted text-sm">{challenge.blurb}</p>
                  <p class="mt-1 flex items-center gap-2 text-sm"><Icon name="medal" size={16} /> {medalLabel(save.career.medals[challenge.id])} · {save.career.best[challenge.id]?.distance?.toFixed(0) ?? 0} m · {challenge.reward} coins</p>
                  <p class="sr-muted text-sm">{medalTargets(challenge)}</p>
                  {#if !challengeUnlocked(save, challenge)}
                    <p class="text-sm text-amber">Complete the previous challenge to unlock.</p>
                  {/if}
                  <button
                    class="sr-btn mt-3"
                    data-testid={`career-${challenge.id}`}
                    disabled={!challengeUnlocked(save, challenge)}
                    onclick={() => void startCareer(challenge.id)}
                  >
                    {save.career.completed.includes(challenge.id) ? 'Replay' : 'Start'}
                  </button>
                </article>
              {/each}
            </div>
          </section>
        {/each}
        <section class="sr-ticket" data-testid="custom-panel">
          <button class="sr-btn" onclick={() => (careerLocalOpen = !careerLocalOpen)}>
            {careerLocalOpen ? 'Hide local challenges' : 'Local challenges'}
          </button>
          {#if careerLocalOpen}
            <p class="sr-muted mt-3 text-sm">Create a validated local course. Local runs do not award career, daily, or weekly rewards.</p>
            <div class="mt-3 grid gap-3 sm:grid-cols-3">
              <label class="flex flex-col gap-2 text-sm">
                Biome
                <select class="sr-select" bind:value={customBiome} data-testid="custom-biome">
                  {#each Object.values(BIOMES) as biome}
                    <option value={biome.id} disabled={!save.unlockedBiomes.includes(biome.id) && biome.id !== 'countryside'}>{biome.name}</option>
                  {/each}
                </select>
              </label>
              <label class="flex flex-col gap-2 text-sm">
                Mode
                <select class="sr-select" bind:value={customMode} data-testid="custom-mode">
                  <option value="adventure">Endless Adventure</option>
                  <option value="challenge">Hill Challenge</option>
                  <option value="time-trial">Time Trial</option>
                </select>
              </label>
              <label class="flex flex-col gap-2 text-sm">
                Seed
                <input class="sr-input" type="number" min="1" max="99999" bind:value={customSeed} data-testid="custom-seed" />
              </label>
            </div>
            {#if customError}
              <p class="mt-2 text-sm text-amber">{customError}</p>
            {/if}
            <div class="mt-3">
              <UiButton variant="primary" testid="custom-drive" onclick={() => void saveAndDriveCustom()}>Save and drive</UiButton>
            </div>
            {#each save.customChallenges as item}
              <div class="sr-row">
                <p class="text-sm">{item.name}</p>
                <UiButton onclick={() => void persist({ ...save, selectedCustomId: item.id, selectedChallenge: null, selectedRotationDate: null, selectedWeeklyKey: null, selectedBiome: item.biome, selectedMode: item.mode }).then(() => startRun())}>Drive</UiButton>
              </div>
            {/each}
          {/if}
        </section>
        <UiButton block onclick={() => void returnToMenu()}>Back</UiButton>
      </div>
    </main>
  {/if}

  {#if screen === 'records'}
    <main class="sr-screen" data-testid="records-screen">
      <div class="sr-shell sr-narrow">
        <div class="sr-page-head">
          <h2 class="sr-heading flex items-center justify-center gap-2"><Icon name="records" size={28} /> Personal Records</h2>
          <p class="sr-muted text-sm">A local profile built only from settled runs, medals, and race results.</p>
        </div>
        <section class="sr-profile-hero" data-testid="profile-hero">
          <p class="sr-kicker">Ridge profile</p>
          <p class="mt-1 text-2xl">{VEHICLES[save.selectedVehicle].name}</p>
          <p class="sr-muted">{BIOMES[save.selectedBiome].name} · Best {save.bestDistance.toFixed(0)} m · {save.currency} coins</p>
          <div class="sr-stat-grid mt-3">
            <article class="sr-stat-card"><p class="sr-kicker">Career medals</p><p class="sr-num mt-1 text-3xl">{careerMedalCount()}</p></article>
            <article class="sr-stat-card"><p class="sr-kicker">Achievements</p><p class="sr-num mt-1 text-3xl">{save.achievements.length} / {ACHIEVEMENTS.length}</p></article>
            <article class="sr-stat-card"><p class="sr-kicker">Race wins</p><p class="sr-num mt-1 text-3xl">{save.raceStats.wins}</p></article>
            <article class="sr-stat-card"><p class="sr-kicker">Podiums</p><p class="sr-num mt-1 text-3xl">{save.raceStats.podiums}</p></article>
          </div>
        </section>
        <div class="sr-filter-row" data-testid="record-filters">
          <div>
            <p class="sr-kicker">Biome</p>
            <div class="mt-2 flex flex-wrap gap-2">
              <button class={['sr-btn', recordBiome === 'all' ? 'sr-btn-primary' : '']} onclick={() => (recordBiome = 'all')}>All</button>
              {#each Object.values(BIOMES) as biome}
                <button class={['sr-btn', recordBiome === biome.id ? 'sr-btn-primary' : '']} onclick={() => (recordBiome = biome.id)}>{biome.name}</button>
              {/each}
            </div>
          </div>
          <div>
            <p class="sr-kicker">Mode</p>
            <div class="mt-2 flex flex-wrap gap-2">
              <button class={['sr-btn', recordMode === 'all' ? 'sr-btn-primary' : '']} onclick={() => (recordMode = 'all')}>All</button>
              {#each Object.values(MODES) as mode}
                <button class={['sr-btn', recordMode === mode.id ? 'sr-btn-primary' : '']} onclick={() => (recordMode = mode.id)}>{mode.name}</button>
              {/each}
            </div>
          </div>
        </div>
        <section data-testid="stats-panel">
          <h3 class="text-xl">Local statistics</h3>
          <div class="sr-stat-grid mt-3">
            <article class="sr-stat-card"><p class="sr-kicker">Runs settled</p><p class="sr-num mt-1 text-3xl">{save.stats.totalRuns}</p></article>
            <article class="sr-stat-card"><p class="sr-kicker">Best flips</p><p class="sr-num mt-1 text-3xl">{save.stats.bestFlips}</p></article>
            <article class="sr-stat-card"><p class="sr-kicker">Clean landings</p><p class="sr-num mt-1 text-3xl">{save.stats.bestCleanLandings}</p></article>
            <article class="sr-stat-card"><p class="sr-kicker">Stunt chains</p><p class="sr-num mt-1 text-3xl">{save.stats.bestStuntChains}</p></article>
            <article class="sr-stat-card"><p class="sr-kicker">Local courses</p><p class="sr-num mt-1 text-3xl">{save.customChallenges.length} / 8</p></article>
            <article class="sr-stat-card"><p class="sr-kicker">Bot Race</p><p class="mt-1 text-sm">{save.raceStats.races} {save.raceStats.races === 1 ? 'race' : 'races'} · {save.raceStats.wins} {save.raceStats.wins === 1 ? 'win' : 'wins'} · {save.raceStats.podiums} {save.raceStats.podiums === 1 ? 'podium' : 'podiums'} · {save.raceStats.losses} {save.raceStats.losses === 1 ? 'loss' : 'losses'}</p></article>
          </div>
          <p class="sr-only">Runs settled: {save.stats.totalRuns}</p>
          <p class="sr-only">Bot Race: {save.raceStats.races} {save.raceStats.races === 1 ? 'race' : 'races'} · {save.raceStats.wins} {save.raceStats.wins === 1 ? 'win' : 'wins'} · {save.raceStats.podiums} {save.raceStats.podiums === 1 ? 'podium' : 'podiums'}</p>
          <div class="sr-mastery-grid mt-3">
            {#each Object.values(VEHICLES) as vehicle}
              <article class="sr-stat-card">
                <p class="flex items-center gap-2 text-sm"><Icon name={iconFor(VEHICLE_ICONS, vehicle.id, 'jeep')} /> {vehicle.name}</p>
                <p class="sr-muted mt-1 text-sm">{save.mastery[vehicle.id]?.runs ?? 0} runs · best {(save.mastery[vehicle.id]?.bestDistance ?? 0).toFixed(0)} m</p>
              </article>
            {/each}
          </div>
        </section>
        <section>
          <h3 class="text-xl">Bot Race times</h3>
          <ul>
            {#each Object.entries(save.raceStats.bestTimes) as [key, time]}
              <li class="sr-row text-sm">
                <span>{formatRaceRecordKey(key)}</span>
                <span class="sr-num">{time.toFixed(2)} s</span>
              </li>
            {:else}
              <li class="sr-muted mt-2">No Bot Race times yet.</li>
            {/each}
          </ul>
        </section>
        <section>
          <h3 class="text-xl">Course records</h3>
          <ul>
            {#each recordRows() as row}
              <li class="sr-row text-sm">
                <span>{BIOMES[row.biome as BiomeId]?.name ?? 'Ridge'} · {MODES[row.mode as ModeId]?.name ?? 'Mode'}{row.vehicle ? ` · ${VEHICLES[row.vehicle as VehicleId]?.name ?? 'Vehicle'}` : ''}</span>
                <span class="sr-num">{row.bestDistance.toFixed(0)} m{#if row.bestTime != null} · {row.bestTime.toFixed(1)} s{/if} · {medalLabel(row.medal)}</span>
              </li>
            {:else}
              <li class="sr-muted mt-2">No records yet. Drive a ridge to set the first mark.</li>
            {/each}
          </ul>
        </section>
        <section>
          <h3 class="flex items-center gap-2 text-xl"><Icon name="trophy" /> Achievements</h3>
          <p class="sr-muted mt-1 text-sm">{save.achievements.length} / {ACHIEVEMENTS.length} unlocked · {Math.round((save.achievements.length / ACHIEVEMENTS.length) * 100)}% complete</p>
          <div class="sr-tabs mt-3" data-testid="achievement-filters">
            {#each ACHIEVEMENT_CATEGORIES as category}
              <button class={['sr-tab', achievementFilter === category.id ? 'is-selected' : '']} onclick={() => (achievementFilter = category.id)}>{category.name}</button>
            {/each}
          </div>
          <ul class="sr-achievement-grid mt-3">
            {#each ACHIEVEMENTS.filter((item) => achievementFilter === 'all' || item.category === achievementFilter) as item}
              <li class={['sr-achievement-card', save.achievements.includes(item.id) ? 'is-unlocked' : 'is-locked', `is-${item.tier}`]}>
                <AchievementBadge category={item.category} tier={item.tier} locked={!save.achievements.includes(item.id)} />
                <div>
                  <p class="sr-achievement-name">{item.name}</p>
                  <p class="sr-muted text-sm">{item.blurb}</p>
                  <p class="sr-achievement-tier">{item.tier} · {item.category}</p>
                  {#if item.target > 1}
                    <div class="sr-progress" aria-label={`${item.name} progress`}>
                      <span style={`width: ${Math.round((Math.min(item.target, achievementProgress(save, item)) / item.target) * 100)}%`}></span>
                    </div>
                    <p class="sr-muted text-xs">{Math.min(item.target, achievementProgress(save, item)).toFixed(0)} / {item.target}</p>
                  {:else}
                    <p class="sr-muted text-xs">{save.achievements.includes(item.id) ? 'Unlocked' : 'Locked'}</p>
                  {/if}
                </div>
              </li>
            {/each}
          </ul>
        </section>
        <UiButton block onclick={() => void returnToMenu()}>Back</UiButton>
      </div>
    </main>
  {/if}

  {#if (screen === 'playing' || screen === 'paused') && !photoHudHidden}
    <div class="sr-hud" data-testid="hud">
      <div class="sr-hud-cluster">
        <p class="sr-hud-speed">{hud.speedKph.toFixed(0)} <span>km/h</span></p>
        <p class="flex items-center gap-1"><Icon name="distance" size={16} /> <strong class="sr-hud-num" data-testid="hud-distance">{hud.distance.toFixed(0)} m</strong></p>
        <p class="flex items-center gap-1"><Icon name="coin" size={16} /> <span class="sr-hud-num">{hud.coins}</span></p>
        {#if hud.mode === 'race'}
          <p class="sr-hud-num" data-testid="hud-place">{hud.racePlace}/{hud.raceField}</p>
          <p class="sr-hud-num" data-testid="hud-remain">{hud.raceRemaining.toFixed(0)} m left</p>
          <p class="sr-hud-num">{hud.elapsed.toFixed(1)} s</p>
        {:else if hud.mode !== 'adventure' && hud.mode !== 'practice'}
          <p class="sr-hud-num">{hud.elapsed.toFixed(1)} s</p>
        {/if}
        <p class="sr-muted">{hud.objective}</p>
        <p class="sr-muted" data-testid="hud-surface">{hud.surface} · {hud.weather}{#if hud.weatherEffect} · {hud.weatherEffect}{/if}</p>
        {#if hud.eventWarning}
          <p class="text-amber" data-testid="hud-event">{hud.eventWarning}</p>
        {/if}
        {#if hud.flow >= 8}
          <p data-testid="hud-flow">Flow {hud.flow.toFixed(0)}</p>
        {/if}
        {#if hud.abilityEnabled}
          <div class="sr-rush-meter" data-testid="hud-ability">
            <p class="sr-hud-num">{hud.abilityActive ? `${hud.abilityName} ${hud.abilityRemaining.toFixed(1)} s` : `${hud.abilityName} ${hud.abilityEnergy.toFixed(0)}`}</p>
            <div class="sr-rush-track" aria-hidden="true">
              <span style={`width:${hud.abilityActive ? (hud.abilityRemaining / 2.4) * 100 : hud.abilityEnergy}%`}></span>
            </div>
          </div>
        {/if}
        {#if hud.rushEnabled}
          <div class="sr-rush-meter" data-testid="hud-rush">
            <p class="sr-hud-num">{hud.rushActive ? `Rush ${hud.rushRemaining.toFixed(1)} s` : hud.rushReady ? 'Rush ready' : `Rush ${hud.rush.toFixed(0)}`}</p>
            <div class="sr-rush-track" aria-hidden="true">
              <span style={`width:${hud.rushActive ? (hud.rushRemaining / 5) * 100 : hud.rush}%`}></span>
            </div>
            {#if hud.rushLabel}
              <p class="text-amber" data-testid="hud-rush-label">{hud.rushLabel}</p>
            {/if}
          </div>
        {/if}
        {#if hud.stuntLabel}
          <p class="text-amber" data-testid="hud-stunt">{hud.stuntLabel}</p>
        {/if}
        {#if hud.flowLabel}
          <p class="text-amber" data-testid="hud-flow-label">{hud.flowLabel}</p>
        {/if}
        {#if hud.ghostVisible}
          <p class="flex items-center gap-1"><Icon name="ghost" size={16} /> Rival ghost</p>
        {/if}
      </div>
      <div class="sr-hud-cluster min-w-36 flex-col items-stretch">
        <p class="flex items-center gap-1"><Icon name="fuel" size={16} /> Fuel {#if fuelLow}<strong>LOW</strong>{/if}</p>
        <Meter value={hud.fuel} max={hud.fuelCapacity} low={fuelLow} label="Fuel" />
        <p class="sr-hud-num" data-testid="hud-fuel">{hud.fuel.toFixed(0)} / {hud.fuelCapacity.toFixed(0)}</p>
      </div>
      <button class="pointer-events-auto sr-btn min-w-12 px-3" data-testid="pause-button" onclick={pauseGame} aria-label="Pause">
        <Icon name="pause" />
      </button>
    </div>
    {#if hud.mode === 'race'}
      <div class="sr-race-strip" data-testid="race-strip">
        {#each hud.raceRacers as racer}
          <p class={['sr-race-chip', racer.isPlayer ? 'is-player' : '']}>
            <strong>{racer.mark}</strong>
            <span>{racer.name}</span>
            <span>{racer.finished ? 'FIN' : `${racer.remaining.toFixed(0)} m`}</span>
            {#if racer.reviving}<span>REV</span>{/if}
          </p>
        {/each}
      </div>
    {/if}
    {#if hud.raceCountdown && screen === 'playing'}
      <p class="sr-countdown" data-testid="race-countdown">{hud.raceCountdown}</p>
    {/if}
    {#if hud.raceRevival > 0 && screen === 'playing'}
      <p class="sr-revival" data-testid="race-revival">Revival {hud.raceRevival.toFixed(1)} s</p>
    {/if}
    {#if hud.mode === 'race' && hud.hint && screen === 'playing' && !hud.raceCountdown && hud.raceRevival <= 0}
      <p class="sr-revival" data-testid="race-hint">{hud.hint}</p>
    {/if}
    {#if academyActive && screen === 'playing'}
      <div class="sr-academy" data-testid="academy-panel">
        <p class="sr-kicker">Academy · {ACADEMY_LESSONS[academyLesson]?.title}</p>
        <p class="mt-1 text-sm">{ACADEMY_LESSONS[academyLesson]?.hint}</p>
        <div class="mt-2 flex flex-wrap gap-2">
          {#if academyLesson < ACADEMY_LESSONS.length - 1}
            <button class="pointer-events-auto sr-btn" data-testid="academy-next" onclick={() => (academyLesson += 1)}>Next lesson</button>
          {/if}
          <button class="pointer-events-auto sr-btn" data-testid="academy-skip" onclick={() => (academyActive = false)}>Skip academy</button>
        </div>
      </div>
    {/if}
    {#if hud.hint && screen === 'playing' && hud.mode !== 'race' && !academyActive}
      <div class="absolute top-20 left-1/2 z-10 flex w-[min(92vw,28rem)] -translate-x-1/2 flex-col items-center gap-2">
        <p class="bg-ridge/90 px-4 py-2 text-center text-sm" data-testid="tutorial-hint">{hud.hint}</p>
        {#if !save.settings.tutorialSeen}
          <button class="pointer-events-auto sr-btn" data-testid="tutorial-skip" onclick={() => void skipTutorial()}>Skip lesson</button>
        {/if}
      </div>
    {/if}
  {/if}

  {#if screen === 'playing' && !photoHudHidden}
    <div class="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <button
        class={['sr-pedal', brakeHeld ? 'is-held-brake' : '']}
        style={`min-height:${5 * save.settings.touchScale}rem; min-width:${6.4 * save.settings.touchScale}rem`}
        data-testid="brake-pedal"
        aria-label="Brake or reverse"
        onpointerdown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setPedal('brake', true); }}
        onpointerup={() => setPedal('brake', false)}
        onpointercancel={() => setPedal('brake', false)}
        onlostpointercapture={() => setPedal('brake', false)}
      ><Icon name="brake" size={26} /> Brake</button>
      {#if hud.abilityEnabled}
        <button
          class={['sr-rush-btn', hud.abilityReady || hud.abilityActive ? 'is-ready' : '', abilityHeld ? 'is-held' : '']}
          data-testid="ability-button"
          aria-label={`Activate ${hud.abilityName}`}
          disabled={!hud.abilityReady && !hud.abilityActive}
          onpointerdown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setAbilityHold(true); }}
          onpointerup={() => setAbilityHold(false)}
          onpointercancel={() => setAbilityHold(false)}
          onlostpointercapture={() => setAbilityHold(false)}
        >{hud.abilityName}</button>
      {/if}
      {#if hud.rushEnabled}
        <button
          class={['sr-rush-btn', hud.rushReady || hud.rushActive ? 'is-ready' : '', rushHeld ? 'is-held' : '']}
          data-testid="rush-button"
          aria-label="Activate Rush"
          disabled={!hud.rushReady && !hud.rushActive}
          onpointerdown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setRushHold(true); }}
          onpointerup={() => setRushHold(false)}
          onpointercancel={() => setRushHold(false)}
          onlostpointercapture={() => setRushHold(false)}
        >Rush</button>
      {/if}
      <p class="hidden pb-3 text-sm text-sand/80 sm:block">{CONTROL_LAYOUTS[save.settings.controlLayout].label}{#if hud.abilityEnabled} · Q ability{/if}{#if hud.rushEnabled} · E / Shift Rush{/if} · Esc pause</p>
      <button
        class={['sr-pedal', throttleHeld ? 'is-held-gas' : '']}
        style={`min-height:${5 * save.settings.touchScale}rem; min-width:${6.4 * save.settings.touchScale}rem`}
        data-testid="gas-pedal"
        aria-label="Accelerate"
        onpointerdown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setPedal('gas', true); }}
        onpointerup={() => setPedal('gas', false)}
        onpointercancel={() => setPedal('gas', false)}
        onlostpointercapture={() => setPedal('gas', false)}
      ><Icon name="gas" size={26} /> Gas</button>
    </div>
  {/if}

  {#if screen === 'paused' && photoOpen}
    <div class="sr-photo-bar" data-testid="photo-mode">
      <p class="sr-kicker">Photo mode</p>
      <p class="sr-muted text-sm">Compose a still. The run stays paused and awards nothing.</p>
      <div class="sr-photo-controls">
        <button class="sr-btn" data-testid="photo-left" onclick={() => game?.nudgePhoto(-0.18, 0, 0)}>Yaw left</button>
        <button class="sr-btn" data-testid="photo-right" onclick={() => game?.nudgePhoto(0.18, 0, 0)}>Yaw right</button>
        <button class="sr-btn" onclick={() => game?.nudgePhoto(0, 0.08, 0)}>Raise</button>
        <button class="sr-btn" onclick={() => game?.nudgePhoto(0, -0.08, 0)}>Lower</button>
        <button class="sr-btn" onclick={() => game?.nudgePhoto(0, 0, -0.1)}>Closer</button>
        <button class="sr-btn" onclick={() => game?.nudgePhoto(0, 0, 0.1)}>Farther</button>
      </div>
      <div class="mt-3 flex flex-wrap gap-2">
        <UiButton variant="primary" testid="photo-save" onclick={savePhoto}>Save photo</UiButton>
        <UiButton testid="photo-hide-hud" onclick={() => (photoHudHidden = !photoHudHidden)}>{photoHudHidden ? 'Show HUD' : 'Hide HUD'}</UiButton>
        <UiButton testid="photo-exit" onclick={closePhoto}>Back to pause</UiButton>
      </div>
    </div>
  {:else if screen === 'paused'}
    <Dialog title="Paused" testid="pause-menu">
      <div class="mt-4 flex flex-col gap-3">
        <UiButton variant="primary" block testid="resume-button" onclick={resumeGame}>Resume</UiButton>
        {#if !confirmRestart}
          <UiButton block testid="restart-button" onclick={() => (confirmRestart = true)}>Restart</UiButton>
        {:else}
          <p class="text-sm">{hud.mode === 'race' ? 'Restart this race? Current standings and time will be lost.' : 'Restart this run? Current distance and time will be lost.'}</p>
          <UiButton variant="danger" block testid="restart-confirm" onclick={restartRun}>Confirm restart</UiButton>
          <UiButton block onclick={() => (confirmRestart = false)}>Cancel</UiButton>
        {/if}
        <UiButton block testid="photo-open" onclick={openPhoto}><Icon name="camera" /> Photo mode</UiButton>
        <UiButton block onclick={() => { game?.suspend(); openSettings('paused'); }}>Settings</UiButton>
        {#if hud.mode === 'race'}
          <UiButton block onclick={() => { if (game) void persist(game.currentSave()); leaveGameplay('play'); }}>Race settings</UiButton>
        {:else if save.selectedChallenge}
          <UiButton block onclick={() => { if (game) void persist(game.currentSave()); leaveGameplay('career'); }}>Career</UiButton>
        {/if}
        {#if !confirmLeave}
          <UiButton block testid="return-menu" onclick={() => (confirmLeave = true)}>Return to Main Menu</UiButton>
        {:else}
          <p class="text-sm">{hud.mode === 'race' ? 'Return to the main menu? This unfinished race will end without a finish award.' : 'Return to the main menu? This unfinished run will settle with the distance already driven.'}</p>
          <UiButton variant="danger" block testid="return-menu-confirm" onclick={() => { if (game) void persist(game.currentSave()); leaveGameplay('menu'); }}>Confirm return</UiButton>
          <UiButton block testid="return-menu-cancel" onclick={() => (confirmLeave = false)}>Cancel</UiButton>
        {/if}
      </div>
    </Dialog>
  {/if}

  {#if screen === 'results' && result}
    <div class="sr-dialog-scrim" data-testid="results-screen">
      <div class="sr-dialog sr-results">
        {#if result.mode === 'race'}
          <header class="sr-results-head">
            <p class="sr-kicker">Bot Race · {result.raceDifficulty} · {result.raceDistance?.toFixed(0)} m</p>
            <h2 class="sr-heading">{result.racePlace === 1 && result.reason === 'finish' ? 'Victory' : result.reason === 'finish' ? `Place ${result.racePlace}` : 'Race over'}</h2>
            <p class="sr-muted">Matched class. Automatic revival was enabled for every racer.</p>
          </header>
          <ol class="sr-podium" data-testid="race-podium">
            {#each result.raceStandings ?? [] as row}
              <li class={['sr-podium-row', row.isPlayer ? 'is-player' : '', row.place === 1 ? 'is-first' : '']}>
                <span class="sr-podium-place">{row.place}</span>
                <span class="sr-podium-name">{row.mark} · {row.name}</span>
                <span class="sr-podium-meta">{formatRaceStanding(row, result.raceDistance ?? 0)} · {row.revivals} revival{row.revivals === 1 ? '' : 's'}</span>
              </li>
            {/each}
          </ol>
          <div class="sr-results-skills is-race">
            <article class="sr-stat-card"><p class="sr-kicker">Your time</p><p class="sr-num mt-1 text-2xl">{formatRaceTime(result.elapsed, result.reason === 'finish')}</p></article>
            <article class="sr-stat-card"><p class="sr-kicker">Best time</p><p class="sr-num mt-1 text-2xl">{result.raceBestTime != null ? `${result.raceBestTime.toFixed(2)} s` : '—'}</p>{#if result.raceNewBest}<p class="mt-1 text-sm text-amber">New best</p>{/if}</article>
            <article class="sr-stat-card"><p class="sr-kicker">Revivals</p><p class="sr-num mt-1 text-2xl">{result.raceRevivals ?? 0}</p></article>
          </div>
          <div class="sr-results-foot">
            <div class="sr-results-award">
              <p>Awarded <strong class="sr-num" data-testid="results-award">{result.totalAward}</strong></p>
              <p>Currency <span class="sr-num" data-testid="results-currency">{save.currency}</span></p>
            </div>
            <div class="sr-results-actions">
              {#if cupRace}
                {#if save.championship.status === 'active'}
                  <UiButton variant="primary" block testid="championship-next" onclick={() => void startChampionshipRace()}>Next championship race</UiButton>
                {:else}
                  <UiButton variant="primary" block testid="championship-results" onclick={() => { cupRace = false; screen = 'championship'; }}>Championship standings</UiButton>
                {/if}
                <UiButton block onclick={() => { cupRace = false; screen = 'championship'; }}>Championship</UiButton>
              {:else}
                <UiButton variant="primary" block testid="results-retry" onclick={() => void startRace('rematch')}>Rematch · same ridge</UiButton>
                <UiButton block testid="race-again" onclick={() => void startRace('fresh')}>Race Again · new seed</UiButton>
                <UiButton block testid="race-change" onclick={() => leaveGameplay('play')}>Change Race Settings</UiButton>
              {/if}
              <UiButton block onclick={() => leaveGameplay('menu')}>Main menu</UiButton>
            </div>
          </div>
        {:else}
          <header class="sr-results-head">
            <p class="sr-kicker">{result.reason === 'finish' ? 'Finish' : 'Run over'}</p>
            <h2 class="sr-heading">{result.reason === 'finish' ? 'Course complete' : result.practice ? 'Practice over' : 'Try again'}</h2>
            <p class="sr-muted">
              {result.practice ? 'Practice awards no currency.' : result.reason === 'fuel' ? 'The tank ran dry.' : result.reason === 'rollover' ? 'The vehicle rolled and could not recover.' : result.reason === 'finish' ? 'You reached the finish gate.' : 'The vehicle crashed.'}
            </p>
            {#if result.challengeId}
              <p class="text-sm">{result.challengeComplete ? 'Challenge complete.' : 'Challenge not yet complete.'} {result.objectiveProgress}</p>
            {/if}
          </header>
          <div class="sr-results-hero">
            <p class="sr-kicker">Distance</p>
            <p class="sr-results-distance">{result.distance.toFixed(0)} <span>m</span></p>
            {#if result.newBest}
              <p class="sr-results-flag">New best</p>
            {/if}
            {#if result.mode === 'adventure' || result.mode === 'practice'}
              <p class="sr-muted text-sm">Best {result.bestDistance.toFixed(0)} m</p>
            {:else}
              <p class="sr-muted flex items-center justify-center gap-2 text-sm"><Icon name="medal" size={16} /> {result.elapsed.toFixed(1)} s · {medalLabel(result.medal)} · Best {result.bestTime != null ? `${result.bestTime.toFixed(1)} s` : '—'}</p>
            {/if}
            <p class="sr-results-hero-award">Awarded <strong class="sr-num" data-testid="results-award">{result.totalAward}</strong> · Currency <span class="sr-num" data-testid="results-currency">{save.currency}</span></p>
          </div>
          <div class="sr-results-skills">
            <article class="sr-stat-card"><p class="sr-kicker">Landings</p><p class="sr-num mt-1 text-2xl">{result.cleanLandings}</p></article>
            <article class="sr-stat-card"><p class="sr-kicker">Flips</p><p class="sr-num mt-1 text-2xl">{result.flips}</p></article>
            <article class="sr-stat-card"><p class="sr-kicker">Combos</p><p class="sr-num mt-1 text-2xl">{result.stuntChains}</p></article>
            <article class="sr-stat-card"><p class="sr-kicker">Fuel left</p><p class="sr-num mt-1 text-2xl">{result.fuelLeft.toFixed(0)}</p></article>
          </div>
          <section class="sr-results-breakdown">
            <p class="sr-kicker">Rewards</p>
            <p class="sr-results-line"><span class="flex items-center gap-2"><Icon name="coin" size={16} /> Coins collected</span><span class="sr-num">{result.coinsCollected}</span></p>
            <p class="sr-results-line"><span>Distance bonus</span><span class="sr-num">{result.distanceBonus}</span></p>
            {#if result.airtimeBonus}<p class="sr-results-line"><span>Airtime bonus</span><span class="sr-num">{result.airtimeBonus}</span></p>{/if}
            {#if result.flipBonus}<p class="sr-results-line"><span>Flip bonus</span><span class="sr-num">{result.flipBonus}</span></p>{/if}
            {#if result.landingBonus}<p class="sr-results-line"><span>Clean landing bonus</span><span class="sr-num">{result.landingBonus}</span></p>{/if}
            {#if result.stuntBonus}<p class="sr-results-line"><span>Stunt chain bonus</span><span class="sr-num">{result.stuntBonus}</span></p>{/if}
            {#if result.flowBonus}<p class="sr-results-line"><span>Apex flow bonus</span><span class="sr-num">{result.flowBonus}</span></p>{/if}
            <p class="sr-results-line"><span>Flow peak</span><span class="sr-num">{result.flowPeak.toFixed(0)}</span></p>
            {#if result.careerBonus}<p class="sr-results-line"><span>Career reward</span><span class="sr-num">{result.careerBonus}</span></p>{/if}
            {#if result.rotationBonus}<p class="sr-results-line"><span>Daily reward</span><span class="sr-num">{result.rotationBonus}</span></p>{/if}
            {#if result.weeklyBonus}<p class="sr-results-line"><span>Weekly reward</span><span class="sr-num">{result.weeklyBonus}</span></p>{/if}
          </section>
          {#if result.newAchievements.length}
            <div class="sr-results-achievements">
              {#each result.newAchievements as id}
                {#if ACHIEVEMENTS.find((entry) => entry.id === id)}
                  <p class="flex items-center gap-2"><AchievementBadge category={ACHIEVEMENTS.find((entry) => entry.id === id)!.category} tier={ACHIEVEMENTS.find((entry) => entry.id === id)!.tier} size={28} /> {ACHIEVEMENTS.find((entry) => entry.id === id)!.name}</p>
                {/if}
              {/each}
            </div>
          {/if}
          <div class="sr-results-actions">
            <UiButton variant="primary" block testid="results-retry" onclick={() => void startRun()}>Drive again</UiButton>
            <div class="sr-results-secondary">
              <UiButton block testid="results-garage" onclick={() => { game?.suspend(); screen = 'garage'; }}>Garage</UiButton>
              {#if nextChallenge(save)}
                <UiButton block testid="results-next" onclick={() => void startCareer(nextChallenge(save)!.id)}>Next: {nextChallenge(save)?.name}</UiButton>
              {/if}
            </div>
            {#if result.challengeId}
              <UiButton block onclick={() => leaveGameplay('career')}>Career</UiButton>
            {/if}
            <UiButton block onclick={() => leaveGameplay('menu')}>Main menu</UiButton>
          </div>
        {/if}
      </div>
    </div>
  {/if}

  {#if screen === 'garage'}
    <main class="sr-screen" data-testid="garage-screen">
      <div class="sr-shell">
        <div class="sr-topbar">
          <h2 class="sr-heading flex items-center gap-2"><Icon name="garage" size={28} /> Garage</h2>
          <p class="sr-coin-plate"><Icon name="coin" /> <strong data-testid="garage-currency">{save.currency}</strong></p>
        </div>
        <div class="sr-garage">
          <section>
            <div class="sr-menu-stage">
              <canvas bind:this={garageCanvas} class="sr-preview" data-testid="garage-preview"></canvas>
            </div>
            <p class="mt-2 text-sm sr-muted">Drag to orbit the vehicle.</p>
            <p class="mt-2 text-lg">{VEHICLES[previewVehicle].name}</p>
            <p class="sr-muted text-sm">{vehicleStats(previewVehicle)}</p>
            <div class="mt-3 grid gap-2">
              <p class="flex items-center justify-between gap-3 text-sm"><span>Speed</span><StatPips value={vehicleBars(previewVehicle).speed} label="Speed" /></p>
              <p class="flex items-center justify-between gap-3 text-sm"><span>Torque</span><StatPips value={vehicleBars(previewVehicle).torque} label="Torque" /></p>
              <p class="flex items-center justify-between gap-3 text-sm"><span>Grip</span><StatPips value={vehicleBars(previewVehicle).grip} label="Grip" /></p>
            </div>
            <div class="sr-ticket mt-3" data-testid="vehicle-compare">
              <p class="sr-kicker">Compare with selected</p>
              <p class="mt-1 text-sm">{VEHICLES[previewVehicle].name} vs {VEHICLES[save.selectedVehicle].name}</p>
              <p class="sr-muted mt-1 text-sm">Speed {formatDelta(vehicleDelta(previewVehicle).speed)} · Torque {formatDelta(vehicleDelta(previewVehicle).torque, 0)} · Grip {formatDelta(vehicleDelta(previewVehicle).grip)}</p>
              {#if !save.unlockedVehicles.includes(previewVehicle)}
                <p class="mt-1 text-sm text-amber">Locked · {VEHICLES[previewVehicle].unlockCost} coins</p>
              {/if}
            </div>
            <div class="sr-tabs mt-4" data-testid="garage-class-filters">
              <button class={['sr-tab', garageClass === 'all' ? 'is-selected' : '']} onclick={() => (garageClass = 'all')}>All</button>
              <button class={['sr-tab', garageClass === 'trail' ? 'is-selected' : '']} onclick={() => (garageClass = 'trail')}>Trail</button>
              <button class={['sr-tab', garageClass === 'bike' ? 'is-selected' : '']} onclick={() => (garageClass = 'bike')}>Motorcycle</button>
              <button class={['sr-tab', garageClass === 'modern' ? 'is-selected' : '']} onclick={() => (garageClass = 'modern')}>Modern</button>
            </div>
            <div class="sr-vehicle-strip mt-4" style="grid-template-columns: repeat(auto-fill, minmax(8.4rem, 1fr));">
              {#each Object.values(VEHICLES).filter((vehicle) => garageClass === 'all' || vehicle.vehicleClass === garageClass) as vehicle}
                <button
                  class={['sr-vehicle-chip', previewVehicle === vehicle.id ? 'is-selected' : '']}
                  onclick={() => {
                    previewVehicle = vehicle.id;
                    preview?.show(vehicle.id, save.cosmetics.paint, save.cosmetics.wheels, save.cosmetics.accessory, save.trophies.length);
                  }}
                >
                  <Icon name={iconFor(VEHICLE_ICONS, vehicle.id, 'jeep')} size={28} />
                  <strong>{vehicle.name}</strong>
                  <span class="sr-muted text-xs">{save.unlockedVehicles.includes(vehicle.id) ? (save.selectedVehicle === vehicle.id ? 'Selected' : 'Owned') : `Locked · ${vehicle.unlockCost}`}</span>
                </button>
              {/each}
            </div>
          </section>
          <section>
            <div class="sr-tabs">
              <button class={['sr-tab', garageTab === 'vehicles' ? 'is-selected' : '']} data-testid="garage-tab-vehicles" onclick={() => (garageTab = 'vehicles')}>Vehicles</button>
              <button class={['sr-tab', garageTab === 'upgrades' ? 'is-selected' : '']} data-testid="garage-tab-upgrades" onclick={() => (garageTab = 'upgrades')}>Upgrades</button>
              <button class={['sr-tab', garageTab === 'setup' ? 'is-selected' : '']} data-testid="garage-tab-setup" onclick={() => (garageTab = 'setup')}>Setup</button>
              <button class={['sr-tab', garageTab === 'collection' ? 'is-selected' : '']} data-testid="garage-tab-collection" onclick={() => (garageTab = 'collection')}>Collection</button>
            </div>
            {#if garageTab === 'vehicles'}
              <article class="sr-ticket mt-3">
                <p class="flex items-center gap-2 text-lg"><Icon name={iconFor(VEHICLE_ICONS, previewVehicle, 'jeep')} /> {VEHICLES[previewVehicle].name}</p>
                <p class="sr-muted mt-1 text-sm">{VEHICLES[previewVehicle].blurb}</p>
                <p class="sr-muted mt-1 text-sm">{save.unlockedVehicles.includes(previewVehicle) ? `${save.mastery[previewVehicle]?.runs ?? 0} runs · best ${(save.mastery[previewVehicle]?.bestDistance ?? 0).toFixed(0)} m` : `Unlock · ${VEHICLES[previewVehicle].unlockCost}`}</p>
                <div class="mt-3">
                  {#if save.unlockedVehicles.includes(previewVehicle)}
                    <button class="sr-btn" disabled={save.selectedVehicle === previewVehicle} onclick={() => void chooseVehicle(previewVehicle)}>
                      {save.selectedVehicle === previewVehicle ? 'Selected' : 'Select'}
                    </button>
                  {:else}
                    <button class="sr-btn sr-btn-primary" disabled={!canUnlockVehicle(save, previewVehicle)} onclick={() => (pendingUnlock = previewVehicle)}>
                      Unlock
                    </button>
                  {/if}
                </div>
              </article>
            {:else if garageTab === 'upgrades'}
              {#each upgrades as item}
                <article class="sr-row">
                  <div>
                    <h3 class="flex items-center gap-2 text-lg"><Icon name={iconFor(UPGRADE_ICONS, item.id, 'engine')} /> {item.label}</h3>
                    <p class="sr-muted text-sm">{item.blurb}</p>
                    <StatPips value={save.upgrades[item.id]} max={UPGRADE_MAX_LEVEL} label={`${item.label} level`} />
                    <p class="mt-1">Level {save.upgrades[item.id]} / {UPGRADE_MAX_LEVEL}</p>
                    <p class="sr-muted text-sm" data-testid={`upgrade-preview-${item.id}`}>{upgradePreview(item.id)}</p>
                  </div>
                  <button
                    class="sr-btn sr-btn-primary"
                    data-testid={`upgrade-${item.id}`}
                    disabled={!canBuyUpgrade(save, item.id)}
                    onclick={() => (pendingUpgrade = item.id)}
                  >
                    {save.upgrades[item.id] >= UPGRADE_MAX_LEVEL ? 'Maxed' : `Upgrade · ${upgradeCost(item.id, save.upgrades[item.id])}`}
                  </button>
                </article>
              {/each}
            {:else if garageTab === 'setup'}
              <h3 class="mt-4 text-xl">Tuning preset</h3>
              {#each Object.values(TUNING_PRESETS) as preset}
                <button
                  class={['sr-btn sr-btn-block mt-2 text-left', save.tuningPreset === preset.id ? 'sr-btn-primary' : '']}
                  data-testid={`tuning-${preset.id}`}
                  onclick={() => void chooseTuning(preset.id)}
                >
                  <span class="block">{preset.name}</span>
                  <span class="block text-sm opacity-80">{preset.blurb}</span>
                </button>
              {/each}
              <h3 class="mt-4 flex items-center gap-2 text-xl"><Icon name="paint" /> Paint</h3>
              <div class="mt-2 flex flex-wrap gap-2">
                {#each Object.values(PAINTS) as paint}
                  <button
                    class="sr-btn"
                    disabled={!save.cosmetics.unlockedPaints.includes(paint.id) && !canBuyPaint(save, paint.id)}
                    onclick={() => void choosePaint(paint.id)}
                  >
                    <span class={['sr-swatch mr-2', save.cosmetics.paint === paint.id ? 'is-selected' : '']} style={`background:${paintHex(paint.id, save.selectedVehicle)}`}></span>
                    {save.cosmetics.paint === paint.id ? `${paint.name} · on` : save.cosmetics.unlockedPaints.includes(paint.id) ? paint.name : `${paint.name} · ${paint.cost}`}
                  </button>
                {/each}
              </div>
              <h3 class="mt-4 flex items-center gap-2 text-xl"><Icon name="wheels" /> Wheels</h3>
              <div class="mt-2 flex flex-wrap gap-2">
                {#each Object.values(WHEEL_STYLES) as wheels}
                  <button
                    class="sr-btn"
                    disabled={!save.cosmetics.unlockedWheels.includes(wheels.id) && !canBuyWheels(save, wheels.id)}
                    onclick={() => void chooseWheels(wheels.id)}
                  >
                    <span class={['sr-wheel mr-2', save.cosmetics.wheels === wheels.id ? 'is-selected' : '']}><Icon name="wheels" /></span>
                    {save.cosmetics.wheels === wheels.id ? `${wheels.name} · on` : save.cosmetics.unlockedWheels.includes(wheels.id) ? wheels.name : `${wheels.name} · ${wheels.cost}`}
                  </button>
                {/each}
              </div>
            {:else}
              <section class="sr-ticket mt-3" data-testid="garage-collection">
                <p class="sr-kicker">Collection</p>
                <p class="sr-muted mt-1 text-sm">Cosmetics change appearance only. Physics stay with upgrades and tuning.</p>
                <div class="sr-driver-card mt-3" data-testid="driver-portrait">
                  <span class="sr-helmet" style={`background:${HELMETS[save.driver.helmet].color}`}></span>
                  <span class="sr-outfit" style={`background:${OUTFITS[save.driver.outfit].color}`}></span>
                  <p>{HELMETS[save.driver.helmet].name} · {OUTFITS[save.driver.outfit].name}</p>
                </div>
                <h3 class="mt-4 text-xl">Accessories</h3>
                <div class="mt-2 flex flex-wrap gap-2">
                  {#each Object.values(ACCESSORIES) as item}
                    <button class="sr-btn" data-testid={`accessory-${item.id}`} disabled={!save.cosmetics.unlockedAccessories.includes(item.id) && !canBuyAccessory(save, item.id)} onclick={() => void chooseAccessory(item.id)}>
                      {save.cosmetics.accessory === item.id ? `${item.name} · on` : save.cosmetics.unlockedAccessories.includes(item.id) ? item.name : `${item.name} · ${item.cost}`}
                    </button>
                  {/each}
                </div>
                <h3 class="mt-4 flex items-center gap-2 text-xl"><Icon name="helmet" /> Helmets</h3>
                <div class="mt-2 flex flex-wrap gap-2">
                  {#each Object.values(HELMETS) as item}
                    <button class="sr-btn" data-testid={`helmet-${item.id}`} disabled={!save.driver.unlockedHelmets.includes(item.id) && !canBuyHelmet(save, item.id)} onclick={() => void chooseHelmet(item.id)}>
                      {save.driver.helmet === item.id ? `${item.name} · on` : save.driver.unlockedHelmets.includes(item.id) ? item.name : `${item.name} · ${item.cost}`}
                    </button>
                  {/each}
                </div>
                <h3 class="mt-4 text-xl">Outfits</h3>
                <div class="mt-2 flex flex-wrap gap-2">
                  {#each Object.values(OUTFITS) as item}
                    <button class="sr-btn" data-testid={`outfit-${item.id}`} disabled={!save.driver.unlockedOutfits.includes(item.id) && !canBuyOutfit(save, item.id)} onclick={() => void chooseOutfit(item.id)}>
                      {save.driver.outfit === item.id ? `${item.name} · on` : save.driver.unlockedOutfits.includes(item.id) ? item.name : `${item.name} · ${item.cost}`}
                    </button>
                  {/each}
                </div>
                <p class="mt-3 text-sm">Trophies: {save.trophies.length ? save.trophies.join(', ') : 'None yet'}</p>
              </section>
            {/if}
          </section>
        </div>
        <button class="sr-btn sr-btn-block" data-testid="garage-back" onclick={() => { if (result) { game?.unsuspend(); screen = 'results'; } else void returnToMenu(); }}>Back</button>
      </div>
    </main>
  {/if}

  {#if pendingUpgrade}
    <Dialog title="Confirm upgrade" testid="upgrade-dialog">
      <p class="mt-3">{upgrades.find((item) => item.id === pendingUpgrade)?.label}: {upgradePreview(pendingUpgrade)}</p>
      <p class="sr-muted mt-1 text-sm">Cost {upgradeCost(pendingUpgrade, save.upgrades[pendingUpgrade])} coins.</p>
      <div class="mt-4 flex flex-col gap-3">
        <UiButton variant="primary" block testid="upgrade-confirm" onclick={() => void purchase(pendingUpgrade!)}>Confirm purchase</UiButton>
        <UiButton block onclick={() => (pendingUpgrade = null)}>Cancel</UiButton>
      </div>
    </Dialog>
  {/if}

  {#if pendingUnlock}
    <Dialog title="Confirm unlock" testid="unlock-dialog">
      <p class="mt-3">Unlock {VEHICLES[pendingUnlock].name} for {VEHICLES[pendingUnlock].unlockCost} coins?</p>
      <div class="mt-4 flex flex-col gap-3">
        <UiButton variant="primary" block testid="unlock-confirm" onclick={() => void unlock(pendingUnlock!)}>Confirm unlock</UiButton>
        <UiButton block onclick={() => (pendingUnlock = null)}>Cancel</UiButton>
      </div>
    </Dialog>
  {/if}

  {#if screen === 'settings'}
    <main class="sr-screen" data-testid="settings-screen">
      <div class="sr-shell sr-narrow sr-settings-shell">
        <h2 class="sr-heading flex items-center justify-center gap-2"><Icon name="settings" size={28} /> Settings</h2>
        <div class="sr-settings">
          <div class="sr-tabs">
            <button class={['sr-tab', settingsTab === 'audio' ? 'is-selected' : '']} onclick={() => (settingsTab = 'audio')}><Icon name="audio" /> Audio</button>
            <button class={['sr-tab', settingsTab === 'graphics' ? 'is-selected' : '']} onclick={() => (settingsTab = 'graphics')}><Icon name="graphics" /> Graphics</button>
            <button class={['sr-tab', settingsTab === 'controls' ? 'is-selected' : '']} onclick={() => (settingsTab = 'controls')}><Icon name="access" /> Controls</button>
            <button class={['sr-tab', settingsTab === 'data' ? 'is-selected' : '']} onclick={() => (settingsTab = 'data')}>Data</button>
          </div>
          <div>
            {#if settingsTab === 'audio'}
              <section>
                <h3 class="sr-kicker">Audio</h3>
                <label class="mt-3 flex flex-col gap-2">
                  <span class="flex items-center justify-between gap-2"><span class="flex items-center gap-2"><Icon name="audio" /> Master volume</span><span class="sr-num">{Math.round(save.settings.masterVolume * 100)}%</span></span>
                  <input class="sr-range" type="range" min="0" max="1" step="0.05" value={save.settings.masterVolume} oninput={(e) => void updateSettings({ masterVolume: Number(e.currentTarget.value) })} />
                </label>
                <label class="mt-3 flex flex-col gap-2">
                  <span class="flex items-center justify-between"><span>Music volume</span><span class="sr-num">{Math.round(save.settings.musicVolume * 100)}%</span></span>
                  <input class="sr-range" type="range" min="0" max="1" step="0.05" value={save.settings.musicVolume} oninput={(e) => void updateSettings({ musicVolume: Number(e.currentTarget.value) })} />
                </label>
                <label class="mt-3 flex flex-col gap-2">
                  <span class="flex items-center justify-between"><span>Effects volume</span><span class="sr-num">{Math.round(save.settings.effectsVolume * 100)}%</span></span>
                  <input class="sr-range" type="range" min="0" max="1" step="0.05" value={save.settings.effectsVolume} oninput={(e) => void updateSettings({ effectsVolume: Number(e.currentTarget.value) })} />
                </label>
                <label class="mt-3 flex min-h-12 items-center gap-3">
                  <input class="sr-check" type="checkbox" checked={save.settings.mute} onchange={(e) => void updateSettings({ mute: e.currentTarget.checked })} />
                  Mute
                </label>
              </section>
            {:else if settingsTab === 'graphics'}
              <section>
                <h3 class="sr-kicker">Graphics</h3>
                <label class="mt-3 flex min-h-12 items-center gap-3">
                  <input class="sr-check" type="checkbox" checked={save.settings.adaptiveQuality} onchange={(e) => void updateSettings({ adaptiveQuality: e.currentTarget.checked })} />
                  Adaptive graphics
                </label>
                <p class="sr-muted text-sm">Adaptive graphics lowers visual cost if the frame rate drops. It does not change physics.</p>
                <label class="mt-3 flex flex-col gap-2">
                  <span class="flex items-center gap-2"><Icon name="graphics" /> Graphics quality</span>
                  <select class="sr-select" value={save.settings.quality} onchange={(e) => void updateSettings({ quality: e.currentTarget.value as QualityPreset })}>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </label>
                <label class="mt-3 flex flex-col gap-2">
                  Time of day
                  <select class="sr-select" data-testid="time-of-day" value={save.timeOfDay} onchange={(e) => void persist({ ...save, timeOfDay: e.currentTarget.value as TimeOfDaySetting })}>
                    {#each TIME_OF_DAY_OPTIONS as option}
                      <option value={option}>{option}</option>
                    {/each}
                  </select>
                </label>
                <label class="mt-3 flex min-h-12 items-center gap-3">
                  <input class="sr-check" type="checkbox" data-testid="headlights-toggle" checked={save.headlights} onchange={(e) => void persist({ ...save, headlights: e.currentTarget.checked })} />
                  Headlights
                </label>
              </section>
            {:else if settingsTab === 'controls'}
              <section>
                <h3 class="sr-kicker">Controls and accessibility</h3>
                <label class="mt-3 flex min-h-12 items-center gap-3">
                  <input class="sr-check" type="checkbox" checked={save.settings.cameraShake} onchange={(e) => void updateSettings({ cameraShake: e.currentTarget.checked })} />
                  Camera shake
                </label>
                <label class="mt-3 flex min-h-12 items-center gap-3">
                  <input class="sr-check" type="checkbox" checked={save.settings.reducedMotion} onchange={(e) => void updateSettings({ reducedMotion: e.currentTarget.checked })} />
                  <span class="flex items-center gap-2"><Icon name="access" /> Reduced motion</span>
                </label>
                <label class="mt-3 flex flex-col gap-2">
                  Control layout
                  <select class="sr-select" value={save.settings.controlLayout} onchange={(e) => void updateSettings({ controlLayout: e.currentTarget.value as ControlLayout })}>
                    <option value="standard">WASD / arrows</option>
                    <option value="arrows">Arrows only</option>
                  </select>
                </label>
                <label class="mt-3 flex flex-col gap-2">
                  <span class="flex items-center justify-between"><span>Touch control size</span><span class="sr-num">{Math.round(save.settings.touchScale * 100)}%</span></span>
                  <input class="sr-range" type="range" min="0.85" max="1.3" step="0.05" value={save.settings.touchScale} oninput={(e) => void updateSettings({ touchScale: Number(e.currentTarget.value) })} />
                </label>
                <div class="mt-4">
                  <UiButton block onclick={() => void updateSettings({ tutorialSeen: false, tutorialSkipped: false })}>Replay tutorial hints</UiButton>
                </div>
              </section>
            {:else}
              <section class="sr-danger-zone">
                <h3 class="sr-kicker">Saved data</h3>
                <p class="mt-2 text-sm">Resetting removes currency, upgrades, unlocks, cosmetics, career, and records. Settings stay.</p>
                {#if !confirmReset}
                  <div class="mt-3">
                    <UiButton variant="danger" block testid="reset-progress" onclick={() => (confirmReset = true)}>Reset progress</UiButton>
                  </div>
                {:else}
                  <p class="mt-3">Reset currency, upgrades, unlocks, cosmetics, career, and records?</p>
                  <div class="mt-3 flex gap-3">
                    <button class="sr-btn sr-btn-danger flex-1" data-testid="confirm-reset" onclick={() => void resetProgress()}>Confirm reset</button>
                    <button class="sr-btn flex-1" onclick={() => (confirmReset = false)}>Cancel</button>
                  </div>
                {/if}
              </section>
            {/if}
          </div>
        </div>
        <UiButton block onclick={() => { if (settingsReturn === 'paused') { game?.unsuspend(); screen = 'paused'; } else void returnToMenu(); }}>Back</UiButton>
      </div>
    </main>
  {/if}

  {#if screen === 'error'}
    <div class="absolute inset-0 z-30 flex items-center justify-center bg-ridge p-6" data-testid="error-screen">
      <div class="sr-dialog">
        <h2 class="sr-heading">Unable to start</h2>
        <p class="sr-muted mt-2">{errorMessage}</p>
        <div class="mt-4">
          <UiButton variant="primary" onclick={() => (screen = 'menu')}>Back to menu</UiButton>
        </div>
      </div>
    </div>
  {/if}

  {#if portrait && !rotateHintDismissed && (screen === 'playing' || screen === 'paused')}
    <div class="absolute inset-x-0 bottom-28 z-20 mx-auto flex w-[min(92vw,24rem)] items-center gap-2 bg-ridge/90 px-4 py-2 text-center text-sm" data-testid="rotate-hint">
      <p class="flex-1">Landscape gives a wider view of the ridge. You can still drive in portrait.</p>
      <button class="pointer-events-auto sr-btn min-h-11 px-3" type="button" onclick={() => (rotateHintDismissed = true)}>Dismiss</button>
    </div>
  {/if}

  {#if showPerf && perf && (screen === 'playing' || screen === 'paused')}
    <pre class="pointer-events-none absolute left-3 top-[8.5rem] z-20 bg-black/60 p-2 text-xs text-leaf sm:bottom-28 sm:top-auto" data-testid="perf-overlay">{`FPS ${perf.fps.toFixed(0)}
Frame ${perf.frameMs.toFixed(1)} ms
Draws ${perf.drawCalls}
Tris ${perf.triangles}
Chunks ${perf.chunks}
Bodies ${perf.bodies}
Quality ${perf.quality}`}</pre>
  {/if}

  {#if showDebug && debug && (screen === 'playing' || screen === 'paused')}
    <pre class="pointer-events-none absolute right-3 top-[8.5rem] z-20 bg-black/60 p-2 text-xs text-sand" data-testid="debug-overlay">{`Seed ${debug.seed}
X ${debug.x.toFixed(1)}  Y ${debug.y.toFixed(2)}
Terrain ${debug.terrain.toFixed(2)}  Slope ${debug.slope.toFixed(2)}
Clear ${debug.clearance.toFixed(2)}  Chunk ${debug.chunk}
${debug.biome} ${debug.mode} ${debug.surface}
Speed ${debug.speed.toFixed(2)}
Slip ${debug.slip.toFixed(2)}
Grounded ${debug.grounded}
Weather ${debug.weather}
Flow ${debug.flow.toFixed(0)}
Contacts ${debug.contacts.map((item) => (item ? '1' : '0')).join('')}
Susp ${debug.suspension.map((item) => item.toFixed(2)).join(' ')}
Geo ${debug.geometries}  Tex ${debug.textures}
Course ${debug.courseOk ? 'ok' : 'check'} ${debug.course}
Obs ${debug.obstacle}
Bots ${debug.bots || 'none'}
Rev ${debug.revival || 'none'}`}</pre>
  {/if}
</div>
