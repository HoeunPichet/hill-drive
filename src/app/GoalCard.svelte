<script lang="ts">
  import type { GoalHud } from '../game/joy/goals';
  import { goalColor } from '../game/joy/goalArt';
  import GoalMark from './GoalMark.svelte';
  import Icon from './Icon.svelte';

  let { goal }: { goal: GoalHud } = $props();
</script>

<div class={['sr-goal', `is-${goal.phase}`, goal.onTarget ? 'is-on' : 'is-off']} style={`--goal:${goalColor(goal.kind)}`} data-testid="hud-goal" data-kind={goal.kind} data-phase={goal.phase}>
  <GoalMark kind={goal.kind} size={44} />
  <div class="sr-goal-copy">
    <strong>{goal.name}</strong>{#if goal.phase === 'ahead'}<span>{` in ${Math.ceil(goal.distance / 5) * 5} m`}</span>{/if}
    <p>{goal.goal}{goal.phase === 'cleared' && goal.streak > 1 ? ` · ${goal.streak} in a row` : ''}</p>
  </div>
  {#if goal.coins > 0 && goal.phase !== 'missed'}
    <p class="sr-goal-coins">{goal.phase === 'cleared' ? '+' : ''}{goal.coins} <Icon name="coin" size={15} /></p>
  {/if}
  {#if goal.phase === 'active'}<span class="sr-goal-bar" style={`--way:${(goal.progress * 100).toFixed(0)}%`}></span>{/if}
</div>
