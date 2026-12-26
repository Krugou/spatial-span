import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dateFrom, hatFor } from '../src/season.ts';

const noon = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);

test('hats follow the calendar', () => {
  assert.equal(hatFor(noon(2026, 12, 26)), 'santa');
  assert.equal(hatFor(noon(2026, 12, 6)), 'tophat');
  assert.equal(hatFor(noon(2027, 1, 5)), 'santa');
  assert.equal(hatFor(noon(2027, 1, 6)), null);
  assert.equal(hatFor(noon(2027, 5, 1)), 'student');
  assert.equal(hatFor(noon(2027, 6, 25)), 'flowers'); // Midsummer Eve 2027 is a Friday
  assert.equal(hatFor(noon(2027, 6, 26)), 'flowers');
  assert.equal(hatFor(noon(2027, 6, 19)), null);
  assert.equal(hatFor(new Date(2027, 5, 26, 3)), 'nightcap');
});

test('a date in the address replaces the real one', () => {
  assert.equal(dateFrom('?date=2027-05-01', noon(2026, 12, 26)).getMonth(), 4);
  assert.equal(dateFrom('?date=nonsense', noon(2026, 12, 26)).getMonth(), 11);
});
