<script lang="ts">
  import CourseStrip from '../CourseStrip.svelte';
  import Icon from '../Icon.svelte';
  import ScreenHead from '../ui/ScreenHead.svelte';
  import UiButton from '../ui/UiButton.svelte';
  import type { BiomeId, ModeId, SaveData } from '../../shared/types';
  import { BIOMES } from '../../game/terrain/biomes';
  import { GRAVITY_PRESETS, LAB_MODES, labDistanceFor, makeLabConfig } from '../../game/uncharted/lab';
  import { decodeShare, encodeShare } from '../../game/uncharted/share';
  import type { GravityPreset, LabConfig, LabWeather } from '../../game/uncharted/state';
  import { RACE_MAX_DISTANCE, RACE_MIN_DISTANCE } from '../../game/race/config';

  let {
    save,
    onback,
    onsave,
    ondrive,
  }: {
    save: SaveData;
    onback: () => void;
    onsave: (config: LabConfig) => void;
    ondrive: (config: LabConfig) => void;
  } = $props();

  let biome = $state<BiomeId>('countryside');
  let mode = $state<ModeId>('challenge');
  let seed = $state(42);
  let distance = $state(1000);
  let weather = $state<LabWeather>('seeded');
  let gravity = $state<GravityPreset>('standard');
  let hazards = $state(true);
  let powerUps = $state(false);
  let share = $state('');
  let error = $state<string | null>(null);

  const GRAVITY_ORDER: GravityPreset[] = ['light', 'standard', 'heavy'];
  let name = $state('');

  /** A new course that is known to pass validation, in a place the player has opened. */
  function surprise() {
    const pick = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)]!;
    for (let tries = 0; tries < 12; tries += 1) {
      const made = makeLabConfig({
        biome: pick(['countryside', ...save.unlockedBiomes] as BiomeId[]),
        mode: pick(LAB_MODES),
        seed: 1 + Math.floor(Math.random() * 99999),
        distance: 0,
        weather: pick(['seeded', 'clear', 'gust', 'haze'] as const),
        gravity: pick(GRAVITY_ORDER),
        hazards: Math.random() < 0.7,
        powerUps: Math.random() < 0.4,
      });
      if (!made.ok) continue;
      name = '';
      load(made.config);
      return;
    }
  }

  function load(config: LabConfig) {
    error = null;
    ({ biome, mode, seed, weather, gravity, hazards, powerUps } = config);
    distance = config.distance || 1000;
  }

  function build() {
    error = null;
    const made = makeLabConfig({ name, biome, mode, seed, distance: mode === 'time-trial' ? distance : 0, weather, gravity, hazards, powerUps });
    if (!made.ok) {
      error = made.error;
      return null;
    }
    if (!save.unlockedBiomes.includes(made.config.biome) && made.config.biome !== 'countryside') {
      error = 'Unlock that environment first.';
      return null;
    }
    return made.config;
  }
</script>

