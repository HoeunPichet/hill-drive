# Benchmarks

Actual measurements only. Targets are listed separately in [PERFORMANCE_BUDGET.md](./PERFORMANCE_BUDGET.md).

## V15 local session, 2027-01-01

Method: production `pnpm build` of the uncommitted V15 tree, plus Chromium on the Vite dev server `localhost:5173/?debug=1`. Overlay numbers from the IDE browser are not 60 Hz panel certification.

| Sample | Result |
| --- | --- |
| Production build | `index` JS gzip 108.61 kB, CSS gzip 12.90 kB, Game chunk gzip 1,706.49 kB |
| Contract, mastery, Lab, Survivor, dirt-bike Challenge, Bot Race overlay | About 31–32 FPS, about 31 ms frames, quality low, draws about 36–59 |
| Dirt bike countryside Hill Challenge | Finished 29.1 s, sampled speed never dropped below 13.91 m/s after 20 m |
| Bot Race 1,000 m Medium, Ridge Dirt Bike | Finished 73.23 s, place 4, no revival this run |

Physical 60 Hz panels, phones, and a dedicated V15 profiler pass were not run.


## V14 audit, before and after, 2027-01-01

Method: production builds of commit `a8cc112` and of the audited tree, in headless Playwright Chromium with the GPU (D3D11), 1280×720, full throttle, one sample at a time in alternating order. Other programs were running on the computer, so small differences are noise. "Script" is the main thread's share of time in JavaScript from `Performance.getMetrics`.

| Sample | Before | After |
| --- | --- | --- |
| Bot Race, snow, 4 racers, 2 × 12 s: frame p50 / p95 / p99 | 16.7 / 16.7 / 16.8 ms | 16.7 / 16.7 / 16.8 ms |
| Same: script, heap | 8.5–8.8%, 23–26 MB | 8.6–9.2%, 24–28 MB |
| Same: draws, triangles | 204, 39,976 | 226, 44,664 |
| Adventure, countryside, 4 before and 5 after, 9–12 s: frame p50 / p95 / p99 | 16.7 / 16.8 / 16.8 ms | 16.7 / 16.8 / 16.8 ms |
| Same: script, heap | 6.6–8.6%, 15–21 MB | 7.2–8.0%, 17–20 MB |
| Time from Start to HUD, all samples | 540–757 ms | 545–840 ms |
| Frames over 33.4 ms, all samples | 2 (50 and 67 ms) | 1 (367 ms) |
| 12 cycles of run and menu, heap after garbage collection | 13.5 to 15.2 MB, flat for the last 4 | 14.3 to 17.7 MB, flat for the last 3 |
| DOM nodes and listeners over the same cycles | 834 and 45, constant | 836 and 50, constant |
| Transfer, gzip: index JS, CSS, Game chunk | 90.47, 11.36, 1,700.41 kB | 99.0, 12.7, 1,704 kB |

The 367 ms frame had no script task behind it and did not return in four repeats of the same sample. Its cause is not known. These numbers are not 60 Hz panel, phone, or low-end GPU certification.

## V14 local session, 2027-01-01

Method: Chromium on the Vite dev server, `localhost:5173`, returning save, medium quality unless adaptive dropped it. Host overlay numbers are not 60 Hz panel certification.

| Sample | Result |
| --- | --- |
| Production build | `index` JS gzip 90.47 kB, CSS gzip 11.36 kB, Game chunk gzip 1,700.41 kB |
| Countryside Bot Race overlay | About 96–100 FPS, 10–18 ms frames, 86–98 draws, about 20k–30k tris |
| Jungle Festival challenge overlay | About 52 FPS and 21 ms near the finish after quality dropped to low |
| Countryside Adventure overlay | About 100 FPS, 10.8 ms, 96 draws, about 27k tris |

Physical 60 Hz panels, phones, and a dedicated V14 profiler pass were not run.

## V13 audit, before and after, 2027-01-01

Method: headed-GPU flags in headless Playwright Chromium (D3D11), 1920×1080, high quality, adaptive quality off, 15 s of held throttle per sample, one build at a time. CPU figures come from Chrome DevTools `Performance.getMetrics`. "Before" is the V13 tree as staged by the previous work.

