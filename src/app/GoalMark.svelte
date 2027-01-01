<script lang="ts">
  import { GOAL_MARKS, goalColor } from '../game/joy/goalArt';
  import type { EncounterKind } from '../game/joy/state';

  let { kind, size = 34 }: { kind: EncounterKind; size?: number } = $props();
</script>

<svg class="sr-goal-mark" width={size} height={size} viewBox="-22 -22 144 144" style={`--goal:${goalColor(kind)}`} aria-hidden="true">
  <rect x="-22" y="-22" width="144" height="144" fill="var(--goal)" />
  <path d={GOAL_MARKS[kind]} fill="#0c1411" fill-rule="evenodd" />
</svg>
