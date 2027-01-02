<script lang="ts">
  import type { BiomeId, ModeId } from '../shared/types';
  import { heightAt } from '../game/terrain/height';

  let { biome, mode, seed, distance }: { biome: BiomeId; mode: ModeId; seed: number; distance: number } = $props();

  const STEPS = 180;
  const length = $derived(distance || 480);
  const valid = $derived(Number.isFinite(seed) && seed >= 1 && seed <= 99999);
  /** The same height function the road is built from, so the picture is the course. */
  const course = $derived.by(() => {
    if (!valid) return null;
    const heights = Array.from({ length: STEPS + 1 }, (_, i) => heightAt((i / STEPS) * length, Math.floor(seed), biome, mode));
    const low = Math.min(...heights);
    const span = Math.max(6, Math.max(...heights) - low);
    const line = heights.map((y, i) => `${((i / STEPS) * 600).toFixed(1)},${(112 - ((y - low) / span) * 92).toFixed(1)}`).join(' ');
    let climb = 0;
    for (let i = 1; i < heights.length; i += 1) climb += Math.max(0, heights[i]! - heights[i - 1]!);
    return { line, climb: Math.round(climb) };
  });
</script>

<figure class="sr-strip" data-testid="lab-strip">
  <svg viewBox="0 0 600 130" preserveAspectRatio="none" aria-hidden="true">
    {#if course}
      <polygon points={`0,130 ${course.line} 600,130`} />
      <polyline points={course.line} />
    {/if}
  </svg>
  <figcaption>{course ? `${length} m shown · ${course.climb} m of climbing` : 'Seeds run from 1 to 99999.'}</figcaption>
</figure>