| Sample | Before | After |
| --- | --- | --- |
| Adventure, countryside: script per frame | 2.66 ms | 1.14 ms |
| Adventure, countryside: main thread per frame | 3.04 ms | 1.84 ms |
| Bot Race, jungle, 4 racers: script per frame | 2.07 ms | 1.15 ms |
| Bot Race, jungle, 4 racers: main thread per frame | 2.48 ms | 1.95 ms |
| Frame time p50 / p99 / max, both samples | 16.7 / 16.8 / 16.8 ms | 16.7 / 16.8 / 16.8 ms |
| Draws and triangles, adventure | 101, 21,806 | 106, 29,786 |
| Draws and triangles, race | 220, 43,736 | 231, 45,334 |
| JS heap: menu, after 2 runs, after 8 runs | 4.7, 12.6, 13.6 MB | 5.2, 12.9, 14.3 MB |
| Menu JS gzip / CSS gzip | 80.44 / 7.87 kB | 85.2 / 11.3 kB |

The saving comes from reading one cached course instead of hashing a cache key for each height sample. `heightAt()` went from 0.52 µs to 0.03 µs. The new scenery costs a few draw calls. Both builds held the 60 Hz frame cadence of this host, so the gain is headroom, not a higher frame rate. GPU time, a physical 60 Hz panel, and phones were not measured.

Long race, same host, 1280×720, low quality, Hard, desert, 10,000 m, held throttle: finished in 609.9 s with no console errors. Heap was 14.7 MB at the start and 10.7 MB at the end. Draws stayed at 45 to 56 and triangles under 21,000, inside the low-quality budget. Most 20 s windows had a p99 and a maximum of 16.8 ms. The first window had a p99 of 83 ms and a maximum of 200 ms, and three later windows reached 67 ms.

Race start: the first event zone compiled a shader during play and blocked a frame for 30 to 39 ms. `WorldView.warmShaders()` now draws late materials with the first frame, and the profile no longer shows that compile. Other slow frames in the first seconds had no matching WebGL calls and little main-thread work. They also occur on the old build, up to 450 ms, and their cause was not identified.

Time from Start race to the first frames, 1280×720, medium quality, computer under heavy load: 0.5 to 1.1 s before and 0.5 to 1.6 s after on the GPU (8 starts each). With software rendering, which the Playwright suite uses, two starts each took 3.8 and 4.4 s before and 7.4 and 5.3 s after.

## V11 sample, 2026-12-31

Method: Playwright Chromium, production preview, 1280×720, Bot Race countryside, low quality, `?perf=1`.

| Asset | Gzip size |
| --- | --- |
| Menu JS | 71.05 kB |
| CSS | 7.63 kB |

Race drive sample: FPS 49, 22.5 ms, 45 draws, 18,958 tris, 11 chunks, 19 bodies, quality low. This is not 60 Hz panel certification.

## Environment

- Date: 2026-12-30
- Machine: Windows desktop
- Graphics: Intel Graphics where previously identified
- Production preview: `http://127.0.0.1:4173`
- Host note: earlier blank-page sampling on this machine measured about 32 Hz `requestAnimationFrame` cadence
- Overlay: V2 samples used `?perf=1`

## V2 baseline, before V2 code changes

| Asset | Gzip size |
| --- | --- |
| Menu JS | 30.42 KB |
| CSS | 4.30 KB |
| Game chunk, including inlined Rapier WASM | 1,680.39 KB |
| Vehicle view JS | 139.13 KB |

1080p headed Chromium countryside sample: 32.00 FPS mean, frame p50 31.2 ms, p95 31.6 ms, p99 31.7 ms, distance 79 m, heap 18.6 MB. Draw calls were NOT RUN because the production overlay was disabled.

## Production transfer after V2

From the latest `pnpm build`:

| Asset | Gzip size |
| --- | --- |
| Menu JS | 41.68 KB |
| CSS | 4.47 KB |
| Garage preview JS | 0.77 KB |
| Vehicle view JS | 139.59 KB |
| Game chunk, including inlined Rapier WASM | 1,684.95 KB |

