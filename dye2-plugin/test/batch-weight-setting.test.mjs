/**
 * dye2#55: the manifest setting that turns the batch-weight decrement off, and the gate
 * in plugin.ts that honours it. The two have to agree on the key name or the switch in
 * Decaid's plugin settings does nothing. Run: npm test
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const manifest = JSON.parse(readFileSync(new URL('../manifest.src.json', import.meta.url), 'utf8'));
const src = readFileSync(new URL('../src/plugin.ts', import.meta.url), 'utf8');

const schema = manifest.settings.decrementBatchWeight;
assert.ok(schema, 'the manifest declares the setting');
assert.equal(schema.type, 'boolean');
assert.equal(schema.default, true, 'on by default: nothing changes for anyone who ignores it');

// onLoad reads the manifest key, and shotStored checks the flag before decrementing.
assert.match(src, /settings\.decrementBatchWeight !== false/,
  'onLoad treats a missing key as the default (true)');
const ev = src.slice(src.indexOf('event.name === "shotStored"'));
const gate = ev.slice(0, ev.indexOf('decrementBatchForShot'));
assert.match(gate, /&& decrementBatchWeight\)/, 'shotStored gates decrementBatchForShot on the flag');

console.log('batch-weight-setting ok');
