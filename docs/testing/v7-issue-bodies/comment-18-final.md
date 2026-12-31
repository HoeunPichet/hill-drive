V7 local implementation and verification are complete. The working tree is not committed.

Final local checks: `pnpm check` 0 errors, 81 unit tests, Playwright 6/6, menu JS 51.43 KB gzip, game 1,684.36 KB gzip. 30-minute soak completed with errors `[]`. Hidden-tab resume, context-loss pause, and IndexedDB fallback were verified after the soak.

Release remains NOT READY because #12 device, gamepad, and 60 Hz gates are still unverified. Owner authorization is required before commit, push, merge, or deploy.
