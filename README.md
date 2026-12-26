# Krugou's Spatial Span

A browser-based Corsi block-tapping game for visuospatial memory. Watch the blocks light up, then tap them back in the same order, or backward.

**Play:** https://krugou.github.io/spatial-span/

- Starts at 3 blocks. After a correct recall you choose to stay at that length or go one longer; two misses in a row at the same length remove one. A session ends after the third step-down.
- **Threshold** is the average, over the step-downs, of the length just below the one you missed twice.
- **Practice** never ends, allows one replay per round, and does not affect your saved results.
- **Color chain** is a second, more colorful mode: one sequence that grows by a block each round and speeds up, three lives, and a score with a streak multiplier.
- **Daily** gives everyone the same board and sequences each day: one try, three misses, a day streak, and a result you can share.
- A progress chart in History shows your longest span and threshold over time.
- Installable, and playable offline after the first visit.
- **Keyboard mode** puts a letter on every block so you can play without a mouse. Arrow keys with Space or Enter always work.
- Generated background music for each mode, with separate switches and volumes for music and sound.
- Three sequence speeds for Classic and Color chain; the daily challenge always runs at normal speed.
- English and Finnish. Results stay in your browser (`localStorage`).

This is a game, not a clinical test.

## Development

```sh
npm install
npm run dev
npm test
npm run build
```

Pushes to `main` deploy to GitHub Pages. [semantic-release](https://semantic-release.gitbook.io/) sets the version and release notes from the commit messages; the version is shown under "How to play".