Menu transfer remains under the 300 KB compressed target. First-play transfer, including the game and vehicle-view chunks, stays under the 5 MB compressed target.

## V2 play samples

Method: headed Chromium, 1920×1080, production preview with `?perf=1`.

| Sample | Result |
| --- | --- |
| Countryside after 18 s gas | Distance 278 m, FPS 32, Draws 85, Tris 11400, Chunks 12, Bodies 18, Quality low |
| Jungle after 3.5 s gas | Distance 39 m, FPS 32, Draws 89, Tris 11296, Chunks 10, Bodies 12, Quality low |
| Volcanic after 3.5 s gas | Distance 42 m, FPS 32, Draws 85, Tris 12494, Chunks 11, Bodies 17, Quality low |

Adaptive quality dropped to low because this host’s ~31 ms frame cadence exceeds the 24 ms slow threshold. Manual quality override still works.

These samples match the host cadence observed earlier. They do **not** confirm the 60 FPS desktop target.

Low-quality draw calls stayed under 100 and triangles stayed under 150,000 in the recorded samples.

## Restarts and soak

Method: production preview, headed Chromium, 1920×1080, `?perf=1`, `tests/e2e/measure.mjs`, after the latest V2 build.

Play sample at the start of that measurement:

| Metric | Result |
| --- | --- |
| Frames | 127 |
| Mean FPS | 31.88 |
| Frame time p50 | 31.2 ms |
| Frame time p95 | 31.7 ms |
| Frame time p99 | 31.8 ms |
| Distance | 77 m |
| Overlay | FPS 32, Draws 93, Tris 12872, Chunks 12, Bodies 17, Quality low |

- 20 pause/restart cycles completed with no console or page errors.
- Restart heap samples stayed between 19,070,627 and 22,301,631 bytes.
- The 10-minute soak completed with no console or page errors.
- Soak heap samples stayed between 15,109,549 and 23,196,514 bytes.
- Soak overlay samples, when the HUD was visible, showed Draws 83–85, Tris 11480–11544, Chunks 12, Bodies 16, Quality low, FPS 32.
- Empty HUD samples occurred on the results screen between runs.
- Hold-gas soak samples often showed about 223–228 m before a results screen. A separate 18 s hold-gas sample reached 278 m. A results screen observed during the soak showed 384 m after a rollover.

These heap values are `performance.memory.usedJSHeapSize` snapshots. They are not a proof of zero leaks.

## V4 baseline, 2026-12-31, before V4 code changes

Production preview countryside drive, stock Trail Jeep, `?perf=1&debug=1`:

| Sample | Result |
| --- | --- |
| After ~4 s gas | 49 m, overlay FPS 50, Frame 20.0 ms, Draws 98, Tris 15816, Chunks 11, Bodies 14, Quality medium |
| Later | 107 m, Draws 40, Tris 6254, Quality medium |

Build: menu JS 41.93 KB gzip, CSS 4.56 KB gzip, garage 1.08 KB, vehicle view 152.57 KB, game 1,685.23 KB. Unit tests: 57 passed.

## V4 after implementation, 2026-12-31

Build: menu JS 44.01 KB gzip, CSS 4.56 KB gzip, garage 1.08 KB, vehicle view 152.57 KB, game 1,686.87 KB. Menu transfer remains under 300 KB compressed. First-play transfer remains under 5 MB compressed.

| Check | Result |
| --- | --- |
| Low-quality ferry drive | Overlay FPS 100, Frame 10.0 ms, Draws 88, Tris 13854, Chunks 12, Bodies 17, Quality low |
| 1920×1080 play sample | 400 frames, mean FPS 100.00, p50 10.0 ms, p95 10.1 ms, p99 10.1 ms, distance 78 m, overlay Draws 120, Tris 20074, Quality high |
| 30 pause/restart cycles | Completed, errors `[]`. Restart heap 23,287,597–33,180,041 bytes |
| 30 garage/career/restart cycles | Completed, errors `[]`. Heap 21,125,335–36,239,260 bytes |
| 30-minute soak, final build | Completed, errors `[]`. Live overlay samples stayed FPS 100 / Quality high. Heap 15,556,472–36,660,420 bytes, last sample 16,512,189. Hold-gas runs repeatedly reached 762 m. After about 19 minutes, later samples were empty HUD on results screens between retries |

