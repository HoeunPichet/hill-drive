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
    festivalProgress,
    previousFestivalDates,
    type FestivalActivity,
  } from '../../game/joy/festival';
  import { localDateKey } from '../../game/progression/rotation';
  import { BIOMES } from '../../game/terrain/biomes';
  import { MODES } from '../../game/modes/modes';

  let {
    save,
    onback,
    onstart,
    onday,
  }: { save: SaveData; onback: () => void; onstart: (activity: FestivalActivity) => void; onday: (dateKey: string | null) => void } = $props();

  const dateKey = $derived(festivalDateKey(save));
  const board = $derived(festivalBoard(save, dateKey));
  const cleared = $derived(festivalProgress(save, dateKey));
  const cards = $derived(board.map((activity) => ({ activity, done: festivalCleared(save, activity.id) })));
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
    <p class="sr-fest-lead">
      {festivalComplete(save, dateKey) ? 'Every activity is cleared. Any of them can be driven again.' : `Four activities on courses made for this day. Clear them all for ${FESTIVAL_DAY_BONUS} bonus coins.`}
    </p>
    <div class="sr-fest-board">
      {#each cards as { activity, done } (activity.id)}
        <article class={['sr-fest-card', done ? 'is-done' : '', activity === next ? 'is-next' : '']} data-testid={`festival-${activity.length}`} data-activity={activity.id}>
          <div class="sr-fest-art">
            <BiomeArt biome={activity.biome} />
            <span class="sr-fest-time"><Icon name="timer" size={15} /> {activity.time}</span>
            {#if done}<span class="sr-tag"><Icon name="check" size={14} /> Cleared</span>{/if}
          </div>
          <div class="sr-fest-copy">
            <p class="sr-kicker">{MODES[activity.mode].name} · {BIOMES[activity.biome].name}</p>
            <h3>{activity.title}</h3>
            <p>{activity.blurb}</p>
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

    <h3 class="sr-subhead">Pick a day</h3>
    <div class="sr-fest-days">
      {#each days as key, index (key)}
        <button
          class={['sr-choice', dateKey === key ? 'is-selected' : '']}
          aria-pressed={dateKey === key}
          data-testid={index === 0 ? 'festival-today' : `festival-replay-${key}`}
          onclick={() => onday(index === 0 ? null : key)}
        ><strong>{index === 0 ? 'Today' : dayName(key, 'short')}</strong><span>{festivalProgress(save, key)}/4</span></button>
      {/each}
    </div>
    <JoyRewards {save} />
  </div>
</main>
