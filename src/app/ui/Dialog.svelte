<script lang="ts">
  import { onMount } from 'svelte';
  import type { Snippet } from 'svelte';

  let {
    title,
    testid = '',
    children,
  }: {
    title: string;
    testid?: string;
    children: Snippet;
  } = $props();

  let root: HTMLDivElement | undefined = $state();

  onMount(() => {
    const focusable = root?.querySelector<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    focusable?.focus();
  });
</script>

<div class="sr-dialog-scrim" data-testid={testid || undefined} role="dialog" aria-modal="true" aria-labelledby="sr-dialog-title">
  <div class="sr-dialog" bind:this={root}>
    <h2 id="sr-dialog-title" class="sr-heading">{title}</h2>
    {@render children()}
  </div>
</div>
