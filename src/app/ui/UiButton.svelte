<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    variant = 'default',
    block = false,
    disabled = false,
    testid = '',
    type = 'button',
    ariaLabel = '',
    onclick,
    children,
  }: {
    variant?: 'default' | 'primary' | 'danger' | 'ghost';
    block?: boolean;
    disabled?: boolean;
    testid?: string;
    type?: 'button' | 'submit';
    ariaLabel?: string;
    onclick?: (event: MouseEvent) => void;
    children: Snippet;
  } = $props();

  const classes = $derived(
    [
      'sr-btn',
      variant === 'primary' ? 'sr-btn-primary' : '',
      variant === 'danger' ? 'sr-btn-danger' : '',
      variant === 'ghost' ? 'sr-btn-ghost' : '',
      block ? 'sr-btn-block' : '',
    ]
      .filter(Boolean)
      .join(' '),
  );
</script>

<button
  class={classes}
  {type}
  {disabled}
  data-testid={testid || undefined}
  aria-label={ariaLabel || undefined}
  {onclick}
>
  {@render children()}
</button>
