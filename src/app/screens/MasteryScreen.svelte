<script lang="ts">
  import Icon from '../Icon.svelte';
  import ScreenHead from '../ui/ScreenHead.svelte';
  import UiButton from '../ui/UiButton.svelte';
  import { PAINTS, VEHICLES } from '../../shared/config';
  import type { SaveData } from '../../shared/types';
  import { MASTERY_CHALLENGES, masteryEligible, nextMastery, type MasteryDef } from '../../game/uncharted/mastery';
  import { BIOMES } from '../../game/terrain/biomes';

  let {
    save,
    onback,
    onstart,
  }: { save: SaveData; onback: () => void; onstart: (challenge: MasteryDef) => void } = $props();

  const done = $derived(new Set(save.uncharted.mastery));
  const vehicles = $derived(Object.values(VEHICLES));
</script>

<main class="sr-screen" data-testid="mastery-screen">
  <div class="sr-shell">
    <ScreenHead title="Vehicle Mastery" kicker="Skill, then a look. Never a hidden boost." icon="mastery" {onback} />
    <p class="sr-muted">Each vehicle has a short skill trial. Completing it unlocks a livery and a trophy.</p>
    <div class="sr-mastery-board">
      {#each vehicles as vehicle (vehicle.id)}
        <article class="sr-mastery-card">
          <p class="sr-kicker">{vehicle.name}</p>
          <p class="sr-muted text-sm">{save.mastery[vehicle.id]?.runs ?? 0} runs · {MASTERY_CHALLENGES.filter((item) => item.vehicleId === vehicle.id && done.has(item.id)).length} of {MASTERY_CHALLENGES.filter((item) => item.vehicleId === vehicle.id).length} trials</p>
          {#each MASTERY_CHALLENGES.filter((item) => item.vehicleId === vehicle.id) as trial}
            <div class="sr-row">
              <div>
                <strong>{trial.title}</strong>
                <p class="sr-muted text-sm">{trial.blurb} · {BIOMES[trial.biome].name}</p>
                <p class="text-sm"><Icon name="paint" size={15} /> {PAINTS[trial.paint].name} livery</p>
              </div>
              <UiButton
                testid={`mastery-${trial.id}`}
                disabled={!masteryEligible(save, trial).ok}
                variant={done.has(trial.id) ? 'default' : 'primary'}
                onclick={() => onstart(trial)}
              >
                {#if !masteryEligible(save, trial).ok}Locked{:else if done.has(trial.id)}Replay{:else}Start{/if}
              </UiButton>
            </div>
          {/each}
          {#if nextMastery(save, vehicle.id)}<p class="text-sm">Next: {nextMastery(save, vehicle.id)?.title}</p>{/if}
        </article>
      {/each}
    </div>
  </div>
</main>
