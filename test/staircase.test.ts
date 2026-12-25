import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advance, isFinished, makeSequence, newStaircase, stayAt, threshold } from '../src/staircase.ts';

const run = (results: string) => [...results].reduce((s, r) => advance(s, r === '+'), newStaircase());

test('starts at 3 and grows by one on success', () => {
  assert.equal(newStaircase().length, 3);
  const s = run('++');
  assert.equal(s.length, 5);
  assert.equal(s.maxSpan, 4);
});

test('one miss keeps the length, two in a row lower it', () => {
  assert.equal(run('+-').length, 4);
  const s = run('+--');
  assert.equal(s.length, 3);
  assert.deepEqual(s.drops, [4]);
});

test('a success clears an earlier miss', () => {
  const s = run('-+-');
  assert.equal(s.length, 4);
  assert.equal(s.misses, 1);
  assert.equal(s.drops.length, 0);
});

test('finishes after three step-downs with an averaged threshold', () => {
  const s = run('++--+--+--');
  assert.deepEqual(s.drops, [5, 5, 5]);
  assert.ok(isFinished(s));
  assert.equal(threshold(s), 4);
  assert.equal(s.maxSpan, 4);
});

test('length never falls below 2', () => {
  assert.equal(run('----').length, 2);
  assert.equal(run('------').length, 2);
});

test('sequences avoid repeats, and immediate repeats past the block count', () => {
  for (let i = 0; i < 500; i++) {
    assert.equal(new Set(makeSequence(9, 9)).size, 9);
    const long = makeSequence(25, 9);
    assert.equal(long.length, 25);
    assert.ok(long.every((b, k) => b !== long[k - 1]));
  }
});

test('staying repeats the recalled length without changing the score', () => {
  const up = run('+');
  const s = stayAt(up, 3);
  assert.deepEqual(s, { ...up, length: 3 });
  assert.equal(advance(s, true).maxSpan, 3);
});
