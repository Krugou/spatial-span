# Spatial Span

A browser-based Corsi block-tapping game for visuospatial memory. Watch the blocks light up, then tap them back in the same order, or backward.

**Play:** https://krugou.github.io/spatial-span/

- Starts at 3 blocks. After a correct recall you choose to stay at that length or go one longer; two misses in a row at the same length remove one. A session ends after the third step-down.
- **Threshold** is the average, over the step-downs, of the length just below the one you missed twice.
- **Practice** never ends, allows one replay per round, and does not affect your saved results.
- English and Finnish. Results stay in your browser (`localStorage`).

This is a game, not a clinical test.

## Development

```sh
npm install
npm run dev
npm test
npm run build
```

Pushes to `main` deploy to GitHub Pages.
