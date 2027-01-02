<script lang="ts">
  import RivalPortrait from '../RivalPortrait.svelte';
  import UiButton from './UiButton.svelte';
  import { RIVAL_PLANS, duelOpen, rivalLevel, rivalryOf } from '../../game/legends/rivalry';
  import type { NamedRival } from '../../game/race/rivals';
  import type { SaveData } from '../../shared/types';

  let { save, rival, onduel, full = false }: { save: SaveData; rival: NamedRival; onduel: (id: string) => void; full?: boolean } = $props();

  const rivalry = $derived(rivalryOf(save, rival.id));
  const level = $derived(rivalLevel(rivalry.points));
  const story = $derived(save.joy.rivals[rival.id]);
  const open = $derived(duelOpen(save, rival.id));
  const plan = $derived(RIVAL_PLANS[rivalry.plan]);
</script>

<article class="sr-rival-card" style={`--rival:${rival.color}`} data-testid={`rival-${rival.id}`}>
  <RivalPortrait name={rival.name} color={rival.color} personality={rival.personality} caption={false} />
  <div class="sr-rival-info">
    <h4>{rival.name} <span class="sr-tag">{level.level.name}</span></h4>
    <p class="sr-rival-level" role="img" aria-label={level.next ? `${Math.round(level.share * 100)} percent of the way to ${level.next.name}` : 'Highest level'}><i style={`width:${Math.round(level.share * 100)}%`}></i></p>
    <p><strong>{plan.name}.</strong> {plan.blurb}</p>
    <p class="sr-rival-counter">{plan.counter}</p>
    {#if full}
      {#if story?.races}
        <dl>
          <div><dt>You</dt><dd>{story.wins}</dd></div>
          <div><dt>{rival.name}</dt><dd>{story.losses}</dd></div>
          <div><dt>Close</dt><dd>{story.close}</dd></div>
          <div><dt>Duels won</dt><dd>{rivalry.duelWins}/{rivalry.duels}</dd></div>
        </dl>
        {#if story.lastLine}<blockquote>“{story.lastLine.slice(story.lastLine.indexOf(':') + 1).trim()}”</blockquote>{/if}
      {:else}
        <p class="sr-muted">You have not raced {rival.name} yet.</p>
      {/if}
    {/if}
  </div>
  {#if open}
    <UiButton testid={`duel-${rival.id}`} onclick={() => onduel(rival.id)}>Duel</UiButton>
  {:else}
    <p class="sr-rival-locked">Duel at level Rival</p>
  {/if}
</article>