<main class="sr-screen" data-testid="lab-screen">
  <div class="sr-shell">
    <ScreenHead title="Summit Lab" kicker="Build a course, keep the records apart" icon="lab" {onback} />
    <p class="sr-muted">Lab runs keep their own records and ghosts. A first clear pays 12 coins.</p>
    <CourseStrip {biome} {mode} {seed} distance={labDistanceFor(mode, distance)} />
    <div class="sr-lab-grid">
      <label>Environment
        <select class="sr-select" bind:value={biome} data-testid="lab-biome">
          {#each Object.values(BIOMES) as item}
            <option value={item.id} disabled={!save.unlockedBiomes.includes(item.id) && item.id !== 'countryside'}>{item.name}</option>
          {/each}
        </select>
      </label>
      <label>Mode
        <select class="sr-select" bind:value={mode} data-testid="lab-mode">
          {#each LAB_MODES as item}
            <option value={item}>{item === 'challenge' ? 'Hill Challenge' : item === 'time-trial' ? 'Time Trial' : 'Endless Adventure'}</option>
          {/each}
        </select>
      </label>
      <label>Course name
        <input class="sr-input" maxlength="28" bind:value={name} placeholder="My ridge" data-testid="lab-name" />
      </label>
      <label>Seed, 1 to 99999
        <input class="sr-input" type="number" min="1" max="99999" bind:value={seed} data-testid="lab-seed" />
      </label>
      {#if mode === 'time-trial'}
        <label>Distance
          <input class="sr-input" type="number" min="480" max={RACE_MAX_DISTANCE} bind:value={distance} data-testid="lab-distance" />
        </label>
        <p class="sr-muted text-sm">Use 480 m for the usual trial, or {RACE_MIN_DISTANCE}–{RACE_MAX_DISTANCE} m for a long Lab run.</p>
      {/if}
      <label>Weather
        <select class="sr-select" bind:value={weather} data-testid="lab-weather">
          <option value="seeded">Seeded weather</option>
          <option value="clear">Clear</option>
          <option value="gust">Gusts</option>
          <option value="haze">Haze</option>
        </select>
      </label>
      <label>Gravity: {GRAVITY_PRESETS[gravity].name}
        <input type="range" min="0" max="2" step="1" value={GRAVITY_ORDER.indexOf(gravity)} aria-valuetext={GRAVITY_PRESETS[gravity].name} data-testid="lab-gravity" oninput={(e) => (gravity = GRAVITY_ORDER[Number(e.currentTarget.value)]!)} />
        <span class="sr-muted text-sm">{GRAVITY_PRESETS[gravity].blurb}</span>
      </label>
      <label class="sr-lab-check"><input type="checkbox" bind:checked={hazards} data-testid="lab-hazards" /> Trail hazards</label>
      <label class="sr-lab-check"><input type="checkbox" bind:checked={powerUps} data-testid="lab-items" /> Item boxes</label>
    </div>
    {#if error}<p class="text-sm text-amber" data-testid="lab-error">{error}</p>{/if}
    <div class="mt-3 flex flex-wrap gap-2">
      <UiButton variant="primary" testid="lab-drive" onclick={() => { const config = build(); if (config) ondrive(config); }}>Drive this course</UiButton>
      <UiButton testid="lab-surprise" onclick={surprise}>Surprise me</UiButton>
      <UiButton testid="lab-save" onclick={() => { const config = build(); if (config) { onsave(config); share = encodeShare(config); } }}>Save course</UiButton>
    </div>
    <section class="sr-ticket mt-4">
      <h3 class="sr-subhead">Share string</h3>
      <p class="sr-muted text-sm">Offline text only. It carries the seed and Lab settings, never a program.</p>
      <textarea class="sr-input" rows="3" bind:value={share} data-testid="lab-share" placeholder="SRU1...."></textarea>
      <div class="mt-2 flex flex-wrap gap-2">
        <UiButton testid="lab-export" onclick={() => { const config = build(); if (config) share = encodeShare(config); }}>Export</UiButton>
        <UiButton testid="lab-import" onclick={() => {
          const decoded = decodeShare(share);
          if (!decoded.ok) { error = decoded.error; return; }
          load(decoded.config);
          onsave(decoded.config);
        }}>Import</UiButton>
      </div>
    </section>
    {#each save.uncharted.lab as item}
      <div class="sr-row">
        <p class="text-sm"><strong>{item.name}</strong> · {BIOMES[item.biome].name}, seed {item.seed}, {GRAVITY_PRESETS[item.gravity].name.toLowerCase()} gravity</p>
        <UiButton testid={`lab-edit-${item.seed}`} onclick={() => { name = item.name; load(item); }}>Edit</UiButton>
        <UiButton testid={`lab-saved-${item.seed}`} onclick={() => ondrive(item)}>Drive</UiButton>
      </div>
    {/each}
    <p class="sr-muted text-sm mt-3"><Icon name="ghost" size={16} /> Lab ghosts stay on Lab keys and never collide.</p>
  </div>
</main>
