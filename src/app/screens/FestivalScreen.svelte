<script lang="ts">
  import BiomeArt from '../BiomeArt.svelte';
  import Icon from '../Icon.svelte';
  import ScreenHead from '../ui/ScreenHead.svelte';
  import UiButton from '../ui/UiButton.svelte';
  import JoyRewards from './JoyRewards.svelte';
  import { VEHICLES } from '../../shared/config';
  import type { SaveData } from '../../shared/types';
  import {
    FESTIVAL_DAY_BONUS,
    festivalBoard,
    festivalCleared,
    festivalComplete,
    festivalDateKey,
    festivalDay,
    festivalScore,
    festivalProgress,
    previousFestivalDates,
    type FestivalActivity,
  } from '../../game/joy/festival';
  import { localDateKey } from '../../game/progression/rotation';
  import type { SpecialKind } from '../../game/specials/types';
  import { BIOMES } from '../../game/terrain/biomes';
  import { MODES } from '../../game/modes/modes';

  let {
    save,
    onback,
    onstart,
    onday,
    onheadliner,
  }: { save: SaveData; onheadliner: (kind: SpecialKind) => void; onback: () => void; onstart: (activity: FestivalActivity) => void; onday: (dateKey: string | null) => void } = $props();

  const dateKey = $derived(festivalDateKey(save));
  const board = $derived(festivalBoard(save, dateKey));
  const cleared = $derived(festivalProgress(save, dateKey));
  const about = $derived(festivalDay(dateKey));
  const cards = $derived(board.map((activity) => ({ activity, done: festivalCleared(save, activity.id), score: festivalScore(save, activity.id) })));
  const medals = (key: string) => festivalBoard(save, key).filter((activity) => festivalScore(save, activity.id)?.medal === 'gold').length;
  const toBeat = (activity: FestivalActivity, value: number) => (activity.goals ? `${value} goals. ${activity.goals + 4} for gold` : activity.mode === 'race' ? `Place ${value}. Win for gold` : `${value.toFixed(1)} s`);
  const next = $derived(board.find((activity) => !festivalCleared(save, activity.id)));
  const days = $derived([localDateKey(), ...previousFestivalDates()]);

  const dayName = (key: string, style: 'long' | 'short') => {
    const [year, month, day] = key.split('-').map(Number);
    return new Date(year!, month! - 1, day!).toLocaleDateString(undefined, style === 'long' ? { weekday: 'long', day: 'numeric', month: 'long' } : { weekday: 'short', day: 'numeric' });
  };
</script>

<main class="sr-screen" data-testid="festival-screen">
  <div class="sr-shell">
    <ScreenHead title="Summit Festival" kicker={dateKey === localDateKey() ? `Today, ${dayName(dateKey, 'long')}` : dayName(dateKey, 'long')} icon="festival" {onback}>
      <div class="sr-fest-tally" data-testid="festival-progress" aria-label={`${cleared} of ${board.length} cleared`}>
        {#each board as activity (activity.id)}<span class={festivalCleared(save, activity.id) ? 'is-done' : ''}></span>{/each}
        <strong class="sr-num">{cleared}/{board.length}</strong>
      </div>
    </ScreenHead>
    <div class="sr-fest-about" data-testid="festival-day">
      <h3>{about.name}</h3><p>{about.blurb}</p>
      <button class="sr-ticket" data-testid="festival-headliner" onclick={() => onheadliner(about.headliner.kind)}><Icon name={about.headliner.kind} size={24} /><span><strong>Main stage: {about.headliner.name}</strong><span class="sr-muted">{about.headliner.blurb}</span></span></button>
    </div>
    <p class="sr-fest-lead">
      {festivalComplete(save, dateKey) ? 'Every activity is cleared. Any of them can be driven again.' : `Four activities on courses made for this day. Clear them all for ${FESTIVAL_DAY_BONUS} bonus coins.`}
    </p>
    <div class="sr-fest-board">
      {#each cards as { activity, done, score } (activity.id)}
        <article class={['sr-fest-card', done ? 'is-done' : '', activity === next ? 'is-next' : '']} data-testid={`festival-${activity.length}`} data-activity={activity.id}>
          <div class="sr-fest-art">
            <BiomeArt biome={activity.biome} />
            <span class="sr-fest-time"><Icon name="timer" size={15} /> {activity.time}</span>
            {#if done}<span class="sr-tag"><Icon name={score ? 'medal' : 'check'} size={14} /> {score ? `${score.medal[0]!.toUpperCase()}${score.medal.slice(1)}` : 'Cleared'}</span>{/if}
          </div>
          <div class="sr-fest-copy">
            <p class="sr-kicker">{MODES[activity.mode].name} · {BIOMES[activity.biome].name}</p>
            <h3>{activity.title}</h3>
            <p>{activity.blurb}</p>
            {#if score}<p class="sr-fest-score">Yours: {toBeat(activity, score.value)}</p>{/if}
            {#if activity.raceDifficulty}<p class="sr-muted text-sm">{activity.raceDifficulty === 'easy' ? 'Easy' : activity.raceDifficulty === 'medium' ? 'Medium' : 'Hard'} field</p>{/if}
          </div>
          <div class="sr-fest-foot">
            <p class={['sr-fest-pay', done ? 'is-paid' : '']}><Icon name="coin" size={17} /> <strong class="sr-num">{activity.coins}</strong>{done ? ' paid' : ''}</p>
            <UiButton variant={activity === next ? 'primary' : 'default'} testid={`festival-start-${activity.id}`} onclick={() => onstart(activity)}>{done ? 'Drive again' : 'Start'}</UiButton>
          </div>
        </article>
      {/each}
    </div>
    <p class="sr-muted text-sm">You drive your selected vehicle, {VEHICLES[board[0]!.vehicleId].name}.</p>

    <h3 class="sr-subhead">The last four weeks <span class="sr-muted">Every board stays open and pays the same. Nothing is missed by not being here.</span></h3>
    <div class="sr-fest-days">
      {#each days as key, index (key)}
        <button
          class={['sr-choice', dateKey === key ? 'is-selected' : '']}
          aria-pressed={dateKey === key}
          data-testid={index === 0 ? 'festival-today' : `festival-replay-${key}`}
          onclick={() => onday(index === 0 ? null : key)}
        ><strong>{index === 0 ? 'Today' : dayName(key, 'short')}</strong><span>{festivalDay(key).name}</span><span>{festivalProgress(save, key)}/4{medals(key) ? `, ${medals(key)} gold` : ''}</span></button>
      {/each}
    </div>
    <JoyRewards {save} />
  </div>
</main>