The first 30-minute soak, taken before the ferry mesh merge, later dropped to overlay FPS 10 and Quality low, with low-quality Draws up to 118. After merging ferry geometry, a low-quality sample recorded Draws 88. The later 30-minute soak did not reproduce the FPS 10 drop.

These heap values are `performance.memory.usedJSHeapSize` snapshots. They are not a proof of zero leaks. Overlay FPS 100 / 10.0 ms is the host cadence on this machine; it is not a separate 60 Hz panel certification.

## V5 baseline, 2026-12-31, before V5 code changes

Production preview countryside drive, stock Trail Jeep, `?perf=1&debug=1`:

| Sample | Result |
| --- | --- |
| Hill Challenge finish | 320 m, 24.0 s, gold. Overlay FPS 100, Draws 53–62, Tris 8104–9580, Quality high |
| Adventure later sample | Overlay FPS 50 / 20.0 ms, Draws 59, Tris 9526 |

Build: menu JS 44.01 KB gzip, CSS 4.73 KB gzip, garage 1.09 KB, vehicle view 152.58 KB, game 1,686.87 KB. Unit tests: 66 passed.

## V5 after implementation, 2026-12-31

Build: menu JS 50.57 KB gzip, CSS 4.82 KB gzip, garage 1.09 KB, vehicle view 152.52 KB, game 1,683.65 KB. Menu transfer remains under 300 KB compressed. First-play transfer remains under 5 MB compressed.

| Check | Result |
| --- | --- |
| Low-quality Open Trail sample | Overlay FPS 50, Frame 20.0 ms, Draws 43, Tris 6924, Chunks 12, Bodies 16, Quality low |
| Later low-quality sample | Draws 49, Tris 7492, Quality low |
| 1920×1080 play sample | 331 frames, mean FPS 90.89, p50 10.0 ms, p95 20.1 ms, p99 30.1 ms, distance 77 m, overlay FPS 94, Frame 11.3 ms, Draws 121, Tris 20348, Quality high |
| 30 pause/restart cycles | Completed, errors `[]`. Restart heap 23,492,950–36,185,742 bytes |
| 30 garage/career/restart cycles | Completed, errors `[]`. Heap 20,110,611–35,280,167 bytes |
| 30-minute soak | Completed, errors `[]`. Live overlay samples were mostly FPS 100 / Quality high, with later dips to FPS 50–82. Heap 15,547,811–37,075,398 bytes, last sample 21,533,411. Hold-gas runs repeatedly reached 689 m and later 794 m. Empty HUD samples occurred on results screens between retries. Chunks stayed at 12. Bodies stayed between 15 and 19 |

The V5 1080p play sample kept p50 at 10.0 ms. p95 and p99 were higher than the V4 after-build sample of p95 10.1 ms and p99 10.1 ms. Soak overlay samples later included FPS 50 / 20.9 ms and Quality medium. These host-cadence changes are recorded rather than treated as a 60 Hz panel pass.

These heap values are `performance.memory.usedJSHeapSize` snapshots. They are not a proof of zero leaks. Overlay FPS 100 / 10.0 ms is the host cadence on this machine; it is not a separate 60 Hz panel certification.

Raw soak output: `docs/testing/v5-measure.json`.

## V6 baseline, 2026-12-31, before V6 UI changes

| Check | Result |
| --- | --- |
| `pnpm check` | Passed, 0 errors, 0 warnings |
| `pnpm test` | 77 unit tests passed |
| Build | Menu JS 50.57 KB gzip, CSS 4.82 KB gzip, garage 1.09 KB, vehicle view 152.52 KB, game 1,683.65 KB |

## V6 after implementation, 2026-12-31

Build: menu JS 51.31 KB gzip, CSS 4.92 KB gzip, garage 1.13 KB, vehicle view 152.52 KB, game 1,683.73 KB. Menu transfer remains under 300 KB compressed. First-play transfer remains under 5 MB compressed.

