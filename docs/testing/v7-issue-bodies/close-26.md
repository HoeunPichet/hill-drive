Phase F acceptance is verified locally, with device gates remaining in #12.

Recorded:
- After-build menu JS 51.43 KB gzip, game 1,684.36 KB gzip.
- 1920×1080 play sample: mean FPS 100.00, p95 10.1 ms, Draws 121, Quality high.
- Low-quality sample Draws 98 / Tris 15600, later Draws 96 / Tris 15312.
- 30 garage/career/restart cycles, errors `[]`. Heap 22,849,953–50,429,777 bytes.
- 30-minute soak, errors `[]`. Heap 15,798,639–36,130,910 bytes. Overlay FPS 25–100. One sample dropped to FPS 25 / Quality low, then recovered.
- Hidden tab paused at 6 m and resumed to 18 m after visibility returned.
- Resize kept HUD and pedals visible.
- WebGL context loss opened pause; restore kept pause and HUD.
- Corrupt save loaded the menu with garage currency 0.
- Missing or throwing IndexedDB showed the memory-only warning and still reached the HUD.

The soak ran before the later visibility-resume, context-loss pause, and IndexedDB fallback fixes. Those fixes were verified separately. A second 30-minute soak was not run after them.

Raw output: `docs/testing/v7-measure.json`, `docs/testing/v7-resilience.json`.

This is a local verification. The V7 work is not committed or released. Device/60 Hz/gamepad remain in #12.
