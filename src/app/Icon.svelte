<script lang="ts">
  import { ICON_PATHS, type IconName } from './icons';

  let { name, size = 20, label = '' }: { name: IconName; size?: number; label?: string } = $props();
</script>

<svg
  class="inline-block shrink-0"
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="currentColor"
  aria-hidden={label ? undefined : true}
  role={label ? 'img' : undefined}
  aria-label={label || undefined}
>
  <path d={ICON_PATHS[name]} />
</svg>
