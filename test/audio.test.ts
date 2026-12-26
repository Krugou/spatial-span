import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_VOLUME, volumeGain } from '../src/audio.ts';

test('volume is silent at zero, unchanged at the default and rises in between', () => {
  assert.equal(volumeGain(0), 0);
  assert.equal(volumeGain(DEFAULT_VOLUME), 1);
  assert.ok(volumeGain(0.3) < volumeGain(0.5) && volumeGain(1) > 1);
});
