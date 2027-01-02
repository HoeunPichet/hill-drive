<script lang="ts">
  import Icon from '../Icon.svelte';
  import type { IconName } from '../icons';
  import type { NextAction, NextStep } from '../../game/legends/nextUp';

  let { steps, onpick, lead = '', hotkey = false }: { steps: NextStep[]; onpick: (action: NextAction) => void; lead?: string; hotkey?: boolean } = $props();

  const ICONS: Record<NextAction['kind'], IconName> = {
    retry: 'restart', ridge: 'adventure', rematch: 'race', duel: 'boss', race: 'race', career: 'career',
    expedition: 'expedition', festival: 'festival', treasure: 'treasure', garage: 'garage', championship: 'trophy',
  };
</script>

<section class="sr-next" data-testid="next-up" aria-label="What next">
  {#if lead}<p class="sr-kicker">{lead}</p>{/if}
  <ul>
    {#each steps as step, index (step.action.kind)}
      <li>
        <button class={index === 0 && hotkey ? 'is-first' : ''} data-testid={`next-${step.action.kind}`} onclick={() => onpick(step.action)}>
          <Icon name={ICONS[step.action.kind]} size={24} />
          <span><strong>{step.title}</strong><small>{step.reason}</small></span>
          <em>{step.cta}{#if index === 0 && hotkey}<kbd>Enter</kbd>{/if}</em>
        </button>
      </li>
    {/each}
  </ul>
</section>
