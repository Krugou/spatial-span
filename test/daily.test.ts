import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  boardRandom, currentStreak, dailyFinished, dailyLength, dailyMisses, dailySequence, dailySpan, dayDate, dayKey,
  recordDaily, type Daily,
} from '../src/daily.ts';

const PINNED = [4, 1, 6, 0, 5, 9, 8];
const play = (day: string, marks: string): Daily => ({ day, results: [...marks].map((m) => m === '1') });

test('a date always gives the same challenge, and other dates or attempts differ', () => {
  // Pinned, because changing these would give players different challenges on the same day.
  assert.deepEqual(dailySequence(play('2026-12-26', '1111'), 10), PINNED);
  assert.notDeepEqual(dailySequence(play('2026-12-27', '1111'), 10), PINNED);
  assert.notDeepEqual(dailySequence(play('2026-12-26', '11110'), 10), PINNED);
  // An earlier miss does not change what comes at a later length.
  assert.deepEqual(dailySequence(play('2026-12-26', '10111'), 10), PINNED);
  const values = Array.from({ length: 1000 }, boardRandom('2026-12-26'));
  assert.ok(values.every((v) => v >= 0 && v < 1));
  const mean = values.reduce((a, b) => a + b) / values.length;
  assert.ok(Math.abs(mean - 0.5) < 0.05);
});

test('each correct round adds a block and the third miss ends it', () => {
  const d = play('2026-12-26', '1101');
  assert.deepEqual([dailyLength(d), dailySpan(d), dailyMisses(d), dailyFinished(d)], [6, 5, 1, false]);
  assert.ok(dailyFinished(play('2026-12-26', '110100')));
  assert.equal(dailySpan(play('2026-12-26', '000')), 0);
});

test('the streak grows on consecutive days and ends after a skipped one', () => {
  let s = { last: '', streak: 0, best: 0, played: 0 };
  s = recordDaily(s, play('2026-12-31', '11000'));
  s = recordDaily(s, play('2027-01-01', '1000'));
  assert.deepEqual(s, { last: '2027-01-01', streak: 2, best: 4, played: 2 });
  assert.equal(recordDaily(s, play('2027-01-01', '1111000')), s);
  assert.equal(currentStreak(s, '2027-01-02'), 2);
  assert.equal(currentStreak(s, '2027-01-03'), 0);
  assert.equal(recordDaily(s, play('2027-01-03', '000')).streak, 1);
});

test('day keys survive month ends and clock changes', () => {
  assert.equal(dayKey(dayDate('2027-03-01', -1)), '2027-02-28');
  assert.equal(dayKey(dayDate('2027-03-28', 1)), '2027-03-29');
});
