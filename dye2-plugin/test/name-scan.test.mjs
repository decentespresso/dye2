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
// The cache survives the failed scan, and gains the recipe name the scan did manage to read.
assert.deepEqual(down.cachedNames('baristaName'), ['Zoe', 'Mark']);

// Shots reachable: the scan wins, and the names already cached are folded in, not dropped.
const fetchUp = async (url) => {
  const u = new URL(url, 'http://x');
  if (u.pathname.endsWith('/shots')) {
    return { ok: true, status: 200, json: async () => ({ items: [{ workflow: { context: { baristaName: 'Ann' } } }], total: 1 }) };
  }
  return { ok: true, status: 200, json: async () => [] };
};
const up = new Function('fetch', 'localStorage', devApiScript + '\nreturn { distinctNames, cachedNames };')(fetchUp, localStorage);
// Scanned names first, then everything the cache already held ('Zoe' from the recipe read
// above, 'Mark' from before any of this).
assert.deepEqual(await up.distinctNames('baristaName'), ['Ann', 'Zoe', 'Mark']);
assert.deepEqual(up.cachedNames('baristaName'), ['Ann', 'Zoe', 'Mark'], 'cached for the next page');
// A scan that failed must not be the answer for the rest of the page: the memo has to go, so
// the next ask tries again. scanNames catches its own requests and resolves null rather than
// rejecting, so a .catch() on the memo never fired and one unlucky request at page load left
// every combo on its cached list until the next navigation.
{
  let shotsUp = false;
  const flaky = async (url) => {
    const u = new URL(url, 'http://x');
    if (u.pathname.endsWith('/shots')) {
      if (!shotsUp) throw new Error('fetch failed');
      return { ok: true, status: 200, json: async () => ({ items: [{ workflow: { context: { baristaName: 'Ida' } } }], total: 1 }) };
    }
    return { ok: true, status: 200, json: async () => [] };
  };
  const api = new Function('fetch', 'localStorage', devApiScript + '\nreturn { distinctNames };')(flaky, localStorage);
  assert.equal(await api.distinctNames('baristaName'), null, 'first ask: shots down');
  shotsUp = true;
  assert.deepEqual(await api.distinctNames('baristaName'), ['Ida', 'Ann', 'Zoe', 'Mark'], 'the next ask retries');
}

// Names typed on edit-shot before the shared combo existed live under the old keys.
{
  const legacyStore = { dye_baristaNames: JSON.stringify(['Otto']) };
  const ls = { getItem: (k) => (k in legacyStore ? legacyStore[k] : null), setItem: (k, v) => { legacyStore[k] = v; } };
  const api = new Function('fetch', 'localStorage', devApiScript + '\nreturn { cachedNames };')(fetchUp, ls);
  assert.deepEqual(api.cachedNames('baristaName'), ['Otto'], 'the pre-combo store is still read');
}

// With the shots unreachable, the names the saved recipes carry are still cached for the seed.
{
  const emptyStore = {};
  const ls = { getItem: (k) => (k in emptyStore ? emptyStore[k] : null), setItem: (k, v) => { emptyStore[k] = v; } };
  const shotsDown = async (url) => {
    if (new URL(url, 'http://x').pathname.endsWith('/shots')) throw new Error('fetch failed');
    return { ok: true, status: 200, json: async () => [{ barista: 'Rae' }] };
  };
  const api = new Function('fetch', 'localStorage', devApiScript + '\nreturn { distinctNames, cachedNames };')(shotsDown, ls);
  assert.equal(await api.distinctNames('baristaName'), null);
  assert.deepEqual(api.cachedNames('baristaName'), ['Rae'], 'recipe names survive a failed scan');
}

console.log('name-scan: ok', store.dye_names_baristaName);
