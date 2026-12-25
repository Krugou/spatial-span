import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advanceChain, chainTiming, extend, multiplier, newChain } from '../src/chain.ts';

test('score grows with length and streak', () => {
  let c = newChain();
  for (const n of [2, 3, 4]) c = advanceChain(c, n, true);
  assert.equal(c.score, 90);
  assert.equal(multiplier(c), 2);
  c = advanceChain(c, 5, true);
  assert.equal(c.score, 190);
  assert.equal(c.longest, 5);
});

test('a miss costs a life and the streak, not the score', () => {
  let c = newChain();
  for (const n of [2, 3, 4]) c = advanceChain(c, n, true);
  c = advanceChain(c, 5, false);
  assert.deepEqual([c.lives, c.streak, c.score, c.longest], [2, 0, 90, 4]);
});

test('extending keeps the chain, stays in range and never repeats back to back', () => {
  let seq: number[] = [];
  for (let i = 0; i < 2000; i++) {
    const next = extend(seq, 9);
    assert.deepEqual(next.slice(0, -1).slice(-3), seq.slice(-3));
    seq = next;
  }
  assert.ok(seq.every((b, i) => b >= 0 && b < 9 && b !== seq[i - 1]));
  assert.equal(new Set(seq).size, 9);
});

test('playback never gets faster than the floor', () => {
  assert.deepEqual(chainTiming(60), { lit: 260, gap: 140 });
});
