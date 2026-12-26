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

## The blocks have opinions

Between rounds, never while you are watching or recalling a sequence. Spoilers below, or [watch them all in a row](https://krugou.github.io/spatial-span/?showgags=true).

- **Somebody is looking:** wait 8 seconds and the blocks open their eyes.
- **Hiccups:** tap the same block six times.
- **Dizzy blocks:** change the mode, recall order or switches six times in a hurry.
- **A quiet walk:** leave the mouse alone for 20 seconds and one block sneaks off, until you catch it.
- **The cat** falls asleep on a block after 45 seconds, and leaves when you are back.
- **The penguin** slides past after about 1 correct Classic round in 12.
- **The title** takes a memory test when you click it, and **the version number** in "How to play" falls in a heap.
- **Hats** for December, Independence Day, vappu and Midsummer, and nightcaps after midnight. Try [`?date=2027-05-01`](https://krugou.github.io/spatial-span/?date=2027-05-01).

With reduced motion turned on in your system, most of them stay away. The cat and the penguin are visiting from [Krugou's Alchemy Sort](https://krugou.github.io/alchemy-sort/).

## Development

```sh
npm install
npm run dev
npm test
npm run build
```

Pushes to `main` deploy to GitHub Pages. [semantic-release](https://semantic-release.gitbook.io/) sets the version and release notes from the commit messages; the version is shown under "How to play".
