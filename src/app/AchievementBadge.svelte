<script lang="ts">
  import type { AchievementCategory, AchievementTier } from '../game/progression/achievements';

  let {
    category,
    tier,
    locked = false,
    size = 36,
  }: {
    category: AchievementCategory;
    tier: AchievementTier;
    locked?: boolean;
    size?: number;
  } = $props();

  const fills: Record<AchievementTier, string> = {
    bronze: '#b7793a',
    silver: '#c5ced6',
    gold: '#e8b423',
    legendary: '#d46bff',
  };
</script>

<svg
  class={['sr-badge', locked ? 'is-locked' : '', `is-${tier}`]}
  width={size}
  height={size}
  viewBox="0 0 48 48"
  aria-hidden="true"
>
  <path d="M24 3.4 42.2 12v14.4c0 10.2-7.4 16.8-18.2 19.2C13.2 43.2 5.8 36.6 5.8 26.4V12L24 3.4z" fill={locked ? '#24312b' : fills[tier]} />
  <path d="M24 7.2 38.4 13.6v12.2c0 8.2-5.8 13.6-14.4 15.6-8.6-2-14.4-7.4-14.4-15.6V13.6L24 7.2z" fill="#12201a" />
  {#if category === 'driving'}
    <path d="M12 30.5h24v2.4H12zm3.2-3.2 3.4-8.6 3 5 3.4-7.6 3.6 11.2H15.2z" fill={locked ? '#6d7c74' : fills[tier]} />
  {:else if category === 'racing'}
    <path d="M11 29.4h4.2l1.6-3.6h10.4l1.6 3.6H33l-2.6-7.2 3.2-4.4H14.4l2.6 4.4L11 29.4zm5.2 4.2a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2zm13.2 0a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2z" fill={locked ? '#6d7c74' : fills[tier]} />
  {:else if category === 'stunts'}
    <path d="M24 10.4 27.2 19l9.2.4-7.2 5.6 2.4 8.8L24 28.8l-7.6 5 2.4-8.8-7.2-5.6 9.2-.4z" fill={locked ? '#6d7c74' : fills[tier]} />
  {:else if category === 'vehicles'}
    <path d="M10.4 28.6h3.2l1.2-3.2h5.2V20h6.2l2.2 4.2h7.2v4.4h-2a2.6 2.6 0 0 1-5 0h-6.4a2.6 2.6 0 0 1-5 0h-2.8v-2zm5.4 4.4a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zm12.2 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z" fill={locked ? '#6d7c74' : fills[tier]} />
  {:else if category === 'environments'}
    <path d="M10 32.4 17.2 20l4 5.2 4.2-8.2 8.6 15.4H10z" fill={locked ? '#6d7c74' : fills[tier]} />
  {:else if category === 'garage'}
    <path d="M10.4 22.2 24 12.4l13.6 9.8V36H10.4V22.2zm6.2 11.4h4.2v-6.2h6.4v6.2h4.2v-8.4L24 18.6l-7.4 6.6v8.4z" fill={locked ? '#6d7c74' : fills[tier]} />
  {:else if category === 'career'}
    <path d="M14 34.4V22.2h4.2v12.2H14zm7.2 0V14.8h4.2v19.6h-4.2zm7.2 0v-8.4H33v8.4h-4.6z" fill={locked ? '#6d7c74' : fills[tier]} />
  {:else}
    <path d="M24 11.2 27.4 20h9.2l-7.4 5.4 2.8 8.8L24 28.8l-8 5.4 2.8-8.8-7.4-5.4h9.2z" fill={locked ? '#6d7c74' : fills[tier]} />
  {/if}
</svg>
