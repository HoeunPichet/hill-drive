<script lang="ts">
  import BiomeArt from '../BiomeArt.svelte';
  import Icon from '../Icon.svelte';
  import type { IconName } from '../icons';
  import ScreenHead from '../ui/ScreenHead.svelte';
  import UiButton from '../ui/UiButton.svelte';
  import { VEHICLES } from '../../shared/config';
  import type { SaveData, VehicleId } from '../../shared/types';
  import { contractBestLabel, contractEligible, releasedContracts, type ContractDef, type ContractGoal } from '../../game/uncharted/contracts';
  import { BIOMES } from '../../game/terrain/biomes';
  import { MODES } from '../../game/modes/modes';

  let {
    save,
    onback,
    onstart,
  }: { save: SaveData; onback: () => void; onstart: (contract: ContractDef, vehicleId: VehicleId) => void } = $props();

  const GOAL_ICONS: Record<ContractGoal, IconName> = {
    fuel: 'fuel', leap: 'combo', landings: 'suspension', finish: 'flag', cargo: 'pickup',
    weather: 'timer', coins: 'coin', stock: 'jeep', night: 'maps', survive: 'distance',
  };
  const board = $derived(releasedContracts());
  const cleared = $derived(new Set(save.uncharted.contracts));
  const remaining = $derived(board.filter((item) => !cleared.has(item.id)).length);

  function gateFor(contract: ContractDef) {
    return contractEligible(save, contract, contract.vehicleId ?? save.selectedVehicle);
  }

  function gateError(contract: ContractDef): string {
    const gate = gateFor(contract);
    return gate.ok ? '' : gate.error;
  }
</script>

<main class="sr-screen" data-testid="contracts-screen">
  <div class="sr-shell">
    <ScreenHead title="Adventure Contracts" kicker="Pick a job, then the ridge" icon="contract" {onback} />
    <p class="sr-muted">{remaining === 0 ? 'Every contract is cleared. Drive again for the ridge, not the purse.' : `${remaining} still open. Finish the job to earn the purse once.`} Leaving early costs nothing.</p>
    <div class="sr-contract-board">
      {#each board as contract (contract.id)}
        <article class={['sr-contract', cleared.has(contract.id) ? 'is-cleared' : '']}>
          <BiomeArt biome={contract.biome} />
          <span class="sr-contract-mark"><Icon name={GOAL_ICONS[contract.goal]} size={26} /></span>
          {#if cleared.has(contract.id)}<span class="sr-contract-stamp" data-testid={`contract-done-${contract.id}`}>Done</span>{/if}
          <div>
            <p class="sr-kicker">{MODES[contract.mode].name} · {BIOMES[contract.biome].name}</p>
            <h3>{contract.title}</h3>
            <p class="text-sm">{contract.instructions}</p>
            {#if contract.vehicleId}<p class="text-sm">Vehicle: {VEHICLES[contract.vehicleId].name}</p>{/if}
            {#if contractBestLabel(save, contract)}<p class="sr-special-best" data-testid={`contract-best-${contract.id}`}>Best {contractBestLabel(save, contract)}</p>{/if}
            <p class="sr-contract-pay"><Icon name="coin" size={17} /> <strong class="sr-num">{contract.coins}</strong> {cleared.has(contract.id) ? 'paid' : 'once'}</p>
          </div>
          <UiButton
            variant={cleared.has(contract.id) ? 'default' : 'primary'}
            block
            testid={`contract-${contract.id}`}
            disabled={!gateFor(contract).ok}
            onclick={() => onstart(contract, contract.vehicleId ?? save.selectedVehicle)}
          >
            {#if gateError(contract)}{gateError(contract)}{:else if cleared.has(contract.id)}Drive again{:else}Take contract{/if}
          </UiButton>
        </article>
      {/each}
    </div>
  </div>
</main>
