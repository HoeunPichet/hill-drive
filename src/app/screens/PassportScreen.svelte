<script module lang="ts">
  export type PassportTab = 'journal' | 'places' | 'rivals' | 'workshop';
</script>

<script lang="ts">
  import BiomeArt from '../BiomeArt.svelte';
  import Icon from '../Icon.svelte';
  import type { IconName } from '../icons';
  import NextUp from '../ui/NextUp.svelte';
  import PostcardArt from '../ui/PostcardArt.svelte';
  import RivalCard from '../ui/RivalCard.svelte';
  import ScreenHead from '../ui/ScreenHead.svelte';
  import UiButton from '../ui/UiButton.svelte';
  import { VEHICLES } from '../../shared/config';
  import type { BiomeId, SaveData } from '../../shared/types';
  import { RIDGE_THEMES } from '../../game/joy/themes';
  import { nextSteps, type NextAction } from '../../game/legends/nextUp';
  import { RELICS_PER_BIOME, passportPage } from '../../game/legends/passport';
  import { POSTCARD_LIMIT, type ToolId } from '../../game/legends/state';
  import { EXPLORER_TOOLS, toolReady } from '../../game/legends/workshop';
  import { NAMED_RIVALS } from '../../game/race/rivals';
  import { relicId, relicName, relicsFound } from '../../game/specials/treasure';
  import { BIOMES } from '../../game/terrain/biomes';

  let {
    save,
    tab = $bindable('journal'),
    onback,
    onnext,
    onduel,
    onkeep,
    onbuild,
    oncarry,
    ontreasure,
    oncareer,
    onrecords,
  }: {
    save: SaveData;
    tab?: PassportTab;
    onback: () => void;
    onnext: (action: NextAction) => void;
    onduel: (id: string) => void;
    onkeep: (id: string, kept: boolean) => void;
    onbuild: (id: ToolId) => void;
    oncarry: (id: ToolId | null) => void;
    ontreasure: () => void;
    oncareer: () => void;
    onrecords: () => void;
  } = $props();

  const TABS: { id: PassportTab; name: string; icon: IconName }[] = [
    { id: 'journal', name: 'Journal', icon: 'records' },
    { id: 'places', name: 'Places', icon: 'maps' },
    { id: 'rivals', name: 'Rivals', icon: 'race' },
    { id: 'workshop', name: 'Workshop', icon: 'treasure' },
  ];
  const page = $derived(passportPage(save));
  const steps = $derived(nextSteps(save, null));
  const found = $derived(page.places.flatMap((place) => place.secrets.filter((item) => item.found)));
  const ready = $derived(EXPLORER_TOOLS.filter((tool) => toolReady(save, tool) && !save.legends.tools.includes(tool.id)).length);

  const relics = (biome: BiomeId) =>
    Array.from({ length: RELICS_PER_BIOME }, (_, index) => {
      const id = relicId(biome, index);
      const have = save.uncharted.specials.relics.includes(id);
      return { id, have, label: have ? relicName(biome, index) : 'Not found yet' };
    });

  function onTabKey(event: KeyboardEvent) {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    tab = TABS[(TABS.findIndex((item) => item.id === tab) + step + TABS.length) % TABS.length]!.id;
    document.getElementById(`passport-tab-${tab}`)?.focus();
  }
</script>

