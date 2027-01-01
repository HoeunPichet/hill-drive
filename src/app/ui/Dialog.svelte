<script lang="ts">
  import { onMount } from 'svelte';
  import type { Snippet } from 'svelte';

  let {
    title,
    testid = '',
    kicker = '',
    onclose,
    children,
  }: {
    title: string;
    testid?: string;
    kicker?: string;
    /** Runs on Escape. Leave it out when the dialog must be answered. */
    onclose?: () => void;
    children: Snippet;
  } = $props();

  const uid = $props.id();
  let root: HTMLDivElement | undefined = $state();

  const controls = () =>
    [...(root?.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])') ?? [])].filter(
      (item) => !item.hasAttribute('disabled'),
    );

  onMount(() => {
    const before = document.activeElement;
    controls()[0]?.focus();
    return () => {
      if (before instanceof HTMLElement && before.isConnected) before.focus();
    };
  });

  function onkeydown(event: KeyboardEvent) {
    if (event.key === 'Escape' && onclose) {
      event.preventDefault();
      event.stopPropagation();
      onclose();
      return;
    }
    if (event.key !== 'Tab') return;
    const items = controls();
    const first = items[0];
    const last = items.at(-1);
    if (!first || !last) return;
    const inside = root?.contains(document.activeElement);
    if (event.shiftKey ? document.activeElement === first || !inside : document.activeElement === last || !inside) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  }
</script>

<svelte:window {onkeydown} />

<div class="sr-dialog-scrim" data-testid={testid || undefined} role="dialog" aria-modal="true" aria-labelledby={uid}>
  <div class="sr-dialog" bind:this={root}>
    {#if kicker}<p class="sr-kicker">{kicker}</p>{/if}
    <h2 id={uid} class="sr-heading">{title}</h2>
    {@render children()}
  </div>
</div>
