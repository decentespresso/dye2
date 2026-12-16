/**
 * A recent pinned from auto-fav-edit ("Always display on Dashboard") is saved as its own row;
 * the recent it came from must then leave the strip, or the same favourite shows twice.
 * Run: npm test
 */
import assert from 'node:assert/strict';
import { dropPinnedRecents, assignSlots } from '../src/utils/recent-favs.ts';

const wf = (coffee, grinderId) => ({ profile: { title: 'P' }, context: { coffeeName: coffee, coffeeRoaster: 'R', grinderId } });
const recents = [
  { id: 'recent:1', auto: true, workflow: wf('Kenya', 'g1') },
  { id: 'recent:2', auto: true, workflow: wf('Brazil', 'g1') },
];
const pinned = { id: 'af1', favSlot: 1, alwaysOnDashboard: true, workflow: wf('Kenya', 'g1') };

const kept = dropPinnedRecents(recents, [pinned]);
assert.deepEqual(kept.map((r) => r.id), ['recent:2']);
assert.deepEqual(assignSlots(kept, [pinned]).map((r) => [r.id, r.favSlot]), [['recent:2', 2]]);

// Set to No -> the recent goes too; shown but holding no slot -> the recent stays.
assert.deepEqual(dropPinnedRecents(recents, [{ ...pinned, favSlot: null, alwaysOnDashboard: false }]).map((r) => r.id), ['recent:2']);
assert.equal(dropPinnedRecents(recents, [{ ...pinned, favSlot: null }]).length, 2);
// A saved row with no usable workflow drops nothing.
assert.equal(dropPinnedRecents(recents, [{ id: 'x', favSlot: 2 }]).length, 2);
console.log('fav-pin-dedupe: ok');
