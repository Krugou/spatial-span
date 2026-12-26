import assert from 'node:assert/strict';
import { test } from 'node:test';
import { progress, ticks } from '../src/chart.ts';
import type { Direction, Session } from '../src/store.ts';

const session = (at: number, direction: Direction, maxSpan: number, threshold: number | null): Session =>
  ({ at, direction, maxSpan, threshold, correct: 1, rounds: 2 });

test('progress keeps one recall order, oldest first, with gaps for missing values', () => {
  const history = [session(3, 'forward', 6, 5.3), session(2, 'reverse', 4, 3), session(1, 'forward', 0, null)];
  assert.deepEqual(progress(history, 'forward'), [
    { at: 1, span: null, threshold: null },
    { at: 3, span: 6, threshold: 5.3 },
  ]);
  assert.equal(progress(history, 'reverse').length, 1);
});

test('ticks are whole numbers that surround the data', () => {
  assert.deepEqual(ticks([4, 5.3, 6]), [3, 4, 5, 6, 7]);
  for (const values of [[1], [0, 1], [2, 19], [5, 5]]) {
    const out = ticks(values);
    assert.ok(out.length <= 7 && out.every(Number.isInteger));
    assert.ok(out[0]! <= Math.min(...values) && out.at(-1)! > Math.max(...values));
  }
});
