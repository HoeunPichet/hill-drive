Local V12 work is in progress and not released.

Verified locally:
- Race puddles span the track. Lane obstacle signatures match on every default race seed. Obstacle generation is independent of chunk visit order.
- Stock adventure bike wedged on countryside adventure ferry `o-39` at 948.8 m. Motorcycle chassis clearance was raised. Stock and upgraded catalog vehicles now finish 1,000 m adventure on every biome in unit tests.
- Upgraded dirt bike flipped on snow rock `o-9` at 230 m. Short-launch recovery now lets that bike finish 1,000 m. A held-throttle long jump can still complete a flip.
- Revival duration is 1 second in unit tests. Live debug-drop revival showed `Revival 1.0 s` and cleared within 2.5 s.
- Pause Return to Main Menu works with confirm/cancel and engine disposal.
- All six new vehicle classes drove on countryside adventure in Playwright Chromium.
- Achievement catalog is 116. Records UI showed 49 / 116.
- `pnpm check`, `pnpm test` (173), `pnpm build`, and Playwright 24/24 passed on the rebuilt preview.

Still open:
- Maps not declared defect-free; `#63`–`#69` need full live re-verification
- `#12` device / gamepad / 60 Hz
- 10 km race and soak
- Models still read as blocky

Do not close V12 issues until those gates are actually run. Local fixes are not released until committed and deployed.
