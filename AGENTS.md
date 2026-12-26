# Agent instructions

## Shipping

- **Always push all completed changes directly to the `main` branch.** No feature branches or pull requests.
- **Changes must build cleanly and deploy automatically to GitHub Pages.** Before pushing, run `npm test` and `npm run build`; both must pass with no errors.
- Every push to `main` runs `.github/workflows/deploy.yml`. After pushing, confirm the run succeeded (`gh run watch`) and that the live site loads. If it fails, fix it straight away.

## Project

- Vite + TypeScript, no UI framework and no runtime dependencies beyond the bundled font.
- `src/staircase.ts`: pure rules (length up/down, thresholds, sequences). Covered by `test/`.
- `src/chain.ts`: pure rules for the Color chain mode. Covered by `test/`.
- `src/music.ts`: generated background music, one loop per mode, in the same key as the block tones.
- `src/chart.ts`: the progress chart (SVG) in the History dialog.
- `pwa-plugin.js`: generates the service worker on build. The dev server has none, so test offline behaviour with `npm run build` and `npm run preview`.
- `src/board.ts`: canvas drawing, block layout, and the transparent buttons that take input.
- `src/main.ts`: game flow and UI. `src/audio.ts`: Web Audio. `src/store.ts`: `localStorage`.
- Everything must be playable by keyboard alone, and color must never be the only cue.
- `src/i18n.ts`: all user-facing text. Every string needs both English (`en`) and Finnish (`fi`); never hard-code text elsewhere.
- Keep `base: './'` in `vite.config.ts`, since the site is served from a subpath.