| Check | Result |
| --- | --- |
| Portrait overlay sample | FPS 50, Frame 20.0 ms, Draws 25, Tris 3748, Chunks 9, Bodies 11, Quality low |
| Earlier play overlay sample | Draws 63, Tris 9248, Quality low |
| 1920×1080 play sample | 361 frames, mean FPS 95.35, p50 10.0 ms, p95 20.0 ms, p99 20.1 ms, distance 76 m, overlay FPS 99, Frame 10.1 ms, Draws 121, Tris 20348, Quality high |
| 30 pause/restart cycles | Completed, errors `[]`. Restart heap 23,560,843–37,172,423 bytes |
| 30 garage/career/restart cycles | Completed, errors `[]`. Heap 21,736,230–41,130,618 bytes |
| 30-minute soak | Completed, errors `[]`. Heap 15,185,217–36,688,147 bytes, last sample 20,735,240. Overlay FPS 48–100, Quality high, Draws 88–115. Empty HUD samples occurred on results screens between retries |

The V6 1080p play sample kept p50 at 10.0 ms. p95 stayed at 20.0 ms, similar to the V5 after-build p95 of 20.1 ms. Soak overlay samples later included FPS 48 / 21.5 ms and FPS 50 / 20.5 ms. These host-cadence changes are recorded rather than treated as a 60 Hz panel pass.

Raw soak output: `docs/testing/v6-measure.json`.

These heap values are `performance.memory.usedJSHeapSize` snapshots. They are not a proof of zero leaks. Overlay FPS 50 / 20.0 ms is a host cadence sample; it is not a separate 60 Hz panel certification.

## V7 baseline, 2026-12-31, before V7 code changes

| Check | Result |
| --- | --- |
| `pnpm check` | Passed, 0 errors, 0 warnings |
| `pnpm test` | 77 unit tests passed |
| Build | Menu JS 51.31 KB gzip, CSS 4.92 KB gzip, garage 1.13 KB, vehicle view 152.52 KB, game 1,683.73 KB |
| IDE overlay during climb | FPS 49, Frame 20.7 ms, Draws 101, Tris 16818, Quality low, `?debug=1` |

## V7 after implementation, 2026-12-31

Build: menu JS 51.43 KB gzip, CSS 4.94 KB gzip, garage 1.13 KB, vehicle view 152.57 KB, game 1,684.29 KB. Menu transfer remains under 300 KB compressed. First-play transfer remains under 5 MB compressed.

## V7 bug-pass rebuild, 2026-12-31

Build after lifecycle, career-unlock, and dispose fixes: menu JS 51.54 KB gzip, CSS 4.95 KB gzip, garage 1.17 KB, vehicle view 152.57 KB, game 1,684.46 KB. Live IDE overlay during a 367 m adventure sample: FPS 50, Frame 20.0 ms, Draws 89, Tris 15500, Chunks 12, Quality medium. Host cadence remains about 50 Hz on this machine.

| Check | Result |
| --- | --- |
| Low-quality sample, no debug markers | After 4 s gas: 48 m, overlay FPS 100, Frame 10.0 ms, Draws 98, Tris 15600, Chunks 11, Bodies 16, Quality low |
| Later low-quality overlay | Draws 96, Tris 15312, Quality low |
| Stock challenge drive | Overlay FPS 46–100, Quality medium then high, Draws 113–124 |
| 30 garage/career/restart cycles | Completed, errors `[]`. Heap 22,849,953–50,429,777 bytes |
| 1920×1080 play sample | 400 frames, mean FPS 100.00, p50 10.0 ms, p95 10.1 ms, p99 10.1 ms, distance 77 m, overlay Draws 121, Tris 20348, Quality high |
| 30 pause/restart cycles | Completed, errors `[]`. Restart heap 23,779,087–37,746,751 bytes |
| 30-minute soak | Completed, errors `[]`. Heap 15,798,639–36,130,910 bytes, last sample 35,407,626. Overlay FPS 25–100, Draws 92–119, Tris 14944–20708, Chunks 12. Quality high on 51 overlay samples, medium on 8, low on 1. Empty HUD samples occurred on results screens between retries |

