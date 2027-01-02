<script lang="ts">
  import { onMount, tick } from 'svelte';
  import type { Game, JoyContext } from '../game/core/Game';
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
    paintFor,
    upgradeCost,
    ROTATION_REWARD,
    WEEKLY_REWARD,
    MEDAL_COINS,
    wantsPerfOverlay,
    wantsDebugOverlay,
    COIN_VALUE,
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
    unlockVehicle,
  } from '../game/gameplay/economy';
  import { ACHIEVEMENTS, ACHIEVEMENT_CATEGORIES, achievementHasProgress, achievementProgress, applyAchievementUnlocks, nearestAchievements, type AchievementCategory } from '../game/progression/achievements';
  import AchievementBadge from './AchievementBadge.svelte';
  import { CAREER_CHALLENGES, CAREER_START_RUSH, careerGold, careerStartRush, challengeUnlocked, nextChallenge } from '../game/progression/career';
  import { makeCustomChallenge, upsertCustomChallenge } from '../game/progression/custom';
  import { localDateKey, localWeekKey, rotationHistory, weeklyChallenge } from '../game/progression/rotation';
  import { MODES, medalTimes } from '../game/modes/modes';
  import {
    BOT_ROSTER,
    RACE_DISTANCE_PRESETS,
    RACE_DIFFICULTIES,
    RACE_DIFFICULTY_COPY,
    RACE_MAX_DISTANCE,
    RACE_MIN_DISTANCE,
    validateRaceDistance,
  } from '../game/race/config';
  import { pickFreshRaceSeed } from '../game/race/seed';
  import {
    ACADEMY_LESSONS,
    PLAY_MODE_COPY,
    PLAY_MODES,
    applyRacePreset,
    canStartPlay,
    deleteRacePreset,
    playSummary,
    quickPlayTarget,
    saveRacePreset,
  } from '../game/play/hub';
  import { formatRaceStanding, formatRaceTime } from '../game/race/progress';
  import { NAMED_RIVALS } from '../game/race/rivals';
  import {
    abandonChampionship,
    applyChampionshipResult,
    buildChampionshipEvents,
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
  import { rideAgainTarget } from '../game/joy/state';
  import { courseSeedFrom, pickFreshAdventureSeed } from '../game/joy/seeds';
  import { festivalCleared, festivalBoard, festivalProgress, type FestivalActivity } from '../game/joy/festival';
  import {
    abandonExpedition,
    chooseExpeditionRoute,
    expeditionSeed,
    routeAvailable,
    routeBiome,
    startExpedition,
    type ExpeditionRoute,
  } from '../game/joy/expedition';
  import { joyRewards } from '../game/joy/rewards';
  import FestivalScreen from './screens/FestivalScreen.svelte';
  import ExpeditionScreen from './screens/ExpeditionScreen.svelte';
  import ContractsScreen from './screens/ContractsScreen.svelte';
  import LabScreen from './screens/LabScreen.svelte';
  import MasteryScreen from './screens/MasteryScreen.svelte';
  import SpecialScreen from './screens/SpecialScreen.svelte';
  import SpecialPanel from './SpecialPanel.svelte';
  import SpecialResults from './SpecialResults.svelte';
  import JoyRewards from './screens/JoyRewards.svelte';
  import { CLEAN_LANDING_HELP } from '../game/gameplay/run';
  import { contractById, contractSeed, type ContractDef } from '../game/uncharted/contracts';
  import { upsertLabConfig } from '../game/uncharted/lab';
  import { FORK_LENGTH, ROUTE_PREVIEWS } from '../game/uncharted/routes';
  import type { LabConfig, RouteChoice } from '../game/uncharted/state';
  import { formatSectorDelta } from '../game/uncharted/sectors';
  import { masteryById, type MasteryDef } from '../game/uncharted/mastery';
  import { BOSSES, bossById, bossGate } from '../game/specials/bosses';
  import { SPECIAL_COPY, SPECIAL_KINDS, specialCards, specialSummary } from '../game/specials/boards';
  import { ELIMINATION_DISTANCE, ELIMINATION_FIELD, eliminationSeed } from '../game/specials/elimination';
  import { POWER_UPS } from '../game/specials/powerups';
  import type { SpecialKind } from '../game/specials/types';
  import { trophyName } from '../game/progression/trophies';
  import GoalCard from './GoalCard.svelte';
  import MomentCard from './MomentCard.svelte';
  import { BIOMES } from '../game/terrain/biomes';
  import { bestBefore, longestDrive, recordList } from '../game/progression/profile';
  import { giveBackSelection, takeSelection, type OwnSelection } from '../game/play/selection';
  import { startLesson, watchLesson, type AcademyWatch } from '../game/play/academy';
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
  import CoachPanel from './ui/CoachPanel.svelte';
  import NextUp from './ui/NextUp.svelte';
  import RivalCard from './ui/RivalCard.svelte';
  import PassportScreen, { type PassportTab } from './screens/PassportScreen.svelte';
  import { doCampJob, openPack } from '../game/legends/expedition';
  import { nextSteps, type NextAction, type NextStep } from '../game/legends/nextUp';
  import { keepPostcard } from '../game/legends/postcards';
  import { RIVAL_LEVELS, RIVAL_PLANS } from '../game/legends/rivalry';
  import { SECRET_COINS, WORLD_SECRETS } from '../game/legends/secrets';
  import { buildTool, carryTool } from '../game/legends/workshop';
  import ScreenHead from './ui/ScreenHead.svelte';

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
    cleanLandings: 0,
    fps: 0,
    bestDistance: 0,
    elapsed: 0,
    stuntLabel: '',
    stuntChains: 0,
    ghostVisible: false,
    ghostDelta: '',
    cargo: 100,
    cargoTracked: false,
    contractLabel: '',
    junctionOpen: false,
    targetMet: '',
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
    momentLabel: '',
    goal: null,
    gapAhead: null,
    gapBehind: null,
    personality: '',
    objective: '',
    hint: '',
    quality: 'medium',
    racePlace: 0,
    raceField: 0,
    steered: false,
    drafting: false,
    finishDistance: 0,
    raceRemaining: 0,
    raceCountdown: '',
    raceRevival: 0,
    racePhase: '',
    raceRacers: [],
    special: null,
    power: null,
    fork: null,
    route: null,
    theme: '',
    wear: null,
    replay: false,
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
  /** Reactive, because the stage loads after the screen. A plain variable left the first choice on show. */
  let preview = $state.raw<GaragePreview | null>(null);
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
  /** Follows the input in use, so a laptop with a touch screen shows keys to a keyboard and taps to a finger. */
  let touchPlay = $state(window.matchMedia('(pointer: coarse)').matches);
  let previewVehicle = $state<VehicleId>('ridge-runner');
  let persistQueue: Promise<void> = Promise.resolve();
  let latestSave: SaveData | null = null;
  let previewToken = 0;
  let thumbs = $state<Partial<Record<VehicleId, string>>>({});
  let thumbsLook = '';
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
  let specialKind = $state<SpecialKind>('boss');
  let specialError = $state<string | null>(null);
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
  /** Why the live run was started. Every start replaces it, so an old activity never follows the player into another run. */
  let runContext = $state<JoyContext>({});
  /** Setup and ridge of the live race. An activity or the cup has its own, and the Bot Race setup stays as it was. */
  let liveRace = $state<{ config: RaceConfig; seed: number } | null>(null);
  /** The player's own vehicle, place, and mode while an activity drives with other ones. Storage always gets these. */
  let own: OwnSelection | null = null;
  let academy: AcademyWatch | null = null;
  let academyDone = $state(false);
  /** The player chose to drive on after the target of an endless activity was met. */
  let targetSeen = $state(false);
  /** Where the player left each screen, by name. It lasts for the visit. */
  const scrolls = new Map<string, number>();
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
  let callouts = $state<{ label: string; testid: string }[]>([]);
  const calloutSince = new Map<string, number>();
  const festivalDay = $derived(localDateKey());
  const festivalDone = $derived(festivalProgress(save, festivalDay));
  const nextFestival = $derived(festivalBoard(save, festivalDay).find((activity) => !festivalCleared(save, activity.id)));
  const cupOver = $derived(cupRace && save.championship.status === 'complete');
  const won = $derived(result?.mode === 'race' && result.racePlace === 1 && result.reason === 'finish');
  const closest = $derived(result?.raceStandings?.find((row) => result?.rivalNote?.startsWith(`${row.name}:`)));
  const closestStory = $derived(closest ? save.joy.rivals[closest.id] : undefined);
  const stageLeft = $derived(result?.activity?.kind === 'expedition' && result.activity.cleared && !result.activity.finishedAll);
  const setupMedals = $derived(medalTimes(playMode, playBiome, playVehicle));
  const cupFinal = $derived(rankChampionship(save.championship.standings));
  /** Shares the one message slot of a phone: before the vehicle moves, then the driving hints take over. */
  const showRotateHint = $derived(portrait && !rotateHintDismissed && screen === 'playing' && hud.distance < 12 && !academyActive && !hud.raceCountdown);
  const longest = $derived(longestDrive(save));
  const nearGoals = $derived(nearestAchievements(save));
  const rideAgain = $derived(rideAgainTarget(save));
  const firstRide = $derived(save.stats.totalRuns === 0 && save.raceStats.races === 0);
  const cupEvents = $derived(
    save.championship.events.length ? save.championship.events : buildChampionshipEvents(save.unlockedBiomes),
  );

  const SPEED_DIAL_MAX = 160;
  const SPEED_ARC = 75;
  const speedArc = $derived(Math.min(1, hud.speedKph / SPEED_DIAL_MAX) * SPEED_ARC);

  function cupEventDone(index: number): boolean {
    const { status, eventIndex } = save.championship;
    return status === 'complete' || (status === 'active' && index < eventIndex);
  }

  function racerColor(id: string): string {
    const boss = id === 'boss-1' ? bossById(runContext.special?.id) : null;
    return boss ? `#${PAINTS[boss.paint].color.toString(16).padStart(6, '0')}` : (rivalFor(id)?.color ?? '#e8b423');
  }

  function rivalFor(id: string) {
    return NAMED_RIVALS.find((rival) => rival.id === id);
  }

  function courseFacts(mode: ModeId, biome: BiomeId, vehicleId: VehicleId) {
    const def = BIOMES[biome];
    const best = bestBefore(save, biome, mode, vehicleId);
    const record = best?.record;
    const medals = MODES[mode];
    const longer = best?.longer ? ` · ${best.longer.toFixed(0)} m on a set course` : '';
    return [
      { label: 'Course', value: medals.finishDistance ? `${medals.finishDistance} m` : 'Endless' },
      { label: 'Grip', value: def.grip >= 0.95 ? 'High' : def.grip >= 0.76 ? 'Medium' : 'Low' },
      { label: 'Climbs', value: def.hillAmp >= 1.1 ? 'Steep' : def.hillAmp >= 1 ? 'Rolling' : 'Gentle' },
      {
        label: best && !best.here ? 'Best on another course' : 'Your best',
        value: record ? (record.bestTime != null ? `${record.bestTime.toFixed(1)} s` : `${record.bestDistance.toFixed(0)} m${medals.finishDistance ? ', no finish' : ''}${longer}`) : 'None yet',
      },
    ];
  }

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
    latestSave = next;
    // The engine settles runs from its own copy. Keep both on one save or a later exit brings the old one back.
    game?.syncSave(next);
    if (!store) return;
    const stored = giveBackSelection(next, own);
    const current = store;
    persistQueue = persistQueue.then(async () => {
      // A slider drag queues many saves. Only the newest one needs to reach storage.
      if (next !== latestSave) return;
      try {
        await current.save(stored);
      } catch {
        persistWarning = 'Could not write the local save. Progress may not survive a reload.';
      }
    });
    await persistQueue;
  }

  async function boot() {
    store = await createSaveStore();
    const loaded = sanitizeFreePlay(await store.load());
    // A replayed Festival day belongs to one visit. Kept in the save, it opened the Festival on that old day for good.
    save = { ...loaded, joy: { ...loaded.joy, festivalReplayDate: null } };
    persistWarning = store.warning;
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

  const CALLOUT_MS = 1600;
  /** Three questions a player asks: who do I beat, where do I go, what can I master. */
  const MODE_GROUPS = [
    {
      id: 'race',
      name: 'Race',
      blurb: 'Somebody else wants to be first',
      modes: [{ mode: 'race', art: 'volcanic' }],
      boards: [
        { id: 'championship', icon: 'trophy', name: 'Summit Championship', blurb: 'Three ridges, one cup.' },
        { id: 'boss', icon: 'boss', name: 'Boss Race', blurb: 'Duel five ridge keepers for their colours.' },
        { id: 'elimination', icon: 'elimination', name: 'Elimination Race', blurb: 'The clock cuts whoever is last.' },
      ],
    },
    {
      id: 'explore',
      name: 'Explore',
      blurb: 'See what is behind the next hill',
      modes: [{ mode: 'adventure', art: 'countryside' }],
      boards: [
        { id: 'expedition', icon: 'expedition', name: 'Summit Expedition', blurb: 'Three stages on one tank and one set of wheels.' },
        { id: 'treasure', icon: 'treasure', name: 'Treasure Expedition', blurb: 'Follow a detector to buried relics.' },
        { id: 'cargo', icon: 'cargo', name: 'Cargo Delivery', blurb: 'Glass, water, or stone, in one piece.' },
        { id: 'contracts', icon: 'contract', name: 'Adventure Contracts', blurb: 'Fuel, air, and clean driving.' },
      ],
    },
    {
      id: 'challenge',
      name: 'Challenge',
      blurb: 'You against the course',
      modes: [{ mode: 'challenge', art: 'desert' }, { mode: 'time-trial', art: 'snow' }, { mode: 'practice', art: 'jungle' }],
      boards: [
        { id: 'festival', icon: 'festival', name: 'Summit Festival', blurb: 'Four activities a day, and four weeks of old boards.' },
        { id: 'career', icon: 'career', name: 'Career', blurb: 'Hand-picked ridges with one goal each.' },
        { id: 'stunt', icon: 'stunt', name: 'Stunt Arena', blurb: 'Ramps, flips, and a combo in 75 seconds.' },
        { id: 'arcade', icon: 'arcade', name: 'Arcade Run', blurb: 'Six power-ups against the clock.' },
        { id: 'mastery', icon: 'mastery', name: 'Vehicle Mastery', blurb: 'Skill trials that unlock liveries.' },
        { id: 'lab', icon: 'lab', name: 'Summit Lab', blurb: 'Build a course and share the seed.' },
        { id: 'academy', icon: 'academy', name: 'Driving academy', blurb: 'Four short lessons that watch you drive.' },
      ],
    },
  ] as const;
  type HubSection = (typeof MODE_GROUPS)[number]['id'];
  type BoardId = (typeof MODE_GROUPS)[number]['boards'][number]['id'];
  let hubSection = $state<HubSection>('explore');
  let passportTab = $state<PassportTab>('journal');
  let replaying = $state(false);
  const upNext = $derived(screen === 'results' && result ? nextSteps(save, result, { ...runContext, cup: cupRace }) : []);
  /** A suggestion and a plain button for the same thing would only crowd the row. */
  const offered = (kind: NextStep['action']['kind']) => !cupRace && upNext.some((step) => step.action.kind === kind);
  const menuNext = $derived(screen === 'menu' && !firstRide && save.joy.onboardingDismissed ? nextSteps(save, null, {}, 2) : []);

  /** Career and Records open from the Passport and from the Challenge page, and go back to where they were opened. */
  let deskFrom = $state<'passport' | 'play'>('passport');
  function leaveDesk() {
    if (deskFrom === 'play') openPlay('modes');
    else screen = 'passport';
  }

  function openHub(section: HubSection) {
    hubSection = section;
    openPlay('modes');
    void tick().then(() => {
      const target = document.getElementById(`hub-${section}`);
      target?.scrollIntoView({ block: 'start' });
    });
  }

  /** One press from any card to a running game, or to the one screen where something has to be chosen first. */
  async function goNext(action: NextAction) {
    replaying = false;
    if (action.kind === 'retry') {
      if (runContext.special) await startSpecial(runContext.special.kind, runContext.special.id);
      else await driveAgain();
    } else if (action.kind === 'rematch') await startRematch();
    else if (action.kind === 'duel') await startDuel(action.rival);
    else if (action.kind === 'race') await startRace('fresh');
    else if (action.kind === 'ridge') {
      save = reclaim(save);
      await persist(sanitizeFreePlay(save));
      await startFreshAdventure();
    } else if (action.kind === 'career') await startCareer(action.id);
    else if (action.kind === 'festival') {
      const activity = festivalBoard(save, action.id.slice(0, 10)).find((item) => item.id === action.id);
      if (activity) await startFestivalActivity(activity);
    } else if (action.kind === 'garage' && result) {
      game?.suspend();
      openGarage();
    } else if (action.kind === 'garage') openGarage();
    else {
      if (action.kind === 'treasure') {
        specialKind = 'treasure';
        specialError = null;
      }
      const target: ScreenId = action.kind === 'treasure' ? 'special' : action.kind;
      if (result) leaveGameplay(target);
      else screen = target;
    }
  }

  /** One against one on a new ridge, in the vehicle and at the difficulty of the last Bot Race. */
  async function startDuel(rival: string) {
    const config: RaceConfig = { ...$state.snapshot(save.raceConfig), opponents: 1, distance: 1000 };
    cupRace = false;
    await launchRace(config, pickFreshRaceSeed(config.biome, save.lastRaceSeed, config.distance), { duel: rival }, false);
  }

  /** Enter takes the first suggestion, unless a control already has the keyboard. */
  function onResultsKey(event: KeyboardEvent) {
    if (event.key === 'Escape' && replaying) toggleReplay();
    if (event.key !== 'Enter' || event.repeat || replaying || screen !== 'results' || !upNext[0]) return;
    if (document.activeElement && document.activeElement !== document.body) return;
    event.preventDefault();
    void goNext(upNext[0].action);
  }

  function toggleReplay() {
    if (replaying) {
      game?.stopReplay();
      replaying = false;
    } else replaying = Boolean(game?.playReplay());
  }
  /** Routine praise. The Rush and Flow meters already show it, and as messages it hid the ones that matter. */
  const QUIET_CALLOUTS = /^(Clean landing|Rush ended|Flow|Apex flow|Overtake)$/i;

  /** A callout is news. It leaves after a moment even when the state behind it lasts. */
  function updateCallouts(next: HudSnapshot) {
    const live = [
      { label: next.momentLabel, testid: 'hud-moment' },
      { label: next.stuntLabel, testid: 'hud-stunt' },
      { label: next.rushLabel, testid: 'hud-rush-label' },
      { label: next.flowLabel, testid: 'hud-flow-label' },
    ].filter((item, index, all) => item.label && !QUIET_CALLOUTS.test(item.label) && all.findIndex((other) => other.label === item.label) === index);
    for (const label of [...calloutSince.keys()]) if (!live.some((item) => item.label === label)) calloutSince.delete(label);
    const now = performance.now();
    for (const item of live) if (!calloutSince.has(item.label)) calloutSince.set(item.label, now);
    const fresh = live.filter((item) => now - calloutSince.get(item.label)! < CALLOUT_MS).slice(0, 1);
    if (fresh.length || callouts.length) callouts = fresh;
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
            updateCallouts(next);
            watchAcademy(next);
            if (!next.targetMet) targetSeen = false;
          },
          onRunEnd: (runResult) => {
            void handleRunEnd(runResult);
          },
          onPauseRequest: () => {
            if (screen === 'playing') pauseGame();
            else if (screen === 'paused' && photoOpen) closePhoto();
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
      game.unlockAudio();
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

  /** An activity is about to drive with its own vehicle or course. */
  function borrow() {
    own ??= takeSelection(save);
  }

  /** Free play, or the end of an activity: the player's own choice counts again. */
  function reclaim(from: SaveData): SaveData {
    const back = giveBackSelection(from, own);
    own = null;
    return back;
  }

  function watchAcademy(next: HudSnapshot) {
    if (!academyActive || screen !== 'playing') return;
    academy = academy ? watchLesson(academy, next) : startLesson(academyLesson, next);
    if (!academy.done || academyDone) return;
    academyDone = true;
    if (academyLesson >= ACADEMY_LESSONS.length - 1) return;
    const lesson = academyLesson;
    window.setTimeout(() => {
      if (academyActive && academyLesson === lesson) nextLesson();
    }, 1800);
  }

  function nextLesson() {
    academyLesson += 1;
    academy = null;
    academyDone = false;
  }

  function leaveGameplay(next: ScreenId) {
    if (game) {
      save = reclaim(game.abandonRun());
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
    runContext = {};
    if (next === 'menu') void returnToMenu();
    else if (next === 'play' || next === 'race') {
      if (hud.mode === 'race' || playMode === 'race' || next === 'race') openPlay('config', 'race');
      else openPlay(playStep);
    } else screen = next;
  }

  async function returnToMenu() {
    await persist(sanitizeFreePlay(reclaim(save)));
    screen = 'menu';
  }

  async function startRun(context: JoyContext = {}) {
    runContext = context;
    cupRace = false;
    stopPreview();
    confirmRestart = false;
    await tick();
    await ensureGame();
    if (!game) return;
    game.unsuspend();
    game.clearRaceMode();
    game.applySave(save);
    game.setJoyContext(context);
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

  /** Bot Race on a new ridge, or the same one again for a rematch. Uses the setup on the Play screen. */
  async function startRace(kind: 'setup' | 'rematch' | 'fresh' = 'setup') {
    const config = kind === 'setup' ? currentRaceConfig() : save.raceConfig;
    if (!config) return;
    const seed = kind === 'rematch' && save.lastRaceSeed != null ? save.lastRaceSeed : pickFreshRaceSeed(config.biome, save.lastRaceSeed, config.distance);
    cupRace = false;
    await launchRace(config, seed, { rematch: kind === 'rematch' }, true);
  }

  /** The race that just ended, again: same rivals, same ridge, and the same reason for driving it. */
  async function startRematch() {
    if (!liveRace) {
      await startRace('rematch');
      return;
    }
    const ownSetup = !runContext.festival && !runContext.expedition && !runContext.special && !runContext.duel;
    await launchRace(liveRace.config, liveRace.seed, { ...($state.snapshot(runContext) as JoyContext), rematch: true }, ownSetup);
  }

  async function launchRace(config: RaceConfig, seed: number, context: JoyContext, ownSetup: boolean) {
    const gate = canStartPlay(save, 'race', config.biome, config.vehicleId, config);
    if (!gate.ok) {
      playError = gate.error;
      if (!ownSetup) openPlay('config', 'race');
      return;
    }
    stopPreview();
    confirmRestart = false;
    photoOpen = false;
    runContext = ownSetup ? context : { ...context, keepRaceConfig: $state.snapshot(save.raceConfig) };
    if (!ownSetup) borrow();
    await persist({
      ...sanitizeFreePlay(ownSetup ? reclaim(save) : save),
      selectedVehicle: config.vehicleId,
      selectedBiome: config.biome,
      ...(ownSetup ? { raceConfig: config, lastPlay: { mode: 'race' as const, biome: config.biome, vehicleId: config.vehicleId }, lastRaceSeed: seed } : {}),
    });
    await tick();
    await ensureGame();
    if (!game) return;
    game.unsuspend();
    game.applySave(save);
    game.setJoyContext(runContext);
    game.beginRace(config, seed);
    liveRace = { config, seed: game.currentSeed() };
    screen = 'playing';
  }

  function withFreshRidge(from: SaveData, biome: BiomeId): SaveData {
    return { ...from, joy: { ...from.joy, lastAdventureSeed: pickFreshAdventureSeed(biome, from.joy.lastAdventureSeed, from.joy.lastEncounterKinds, from.legends.recentThemes) } };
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
      ...sanitizeFreePlay(reclaim(save)),
      selectedBiome: biome,
      selectedMode: playMode,
      selectedVehicle: vehicleId,
      lastPlay: { mode: playMode, biome, vehicleId },
    });
    if (playMode === 'adventure') await persist(withFreshRidge(save, biome));
    await startRun();
  }

  async function dismissOnboarding() {
    await persist({ ...save, joy: { ...save.joy, onboardingDismissed: true } });
  }

  async function startRideAgain() {
    const target = rideAgainTarget(save);
    playMode = target.mode;
    playBiome = target.biome;
    playVehicle = target.vehicleId;
    if (target.mode === 'race') {
      const config = { ...save.raceConfig, biome: target.biome, vehicleId: target.vehicleId };
      syncRaceFields(config);
      cupRace = false;
      // The same ridge again, in the vehicle that is selected now.
      if (save.lastRaceSeed != null) await launchRace(config, save.lastRaceSeed, { rematch: true }, true);
      else await startRace('setup');
      return;
    }
    await persist({
      ...sanitizeFreePlay(reclaim(save)),
      selectedBiome: target.biome,
      selectedMode: target.mode,
      selectedVehicle: target.vehicleId,
      lastPlay: target,
    });
    if (target.mode === 'adventure') await persist(withFreshRidge(save, target.biome));
    await startRun();
  }

  /** Starts a run that belongs to an activity. It leaves Ride again and the Bot Race setup alone. */
  async function startActivity(
    plan: { mode: ModeId; biome: BiomeId; vehicleId: VehicleId; seed: number; raceDistance?: number; raceDifficulty?: RaceDifficulty },
    context: JoyContext,
  ) {
    cupRace = false;
    if (plan.mode === 'race') {
      const distance = plan.raceDistance ?? 1000;
      const config: RaceConfig = { difficulty: plan.raceDifficulty ?? 'medium', distance, opponents: 3, biome: plan.biome, vehicleId: plan.vehicleId };
      await launchRace(config, pickFreshRaceSeed(plan.biome, plan.seed, distance), context, false);
      return;
    }
    const courseSeed = courseSeedFrom(plan.seed, plan.biome, plan.mode);
    borrow();
    await persist({
      ...sanitizeFreePlay(save),
      selectedBiome: plan.biome,
      selectedMode: plan.mode,
      selectedVehicle: plan.vehicleId,
      joy: { ...save.joy, lastAdventureSeed: plan.mode === 'adventure' ? courseSeed : save.joy.lastAdventureSeed },
    });
    await startRun({ ...context, courseSeed });
  }

  async function startFestivalActivity(activity: FestivalActivity) {
    await startActivity(activity, { festival: $state.snapshot(activity) as FestivalActivity });
  }

  async function startContract(contract: ContractDef, vehicleId: VehicleId) {
    borrow();
    await persist({
      ...sanitizeFreePlay(save),
      selectedVehicle: vehicleId,
      selectedBiome: contract.biome,
      selectedMode: contract.mode,
    });
    await startRun({ contractId: contract.id, courseSeed: contractSeed(contract), junction: false });
  }

  /** A mode with rules of its own. Bosses and elimination use the race loop, the others a solo run. */
  async function startSpecial(kind: SpecialKind, id: string, sameRidge: number | null = null) {
    specialError = null;
    specialKind = kind;
    const card = specialCards(save, kind).find((item) => item.id === id);
    if (!card || card.locked) {
      specialError = card?.locked || 'That one is not on the board.';
      screen = 'special';
      return;
    }
    const special = { kind, id };
    const vehicleId = save.selectedVehicle;
    const boss = kind === 'boss' ? bossById(id) : null;
    if (boss && bossGate(save, boss).ok) {
      cupRace = false;
      await launchRace({ difficulty: 'hard', distance: boss.distance, opponents: 1, biome: boss.biome, vehicleId }, boss.seed, { special }, false);
      return;
    }
    if (kind === 'elimination') {
      cupRace = false;
      const again = sameRidge != null && liveRace ? liveRace : null;
      const biome = again?.config.biome ?? save.selectedBiome;
      const seed = again ? sameRidge! : eliminationSeed(save, biome, liveRace?.seed ?? null);
      await launchRace({ difficulty: id as RaceDifficulty, distance: ELIMINATION_DISTANCE, opponents: ELIMINATION_FIELD - 1, biome, vehicleId }, seed, { special }, false);
      return;
    }
    borrow();
    await persist({ ...sanitizeFreePlay(save), selectedVehicle: vehicleId, selectedBiome: card.biome });
    await startRun({ special });
  }

  /** Elimination draws a new ridge each time. Everything else is the same course again. */
  async function specialAgain() {
    const special = runContext.special;
    if (special) await startSpecial(special.kind, special.id);
  }

  async function startMastery(challenge: MasteryDef) {
    borrow();
    await persist({
      ...sanitizeFreePlay(save),
      selectedVehicle: challenge.vehicleId,
      selectedBiome: challenge.biome,
      selectedMode: challenge.mode,
    });
    await startRun({ masteryId: challenge.id, courseSeed: challenge.seed });
  }

  async function startLab(config: LabConfig) {
    borrow();
    await persist({
      ...sanitizeFreePlay(save),
      selectedBiome: config.biome,
      selectedMode: config.mode,
      uncharted: { ...save.uncharted, lab: upsertLabConfig(save.uncharted.lab, config), selectedLabId: config.id },
    });
    await startRun({ lab: config, courseSeed: config.seed, junction: config.mode === 'adventure' });
  }

  function chooseJunction(choice: RouteChoice) {
    game?.chooseJunction(choice);
  }

  async function startExpeditionRoute(route: ExpeditionRoute) {
    if (!save.joy.expedition.active || !routeAvailable(save, route)) return;
    const biome = routeBiome(save, route);
    await persist(chooseExpeditionRoute(save, route.id));
    const { vehicleId, stageIndex } = save.joy.expedition;
    await startActivity(
      { mode: route.mode, biome, vehicleId, seed: expeditionSeed(save, route.id), raceDistance: route.raceDistance, raceDifficulty: route.raceDifficulty },
      { expedition: { stageIndex, routeId: route.id, mode: route.mode, biome }, junction: route.id === 'explore' && route.mode === 'adventure' },
    );
  }

  /** Same course again. A stage that is already finished is only driven for fun. */
  async function driveAgain() {
    const contract = contractById(runContext.contractId);
    if (contract) {
      await startContract(contract, contract.vehicleId ?? save.selectedVehicle);
      return;
    }
    const mastery = masteryById(runContext.masteryId);
    if (mastery) {
      await startMastery(mastery);
      return;
    }
    const cleared = result?.activity?.kind === 'expedition' && result.activity.cleared;
    await startRun(cleared ? { courseSeed: runContext.courseSeed } : ($state.snapshot(runContext) as JoyContext));
  }

  async function startQuickPlay() {
    const last = quickPlayTarget(save);
    if (!last) {
      openPlay('modes');
      return;
    }
    playMode = last.mode;
    playBiome = last.biome;
    playVehicle = last.vehicleId;
    if (last.mode === 'race') {
      syncRaceFields({ ...save.raceConfig, vehicleId: last.vehicleId });
      await startRace('setup');
      return;
    }
    await persist({
      ...sanitizeFreePlay(reclaim(save)),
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
    academy = null;
    academyDone = false;
    playMode = 'practice';
    await persist({
      ...sanitizeFreePlay(reclaim(save)),
      selectedBiome: playBiome,
      selectedMode: 'practice',
      selectedVehicle: playVehicle,
      lastPlay: { mode: 'practice', biome: playBiome, vehicleId: playVehicle },
    });
    await startRun({ academy: true });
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

  async function startFreshAdventure() {
    await persist(withFreshRidge({ ...save, selectedMode: 'adventure' }, save.selectedBiome));
    await startRun();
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
    await persist(selectChallenge(reclaim(save), id));
    await startRun();
  }

  async function startRotation(dateKey: string) {
    await persist(selectRotation(reclaim(save), dateKey));
    await startRun();
  }

  async function startWeekly(weekKey: string) {
    await persist(selectWeekly(reclaim(save), weekKey));
    await startRun();
  }

  async function saveAndDriveCustom() {
    customError = null;
    if (!save.unlockedBiomes.includes(customBiome) && customBiome !== 'countryside') {
      customError = 'Unlock that biome before creating a local challenge.';
      return;
    }
    if (!(customSeed >= 1 && customSeed <= 99999)) {
      customError = 'Seed must be between 1 and 99999.';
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

  function paintSource(id: PaintId): string {
    if (PAINTS[id].cost > 0) return `${PAINTS[id].cost} coins`;
    const boss = BOSSES.find((item) => item.paint === id);
    return boss ? `Beat ${boss.name}` : id === 'aurum' ? 'Find all 25 relics' : 'Mastery';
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

  function runReason(ended: RunResult): string {
    if (ended.reason === 'finish') return ended.mode === 'adventure' ? 'You reached the target on this ridge.' : 'You reached the finish gate.';
    if (ended.reason === 'fuel') return 'The tank ran dry. Lift off the gas downhill and pick up every red can.';
    if (ended.reason === 'rollover') return 'The vehicle rolled onto its roof. Ease off before a crest, and press Brake in the air to lower the nose.';
    return 'The vehicle crashed. Slow down before the drop and land with the nose along the slope.';
  }

  /** Half a second fills the bar at least, so tiny gaps look tiny. */
  function splitScale(splits: RunResult['splits']): number {
    return Math.max(0.5, ...(splits ?? []).map((item) => Math.abs(item.delta ?? 0)));
  }

  function cupReaction(id: string): string {
    const personality = rivalFor(id)?.personality;
    if (personality === 'aggressive') return 'I had the speed. You had the nerve. Next cup is mine.';
    if (personality === 'risk') return 'I bet everything on the last drop. You did not blink.';
    return 'Three clean races. That is how a cup is won.';
  }

  function medalTargets(challenge: (typeof CAREER_CHALLENGES)[number]): string {
    if (challenge.objective === 'time' || challenge.objective === 'finish') {
      const gold = careerGold(challenge, applyUpgrades(VEHICLES[save.selectedVehicle], save.upgrades, save.tuningPreset));
      return `Gold ${gold} s without a hard landing · Silver ${challenge.silver} s · Bronze ${challenge.bronze} s`;
    }
    if (challenge.objective === 'landings') {
      return `Gold ${challenge.gold} · Silver ${challenge.silver} · Bronze ${challenge.bronze} landings`;
    }
    if (challenge.objective === 'fuel') {
      return `Gold ${challenge.gold} · Silver ${challenge.silver} · Bronze ${challenge.bronze} fuel`;
    }
    return `Gold ${challenge.gold} m · Silver ${challenge.silver} m · Bronze ${challenge.bronze} m`;
  }

  const GOLD_HELP = 'Full gas rarely earns more than silver. Gold takes Rush on a climb and landings along the slope, and engine upgrades help.';

  function careerAdvice(challenge: (typeof CAREER_CHALLENGES)[number]): string {
    if (careerStartRush(challenge)) return `Rush starts ${CAREER_START_RUSH}% charged. The gold time is set for your ${VEHICLES[save.selectedVehicle].name} and its engine. One well-timed Rush and soft landings win it.`;
    if (challenge.objective === 'landings') return CLEAN_LANDING_HELP;
    if (challenge.objective === 'fuel') return 'Lift off the gas on every downhill and roll.';
    return 'Save fuel on the downhills and pick up every red can.';
  }

  function resumeGame() {
    confirmRestart = false;
    confirmLeave = false;
    photoOpen = false;
    game?.setPhotoMode(false);
    game?.resume();
    screen = 'playing';
  }

  async function restartRun() {
    confirmRestart = false;
    photoOpen = false;
    game?.setPhotoMode(false);
    if (game && runContext.special?.kind === 'elimination') {
      // Restarting a live elimination counts as going out, like leaving it. Otherwise a streak could never end.
      await persist(game.abandonRun());
      await specialAgain();
      return;
    }
    if (hud.mode === 'race') {
      game?.applySave(save);
      game?.beginRace(liveRace?.config ?? save.raceConfig, liveRace?.seed ?? save.lastRaceSeed ?? undefined);
    } else {
      game?.clearRaceMode();
      game?.applySave(save);
      game?.restart();
    }
    screen = 'playing';
  }

  async function handleRunEnd(runResult: RunResult) {
    replaying = false;
    result = runResult;
    // The engine has already settled this run into its save.
    let next = game?.currentSave() ?? save;
    if (runResult.mode === 'race' && cupRace && runResult.raceStandings) {
      const withCup = applyChampionshipResult(next, runResult.runId, runResult.raceStandings);
      // The engine settles achievements before the cup is decided. Without this the trophy showed up one run later.
      const unlocked = applyAchievementUnlocks(withCup);
      result = {
        ...runResult,
        cupBonus: withCup.currency - next.currency,
        newAchievements: [...runResult.newAchievements, ...unlocked.gained.filter((id: string) => !runResult.newAchievements.includes(id))],
      };
      next = unlocked.save;
    }
    screen = 'results';
    await persist(next);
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
    const event = currentChampionshipEvent(save.championship);
    if (!event) return;
    await launchRace(config, championshipSeed(save.championship.seriesId, event), {}, false);
    if (!game) cupRace = false;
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
    playVehicle = id;
    if (own) own.selectedVehicle = next.selectedVehicle;
    if (next !== save) await persist(next);
  }

  /** Paint goes on the vehicle on the stage. One that is not owned yet cannot be painted, so the driven one is. */
  const paintVehicle = $derived(save.unlockedVehicles.includes(previewVehicle) ? previewVehicle : save.selectedVehicle);

  async function choosePaint(id: PaintId) {
    const next = buyPaint(save, id, paintVehicle);
    if (next !== save) await persist(next);
  }

  async function chooseWheels(id: WheelStyleId) {
    const next = buyWheels(save, id);
    if (next !== save) await persist(next);
  }

  async function chooseTuning(id: TuningPreset) {
    await persist(selectTuning(save, id));
  }

  async function chooseAccessory(id: AccessoryId) {
    const next = buyAccessory(save, id);
    if (next !== save) await persist(next);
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
    await updateSave({ ...save, settings: { ...save.settings, ...partial } });
  }

  async function updateSave(next: SaveData) {
    // Apply before the sync in persist(), so the engine can see what changed.
    game?.applySave(next);
    await persist(next);
  }

  async function resetProgress() {
    const fresh = defaultSave();
    fresh.settings = save.settings;
    // Drop a paused run first. Settling it later would pay the old run into the new save.
    disposeGame();
    result = null;
    cupRace = false;
    settingsReturn = 'menu';
    await persist(fresh);
    confirmReset = false;
    previewVehicle = fresh.selectedVehicle;
    playBiome = fresh.selectedBiome;
    playVehicle = fresh.selectedVehicle;
    playMode = 'adventure';
    raceBiome = fresh.selectedBiome;
    raceVehicle = fresh.selectedVehicle;
    championshipVehicle = fresh.selectedVehicle;
  }

  function setPedal(kind: 'gas' | 'brake', held: boolean) {
    if (kind === 'gas') throttleHeld = held;
    else brakeHeld = held;
    game?.setTouch(throttleHeld, brakeHeld);
  }

  let steerHeld = $state(0);

  function setSteer(steer: number) {
    if (steer === steerHeld) return;
    steerHeld = steer;
    game?.setTouchSteer(steer);
  }

  /** One pad for both directions, so a thumb can slide from one side to the other without lifting. */
  function steerFrom(event: PointerEvent & { currentTarget: HTMLElement }) {
    const box = event.currentTarget.getBoundingClientRect();
    setSteer(event.clientX < box.left + box.width / 2 ? -1 : 1);
  }

  function setRushHold(held: boolean) {
    rushHeld = held;
    game?.setTouchRush(held);
  }

  function itemColor(kind: keyof typeof POWER_UPS): string {
    return `#${POWER_UPS[kind].color.toString(16).padStart(6, '0')}`;
  }

  function setAbilityHold(held: boolean) {
    abilityHeld = held;
    game?.setTouchAbility(held);
  }

  async function startPreview(target: HTMLCanvasElement, expected: ScreenId) {
    const token = ++previewToken;
    // The 3D stage is decoration. A failed download leaves the screen usable without it.
    const module = await import('../game/rendering/garagePreview').catch(() => null);
    if (!module) return;
    if (screen !== expected || token !== previewToken) return;
    const stage = new module.GaragePreview();
    stage.mount(target);
    if (expected === 'garage') stage.setWorkshop();
    dressStage(stage);
    stage.start();
    preview = stage;
  }

  /** Everything the stage shows, read from the current choice. The effect below repeats it after every change. */
  function dressStage(stage: GaragePreview) {
    const time = save.timeOfDay === 'seeded' ? 'day' : save.timeOfDay;
    const racing = playMode === 'race';
    if (screen === 'menu') stage.setRoad(save.selectedBiome, time, true);
    if (screen === 'play') stage.setRoad(racing ? raceBiome : playBiome, time);
    stage.setReducedMotion(save.settings.reducedMotion);
    stage.show(
      screen === 'menu' ? save.selectedVehicle : screen === 'play' ? (racing ? raceVehicle : playVehicle) : previewVehicle,
      paintFor(save, screen === 'menu' ? save.selectedVehicle : screen === 'play' ? (racing ? raceVehicle : playVehicle) : previewVehicle),
      save.cosmetics.wheels,
      save.cosmetics.accessory,
      save.trophies,
    );
  }

  /** Small pictures of every vehicle, drawn from the real models in the paint and wheels the player has on. */
  async function loadThumbs(paints: Partial<Record<VehicleId, PaintId>>, wheels: WheelStyleId) {
    const look = `${Object.values(paints).join()}:${wheels}`;
    if (thumbsLook === look) return;
    thumbsLook = look;
    try {
      const module = await import('../game/rendering/vehicleThumbs');
      const done = await module.vehicleThumbs(
        (id) => paints[id] ?? 'stock',
        wheels,
        (id, url) => { thumbs[id] = url; },
        () => screen === 'playing' || screen === 'loading' || thumbsLook !== look,
      );
      if (!done && thumbsLook === look) thumbsLook = '';
    } catch (error) {
      // The vehicle icons stay in place, so the screens still work without pictures.
      console.warn('Vehicle pictures are unavailable.', error);
    }
  }

  function stopPreview() {
    previewToken += 1;
    preview?.dispose();
    preview = null;
  }

  function recordRows() {
    return recordList(save)
      .map((row) => {
        const career = CAREER_CHALLENGES.find((item) => item.seed === row.courseSeed && item.biome === row.biome);
        const local = save.customChallenges.find((item) => item.seed === row.courseSeed && item.biome === row.biome);
        const course = row.courseSeed == null ? '' : (career?.name ?? local?.name ?? 'Event course');
        return { ...row, course };
      })
      .filter((row) => (recordBiome === 'all' || row.biome === recordBiome) && (recordMode === 'all' || row.mode === recordMode))
      .sort((a, b) => Number(b.current) - Number(a.current));
  }

  function openSpecial(kind: SpecialKind) {
    specialKind = kind;
    specialError = null;
    screen = 'special';
  }

  function openBoard(id: BoardId) {
    const special = SPECIAL_KINDS.find((kind) => kind === id);
    if (special) return openSpecial(special);
    if (id === 'academy') void startAcademy();
    else if (id === 'festival') openFestival();
    else if (id === 'career') {
      deskFrom = 'play';
      screen = 'career';
    }
    else screen = id as 'contracts' | 'lab' | 'mastery' | 'championship' | 'expedition';
  }

  function boardNote(id: string): string {
    if (id === 'contracts') return `${save.uncharted.contracts.length} done. `;
    if (id === 'championship') return save.championship.status === 'active' ? `Race ${save.championship.eventIndex + 1} of ${save.championship.events.length}. ` : save.trophies.includes('summit-cup') ? 'Cup won. ' : '';
    if (id === 'expedition') return save.joy.expedition.active ? `Stage ${save.joy.expedition.stageIndex + 1} of 3. ` : '';
    if (id === 'festival') return `${festivalDone} of 4 today. `;
    if (id === 'career') return `${save.career.completed.length} done. `;
    const special = SPECIAL_KINDS.find((kind) => kind === id);
    return special ? `${specialSummary(save, special)}. ` : '';
  }

  /** Coming back to a list lands where the player left it. A setup page is about one choice, so it opens at the top. */
  $effect(() => {
    const name = screen === 'play' ? `play-${playStep}` : screen;
    const scroller = document.querySelector<HTMLElement>('main.sr-screen');
    if (!scroller) return;
    scroller.scrollTop = name === 'play-config' ? 0 : (scrolls.get(name) ?? 0);
    const note = () => scrolls.set(name, scroller.scrollTop);
    scroller.addEventListener('scroll', note, { passive: true });
    return () => scroller.removeEventListener('scroll', note);
  });

  function openGarage() {
    previewVehicle = save.selectedVehicle;
    screen = 'garage';
  }

  function openFestival() {
    if (save.joy.festivalReplayDate) void persist({ ...save, joy: { ...save.joy, festivalReplayDate: null } });
    screen = 'festival';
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
    if (preview && (screen === 'menu' || screen === 'play' || screen === 'garage')) dressStage(preview);
  });

  $effect(() => {
    const { wheels } = save.cosmetics;
    const paints = Object.fromEntries((Object.keys(VEHICLES) as VehicleId[]).map((id) => [id, paintFor(save, id)]));
    if (screen === 'garage' || screen === 'play' || screen === 'championship' || screen === 'special') void loadThumbs(paints, wheels);
  });

  onMount(() => {
    updatePortrait();
    const onPointer = (event: PointerEvent) => { if (event.pointerType === 'touch') touchPlay = true; };
    const onKey = (event: KeyboardEvent) => { if (event.code) touchPlay = false; };
    const onBlur = () => releasePedals();
    const onVisibility = () => {
      if (document.hidden) releasePedals();
    };
    window.addEventListener('resize', updatePortrait);
    window.addEventListener('blur', onBlur);
    window.addEventListener('pointerdown', onPointer, true);
    window.addEventListener('keydown', onKey, true);
    document.addEventListener('visibilitychange', onVisibility);
    void boot();
    return () => {
      window.removeEventListener('resize', updatePortrait);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('pointerdown', onPointer, true);
      window.removeEventListener('keydown', onKey, true);
      document.removeEventListener('visibilitychange', onVisibility);
      stopPreview();
      disposeGame();
    };
  });
</script>

<svelte:window onkeydown={onResultsKey} />

{#snippet vehiclePicture(id: VehicleId)}
  <span class="sr-vehicle-art">
    {#if thumbs[id]}<img src={thumbs[id]} alt="" width="264" height="150" draggable="false" />{:else}<Icon name={iconFor(VEHICLE_ICONS, id, 'jeep')} size={34} />{/if}
  </span>
{/snippet}

{#snippet achievementList(ids: string[])}
  {#if ids.length}
    <ul class="sr-results-achievements">
      {#each ACHIEVEMENTS.filter((entry) => ids.includes(entry.id)).slice(0, ids.length > 5 ? 4 : 5) as entry}
        <li><AchievementBadge category={entry.category} tier={entry.tier} size={34} /> <span><small>Achievement</small>{entry.name}</span></li>
      {/each}
      {#if ids.length > 5}<li>and {ids.length - 4} more in Records</li>{/if}
    </ul>
  {/if}
{/snippet}

<div class="relative h-full w-full bg-ridge text-sand">
  {#key canvasEpoch}
    <canvas
      bind:this={canvas}
      class={[
        'absolute inset-0 h-full w-full',
        screen === 'playing' || screen === 'paused' || screen === 'results' ? '' : 'opacity-0',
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
      <canvas bind:this={menuCanvas} class="sr-menu-canvas" data-testid="menu-preview" aria-label={`${VEHICLES[save.selectedVehicle].name} in ${BIOMES[save.selectedBiome].name}`}></canvas>
      <div class="sr-menu">
        <header class="sr-menu-brand">
          <Logo />
          <h1 class="sr-only">{GAME_TITLE}</h1>
        </header>
        <p class="sr-coin-plate sr-menu-coins"><Icon name="coin" /> <strong class="sr-num" data-testid="menu-currency">{save.currency}</strong></p>
        <nav class="sr-menu-nav" aria-label="Main">
          <button class="sr-action-plate" data-testid="start-ride" onclick={() => void startRideAgain()}>
            <span class="sr-plate-copy"><strong>{firstRide ? 'First climb' : 'Ride again'}</strong><span>{firstRide ? 'Hill Challenge · Countryside · Trail Jeep' : lastPlayLabel(rideAgain)}</span></span>
            <Icon name="play" size={30} />
          </button>
          {#if !save.joy.onboardingDismissed}
            <div class="sr-onboard" data-testid="onboarding-card">
              <p>{firstRide ? (touchPlay ? 'Hold Gas to climb, and ease off before a drop.' : 'Hold W or the up arrow to climb, and ease off before a drop.') : 'Colored gates are trail goals. Clear them for coins and Rush.'}</p>
              <button data-testid="onboarding-dismiss" onclick={() => void dismissOnboarding()}>Got it</button>
            </div>
          {/if}
          <button class="sr-fest-banner" data-testid="hub-festival" onclick={openFestival}>
            <span class="sr-fest-banner-art"><BiomeArt biome={nextFestival?.biome ?? save.selectedBiome} /></span>
            <span class="sr-plate-copy"><strong>Summit Festival</strong><span>{nextFestival ? `Next: ${nextFestival.title}, ${nextFestival.coins} coins` : 'Everything cleared today'}</span></span>
            <span class="sr-fest-pips" aria-label={`${festivalDone} of 4 cleared today`}>{#each [0, 1, 2, 3] as pip}<span class={pip < festivalDone ? 'is-done' : ''}></span>{/each}</span>
          </button>
          {#if menuNext.length}<NextUp steps={menuNext} lead="Or this" onpick={(action) => void goNext(action)} />{/if}
          <div class="sr-menu-grid">
            <button class="sr-menu-item" data-testid="hub-race" onclick={() => openHub('race')}>
              <Icon name="race" size={24} />
              <span class="sr-plate-copy"><strong>Race</strong><span>{save.raceStats.races ? `${save.raceStats.wins} of ${save.raceStats.races} won` : 'Three rivals'}</span></span>
            </button>
            <button class="sr-menu-item" data-testid="start-run" onclick={() => openHub('explore')}>
              <Icon name="adventure" size={24} />
              <span class="sr-plate-copy"><strong>Explore</strong><span>{save.joy.expedition.active ? `Expedition stage ${save.joy.expedition.stageIndex + 1}` : 'New ridges'}</span></span>
            </button>
            <button class="sr-menu-item" data-testid="hub-challenge" onclick={() => openHub('challenge')}>
              <Icon name="medal" size={24} />
              <span class="sr-plate-copy"><strong>Challenge</strong><span>{careerMedalCount()} medals</span></span>
            </button>
          </div>
        </nav>
        <aside class="sr-menu-plate">
          <p class="sr-kicker">{BIOMES[save.selectedBiome].name}</p>
          <p class="sr-menu-vehicle">{VEHICLES[save.selectedVehicle].name}</p>
          <p class="sr-menu-best">Best in this vehicle <strong class="sr-num">{(save.mastery[save.selectedVehicle]?.bestDistance ?? 0).toFixed(0)}</strong> m</p>
          <button class="sr-menu-maps" data-testid="hub-maps" onclick={() => openPlay('config', 'adventure')}><Icon name="maps" size={18} /> Maps <span>{save.unlockedBiomes.length} of {Object.keys(BIOMES).length} open</span></button>
        </aside>
        <div class="sr-dock">
          <button data-testid="open-garage" onclick={() => { garageTab = 'vehicles'; openGarage(); }}><Icon name="garage" size={24} /> Garage</button>
          <button data-testid="open-passport" onclick={() => { passportTab = 'journal'; screen = 'passport'; }}><Icon name="records" size={24} /> Summit Passport</button>
          <button data-testid="open-settings" onclick={() => openSettings('menu')}><Icon name="settings" size={24} /> Settings</button>
        </div>
      </div>
    </main>
  {/if}

  {#if screen === 'festival'}
    <FestivalScreen
      {save}
      onback={() => (screen = 'menu')}
      onstart={(activity) => void startFestivalActivity(activity)}
      onheadliner={(kind) => openSpecial(kind)}
      onday={(dateKey) => void persist({ ...save, joy: { ...save.joy, festivalReplayDate: dateKey } })}
    />
  {/if}

  {#if screen === 'expedition'}
    <ExpeditionScreen
      {save}
      onback={() => (screen = 'menu')}
      onbegin={() => void persist(openPack(startExpedition(save, save.selectedVehicle)))}
      oncamp={(job) => void persist(doCampJob(save, job))}
      onroute={(route) => void startExpeditionRoute(route)}
      onabandon={() => void persist(abandonExpedition(save))}
    />
  {/if}

  {#if screen === 'passport'}
    <PassportScreen
      {save}
      bind:tab={passportTab}
      onback={() => void returnToMenu()}
      onnext={(action) => void goNext(action)}
      onduel={(id) => void startDuel(id)}
      onkeep={(id, kept) => void persist(keepPostcard(save, id, kept))}
      onbuild={(id) => void persist(buildTool(save, id))}
      oncarry={(id) => void persist(carryTool(save, id))}
      ontreasure={() => openSpecial('treasure')}
      oncareer={() => { deskFrom = 'passport'; screen = 'career'; }}
      onrecords={() => { deskFrom = 'passport'; screen = 'records'; }}
    />
  {/if}

  {#if screen === 'contracts'}
    <ContractsScreen {save} onback={() => openPlay('modes')} onstart={(contract, vehicleId) => void startContract(contract, vehicleId)} />
  {/if}

  {#if screen === 'lab'}
    <LabScreen
      {save}
      onback={() => openPlay('modes')}
      onsave={(config) => void persist({ ...save, uncharted: { ...save.uncharted, lab: upsertLabConfig(save.uncharted.lab, config), selectedLabId: config.id } })}
      ondrive={(config) => void startLab(config)}
    />
  {/if}

  {#if screen === 'special'}
    <SpecialScreen
      {save}
      kind={specialKind}
      error={specialError}
      picture={vehiclePicture}
      onback={() => openPlay('modes')}
      onstart={(kind, id) => void startSpecial(kind, id)}
      onvehicle={(id) => void chooseVehicle(id)}
    />
  {/if}

  {#if screen === 'mastery'}
    <MasteryScreen {save} onback={() => openPlay('modes')} onstart={(challenge) => void startMastery(challenge)} />
  {/if}

  {#if screen === 'championship'}
    <main class="sr-screen" data-testid="championship-screen">
      <div class="sr-shell">
        <ScreenHead title="Summit Championship" kicker="Three ridges, one cup" icon="trophy" onback={() => (screen = 'menu')} />
        <ol class="sr-cup-events">
          {#each cupEvents as event, index}
            <li class={['sr-cup-event', save.championship.status === 'active' && index === save.championship.eventIndex ? 'is-next' : '']}>
              <BiomeArt biome={event.biome} />
              <p class="sr-cup-number">{index + 1}</p>
              <div><strong>{event.name}</strong><span>{BIOMES[event.biome].name} · {event.distance.toLocaleString()} m</span></div>
              {#if cupEventDone(index)}<span class="sr-tag"><Icon name="check" size={14} /> Done</span>{:else if save.championship.status === 'active' && index === save.championship.eventIndex}<span class="sr-tag is-hot">Next</span>{/if}
            </li>
          {/each}
        </ol>
        <div class="sr-cup-body">
          <section>
            <h3 class="sr-subhead">Your rivals</h3>
            <div class="sr-rival-row">
              {#each NAMED_RIVALS as rival}
                <RivalPortrait name={rival.name} color={rival.color} personality={rival.personality} blurb={rival.blurb} />
              {/each}
            </div>
            <p class="sr-muted mt-3 text-sm">Points for each race: 10, 6, 4, 2. A racer who does not finish scores nothing.</p>
          </section>
          <section class="sr-panel">
            {#if save.championship.status === 'active' || save.championship.status === 'complete'}
              <div data-testid="championship-standings">
                <h3 class="sr-subhead">{save.championship.status === 'complete' ? 'Final standings' : 'Standings'}</h3>
                <ol class="sr-standings">
                  {#each rankChampionship(save.championship.standings) as row}
                    <li class={['sr-standing', row.id === 'player' ? 'is-player' : '', row.rank === 1 ? 'is-first' : '']}>
                      <span class="sr-standing-place">{row.rank}{row.shared ? '=' : ''}</span><strong>{row.name}</strong><span class="sr-num">{row.points} pts</span>
                    </li>
                  {/each}
                </ol>
              </div>
              {#if save.championship.status === 'active'}
                <UiButton variant="primary" block testid="championship-continue" onclick={() => void startChampionshipRace()}>Race {currentChampionshipEvent(save.championship)?.name}</UiButton>
                <UiButton variant="ghost" block testid="championship-abandon" onclick={() => void abandonCup()}>Abandon series</UiButton>
              {:else}
                <p>{save.championship.trophyAwarded ? 'You won the Summit Cup.' : 'Series complete. Only the winner takes the cup.'}</p>
                <UiButton variant="primary" block testid="championship-done" onclick={() => { void persist(clearCompletedChampionship(save)); screen = 'menu'; }}>Close series</UiButton>
              {/if}
            {:else}
              <fieldset>
                <legend class="sr-subhead">Vehicle</legend>
                <div class="sr-vehicle-strip is-tight">
                  {#each save.unlockedVehicles as id}
                    <button class={['sr-vehicle-chip', championshipVehicle === id ? 'is-selected' : '']} aria-pressed={championshipVehicle === id} data-testid={`championship-vehicle-${id}`} onclick={() => (championshipVehicle = id)}>
                      {@render vehiclePicture(id)}
                      <strong>{VEHICLES[id].name}</strong>
                    </button>
                  {/each}
                </div>
              </fieldset>
              <fieldset>
                <legend class="sr-subhead">Difficulty</legend>
                <div class="sr-segments">
                  {#each RACE_DIFFICULTIES as difficulty}
                    <button class={['sr-choice', championshipDifficulty === difficulty ? 'is-selected' : '']} aria-pressed={championshipDifficulty === difficulty} data-testid={`championship-difficulty-${difficulty}`} onclick={() => (championshipDifficulty = difficulty)}>
                      <Icon name={difficulty} /><strong>{RACE_DIFFICULTY_COPY[difficulty].name}</strong>
                    </button>
                  {/each}
                </div>
              </fieldset>
              {#if championshipError}
                <p class="text-sm text-amber" role="alert" data-testid="championship-error">{championshipError}</p>
              {/if}
              <UiButton variant="primary" block testid="championship-start" onclick={() => void beginChampionship()}>Start championship</UiButton>
            {/if}
          </section>
        </div>
      </div>
    </main>
  {/if}

  {#if screen === 'play'}
    <main class="sr-screen" data-testid="play-hub">
      {#if playStep === 'modes'}
        <div class="sr-shell sr-play-hub">
          <ScreenHead title="Where to?" kicker="Play" onback={() => void returnToMenu()} />
          <nav class="sr-hub-tabs" aria-label="Sections">
            {#each MODE_GROUPS as group}<button class={hubSection === group.id ? 'is-selected' : ''} data-testid={`hub-tab-${group.id}`} onclick={() => openHub(group.id)}>{group.name}</button>{/each}
          </nav>
          {#if quickPlayTarget(save)}
            <button class="sr-action-plate" data-testid="play-quick" onclick={() => void startQuickPlay()}>
              <span class="sr-plate-copy">
                <strong>Quick play</strong>
                <span>{lastPlayLabel(quickPlayTarget(save)!)}</span>
              </span>
              <Icon name="restart" size={28} />
            </button>
          {/if}
          {#each MODE_GROUPS as group}
            <h3 class="sr-subhead sr-play-group" id={`hub-${group.id}`}>{group.name} <span class="sr-muted">{group.blurb}</span></h3>
            <div class="sr-play-modes">
              {#each group.modes as entry}
                <button class={['sr-play-mode', `is-${entry.mode}`]} data-testid={`play-mode-${entry.mode}`} onclick={() => choosePlayMode(entry.mode)}>
                  <BiomeArt biome={entry.art} />
                  <span class="sr-play-mode-copy">
                    <em>{PLAY_MODE_COPY[entry.mode].kicker}</em>
                    <strong>{MODES[entry.mode].name}</strong>
                    <span>{PLAY_MODE_COPY[entry.mode].summary}</span>
                  </span>
                </button>
              {/each}
              {#each group.boards as board}
                <button class="sr-ticket sr-academy-entry" data-testid={`play-${board.id}`} onclick={() => openBoard(board.id)}>
                  <Icon name={board.icon} size={26} />
                  <span><strong>{board.name}</strong><span class="sr-muted">{boardNote(board.id)}{board.blurb}</span></span>
                </button>
              {/each}
            </div>
            {#if group.id === 'race'}
              <div class="sr-rival-cards">
                {#each NAMED_RIVALS as rival (rival.id)}<RivalCard {save} {rival} onduel={(id) => void startDuel(id)} />{/each}
              </div>
            {/if}
          {/each}
        </div>
      {:else}
        <div class="sr-shell sr-race-setup" data-testid={playMode === 'race' ? 'race-setup' : 'play-config'}>
          <div class="sr-setup-head">
            <ScreenHead title={MODES[playMode].name} kicker={PLAY_MODE_COPY[playMode].kicker} backTestid="play-back" onback={() => (playStep = 'modes')} />
          </div>
          <section>
            <div class="sr-stage">
              <canvas bind:this={menuCanvas} class="sr-preview" data-testid={playMode === 'race' ? 'race-preview' : 'play-preview'} aria-label="Selected vehicle preview"></canvas>
              <div class="sr-stage-plate">
                <p class="sr-kicker">{BIOMES[playMode === 'race' ? raceBiome : playBiome].name}</p>
                <p class="sr-stage-name">{VEHICLES[playMode === 'race' ? raceVehicle : playVehicle].name}</p>
              </div>
            </div>
            <fieldset class="mt-4">
              <legend class="sr-subhead">Environment</legend>
              {#if playMode === 'race'}
                <select class="sr-only" bind:value={raceBiome} data-testid="race-biome" aria-label="Environment">
                  {#each Object.values(BIOMES) as biome}
                    <option value={biome.id} disabled={!save.unlockedBiomes.includes(biome.id)}>{biome.name}</option>
                  {/each}
                </select>
              {/if}
              <div class="sr-map-grid">
                {#each Object.values(BIOMES) as biome}
                  <button
                    aria-pressed={(playMode === 'race' ? raceBiome : playBiome) === biome.id}
                    class={['sr-map-card', (playMode === 'race' ? raceBiome : playBiome) === biome.id ? 'is-selected' : '', !save.unlockedBiomes.includes(biome.id) ? 'is-locked' : '']}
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
                        <span class="sr-lock"><Icon name="lock" size={14} /> Drive {biome.unlockDistance} m</span>
                      {/if}
                    </span>
                  </button>
                {/each}
              </div>
            </fieldset>
            <fieldset class="mt-4">
              <legend class="sr-subhead">Vehicle</legend>
              {#if playMode === 'race'}
                <select class="sr-only" bind:value={raceVehicle} data-testid="race-vehicle" aria-label="Vehicle">
                  {#each save.unlockedVehicles as id}
                    <option value={id}>{VEHICLES[id].name}</option>
                  {/each}
                </select>
              {/if}
              <div class="sr-vehicle-strip">
                {#each Object.values(VEHICLES) as vehicle}
                  <button
                    aria-pressed={(playMode === 'race' ? raceVehicle : playVehicle) === vehicle.id}
                    class={['sr-vehicle-chip', (playMode === 'race' ? raceVehicle : playVehicle) === vehicle.id ? 'is-selected' : '']}
                    data-testid={`play-vehicle-${vehicle.id}`}
                    disabled={!save.unlockedVehicles.includes(vehicle.id)}
                    onclick={() => {
                      playVehicle = vehicle.id;
                      if (playMode === 'race') raceVehicle = vehicle.id;
                    }}
                  >
                    {@render vehiclePicture(vehicle.id)}
                    <strong>{vehicle.name}</strong>
                    {#if !save.unlockedVehicles.includes(vehicle.id)}<span class="sr-lock"><Icon name="lock" size={14} /> {vehicle.unlockCost} coins</span>{/if}
                  </button>
                {/each}
              </div>
            </fieldset>
          </section>
          <section class="sr-panel">
            {#if playMode === 'race'}
              <div class="sr-grid-line" role="group" aria-label="Starting grid">
                {#each BOT_ROSTER.slice(0, raceOpponents) as bot}
                  <RivalPortrait name={bot.name} color={rivalFor(bot.id)?.color ?? '#3d5248'} personality={bot.personality} />
                {/each}
              </div>
              <fieldset>
                <legend class="sr-subhead">Distance</legend>
                <div class="sr-segments is-wrap">
                  {#each RACE_DISTANCE_PRESETS as preset}
                    <button
                      class={['sr-choice', Number(raceDistanceInput) === preset ? 'is-selected' : '']}
                      aria-pressed={Number(raceDistanceInput) === preset}
                      data-testid={`race-preset-${preset}`}
                      onclick={() => { raceDistanceInput = String(preset); raceDistanceError = null; }}
                    >
                      <strong>{preset.toLocaleString()} m</strong>
                    </button>
                  {/each}
                </div>
                <label class="sr-field-row mt-3">
                  <span>Custom metres</span>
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
                  <p class="mt-2 text-sm text-amber" role="alert" data-testid="race-distance-error">{raceDistanceError}</p>
                {:else}
                  <p class="sr-muted mt-2 text-sm">From {RACE_MIN_DISTANCE.toLocaleString()} to {RACE_MAX_DISTANCE.toLocaleString()} m</p>
                {/if}
              </fieldset>
              <fieldset>
                <legend class="sr-subhead">Difficulty</legend>
                <div class="sr-segments">
                  {#each RACE_DIFFICULTIES as difficulty}
                    <button
                      class={['sr-choice', raceDifficulty === difficulty ? 'is-selected' : '']}
                      aria-pressed={raceDifficulty === difficulty}
                      data-testid={`race-difficulty-${difficulty}`}
                      onclick={() => (raceDifficulty = difficulty)}
                    >
                      <Icon name={difficulty} />
                      <strong>{RACE_DIFFICULTY_COPY[difficulty].name}</strong>
                    </button>
                  {/each}
                </div>
                <p class="sr-muted mt-2 text-sm" data-testid="race-difficulty-help">{RACE_DIFFICULTY_COPY[raceDifficulty].blurb} Rivals drive your vehicle with your upgrades, so upgrades never decide a race.</p>
              </fieldset>
              <fieldset>
                <legend class="sr-subhead">Opponents</legend>
                <div class="sr-segments" data-testid="race-opponents">
                  {#each [1, 2, 3] as count}
                    <button
                      class={['sr-choice', raceOpponents === count ? 'is-selected' : '']}
                      aria-pressed={raceOpponents === count}
                      data-testid={`race-opponents-${count}`}
                      onclick={() => (raceOpponents = count)}
                    >
                      <strong>{count}</strong>
                    </button>
                  {/each}
                </div>
                <p class="sr-muted mt-2 text-sm">Revival 1 s after a wreck, for you and for every rival.</p>
              </fieldset>
              <section class="sr-presets" data-testid="race-presets">
                <h3 class="sr-subhead">Saved setups</h3>
                <div class="sr-preset-form">
                  <input class="sr-input" data-testid="preset-name" maxlength="24" placeholder="Name this setup" aria-label="Setup name" bind:value={presetName} />
                  <UiButton testid="preset-save" onclick={() => void persistPreset()}>{editingPresetId ? 'Update' : 'Save'}</UiButton>
                </div>
                {#if presetError}
                  <p class="mt-2 text-sm text-amber" data-testid="preset-error">{presetError}</p>
                {/if}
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
                  <p class="sr-muted mt-2 text-sm">Keep up to five.</p>
                {/each}
              </section>
            {:else}
              <p class="text-lg">{MODES[playMode].blurb}</p>
              <p class="sr-muted text-sm">{BIOMES[playBiome].blurb}</p>
              <dl class="sr-facts">
                {#each courseFacts(playMode, playBiome, playVehicle) as fact}
                  <div><dt>{fact.label}</dt><dd>{fact.value}</dd></div>
                {/each}
              </dl>
              {#if setupMedals}
                <p class="sr-medals" data-testid="setup-medals"><span class="is-gold">{setupMedals.gold} s</span><span class="is-silver">{setupMedals.silver} s</span><span class="is-bronze">{setupMedals.bronze} s</span></p>
                <p class="sr-muted text-sm">Times to beat in the {VEHICLES[playVehicle].name}. A medal pays {MEDAL_COINS.bronze}, {MEDAL_COINS.silver}, or {MEDAL_COINS.gold} coins. {GOLD_HELP}</p>
              {/if}
              <div>
                <h3 class="sr-subhead">{VEHICLES[playVehicle].name}</h3>
                <p class="sr-muted text-sm">{VEHICLES[playVehicle].blurb}</p>
                <div class="sr-bars">
                  <p><span>Speed</span><StatPips value={vehicleBars(playVehicle).speed} label="Speed" /></p>
                  <p><span>Torque</span><StatPips value={vehicleBars(playVehicle).torque} label="Torque" /></p>
                  <p><span>Grip</span><StatPips value={vehicleBars(playVehicle).grip} label="Grip" /></p>
                </div>
              </div>
            {/if}
            {#if playError}
              <p class="text-sm text-amber" role="alert" data-testid="play-error">{playError}</p>
            {/if}
            <div class="sr-sticky-actions">
              {#if playMode === 'race'}
                <UiButton variant="primary" block testid="start-race" disabled={Boolean(raceDistanceError)} onclick={() => void startConfiguredPlay()}>
                  Start race
                </UiButton>
              {:else}
                <UiButton variant="primary" block testid="play-start" onclick={() => void startConfiguredPlay()}>
                  Start drive
                </UiButton>
              {/if}
            </div>
          </section>
        </div>
      {/if}
    </main>
  {/if}

  {#if screen === 'career'}
    <main class="sr-screen" data-testid="career-screen">
      <div class="sr-shell">
        <ScreenHead title="Career" kicker={`${save.career.completed.length} of ${CAREER_CHALLENGES.length} complete`} icon="career" onback={leaveDesk}>
          <p class="sr-coin-plate"><Icon name="coin" /> <strong class="sr-num">{save.currency}</strong></p>
        </ScreenHead>
        {#if nextChallenge(save)}
          <section class="sr-career-next" data-testid="career-next">
            <BiomeArt biome={nextChallenge(save)!.biome} />
            <div>
              <p class="sr-kicker">Next up · {BIOMES[nextChallenge(save)!.biome].name}</p>
              <p class="sr-stage-name">{nextChallenge(save)?.name}</p>
              <p>{nextChallenge(save)?.blurb}</p>
              <p class="sr-muted text-sm">{medalTargets(nextChallenge(save)!)} · {nextChallenge(save)?.reward} coins</p>
              <p class="sr-muted text-sm" data-testid="career-advice">{careerAdvice(nextChallenge(save)!)}</p>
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
              <p>{weeklyChallenge(localWeekKey()).name}{#if save.weeklyClaimed.includes(localWeekKey())}{' · '}claimed{/if}</p>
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
                  {#if save.rotationClaimed.includes(row.dateKey)}{' · '}claimed{/if}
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
        {#each ['introductory', 'intermediate', 'advanced'] as tier, chapter}
          <section>
            <h3 class="sr-chapter"><span>{chapter + 1}</span> {tier} <small>{CAREER_CHALLENGES.filter((item) => item.tier === tier && save.career.completed.includes(item.id)).length} / {CAREER_CHALLENGES.filter((item) => item.tier === tier).length}</small></h3>
            <div class="sr-career-nodes">
              {#each CAREER_CHALLENGES.filter((item) => item.tier === tier) as challenge}
                <article class={['sr-node', !challengeUnlocked(save, challenge) ? 'is-locked' : '', save.career.completed.includes(challenge.id) ? 'is-selected' : '']}>
                  <BiomeArt biome={challenge.biome} locked={!challengeUnlocked(save, challenge)} />
                  <div class="sr-node-body">
                    <p class="sr-node-name">
                      {challenge.name}
                      {#if save.career.completed.includes(challenge.id)}<span class={['sr-medal', `is-${save.career.medals[challenge.id] ?? 'none'}`]}><Icon name="medal" size={18} label={medalLabel(save.career.medals[challenge.id])} /></span>{/if}
                    </p>
                    <p class="sr-muted text-sm">{challenge.blurb}</p>
                    <p class="text-sm">{medalTargets(challenge)}</p>
                    {#if challengeUnlocked(save, challenge)}<p class="sr-muted text-sm">{careerAdvice(challenge)}</p>{/if}
                    <div class="sr-node-foot">
                      <span class="sr-muted text-sm">{challenge.reward} coins{#if save.career.best[challenge.id]?.distance}{' · '}best {save.career.best[challenge.id]?.distance?.toFixed(0)} m{/if}</span>
                      <button
                        class="sr-btn"
                        data-testid={`career-${challenge.id}`}
                        disabled={!challengeUnlocked(save, challenge)}
                        title={challengeUnlocked(save, challenge) ? undefined : 'Complete the previous challenge to unlock.'}
                        onclick={() => void startCareer(challenge.id)}
                      >
                        {#if !challengeUnlocked(save, challenge)}<Icon name="lock" size={16} /> Locked{:else}{save.career.completed.includes(challenge.id) ? 'Replay' : 'Start'}{/if}
                      </button>
                    </div>
                  </div>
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
      </div>
    </main>
  {/if}

  {#if screen === 'records'}
    <main class="sr-screen" data-testid="records-screen">
      <div class="sr-shell">
        <ScreenHead title="Personal Records" kicker="Driver profile" icon="records" onback={leaveDesk} />
        <section class="sr-profile-hero" data-testid="profile-hero">
          <RivalPortrait name="You" color={HELMETS[save.driver.helmet].color} suit={OUTFITS[save.driver.outfit].color} personality="driver" caption={false} />
          <div>
            <p class="sr-kicker">Longest drive</p>
            <p class="sr-profile-best">{save.bestDistance.toFixed(0)} <span>m</span></p>
            <p class="sr-muted" data-testid="longest-drive">{longest.vehicleId ? `${VEHICLES[longest.vehicleId].name}${longest.biome ? ` · ${BIOMES[longest.biome].name}` : ''}` : 'Drive a ridge to set the first mark.'}</p>
          </div>
          <div class="sr-stat-grid is-hero">
            <article class="sr-stat-card"><p class="sr-kicker">Career medals</p><p class="sr-num mt-1 text-3xl">{careerMedalCount()}</p></article>
            <article class="sr-stat-card"><p class="sr-kicker">Achievements</p><p class="sr-num mt-1 text-3xl">{save.achievements.length} / {ACHIEVEMENTS.length}</p></article>
            <article class="sr-stat-card"><p class="sr-kicker">Race wins</p><p class="sr-num mt-1 text-3xl">{save.raceStats.wins}</p></article>
            <article class="sr-stat-card"><p class="sr-kicker">Podiums</p><p class="sr-num mt-1 text-3xl">{save.raceStats.podiums}</p></article>
          </div>
        </section>
        <section data-testid="stats-panel">
          <h3 class="sr-subhead">Driving record</h3>
          <div class="sr-stat-grid">
            <article class="sr-stat-card"><p class="sr-kicker">Runs settled</p><p class="sr-num mt-1 text-3xl">{save.stats.totalRuns}</p></article>
            <article class="sr-stat-card"><p class="sr-kicker">Most flips in a run, any mode</p><p class="sr-num mt-1 text-3xl">{save.stats.bestFlips}</p></article>
            <article class="sr-stat-card"><p class="sr-kicker">Most clean landings in a run, any mode</p><p class="sr-num mt-1 text-3xl">{save.stats.bestCleanLandings}</p></article>
            <article class="sr-stat-card"><p class="sr-kicker">Most stunt chains in a run</p><p class="sr-num mt-1 text-3xl">{save.stats.bestStuntChains}</p></article>
            <article class="sr-stat-card"><p class="sr-kicker">Local courses</p><p class="sr-num mt-1 text-3xl">{save.customChallenges.length} / 8</p></article>
            <article class="sr-stat-card"><p class="sr-kicker">Bot Race</p><p class="mt-1 text-sm">{save.raceStats.races} {save.raceStats.races === 1 ? 'race' : 'races'} · {save.raceStats.wins} {save.raceStats.wins === 1 ? 'win' : 'wins'} · {save.raceStats.podiums} {save.raceStats.podiums === 1 ? 'podium' : 'podiums'} · {save.raceStats.losses} {save.raceStats.losses === 1 ? 'loss' : 'losses'}</p></article>
          </div>
          <p class="sr-only">Runs settled: {save.stats.totalRuns}</p>
          <p class="sr-only">Bot Race: {save.raceStats.races} {save.raceStats.races === 1 ? 'race' : 'races'} · {save.raceStats.wins} {save.raceStats.wins === 1 ? 'win' : 'wins'} · {save.raceStats.podiums} {save.raceStats.podiums === 1 ? 'podium' : 'podiums'}</p>
          <div class="sr-mastery-grid mt-3">
            {#each Object.values(VEHICLES) as vehicle}
              <article class="sr-mastery">
                <p>{vehicle.name}</p>
                <p class="sr-muted text-sm">{save.mastery[vehicle.id]?.runs ?? 0} runs · best {(save.mastery[vehicle.id]?.bestDistance ?? 0).toFixed(0)} m</p>
              </article>
            {/each}
          </div>
        </section>
        <section data-testid="special-records">
          <h3 class="sr-subhead">Special modes</h3>
          <div class="sr-stat-grid">
            {#each SPECIAL_KINDS as kind}
              <article class="sr-stat-card"><p class="sr-kicker">{SPECIAL_COPY[kind].name}</p><p class="mt-1"><strong>{specialSummary(save, kind)}</strong></p></article>
            {/each}
          </div>
        </section>
        <section>
          <h3 class="sr-subhead">Bot Race times</h3>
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
          <h3 class="sr-subhead">Course records</h3>
        <div class="sr-filter-row" data-testid="record-filters">
          <div>
            <p class="sr-muted text-sm">Biome</p>
            <div class="sr-filters">
              <button class={['sr-filter', recordBiome === 'all' ? 'is-selected' : '']} aria-pressed={recordBiome === 'all'} onclick={() => (recordBiome = 'all')}>All</button>
              {#each Object.values(BIOMES) as biome}
                <button class={['sr-filter', recordBiome === biome.id ? 'is-selected' : '']} aria-pressed={recordBiome === biome.id} onclick={() => (recordBiome = biome.id)}>{biome.name}</button>
              {/each}
            </div>
          </div>
          <div>
            <p class="sr-muted text-sm">Mode</p>
            <div class="sr-filters">
              <button class={['sr-filter', recordMode === 'all' ? 'is-selected' : '']} aria-pressed={recordMode === 'all'} onclick={() => (recordMode = 'all')}>All</button>
              {#each Object.values(MODES) as mode}
                <button class={['sr-filter', recordMode === mode.id ? 'is-selected' : '']} aria-pressed={recordMode === mode.id} onclick={() => (recordMode = mode.id)}>{mode.name}</button>
              {/each}
            </div>
          </div>
        </div>
          <ul>
            {#each recordRows() as row}
              <li class="sr-row text-sm">
                <span>{BIOMES[row.biome as BiomeId]?.name ?? 'Ridge'} · {MODES[row.mode as ModeId]?.name ?? 'Mode'}{row.vehicleId ? ` · ${VEHICLES[row.vehicleId].name}` : ''}{#if !row.current}<small class="sr-tag">Earlier course shapes</small>{/if}{#if row.course}<small class="sr-tag">{row.course}</small>{/if}</span>
                <span class="sr-num">{row.bestDistance.toFixed(0)} m{#if row.bestTime != null}{' · '}{row.bestTime.toFixed(1)} s{/if} · {medalLabel(row.medal)}</span>
              </li>
            {:else}
              <li class="sr-muted mt-2">No records yet. Drive a ridge to set the first mark.</li>
            {/each}
          </ul>
        </section>
        <section>
          <h3 class="sr-subhead">Achievements</h3>
          <p class="sr-muted text-sm">{save.achievements.length} / {ACHIEVEMENTS.length} unlocked · {Math.round((save.achievements.length / ACHIEVEMENTS.length) * 100)}% complete</p>
          {#if nearGoals.length}
            <h4 class="sr-kicker mt-3">Almost there</h4>
            <ul class="sr-achievement-grid is-near mt-2" data-testid="achievements-near">
              {#each nearGoals as { item, progress } (item.id)}
                <li class={['sr-achievement-card', `is-${item.tier}`]}>
                  <AchievementBadge category={item.category} tier={item.tier} size={46} />
                  <div>
                    <p class="sr-achievement-name">{item.name}</p>
                    <p class="sr-muted text-sm">{item.blurb}</p>
                    <div class="sr-progress" aria-label={`${item.name} progress`}><span style={`width: ${Math.round((progress / item.target) * 100)}%`}></span></div>
                    <p class="sr-muted text-xs">{Math.floor(progress)} / {item.target}</p>
                  </div>
                </li>
              {/each}
            </ul>
          {/if}
          <div class="sr-tabs mt-3" data-testid="achievement-filters">
            {#each ACHIEVEMENT_CATEGORIES as category}
              <button class={['sr-tab', achievementFilter === category.id ? 'is-selected' : '']} onclick={() => (achievementFilter = category.id)}>{category.name}</button>
            {/each}
          </div>
          <ul class="sr-achievement-grid mt-3">
            {#each ACHIEVEMENTS.filter((item) => achievementFilter === 'all' || item.category === achievementFilter) as item}
              <li class={['sr-achievement-card', save.achievements.includes(item.id) ? 'is-unlocked' : 'is-locked', `is-${item.tier}`]}>
                <AchievementBadge category={item.category} tier={item.tier} locked={!save.achievements.includes(item.id)} size={46} />
                <div>
                  <p class="sr-achievement-name">{item.name}</p>
                  <p class="sr-muted text-sm">{item.blurb}</p>
                  <p class="sr-achievement-tier">{item.tier} · {item.category}</p>
                  {#if achievementHasProgress(item) && !save.achievements.includes(item.id)}
                    <div class="sr-progress" aria-label={`${item.name} progress`}>
                      <span style={`width: ${Math.round((Math.min(item.target, achievementProgress(save, item)) / item.target) * 100)}%`}></span>
                    </div>
                    <p class="sr-muted text-xs">{Math.floor(Math.min(item.target, achievementProgress(save, item)))} / {item.target}</p>
                  {:else}
                    <p class="sr-muted text-xs">{save.achievements.includes(item.id) ? 'Unlocked' : item.target > 1 ? 'In one run' : 'Locked'}</p>
                  {/if}
                </div>
              </li>
            {/each}
          </ul>
        </section>
      </div>
    </main>
  {/if}

  {#if (screen === 'playing' || screen === 'paused') && !photoHudHidden}
    <div class="sr-hud" data-testid="hud">
      <div class="sr-hud-left">
        {#if hud.mode === 'race'}
          <div class="sr-hud-main">
            <p class="sr-hud-place" data-testid="hud-place"><strong>{hud.racePlace}</strong>/{hud.raceField}</p>
            <div>
              <p class="sr-hud-num"><span data-testid="hud-remain">{hud.raceRemaining.toFixed(0)} m left</span></p>
              <p class="sr-hud-sub"><Icon name="timer" size={14} /> {hud.elapsed.toFixed(1)} s · <span data-testid="hud-distance">{hud.distance.toFixed(0)} m</span></p>
            </div>
          </div>
          {#if !hud.raceCountdown && (hud.gapAhead != null || hud.gapBehind != null)}
            <p class="sr-hud-gap" data-testid="hud-gap">
              {#if hud.gapAhead != null}{hud.raceRacers[hud.racePlace - 2]?.name} <strong>{hud.gapAhead.toFixed(1)} s ahead</strong>
              {:else}{hud.raceRacers[hud.racePlace]?.name} <strong>{hud.gapBehind?.toFixed(1)} s behind</strong>{/if}
            </p>
          {/if}
        {:else}
          <div class="sr-hud-main">
            <Icon name="distance" size={22} />
            <p class="sr-hud-distance" data-testid="hud-distance">{hud.distance.toFixed(0)} <span>m</span></p>
            {#if hud.mode !== 'adventure' && hud.mode !== 'practice'}<p class="sr-hud-num"><Icon name="timer" size={16} /> {hud.elapsed.toFixed(1)} s</p>{/if}
          </div>
          {#if !hud.special}<p class="sr-hud-objective">{hud.objective}</p>{/if}
        {/if}
        <p class="sr-hud-sub" data-testid="hud-surface">{hud.surface}<span class="sr-hud-weather"> · {hud.weather}</span>{hud.weatherEffect ? ` · ${hud.weatherEffect}` : ''}{#if hud.drafting}<strong class="sr-draft" data-testid="hud-draft"> · Slipstream</strong>{/if}</p>
        {#if hud.wear != null}<p class="sr-hud-cargo" data-testid="hud-wear">Condition {Math.round((1 - hud.wear) * 100)}%</p>{/if}
        {#if !hud.special && (hud.cargoTracked || hud.cargo < 100)}<p class="sr-hud-cargo" data-testid="hud-cargo">Cargo {Math.round(hud.cargo)}</p>{/if}
        {#if hud.ghostVisible}
          <p class="sr-hud-sub" data-testid="hud-ghost"><Icon name="ghost" size={14} /> Your best run{#if hud.ghostDelta} · {hud.ghostDelta}{/if}</p>
        {/if}
      </div>
      {#if hud.mode === 'race'}
        <div class="sr-race-strip" data-testid="race-strip">
          {#each hud.raceRacers as racer, index (racer.id)}
            <p class={['sr-race-chip', racer.isPlayer ? 'is-player' : '']} style={`--rival:${racerColor(racer.id)}`}>
              <span>{index + 1}</span>
              <strong>{racer.name}</strong>
              <span class={racer.rushing ? 'is-rush' : ''}>{racer.finished ? 'FIN' : racer.reviving ? 'Reviving' : racer.rushing ? 'RUSH' : `${racer.remaining.toFixed(0)} m`}</span>
            </p>
          {/each}
        </div>
      {/if}
      <div class="sr-hud-centre">
        {#if hud.finishDistance > 0}
          <div class="sr-rail" aria-hidden="true">
            {#each hud.mode === 'race' ? hud.raceRacers : [{ id: 'player', mark: '', progress: hud.distance, isPlayer: true }] as racer (racer.id)}
              <span
                class={['sr-rail-mark', racer.isPlayer ? 'is-player' : '']}
                style={`left:${Math.max(0, Math.min(100, (racer.progress / hud.finishDistance) * 100))}%;--rival:${racerColor(racer.id)}`}
              ></span>
            {/each}
            <span class="sr-rail-flag"><Icon name="flag" size={16} /></span>
          </div>
        {/if}
        {#if hud.special && screen === 'playing' && !hud.raceCountdown}
          <SpecialPanel hud={hud.special} />
        {/if}
        {#if hud.goal && screen === 'playing' && !hud.raceCountdown && hud.raceRevival <= 0}
          <GoalCard goal={hud.goal} />
        {/if}
        {#if hud.hint && screen === 'playing' && hud.mode !== 'race' && !academyActive && !showRotateHint}
          <div class="sr-tutorial">
            <p data-testid="tutorial-hint">{hud.hint}</p>
            {#if !save.settings.tutorialSeen}
              <button class="pointer-events-auto sr-btn" data-testid="tutorial-skip" onclick={() => void skipTutorial()}>Skip lesson</button>
            {/if}
          </div>
        {/if}
        {#if hud.mode === 'race' && hud.hint && screen === 'playing' && !hud.raceCountdown && hud.raceRevival <= 0}
          <p class="sr-tutorial" data-testid="race-hint">{hud.hint}</p>
        {/if}
        <p class="sr-only" role="status" data-testid="hud-event">{hud.eventWarning}</p>
        {#if screen === 'playing' && !hud.raceCountdown}
          {#each callouts as item (item.label)}
            <p class="sr-callout" data-testid={item.testid}>{item.label}</p>
          {/each}
        {/if}
      </div>
      <div class="sr-hud-right">
        <div class={['sr-hud-fuel', fuelLow ? 'is-low' : '']}>
          <p><Icon name="fuel" size={18} /> <span>{fuelLow ? 'Low fuel' : 'Fuel'}</span> <span class="sr-hud-num" data-testid="hud-fuel">{hud.fuel.toFixed(0)} / {hud.fuelCapacity.toFixed(0)}</span></p>
          <Meter value={hud.fuel} max={hud.fuelCapacity} low={fuelLow} label="Fuel" />
          {#if hud.mode !== 'race' && hud.mode !== 'practice'}<p class="sr-hud-coins"><Icon name="coin" size={16} /> <span class="sr-hud-num">{hud.coins}</span></p>{/if}
        </div>
        <button class="sr-pause" data-testid="pause-button" onclick={pauseGame} aria-label="Pause"><Icon name="pause" /></button>
      </div>
    </div>
    {#if hud.raceCountdown && screen === 'playing'}
      <div class={['sr-countdown', hud.raceCountdown === 'GO' ? 'is-go' : '']}>
        <div class="sr-lights" aria-hidden="true">
          {#each [3, 2, 1] as step}<span class={hud.raceCountdown === 'GO' || Number(hud.raceCountdown) <= step ? 'is-on' : ''}></span>{/each}
        </div>
        {#key hud.raceCountdown}<p data-testid="race-countdown">{hud.raceCountdown}</p>{/key}
      </div>
    {/if}
    {#if hud.raceRevival > 0 && screen === 'playing'}
      <p class="sr-revival" data-testid="race-revival">Revival {hud.raceRevival.toFixed(1)} s</p>
    {/if}
    {#if academyActive && screen === 'playing'}
      <div class={['sr-academy', academyDone ? 'is-done' : '']} data-testid="academy-panel">
        <p class="sr-kicker">Academy · {ACADEMY_LESSONS[academyLesson]?.title}</p>
        <p class="mt-1 text-sm" role="status" data-testid="academy-status">{#if academyDone}<Icon name="check" size={16} /> {academyLesson < ACADEMY_LESSONS.length - 1 ? 'Well done. Next lesson coming up.' : 'Academy complete. Keep practising or go and race.'}{:else}{ACADEMY_LESSONS[academyLesson]?.[touchPlay ? 'touch' : 'hint']}{/if}</p>
        <div class="mt-2 flex flex-wrap gap-2">
          {#if academyLesson < ACADEMY_LESSONS.length - 1}
            <button class="pointer-events-auto sr-btn" data-testid="academy-next" onclick={nextLesson}>Next lesson</button>
          {/if}
          {#if academyDone && academyLesson === ACADEMY_LESSONS.length - 1}
            <button class="pointer-events-auto sr-btn sr-btn-primary" data-testid="academy-finish" onclick={() => leaveGameplay('play')}>Finish academy</button>
          {:else}
            <button class="pointer-events-auto sr-btn" data-testid="academy-skip" onclick={() => (academyActive = false)}>Skip academy</button>
          {/if}
        </div>
      </div>
    {/if}
  {/if}

  {#if screen === 'playing' && !photoHudHidden}
    <div class={['sr-controls', hud.steered && touchPlay ? 'is-steered' : '']}>
      {#if hud.steered && touchPlay}
        <div
          class="sr-steer"
          role="group"
          aria-label="Steering"
          style={`--touch:${save.settings.touchScale}`}
          data-testid="steer-pad"
          onpointerdown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); steerFrom(e); }}
          onpointermove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) steerFrom(e); }}
          onpointerup={() => setSteer(0)}
          onpointercancel={() => setSteer(0)}
          onlostpointercapture={() => setSteer(0)}
        >
          <button class={['sr-pedal', steerHeld < 0 ? 'is-held-steer' : '']} data-testid="steer-left" aria-label="Steer left"><svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path fill="currentColor" d="M15.5 4 5.5 12l10 8z" /></svg></button>
          <button class={['sr-pedal', steerHeld > 0 ? 'is-held-steer' : '']} data-testid="steer-right" aria-label="Steer right"><svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path fill="currentColor" d="m8.5 4 10 8-10 8z" /></svg></button>
        </div>
      {/if}
      <button
        class={['sr-pedal', brakeHeld ? 'is-held-brake' : '']}
        style={`--touch:${save.settings.touchScale}`}
        data-testid="brake-pedal"
        aria-label="Brake or reverse"
        onpointerdown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setPedal('brake', true); }}
        onpointerup={() => setPedal('brake', false)}
        onpointercancel={() => setPedal('brake', false)}
        onlostpointercapture={() => setPedal('brake', false)}
      ><Icon name="brake" size={26} /> Brake</button>
      <div class="sr-dash">
        {#if hud.power}
          <div class="sr-item-slot">
            {#each hud.power.active as item (item.kind)}
              <span class="sr-item-live" style={`--item:${itemColor(item.kind)};--left:${Math.round(item.share * 100)}%`} title={POWER_UPS[item.kind].name}><Icon name={item.kind} size={20} /></span>
            {/each}
            <button
              class={['sr-item', hud.power.held ? 'is-ready' : '']}
              style={hud.power.held ? `--item:${itemColor(hud.power.held)}` : ''}
              data-testid="item-button"
              aria-label={hud.power.held ? `Use ${POWER_UPS[hud.power.held].name}` : 'Item slot, empty'}
              disabled={!hud.power.held}
              onpointerdown={(e) => { e.preventDefault(); game?.setTouchItem(true); }}
            >
              {#if hud.power.held}<Icon name={hud.power.held} size={26} /><span>{POWER_UPS[hud.power.held].name}</span><small>{touchPlay ? 'Tap' : 'F'}</small>{:else}<span>Empty slot</span>{/if}
            </button>
          </div>
        {/if}
        {#if hud.abilityEnabled}
          <div class="sr-boost-slot" data-testid="hud-ability">
            <button
              class={['sr-boost', hud.abilityReady ? 'is-ready' : '', hud.abilityActive ? 'is-active' : '', abilityHeld ? 'is-held' : '']}
              style={`--fill:${hud.abilityActive ? (hud.abilityRemaining / 2.4) * 100 : hud.abilityEnergy}%`}
              data-testid="ability-button"
              aria-label={`Activate ${hud.abilityName}`}
              disabled={!hud.abilityReady && !hud.abilityActive}
              onpointerdown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setAbilityHold(true); }}
              onpointerup={() => setAbilityHold(false)}
              onpointercancel={() => setAbilityHold(false)}
              onlostpointercapture={() => setAbilityHold(false)}
            ><span>{hud.abilityName}</span><small>{hud.abilityActive ? `${hud.abilityRemaining.toFixed(1)} s` : hud.abilityReady ? (touchPlay ? 'Tap' : 'Press Q') : `${hud.abilityEnergy.toFixed(0)}%`}</small></button>
          </div>
        {/if}
        <div class="sr-dial">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle class="sr-dial-track" cx="60" cy="60" r="50" pathLength="100" stroke-dasharray={`${SPEED_ARC} 100`} />
            <circle class="sr-dial-value" cx="60" cy="60" r="50" pathLength="100" stroke-dasharray={`${speedArc} 100`} />
          </svg>
          <p class="sr-hud-speed">{hud.speedKph.toFixed(0)}<span>km/h</span></p>
          {#if hud.flow >= 8 && hud.mode !== 'race'}<p class="sr-flow" data-testid="hud-flow">Flow {hud.flow.toFixed(0)}</p>{/if}
        </div>
        {#if hud.rushEnabled}
          <div class="sr-boost-slot" data-testid="hud-rush">
            <button
              class={['sr-boost is-rush', hud.rushReady ? 'is-ready' : '', hud.rushActive ? 'is-active' : '', rushHeld ? 'is-held' : '']}
              style={`--fill:${hud.rushActive ? (hud.rushRemaining / 5) * 100 : hud.rush}%`}
              data-testid="rush-button"
              aria-label="Activate Rush"
              disabled={!hud.rushReady && !hud.rushActive}
              onpointerdown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setRushHold(true); }}
              onpointerup={() => setRushHold(false)}
              onpointercancel={() => setRushHold(false)}
              onlostpointercapture={() => setRushHold(false)}
            ><span>Rush</span><small>{hud.rushActive ? `${hud.rushRemaining.toFixed(1)} s` : hud.rushReady ? (touchPlay ? 'Tap' : 'Press E') : `${hud.rush.toFixed(0)}%`}</small></button>
          </div>
        {/if}
      </div>
      <button
        class={['sr-pedal', throttleHeld ? 'is-held-gas' : '']}
        style={`--touch:${save.settings.touchScale}`}
        data-testid="gas-pedal"
        aria-label="Accelerate"
        onpointerdown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setPedal('gas', true); }}
        onpointerup={() => setPedal('gas', false)}
        onpointercancel={() => setPedal('gas', false)}
        onlostpointercapture={() => setPedal('gas', false)}
      ><Icon name="gas" size={26} /> Gas</button>
    </div>
    {#if !touchPlay && hud.distance < 4 && hud.elapsed < 12}
      <p class="sr-keys" data-testid="key-hint">{#if hud.steered}{save.settings.controlLayout === 'arrows' ? 'Up gas · Down brake · Left and right steer' : 'W gas · S brake · A and D steer'}{:else}{CONTROL_LAYOUTS[save.settings.controlLayout].label} to drive{/if}{#if hud.abilityEnabled}{' · '}Q ability{/if}{#if hud.rushEnabled}{' · '}E Rush{/if}{#if hud.power}{' · '}F item{/if} · Esc pause</p>
    {/if}
    {#if hud.rushActive}<div class="sr-rush-frame" aria-hidden="true"></div>{/if}
  {/if}

  {#if hud.targetMet && !targetSeen && screen === 'playing'}
    <div class="sr-target" role="status" data-testid="target-met">
      <p><Icon name="check" size={20} /> <strong>{hud.targetMet}</strong></p>
      <div>
        <button class="sr-btn sr-btn-primary" data-testid="target-finish" onclick={() => game?.endAdventureForResults()}>Finish</button>
        <button class="sr-btn" data-testid="target-continue" onclick={() => (targetSeen = true)}>Keep driving</button>
      </div>
    </div>
  {/if}

  {#if hud.fork && screen === 'playing' && !photoHudHidden}
    <div class={['sr-fork', hud.steered ? 'is-steered' : '']} role="group" aria-label="Choose how to drive the next stretch" data-testid="fork-banner">
      <p><strong>The road splits in {hud.fork.metres} m</strong> <span>{hud.steered ? 'Keep to one side to take that road, or stay in the middle' : `${FORK_LENGTH} m each. No choice keeps the trail`}</span></p>
      <div>
        {#each ROUTE_PREVIEWS as route, index}
          <button class={`is-${route.id}`} data-testid={`fork-${route.id}`} onpointerdown={(e) => { e.preventDefault(); game?.chooseFork(route.id); }} onclick={() => game?.chooseFork(route.id)}>
            <span>{#if !touchPlay}<kbd>{index + 1}</kbd>{/if}<strong>{hud.steered && route.id === 'risky' ? '◀ ' : ''}{route.title}{hud.steered && route.id === 'explore' ? ' ▶' : ''}</strong></span><small>{route.risk} risk · {route.reward}</small>
            {#if hud.fork.hidden.includes(route.id)}<em>Something hidden</em>{/if}
          </button>
        {/each}
      </div>
    </div>
  {/if}

  {#if hud.junctionOpen && (screen === 'playing' || screen === 'paused')}
    <div class="sr-junction" data-testid="junction-overlay">
      <div class="sr-junction-card">
        <p class="sr-kicker">Junction</p>
        <h2 class="sr-heading">Choose the next line</h2>
        <p class="sr-muted">Preview the risk and the purse, then commit. Competitive races keep one shared line.</p>
        <div class="sr-junction-routes">
          {#each ROUTE_PREVIEWS as route}
            <article class="sr-contract">
              <p class="sr-kicker">{route.risk} risk · {route.reward}</p>
              <h3>{route.title}</h3>
              <p class="text-sm">{route.blurb}</p>
              <UiButton variant={route.id === 'risky' ? 'primary' : 'default'} block testid={`junction-${route.id}`} onclick={() => chooseJunction(route.id)}>{route.title}</UiButton>
            </article>
          {/each}
        </div>
      </div>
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
    <Dialog title="Paused" testid="pause-menu" kicker={`${hud.objective || MODES[hud.mode].name} · ${hud.distance.toFixed(0)} m`}>
      <div class="mt-4 flex flex-col gap-3">
        <UiButton variant="primary" block testid="resume-button" onclick={resumeGame}>Resume</UiButton>
        {#if !confirmRestart}
          <UiButton block testid="restart-button" onclick={() => (confirmRestart = true)}>Restart</UiButton>
        {:else}
          <p class="text-sm">{runContext.special?.kind === 'elimination' ? 'Race on a new ridge? Leaving this one counts as going out.' : runContext.special?.kind === 'treasure' ? 'Restart this trip? Finds since the start go back into the ground.' : hud.mode === 'race' ? 'Restart this race? Current standings and time will be lost.' : 'Restart this run? Current distance and time will be lost.'}</p>
          <UiButton variant="danger" block testid="restart-confirm" onclick={() => void restartRun()}>Confirm restart</UiButton>
          <UiButton block onclick={() => (confirmRestart = false)}>Cancel</UiButton>
        {/if}
        <UiButton block testid="photo-open" onclick={openPhoto}><Icon name="camera" /> Photo mode</UiButton>
        <UiButton block onclick={() => { game?.suspend(); openSettings('paused'); }}>Settings</UiButton>
        {#if runContext.festival || runContext.expedition || runContext.contractId || runContext.masteryId || runContext.lab || runContext.special}
          <UiButton block testid="pause-activity" onclick={() => { if (game && hud.mode === 'adventure' && !runContext.special && game.endAdventureForResults()) return; if (game) void persist(game.currentSave()); leaveGameplay(runContext.festival ? 'festival' : runContext.expedition ? 'expedition' : runContext.contractId ? 'contracts' : runContext.masteryId ? 'mastery' : runContext.special ? 'special' : 'lab'); }}>{runContext.festival ? 'Back to Festival' : runContext.expedition ? 'Back to Expedition' : runContext.contractId ? 'Back to Contracts' : runContext.masteryId ? 'Back to Mastery' : runContext.special ? `Back to ${SPECIAL_COPY[runContext.special.kind].name}` : 'Back to Lab'}</UiButton>
        {:else if hud.mode === 'race' && !cupRace}
          <UiButton block onclick={() => { if (game) void persist(game.currentSave()); leaveGameplay('play'); }}>Race settings</UiButton>
        {:else if save.selectedChallenge}
          <UiButton block onclick={() => { if (game) void persist(game.currentSave()); leaveGameplay('career'); }}>Career</UiButton>
        {/if}
        {#if !confirmLeave}
          <UiButton block testid="return-menu" onclick={() => (confirmLeave = true)}>Return to Main Menu</UiButton>
        {:else}
          <p class="text-sm">{runContext.special?.kind === 'elimination' ? 'Return to the main menu? Leaving now counts as going out.' : runContext.special && hud.mode !== 'race' ? 'Return to the main menu? This run settles with what you have so far.' : hud.mode === 'race' ? 'Return to the main menu? This unfinished race will end without a finish award.' : 'Return to the main menu? This unfinished run will settle with the distance already driven.'}</p>
          <UiButton variant="danger" block testid="return-menu-confirm" onclick={() => { if (game) void persist(game.currentSave()); leaveGameplay('menu'); }}>Confirm return</UiButton>
          <UiButton block testid="return-menu-cancel" onclick={() => (confirmLeave = false)}>Cancel</UiButton>
        {/if}
      </div>
    </Dialog>
  {/if}

  {#if screen === 'results' && result?.special}
    {#snippet unlocks()}{@render achievementList(result?.newAchievements ?? [])}{/snippet}
    <SpecialResults
      run={result}
      special={result.special}
      currency={save.currency}
      {unlocks}
      onagain={() => void specialAgain()}
      onrematch={(seed) => void startSpecial('elimination', result!.special!.id, seed)}
      onboard={() => leaveGameplay('special')}
      ongarage={() => { game?.suspend(); openGarage(); }}
      onmenu={() => leaveGameplay('menu')}
    />
  {:else if screen === 'results' && result}
    <div class={['sr-dialog-scrim', replaying ? 'is-replay' : '']} data-testid="results-screen">
      {#if replaying}<button class="sr-btn sr-replay-stop" data-testid="replay-stop" onclick={toggleReplay}><Icon name="back" size={18} /> Back to results</button>{/if}
      <div inert={replaying} class={['sr-results', result.reason === 'finish' ? 'is-finish' : '', won ? 'is-win' : '']}>
        <header class="sr-results-head">
          <div>
            {#if result.mode === 'race'}
              <p class="sr-kicker">{cupOver ? `Last race: ${result.reason === 'finish' ? `place ${result.racePlace}` : 'not finished'} · ` : 'Bot Race · '}{result.raceDifficulty} · {result.raceDistance?.toFixed(0)} m</p>
              <h2 class="sr-heading" data-testid="results-heading">{cupOver ? (save.championship.trophyAwarded ? 'Summit Cup won' : 'Cup complete') : won ? 'Victory' : result.reason === 'finish' ? `Place ${result.racePlace}` : 'Race over'}</h2>
            {:else}
              <p class="sr-kicker">{MODES[result.mode].name} · {BIOMES[result.biome].name}</p>
              <h2 class="sr-heading" data-testid="results-heading">{result.activity && !result.activity.cleared && result.activity.kind !== 'lab' ? 'Not this time' : result.reason === 'finish' ? (result.mode === 'adventure' ? 'Ridge complete' : 'Course complete') : result.practice ? 'Practice over' : result.newBest ? 'New best' : 'Run over'}</h2>
              <p class="sr-muted">
                {runReason(result)}{result.practice ? ' Practice awards no coins.' : ''}
              </p>
            {/if}
          </div>
          <div class="sr-results-purse">
            <p>Earned <strong class="sr-num" data-testid="results-award">{result.totalAward + (result.activity?.coins ?? 0) + (result.cupBonus ?? 0)}</strong></p>
            <p>Total <span class="sr-num" data-testid="results-currency">{save.currency}</span></p>
          </div>
        </header>

        {#if result.activity}
          <p class={['sr-results-activity', result.activity.cleared ? 'is-cleared' : '']} data-testid="results-activity">
            <Icon name={result.activity.kind} size={22} />
            <strong>
              {#if result.activity.kind === 'festival'}
                {result.activity.finishedAll ? 'Every Festival activity cleared' : result.activity.cleared ? `${result.festivalMedal ? `${medalLabel(result.festivalMedal.medal)}: ` : ''}Festival activity cleared` : runContext.festival?.goals ? `${result.goals?.cleared ?? 0} of ${runContext.festival.goals} goals` : 'Not cleared yet'}
              {:else if result.activity.kind === 'contract'}
                {result.activity.cleared ? 'Contract complete' : 'Contract not finished yet'}
              {:else if result.activity.kind === 'mastery'}
                {result.activity.cleared ? 'Mastery trial complete' : 'Mastery trial not finished yet'}
              {:else if result.activity.kind === 'lab'}
                {result.activity.cleared ? 'Lab course finished' : 'Lab course not finished'}
              {:else}
                {result.activity.finishedAll ? 'You reached the summit' : result.activity.cleared ? 'Stage cleared' : 'Stage not finished yet'}
              {/if}
            </strong>
            <span>{result.activity.cleared ? (result.activity.coins ? `+${result.activity.coins} coins` : result.activity.kind === 'lab' ? 'Lab records stay in the Lab. Course coins stay on the ridge.' : result.activity.kind === 'mastery' ? (result.activity.finishedAll ? 'Livery and trophy unlocked.' : 'Already cleared') : 'Already paid') : `${result.activity.detail ?? 'The target was missed.'} Trying again is free.`}</span>
          </p>
        {/if}
        {#if result.challengeId}
          <p class={['sr-results-activity', result.challengeComplete ? 'is-cleared' : '']}><Icon name="career" size={22} /><strong>{result.challengeComplete ? 'Challenge complete' : 'Challenge not yet complete'}</strong><span>{result.objectiveProgress}</span></p>
        {/if}

        {#if result.theme || result.secretsFound?.length || result.rivalries?.some((item) => item.levelUp || item.plan)}
          <ul class="sr-results-news" data-testid="results-news">
            {#if result.theme}<li><Icon name="flag" size={18} /><span><strong>{result.theme.name}</strong> {result.theme.newBest ? `Your longest drive on one of these, ${result.theme.best} m` : result.theme.best <= Math.round(result.distance) ? 'Your first ridge of this kind' : `Your longest on one of these is ${result.theme.best} m`}</span></li>{/if}
            {#each WORLD_SECRETS.filter((item) => result?.secretsFound?.includes(item.id)) as place (place.id)}<li><Icon name="maps" size={18} /><span><strong>{place.name}</strong> {place.story} +{SECRET_COINS} coins</span></li>{/each}
            {#each result.rivalries ?? [] as change (change.id)}
              {#if change.levelUp}<li><Icon name="boss" size={18} /><span><strong>{change.name} is now {'AEIOU'.includes(change.levelUp[0]!) ? 'an' : 'a'} {change.levelUp}</strong> {RIVAL_LEVELS.find((item) => item.name === change.levelUp)?.blurb}</span></li>{/if}
              {#if change.plan}<li><Icon name="opponent" size={18} /><span><strong>{change.name} changes the plan: {RIVAL_PLANS[change.plan].name}</strong> {RIVAL_PLANS[change.plan].counter}</span></li>{/if}
            {/each}
          </ul>
        {/if}
        {#if cupOver}
          <section class={['sr-ceremony', save.championship.trophyAwarded ? 'is-won' : '']} data-testid="cup-ceremony">
            <span class="sr-cup-lift"><Icon name="trophy" size={74} /></span>
            <div>
              <p class="sr-kicker">Summit Cup · final standings</p>
              <h3>{save.championship.trophyAwarded ? 'You lift the Summit Cup' : `${cupFinal[0]?.name} lifts the Summit Cup`}</h3>
              <ol>
                {#each cupFinal.slice(0, 4) as row}<li class={row.id === 'player' ? 'is-player' : ''}><span>{row.rank}{row.shared ? '=' : ''}</span> {row.name} <strong class="sr-num">{row.points}</strong></li>{/each}
              </ol>
              {#if save.championship.trophyAwarded}
                <p>{cupFinal.find((row) => row.id !== 'player')?.name}: “{cupReaction(cupFinal.find((row) => row.id !== 'player')?.id ?? '')}”</p>
                <p class="sr-muted text-sm">The cup now stands in your workshop.{result.cupBonus ? ` It also paid ${result.cupBonus} coins.` : ''}</p>
              {:else}
                <p class="sr-muted text-sm">{(cupFinal[0]?.points ?? 0) - (cupFinal.find((row) => row.id === 'player')?.points ?? 0)} points short. The next series starts whenever you do.</p>
              {/if}
            </div>
          </section>
        {/if}
        <div class="sr-results-main">
          {#if result.mode === 'race'}
            <ol class="sr-podium" data-testid="race-podium">
              {#each result.raceStandings ?? [] as row}
                <li class={['sr-podium-row', row.isPlayer ? 'is-player' : '', row.place === 1 ? 'is-first' : '']}>
                  <span class="sr-podium-place">{row.place}</span>
                  <RivalPortrait name={row.name} color={row.isPlayer ? HELMETS[save.driver.helmet].color : (rivalFor(row.id)?.color ?? '#3d5248')} suit={row.isPlayer ? OUTFITS[save.driver.outfit].color : undefined} personality={row.isPlayer ? 'driver' : (rivalFor(row.id)?.personality ?? 'consistent')} caption={false} />
                  <span class="sr-podium-name">{row.name}</span>
                  <span class="sr-podium-meta">{formatRaceStanding(row, result.raceDistance ?? 0)}{#if row.revivals}{' · '}{row.revivals} revival{row.revivals === 1 ? '' : 's'}{/if}</span>
                </li>
              {/each}
            </ol>
            {#if result.rivalNote}
              <blockquote class="sr-rival-quote" style={`--rival:${rivalFor(closest?.id ?? '')?.color ?? '#e8b423'}`} data-testid="results-rival">
                <p>{result.rivalNote.slice(result.rivalNote.indexOf(':') + 1).trim()}</p>
                <cite>{closest?.name}{#if closestStory}{' · '}You {closestStory.wins}, {closest?.name} {closestStory.losses}{/if}</cite>
              </blockquote>
            {/if}
          {:else}
            <div class="sr-results-hero">
              <p class="sr-kicker">Distance</p>
              <p class="sr-results-distance">{result.distance.toFixed(0)} <span>m</span></p>
              {#if result.newBest}
                <p class="sr-results-flag">New best</p>
              {/if}
              {#if result.mode === 'adventure' || result.mode === 'practice'}
                <p class="sr-muted text-sm" data-testid="results-best">{#if result.mode === 'practice'}Longest drive {result.bestDistance.toFixed(0)} m{:else}Best in {BIOMES[result.biome].name} with the {VEHICLES[save.selectedVehicle].name} {result.bestDistance.toFixed(0)} m{#if result.longestElsewhere}{' · '}longest drive anywhere {result.longestElsewhere.toFixed(0)} m{/if}{/if}</p>
              {:else}
                <p class="sr-muted flex items-center gap-2 text-sm"><Icon name="medal" size={16} /> {result.elapsed.toFixed(1)} s · {medalLabel(result.medal)} · Best {result.bestTime != null ? `${result.bestTime.toFixed(1)} s` : '—'}</p>
              {/if}
              {#if result.reason === 'finish' && result.medalLimits}
                <ul class="sr-medal-gaps" data-testid="results-medal-gaps">
                  {#each [['Gold', result.medalLimits.gold], ['Silver', result.medalLimits.silver], ['Bronze', result.medalLimits.bronze]] as const as [name, limit]}
                    <li class={[`is-${name.toLowerCase()}`, result.elapsed <= limit && !(name === 'Gold' && result.goldNeedsSoft) ? 'is-won' : '']}><span>{name} {limit.toFixed(1)} s</span><strong class="sr-num">{result.elapsed <= limit ? (name === 'Gold' && result.goldNeedsSoft ? 'Hard landing' : 'Beaten') : `${(result.elapsed - limit).toFixed(1)} s off`}</strong></li>
                  {/each}
                </ul>
              {/if}
              {#if result.goldNeedsSoft}<p class="sr-muted text-sm" data-testid="results-gold-soft">Fast enough for gold, but {result.goldNeedsSoft === 1 ? 'one landing was' : `${result.goldNeedsSoft} landings were`} too hard. Meet the road along its slope.</p>{/if}
              {#if result.splits?.length}
                <div class="sr-splits" data-testid="results-splits">
                  <p class="sr-kicker">{result.splits.some((item) => item.delta != null) ? 'Against your best run' : 'Your pace by quarter'}</p>
                  {#each result.splits as split}
                    <p class={split.delta == null ? '' : split.delta <= 0 ? 'is-ahead' : 'is-behind'}>
                      <span>{split.share === 1 ? 'Gate' : `${split.share * 100}%`}</span>
                      <i aria-hidden="true"><b style={`--way:${Math.max(-1, Math.min(1, (split.delta ?? 0) / splitScale(result.splits))) * 50}%`}></b></i>
                      <strong class="sr-num">{split.delta == null ? `${split.time.toFixed(1)} s` : formatSectorDelta(split.delta)}</strong>
                    </p>
                  {/each}
                </div>
              {/if}
            </div>
          {/if}
          {#if result.replay}
            <div class="sr-replay-row">
              <UiButton testid="results-replay" onclick={toggleReplay}><Icon name="camera" size={18} /> Watch {result.replay.label}</UiButton>
              {#if result.postcard}<span class="sr-muted">Saved as a postcard</span>{/if}
            </div>
          {/if}
          {#if result.coach}<CoachPanel report={result.coach} />{/if}
        </div>

        <div class="sr-results-side">
          <dl class="sr-results-facts">
            {#if result.mode === 'race'}
              <div><dt>Your time</dt><dd>{formatRaceTime(result.elapsed, result.reason === 'finish')}</dd></div>
              <div><dt>Best time</dt><dd>{result.raceBestTime != null ? `${result.raceBestTime.toFixed(2)} s` : '—'}{#if result.raceNewBest}<small>New best</small>{/if}</dd></div>
            {:else}
              <div title={CLEAN_LANDING_HELP}><dt>Clean landings</dt><dd>{result.cleanLandings}</dd></div>
              <div><dt>Flips</dt><dd>{result.flips}</dd></div>
              {#if result.cargoTracked || (result.cargo != null && result.cargo < 100)}<div><dt>Cargo</dt><dd>{Math.round(result.cargo ?? 100)}</dd></div>{/if}
            {/if}
            {#if result.goals}<div><dt>Goals</dt><dd data-testid="results-goals">{result.goals.cleared}/{result.goals.attempted}</dd></div>{/if}
            <div><dt>Rushes</dt><dd>{result.rushes ?? 0}</dd></div>
          </dl>
          {#if result.moments?.length}<MomentCard moments={result.moments} />{/if}
          {#if result.mode !== 'race' && !result.practice && result.activity?.kind !== 'lab'}
            <details class="sr-results-breakdown">
              <summary>Where the {result.totalAward} coins came from</summary>
              <p class="sr-results-line"><span>{result.coinsCollected} coins collected, {COIN_VALUE} each</span><span class="sr-num">{result.coinsCollected * COIN_VALUE}</span></p>
              <p class="sr-results-line"><span>Distance</span><span class="sr-num">{result.distanceBonus}</span></p>
              {#each [['Trail goals', result.goalBonus], ['Medal', result.medalBonus], ['Airtime', result.airtimeBonus], ['Flips', result.flipBonus], ['Clean landings', result.landingBonus], ['Stunt chains', result.stuntBonus], ['Apex flow', result.flowBonus], ['Career reward', result.careerBonus], ['Daily reward', result.rotationBonus], ['Weekly reward', result.weeklyBonus]] as [label, coins]}
                {#if coins}<p class="sr-results-line"><span>{label}</span><span class="sr-num">{coins}</span></p>{/if}
              {/each}
              {#if result.repeatCut}<p class="sr-results-line" data-testid="results-repeat"><span>Repeat of a known course</span><span class="sr-num">-{result.repeatCut}</span></p>{/if}
            </details>
            {#if result.repeatCut}<p class="sr-muted text-sm">This vehicle has driven this course before, so the run paid {result.activity && !result.activity.cleared ? 'a quarter: a job that was not finished never pays more than one that was' : 'half'}. A better time, a better medal, or a new course pays in full.</p>{/if}
          {/if}
        </div>

        {#if result.newJoyRewards?.length}
          <ul class="sr-results-achievements" data-testid="results-joy-reward">
            {#each joyRewards(save).filter((item) => result?.newJoyRewards?.includes(item.id)) as reward}
              <li><Icon name="paint" size={26} /> <span><small>New look in the Garage</small>{reward.name}</span></li>
            {/each}
          </ul>
        {/if}
        {@render achievementList(result.newAchievements)}

        <div class="sr-results-actions">
          {#if upNext.length && !cupRace}<NextUp steps={upNext} hotkey onpick={(action) => void goNext(action)} />{/if}
          {#if cupRace}
            {#if save.championship.status === 'active'}
              <UiButton variant="primary" testid="championship-next" onclick={() => void startChampionshipRace()}>Next championship race</UiButton>
            {:else}
              <UiButton variant="primary" testid="championship-results" onclick={() => leaveGameplay('championship')}>Championship standings</UiButton>
            {/if}
            <UiButton onclick={() => leaveGameplay('championship')}>Championship</UiButton>
          {:else}
            {#if result.activity?.cleared}
              <UiButton testid={`results-${result.activity.kind}`} onclick={() => leaveGameplay(result!.activity!.kind === 'contract' ? 'contracts' : result!.activity!.kind === 'mastery' ? 'mastery' : result!.activity!.kind === 'lab' ? 'lab' : result!.activity!.kind)}>{stageLeft ? 'Next stage' : result.activity.kind === 'festival' ? 'Back to Festival' : result.activity.kind === 'contract' ? 'Contracts' : result.activity.kind === 'mastery' ? 'Mastery' : result.activity.kind === 'lab' ? 'Lab' : 'See the summit'}</UiButton>
            {/if}
            {#if result.mode === 'race'}
              <UiButton testid="results-retry" onclick={() => void startRematch()}>{result.activity && !result.activity.cleared ? 'Try again' : 'Rematch · same ridge'}</UiButton>
              {#if !result.activity}
                {#if !offered('race')}<UiButton testid="race-again" onclick={() => void startRace('fresh')}>New ridge</UiButton>{/if}
                <UiButton testid="race-change" onclick={() => leaveGameplay('play')}>Race settings</UiButton>
              {/if}
            {:else}
              <UiButton testid="results-retry" onclick={() => void driveAgain()}>{result.activity && !result.activity.cleared ? 'Try again' : 'Drive again'}</UiButton>
              {#if result.mode === 'adventure' && !result.activity && !result.challengeId && !offered('ridge')}
                <UiButton testid="results-new-ridge" onclick={() => void startFreshAdventure()}>New ridge</UiButton>
              {/if}
              {#if nextChallenge(save) && !result.activity && !offered('career')}
                <UiButton testid="results-next" onclick={() => void startCareer(nextChallenge(save)!.id)}>Next: {nextChallenge(save)?.name}</UiButton>
              {/if}
              <UiButton testid="results-garage" onclick={() => { game?.suspend(); openGarage(); }}>Garage</UiButton>
            {/if}
            {#if result.activity && !result.activity.cleared}
              <UiButton testid={`results-${result.activity.kind}`} onclick={() => leaveGameplay(result!.activity!.kind === 'contract' ? 'contracts' : result!.activity!.kind === 'mastery' ? 'mastery' : result!.activity!.kind === 'lab' ? 'lab' : result!.activity!.kind)}>{result.activity.kind === 'festival' ? 'Festival' : result.activity.kind === 'contract' ? 'Contracts' : result.activity.kind === 'mastery' ? 'Mastery' : result.activity.kind === 'lab' ? 'Lab' : 'Expedition'}</UiButton>
            {/if}
            {#if result.challengeId}<UiButton onclick={() => leaveGameplay('career')}>Career</UiButton>{/if}
          {/if}
          <UiButton testid="results-menu" onclick={() => leaveGameplay('menu')}>Main menu</UiButton>
        </div>
      </div>
    </div>
  {/if}

  {#if screen === 'garage'}
    <main class="sr-screen" data-testid="garage-screen">
      <div class="sr-shell">
        <ScreenHead title="Garage" icon="garage" backTestid="garage-back" onback={() => { if (result) { game?.unsuspend(); screen = 'results'; } else void returnToMenu(); }}>
          <p class="sr-coin-plate"><Icon name="coin" /> <strong class="sr-num" data-testid="garage-currency">{save.currency}</strong></p>
        </ScreenHead>
        <div class="sr-garage">
          <section class="sr-garage-bay">
            <div class="sr-stage is-tall">
              <canvas bind:this={garageCanvas} class="sr-preview" data-testid="garage-preview" aria-label={`${VEHICLES[previewVehicle].name}. Drag to turn it.`}></canvas>
              <div class="sr-stage-plate">
                <p class="sr-kicker">{VEHICLE_PERSONALITY[previewVehicle]}</p>
                <p class="sr-stage-name">{VEHICLES[previewVehicle].name}</p>
              </div>
            </div>
            <div class="sr-tabs is-small mt-3" data-testid="garage-class-filters">
              {#each [['all', 'All'], ['trail', 'Trail'], ['bike', 'Motorcycle'], ['modern', 'Modern']] as const as [id, label]}
                <button class={['sr-tab', garageClass === id ? 'is-selected' : '']} aria-pressed={garageClass === id} onclick={() => (garageClass = id)}>{label}</button>
              {/each}
            </div>
            <div class="sr-vehicle-strip mt-3">
              {#each Object.values(VEHICLES).filter((vehicle) => garageClass === 'all' || vehicle.vehicleClass === garageClass) as vehicle}
                <button class={['sr-vehicle-chip', previewVehicle === vehicle.id ? 'is-selected' : '']} aria-pressed={previewVehicle === vehicle.id} onclick={() => (previewVehicle = vehicle.id)}>
                  {@render vehiclePicture(vehicle.id)}
                  <strong>{vehicle.name}</strong>
                  {#if save.selectedVehicle === vehicle.id}<span class="sr-chip-note">Driving</span>{:else if !save.unlockedVehicles.includes(vehicle.id)}<span class="sr-lock"><Icon name="lock" size={14} /> {vehicle.unlockCost} coins</span>{/if}
                </button>
              {/each}
            </div>
          </section>
          <section class="sr-panel">
            <div class="sr-tabs">
              <button class={['sr-tab', garageTab === 'vehicles' ? 'is-selected' : '']} data-testid="garage-tab-vehicles" onclick={() => (garageTab = 'vehicles')}>Vehicle</button>
              <button class={['sr-tab', garageTab === 'upgrades' ? 'is-selected' : '']} data-testid="garage-tab-upgrades" onclick={() => (garageTab = 'upgrades')}>Upgrades</button>
              <button class={['sr-tab', garageTab === 'setup' ? 'is-selected' : '']} data-testid="garage-tab-setup" onclick={() => (garageTab = 'setup')}>Setup</button>
              <button class={['sr-tab', garageTab === 'collection' ? 'is-selected' : '']} data-testid="garage-tab-collection" onclick={() => (garageTab = 'collection')}>Driver</button>
            </div>
            {#if garageTab === 'vehicles'}
              <p>{VEHICLES[previewVehicle].blurb}</p>
              <div class="sr-bars">
                <p><span>Speed</span><StatPips value={vehicleBars(previewVehicle).speed} label="Speed" /></p>
                <p><span>Torque</span><StatPips value={vehicleBars(previewVehicle).torque} label="Torque" /></p>
                <p><span>Grip</span><StatPips value={vehicleBars(previewVehicle).grip} label="Grip" /></p>
              </div>
              <div data-testid="vehicle-compare">
                {#if previewVehicle !== save.selectedVehicle}
                  <h3 class="sr-subhead">Against your {VEHICLES[save.selectedVehicle].name}</h3>
                  <dl class="sr-facts">
                    <div><dt>Speed</dt><dd>{formatDelta(vehicleDelta(previewVehicle).speed)}</dd></div>
                    <div><dt>Torque</dt><dd>{formatDelta(vehicleDelta(previewVehicle).torque, 0)}</dd></div>
                    <div><dt>Grip</dt><dd>{formatDelta(vehicleDelta(previewVehicle).grip)}</dd></div>
                  </dl>
                {:else}
                  <p class="sr-muted text-sm">{vehicleStats(previewVehicle)}</p>
                {/if}
              </div>
              {#if save.unlockedVehicles.includes(previewVehicle)}
                <p class="sr-muted text-sm">{save.mastery[previewVehicle]?.runs ?? 0} runs · best {(save.mastery[previewVehicle]?.bestDistance ?? 0).toFixed(0)} m</p>
                <button class={['sr-btn sr-btn-block', save.selectedVehicle === previewVehicle ? '' : 'sr-btn-primary']} data-testid="garage-drive" disabled={save.selectedVehicle === previewVehicle} onclick={() => void chooseVehicle(previewVehicle)}>
                  {save.selectedVehicle === previewVehicle ? 'Selected' : 'Select'}
                </button>
              {:else}
                {#if save.currency < VEHICLES[previewVehicle].unlockCost}<p class="sr-muted text-sm">You need {VEHICLES[previewVehicle].unlockCost - save.currency} more coins.</p>{/if}
                <button class="sr-btn sr-btn-primary sr-btn-block" disabled={!canUnlockVehicle(save, previewVehicle)} onclick={() => (pendingUnlock = previewVehicle)}>
                  Unlock · {VEHICLES[previewVehicle].unlockCost}
                </button>
              {/if}
            {:else if garageTab === 'upgrades'}
              <p class="sr-muted text-sm">Upgrades apply to every vehicle you own.</p>
              {#each upgrades as item}
                <article class="sr-row" title={item.blurb}>
                  <div>
                    <h3 class="flex items-center gap-2 text-lg"><Icon name={iconFor(UPGRADE_ICONS, item.id, 'engine')} /> {item.label}</h3>
                    <StatPips value={save.upgrades[item.id]} max={UPGRADE_MAX_LEVEL} label={`${item.label} level`} />
                    <p class="mt-1 text-sm">Level {save.upgrades[item.id]} / {UPGRADE_MAX_LEVEL}</p>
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
              <h3 class="sr-subhead">Tuning</h3>
              <div class="sr-stack">
              {#each Object.values(TUNING_PRESETS) as preset}
                <button
                  class={['sr-choice', save.tuningPreset === preset.id ? 'is-selected' : '']}
                  aria-pressed={save.tuningPreset === preset.id}
                  data-testid={`tuning-${preset.id}`}
                  onclick={() => void chooseTuning(preset.id)}
                >
                  <strong>{preset.name}</strong>
                  <span>{preset.blurb}</span>
                </button>
              {/each}
              </div>
              <h3 class="sr-subhead">Paint <span class="sr-muted" data-testid="paint-target">for the {VEHICLES[paintVehicle].name}. Each vehicle keeps its own.</span></h3>
              <div class="sr-tiles">
                {#each Object.values(PAINTS) as paint}
                  <button
                    class={['sr-tile', paintFor(save, paintVehicle) === paint.id ? 'is-selected' : '']}
                    aria-pressed={paintFor(save, paintVehicle) === paint.id}
                    data-testid={`paint-${paint.id}`}
                    disabled={!save.cosmetics.unlockedPaints.includes(paint.id) && !canBuyPaint(save, paint.id)}
                    onclick={() => void choosePaint(paint.id)}
                  >
                    <span class="sr-swatch" style={`background:${paintHex(paint.id, paintVehicle)}`}></span>
                    <strong>{paint.name}</strong>{#if !save.cosmetics.unlockedPaints.includes(paint.id)}<small>{paintSource(paint.id)}</small>{/if}
                  </button>
                {/each}
              </div>
              <h3 class="sr-subhead">Wheels</h3>
              <div class="sr-tiles">
                {#each Object.values(WHEEL_STYLES) as wheels}
                  <button
                    class={['sr-tile', save.cosmetics.wheels === wheels.id ? 'is-selected' : '']}
                    aria-pressed={save.cosmetics.wheels === wheels.id}
                    disabled={!save.cosmetics.unlockedWheels.includes(wheels.id) && !canBuyWheels(save, wheels.id)}
                    onclick={() => void chooseWheels(wheels.id)}
                  >
                    <span class="sr-wheel"><Icon name="wheels" size={30} /></span>
                    <strong>{wheels.name}</strong>{#if !save.cosmetics.unlockedWheels.includes(wheels.id)}<small>{wheels.cost} coins</small>{/if}
                  </button>
                {/each}
              </div>
            {:else}
              <section class="sr-collection" data-testid="garage-collection">
                <div class="sr-driver-card" data-testid="driver-portrait">
                  <RivalPortrait name="You" color={HELMETS[save.driver.helmet].color} suit={OUTFITS[save.driver.outfit].color} personality="driver" caption={false} />
                  <div><p class="sr-stage-name">Your driver</p><p class="sr-muted text-sm">{HELMETS[save.driver.helmet].name} helmet · {OUTFITS[save.driver.outfit].name} suit</p><p class="sr-muted text-sm">Looks only. These never change how you drive.</p></div>
                </div>
                <JoyRewards {save} />
                <h3 class="sr-subhead">Vehicle accessory</h3>
                <div class="sr-tiles">
                  {#each Object.values(ACCESSORIES) as item}
                    <button class={['sr-tile', save.cosmetics.accessory === item.id ? 'is-selected' : '']} aria-pressed={save.cosmetics.accessory === item.id} data-testid={`accessory-${item.id}`} disabled={!save.cosmetics.unlockedAccessories.includes(item.id) && !canBuyAccessory(save, item.id)} onclick={() => void chooseAccessory(item.id)}>
                      <strong>{item.name}</strong>{#if !save.cosmetics.unlockedAccessories.includes(item.id)}<small>{item.cost > 0 || item.id === 'none' ? `${item.cost} coins` : 'Complete a relic set'}</small>{/if}
                    </button>
                  {/each}
                </div>
                <h3 class="sr-subhead">Helmet</h3>
                <div class="sr-tiles">
                  {#each Object.values(HELMETS) as item}
                    <button class={['sr-tile', save.driver.helmet === item.id ? 'is-selected' : '']} aria-pressed={save.driver.helmet === item.id} data-testid={`helmet-${item.id}`} disabled={!save.driver.unlockedHelmets.includes(item.id) && !canBuyHelmet(save, item.id)} onclick={() => void chooseHelmet(item.id)}>
                      <span class="sr-swatch" style={`background:${item.color}`}></span><strong>{item.name}</strong>{#if !save.driver.unlockedHelmets.includes(item.id)}<small>{item.cost} coins</small>{/if}
                    </button>
                  {/each}
                </div>
                <h3 class="sr-subhead">Suit</h3>
                <div class="sr-tiles">
                  {#each Object.values(OUTFITS) as item}
                    <button class={['sr-tile', save.driver.outfit === item.id ? 'is-selected' : '']} aria-pressed={save.driver.outfit === item.id} data-testid={`outfit-${item.id}`} disabled={!save.driver.unlockedOutfits.includes(item.id) && !canBuyOutfit(save, item.id)} onclick={() => void chooseOutfit(item.id)}>
                      <span class="sr-swatch" style={`background:${item.color}`}></span><strong>{item.name}</strong>{#if !save.driver.unlockedOutfits.includes(item.id)}<small>{item.cost} coins</small>{/if}
                    </button>
                  {/each}
                </div>
                <h3 class="sr-subhead">Trophies</h3>
                <p class="text-sm" data-testid="trophy-list">{save.trophies.length ? `${[...save.trophies].sort((a, b) => Number(b === 'summit-cup') - Number(a === 'summit-cup')).map(trophyName).join(', ')}. ${save.trophies.includes('summit-cup') ? 'The cup stands on the tool chest in your workshop.' : 'Win the championship to add the Summit Cup.'}` : 'None yet. Win the championship to put the Summit Cup in your workshop.'}</p>
              </section>
            {/if}
          </section>
        </div>
      </div>
    </main>
  {/if}

  {#if pendingUpgrade}
    <Dialog title="Confirm upgrade" testid="upgrade-dialog" onclose={() => (pendingUpgrade = null)}>
      <p class="mt-3">{upgrades.find((item) => item.id === pendingUpgrade)?.label}: {upgradePreview(pendingUpgrade)}</p>
      <p class="sr-muted mt-1 text-sm">Cost {upgradeCost(pendingUpgrade, save.upgrades[pendingUpgrade])} coins.</p>
      <div class="mt-4 flex flex-col gap-3">
        <UiButton variant="primary" block testid="upgrade-confirm" onclick={() => void purchase(pendingUpgrade!)}>Confirm purchase</UiButton>
        <UiButton block onclick={() => (pendingUpgrade = null)}>Cancel</UiButton>
      </div>
    </Dialog>
  {/if}

  {#if pendingUnlock}
    <Dialog title="Confirm unlock" testid="unlock-dialog" onclose={() => (pendingUnlock = null)}>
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
        <ScreenHead title="Settings" icon="settings" onback={() => { if (settingsReturn === 'paused') { game?.unsuspend(); screen = 'paused'; } else void returnToMenu(); }} />
        <div class="sr-settings">
          <div class="sr-tabs">
            <button class={['sr-tab', settingsTab === 'audio' ? 'is-selected' : '']} onclick={() => (settingsTab = 'audio')}><Icon name="audio" /> Audio</button>
            <button class={['sr-tab', settingsTab === 'graphics' ? 'is-selected' : '']} onclick={() => (settingsTab = 'graphics')}><Icon name="graphics" /> Graphics</button>
            <button class={['sr-tab', settingsTab === 'controls' ? 'is-selected' : '']} onclick={() => (settingsTab = 'controls')}><Icon name="access" /> Controls</button>
            <button class={['sr-tab', settingsTab === 'data' ? 'is-selected' : '']} onclick={() => (settingsTab = 'data')}><Icon name="records" /> Data</button>
          </div>
          <div class="sr-panel">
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
                  <select class="sr-select" data-testid="time-of-day" value={save.timeOfDay} onchange={(e) => void updateSave({ ...save, timeOfDay: e.currentTarget.value as TimeOfDaySetting })}>
                    {#each TIME_OF_DAY_OPTIONS as option}
                      <option value={option}>{option === 'seeded' ? 'Different for each course' : `${option.slice(0, 1).toUpperCase()}${option.slice(1)}`}</option>
                    {/each}
                  </select>
                </label>
                <label class="mt-3 flex min-h-12 items-center gap-3">
                  <input class="sr-check" type="checkbox" data-testid="headlights-toggle" checked={save.headlights} onchange={(e) => void updateSave({ ...save, headlights: e.currentTarget.checked })} />
                  Headlights
                </label>
              </section>
            {:else if settingsTab === 'controls'}
              <section>
                <h3 class="sr-kicker">Controls and accessibility</h3>
                <label class="mt-3 flex min-h-12 items-center gap-3">
                  <input class="sr-check" type="checkbox" data-testid="camera-shake" disabled={save.settings.reducedMotion} checked={save.settings.cameraShake && !save.settings.reducedMotion} onchange={(e) => void updateSettings({ cameraShake: e.currentTarget.checked })} />
                  <span>Camera shake{#if save.settings.reducedMotion}<small class="sr-muted block">Off while reduced motion is on</small>{/if}</span>
                </label>
                <label class="mt-3 flex min-h-12 items-center gap-3">
                  <input class="sr-check" type="checkbox" checked={save.settings.vibration} onchange={(e) => void updateSettings({ vibration: e.currentTarget.checked })} />
                  <span>Vibration<small class="sr-muted block">On phones and gamepads that support it</small></span>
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
                  <span class="flex items-center justify-between"><span>Steering sensitivity</span><span class="sr-num">{Math.round(save.settings.steerSensitivity * 100)}%</span></span>
                  <input class="sr-range" type="range" min="0.6" max="1.4" step="0.1" value={save.settings.steerSensitivity} data-testid="steer-sensitivity" oninput={(e) => void updateSettings({ steerSensitivity: Number(e.currentTarget.value) })} />
                </label>
                <label class="mt-3 flex min-h-12 items-center gap-3">
                  <input class="sr-check" type="checkbox" checked={save.settings.steerAssist} data-testid="steer-assist" onchange={(e) => void updateSettings({ steerAssist: e.currentTarget.checked })} />
                  <span>Steering assist<small class="sr-muted block">A released wheel follows the bends of the road</small></span>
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

  {#if showRotateHint}
    <div class={['sr-rotate-hint', hud.special ? 'is-low' : '']} data-testid="rotate-hint">
      <p class="flex-1">Turn the phone sideways for a wider view.</p>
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

  {#if showDebug && !new URLSearchParams(location.search).has('clean') && debug && (screen === 'playing' || screen === 'paused')}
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
