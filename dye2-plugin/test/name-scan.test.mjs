/**
 * A name scan that cannot reach the shots must report null (so a combo keeps its seeded list)
 * and must not overwrite the cached names with an empty array. Run: npm test
 */
import assert from 'node:assert/strict';
const { devApiScript } = await import('../src/utils/dev-api.ts');

const store = { dye_names_baristaName: JSON.stringify(['Mark']) };
const localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = v; },
};

// Shots unreachable, recipes fine.
const fetchDown = async (url) => {
  if (new URL(url, 'http://x').pathname.endsWith('/shots')) throw new Error('fetch failed');
  return { ok: true, status: 200, json: async () => [{ barista: 'Zoe' }] };
};
const down = new Function('fetch', 'localStorage', devApiScript + '\nreturn { distinctNames, cachedNames };')(fetchDown, localStorage);
assert.equal(await down.distinctNames('baristaName'), null, 'a failed scan reports null, not []');
assert.deepEqual(down.cachedNames('baristaName'), ['Mark'], 'the cache survives a failed scan');

// Shots reachable: the scan wins, and the names already cached are folded in, not dropped.
const fetchUp = async (url) => {
  const u = new URL(url, 'http://x');
  if (u.pathname.endsWith('/shots')) {
    return { ok: true, status: 200, json: async () => ({ items: [{ workflow: { context: { baristaName: 'Ann' } } }], total: 1 }) };
  }
  return { ok: true, status: 200, json: async () => [] };
};
const up = new Function('fetch', 'localStorage', devApiScript + '\nreturn { distinctNames, cachedNames };')(fetchUp, localStorage);
assert.deepEqual(await up.distinctNames('baristaName'), ['Ann', 'Mark']);
assert.deepEqual(up.cachedNames('baristaName'), ['Ann', 'Mark'], 'the scan is cached for the next page');
console.log('name-scan: ok', store.dye_names_baristaName);
