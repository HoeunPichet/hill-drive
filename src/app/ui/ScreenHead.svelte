<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icon from '../Icon.svelte';
  import type { IconName } from '../icons';

  let {
    title,
    kicker = '',
    icon,
    lead = '',
    backTestid = '',
    onback,
    children,
  }: {
    title: string;
    kicker?: string;
    icon?: IconName;
    lead?: string;
    backTestid?: string;
    onback: () => void;
    children?: Snippet;
  } = $props();
</script>

<header class="sr-head">
  <button class="sr-back" type="button" data-testid={backTestid || undefined} onclick={onback}><Icon name="back" /> <span>Back</span></button>
  <div class="sr-head-title">
    {#if kicker}<p class="sr-kicker">{kicker}</p>{/if}
    <h2 class="sr-heading">{#if icon}<Icon name={icon} size={26} />{/if} {title}</h2>
    {#if lead}<p class="sr-muted text-sm">{lead}</p>{/if}
  </div>
  <div class="sr-head-side">{@render children?.()}</div>
</header>
