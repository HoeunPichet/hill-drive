<script lang="ts">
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
</script>

<div class="sr-dialog-scrim" data-testid={testid || undefined} role="dialog" aria-modal="true" aria-labelledby="sr-dialog-title">
  <div class="sr-dialog">
    <h2 id="sr-dialog-title" class="sr-heading">{title}</h2>
    {@render children()}
  </div>
</div>