<main class="sr-screen" data-testid="passport-screen">
  <div class="sr-shell sr-passport">
    <ScreenHead title="Summit Passport" kicker={`${Math.round(page.share * 100)}% of the mountain seen`} icon="records" backTestid="passport-back" {onback}>
      <div class="sr-passport-links">
        <UiButton testid="open-career" onclick={oncareer}><Icon name="career" size={18} /> Career</UiButton>
        <UiButton testid="open-records" ariaLabel="Personal Records" onclick={onrecords}><Icon name="trophy" size={18} /> Records</UiButton>
      </div>
    </ScreenHead>

    <div class="sr-passport-tabs" role="tablist" aria-label="Passport pages">
      {#each TABS as item (item.id)}
        <button id={`passport-tab-${item.id}`} role="tab" aria-selected={tab === item.id} aria-controls="passport-page" tabindex={tab === item.id ? 0 : -1} data-testid={`passport-${item.id}`} onclick={() => (tab = item.id)} onkeydown={onTabKey}>
          <Icon name={item.icon} size={20} /> {item.name}{#if item.id === 'workshop' && ready}<span class="sr-tag is-hot">{ready}</span>{/if}
        </button>
      {/each}
    </div>

    <div id="passport-page" role="tabpanel" aria-labelledby={`passport-tab-${tab}`}>
      {#if tab === 'journal'}
        <NextUp {steps} lead="Good next runs" onpick={onnext} />
        <ul class="sr-stamps" aria-label="Stamps">
          {#each page.stamps as stamp, index (stamp.id)}
            <li class={stamp.have >= stamp.of ? 'is-full' : ''} style={`--turn:${((index * 37) % 9) - 4}deg;--share:${Math.min(1, stamp.have / stamp.of)}`}>
              <strong class="sr-num">{stamp.have}<small>/{stamp.of}</small></strong><span>{stamp.name}</span>
            </li>
          {/each}
        </ul>
        <h3 class="sr-subhead">Postcards <span class="sr-muted">{save.legends.postcards.length} of {POSTCARD_LIMIT}. A full album gives up its weakest card, never one you keep.</span></h3>
        {#if save.legends.postcards.length}
          <div class="sr-postcards">
            {#each save.legends.postcards as card (card.id)}
              <figure class="sr-postcard" data-testid="postcard">
                <PostcardArt {card} />
                <figcaption>
                  <strong>{card.label}</strong><span>{BIOMES[card.biome].name} at {card.distance} m · {VEHICLES[card.vehicleId].name}</span>
                  <button aria-pressed={card.kept} onclick={() => onkeep(card.id, !card.kept)}><Icon name={card.kept ? 'lock' : 'flag'} size={16} /> {card.kept ? 'Kept' : 'Keep'}</button>
                </figcaption>
              </figure>
            {/each}
          </div>
        {:else}
          <p class="sr-muted">A big jump, a flip, or a photo finish leaves a postcard here.</p>
        {/if}
      {:else if tab === 'places'}
        <div class="sr-places">
          {#each page.places as place (place.id)}
            <article class={['sr-place', place.open ? '' : 'is-locked']}>
              <div class="sr-place-art"><BiomeArt biome={place.id} /></div>
              <h3>{place.name}</h3>
              {#if place.open}
                <p>{place.best ? `Longest drive ${Math.round(place.best)} m` : 'Not driven yet'} · {place.relics} of {RELICS_PER_BIOME} relics</p>
                <ul>
                  {#each place.secrets as { secret, found: known } (secret.id)}
                    <li class={known ? 'is-found' : ''}><Icon name={known ? 'check' : 'lock'} size={15} /> {known ? secret.name : secret.road === 'old' ? 'Something on the old road' : 'Something up on the ridge'}</li>
                  {/each}
                </ul>
              {:else}
                <p>{BIOMES[place.id].unlockDistance} m in one run opens it.</p>
              {/if}
            </article>
          {/each}
        </div>
        {#if found.length}
          <h3 class="sr-subhead">The story of the old road</h3>
          <div class="sr-stories">
            {#each found as { secret } (secret.id)}<article><strong>{secret.name}</strong><p>{secret.story}</p></article>{/each}
          </div>
        {:else}
          <p class="sr-muted">Take a side road at a fork in Adventure. Some of them lead past places that are on no map.</p>
        {/if}
        <h3 class="sr-subhead">Ridge themes</h3>
        <ul class="sr-theme-list">
          {#each RIDGE_THEMES as theme (theme.id)}
            <li class={save.legends.themeBests[theme.id] ? 'is-known' : ''}><strong>{theme.name}</strong><span>{theme.blurb}</span><em class="sr-num">{save.legends.themeBests[theme.id] ? `${save.legends.themeBests[theme.id]} m` : 'Not met yet'}</em></li>
          {/each}
        </ul>
      {:else if tab === 'rivals'}
        <div class="sr-rival-cards">
          {#each NAMED_RIVALS as rival (rival.id)}<RivalCard {save} {rival} {onduel} full />{/each}
        </div>
        <p class="sr-muted">Racing together builds a rivalry: more for a win, a close finish, a rematch, or a duel. It never fades. Beat a rival twice in a row and they try another plan. All of them drive the same machine as you.</p>
      {:else}
        <p class="sr-muted">Three relics of one place build a tool. The relics stay in your collection, and one tool rides along at a time.</p>
        <div class="sr-tools">
          {#each EXPLORER_TOOLS as tool (tool.id)}
            <article class={['sr-tool', save.legends.tools.includes(tool.id) ? 'is-owned' : '', save.legends.tool === tool.id ? 'is-carried' : '']} data-testid={`tool-${tool.id}`}>
              <div class="sr-tool-art"><BiomeArt biome={tool.biome} /></div>
              <div>
                <p class="sr-kicker">{BIOMES[tool.biome].name}</p>
                <h3>{tool.name}</h3>
                <p>{tool.effect}</p>
                <ol class="sr-relic-row" aria-label={`${relicsFound(save, tool.biome)} of ${RELICS_PER_BIOME} relics`}>
                  {#each relics(tool.biome) as relic (relic.id)}
                    <li class={relic.have ? 'is-found' : ''} title={relic.label}><Icon name="treasure" size={17} /><span class="sr-only">{relic.label}</span></li>
                  {/each}
                </ol>
              </div>
              {#if save.legends.tools.includes(tool.id)}
                <UiButton variant={save.legends.tool === tool.id ? 'primary' : 'default'} testid={`carry-${tool.id}`} onclick={() => oncarry(save.legends.tool === tool.id ? null : tool.id)}>{save.legends.tool === tool.id ? 'On board' : 'Take along'}</UiButton>
              {:else if toolReady(save, tool)}
                <UiButton variant="primary" testid={`build-${tool.id}`} onclick={() => onbuild(tool.id)}>Build it</UiButton>
              {:else}
                <p class="sr-muted text-sm">{tool.relics - relicsFound(save, tool.biome)} more relic{tool.relics - relicsFound(save, tool.biome) === 1 ? '' : 's'}</p>
              {/if}
            </article>
          {/each}
        </div>
        <UiButton testid="passport-treasure" onclick={ontreasure}><Icon name="treasure" size={18} /> Search for relics</UiButton>
      {/if}
    </div>
  </div>
</main>