The V7 1080p play sample kept p50 at 10.0 ms and p95/p99 at 10.1 ms. The V6 after-build sample had p95 20.0 ms and p99 20.1 ms. Soak overlay later included one FPS 25 / 45.1 ms / Quality low sample, then recovered. These host-cadence changes are recorded rather than treated as a 60 Hz panel pass.

The soak ran before later visibility-resume, context-loss pause, and IndexedDB fallback fixes. Those fixes were verified separately and did not get a second 30-minute soak.

Raw soak output: `docs/testing/v7-measure.json`.

These heap values are `performance.memory.usedJSHeapSize` snapshots. They are not a proof of zero leaks. Overlay FPS 100 / 10.0 ms is the host cadence on this machine; it is not a separate 60 Hz panel certification.

## V8 baseline, 2026-12-31, before V8 code changes

| Check | Result |
| --- | --- |
| `pnpm check` | Passed, 0 errors, 0 warnings |
| `pnpm test` | 82 unit tests passed |
| Build | Menu JS 51.54 KB gzip, CSS 4.95 KB gzip, garage 1.17 KB, vehicle view 152.57 KB, game 1,684.46 KB |
| Adventure overlay at start | FPS 100, Frame 10.0 ms, Draws 73, Tris 10032, Chunks 9, Bodies 14, Quality high |
| Adventure overlay at 90 m | FPS 93, Frame 11.9 ms, Draws 101, Tris 16400, Chunks 12, Bodies 17, Quality high, `debug=1` markers on |

## V8 after implementation, 2026-12-31

Build: menu JS 52.43 KB gzip, CSS 4.98 KB gzip, garage 1.18 KB, vehicle view 152.58 KB, game 1,686.28 KB. Menu transfer remains under 300 KB compressed. First-play transfer remains under 5 MB compressed.

| Check | Result |
| --- | --- |
| Low-quality sample, no debug markers | After 4 s gas: 49 m, overlay FPS 60, Frame 16.7 ms, Draws 98, Tris 15600, Chunks 11, Bodies 16, Quality low |
| IDE overlay during climb, no debug | FPS 100, Frame 10.0 ms, Draws 99, Tris 16066, Chunks 11, Bodies 16, Quality high |
| Debug collider overlay | Raises draw calls; high-quality debug samples reached Draws 111 |
| 30 restart/menu cycles | Completed, errors `[]`. `docs/testing/v8-lifecycle.json` |
| 30-minute soak | Completed, 1812 s, errors `[]`. Overlay FPS 43–55, Draws 96–115, Quality medium or low. Last sample FPS 53, Frame 20.5 ms, Draws 115, Tris 19972, Quality medium. `docs/testing/v8-soak.json` |

These overlay samples follow this host’s cadence. They are not a separate 60 Hz panel certification.

## V9 after race rendering changes, 2026-12-31

Build: menu JS 56.53 KB gzip, CSS 5.27 KB gzip, garage 1.19 KB, vehicle view 153.15 KB, game 1,691.54 KB. Menu transfer remains under 300 KB compressed. First-play transfer remains under 5 MB compressed.

| Check | Result |
| --- | --- |
| Race drive, 1,000 m Medium, `?perf=1` | DIST 63 m, overlay FPS 44, Frame 26.8 ms, Draws 54, Tris 39854, Chunks 11, Bodies 19, Quality low. `docs/testing/v9-after/race-drive-1280.png` |
| IDE browser portrait race drive, `?perf=1` | DIST 141 m, overlay FPS 32, Frame 31.2 ms, Draws 41, Tris 18584, Chunks 17, Bodies 27, Quality low |
| Earlier race drive before compact low-quality vehicles | Draws 142, Tris 23526, Quality low. That sample exceeded the low-quality draw budget. |
| Countdown before adaptive drop | Overlay FPS 51, Draws 185, Tris 39348, Quality medium |

The later low-quality race sample is under 100 draws and under 150,000 triangles. Overlay FPS follows this host’s cadence and is not a 60 Hz panel certification. A 10 km race soak was not run.

## Not measured

| Check | Status |
| --- | --- |
| Mid-range mobile FPS | NOT RUN |
| Real phone touch session | NOT RUN |
| 60 Hz desktop confirmation | NOT RUN |
| Gamepad hardware | NOT RUN |
