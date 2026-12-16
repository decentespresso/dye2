// A recipe is never placed on the R strip automatically. save-recipe without a slot saves to the
// library (stripSlot null) and leaves every other row's slot alone; an explicit slot is honoured
// and the previous holder is demoted, not deleted. Runs the built bundle (npm run build first).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = readFileSync(new URL('../../dye2.reaplugin/plugin.js', import.meta.url), 'utf8');
const wf = { context: { coffeeName: 'Ethiopia', finalBeverageType: 'milk',
  extras: { rpm: 500, note: 'n', lockRatio: true, beanJournal: { gear: {} }, streamlineBean: {} } },
  profile: { title: 'Adaptive', steps: [] } };

async function save(recipes, body) {
  const kv = { recipes };
  const fetchFn = async (url, init) => {
    const m = /\/store\/dye2\.reaplugin\/(\w+)$/.exec(String(url));
    const method = (init && init.method) || 'GET';
    if (m && method === 'POST') { kv[m[1]] = JSON.parse(init.body); return { ok: true, status: 200, json: async () => ({}) }; }
    if (m) return { ok: true, status: 200, json: async () => (kv[m[1]] === undefined ? null : kv[m[1]]) };
    if (/\/workflow$/.test(String(url))) return { ok: true, status: 200, json: async () => wf };
    return { ok: false, status: 404, json: async () => null };
  };
  const context = vm.createContext({ console, setTimeout, clearTimeout, fetch: fetchFn });
  new vm.Script(src, { filename: 'plugin.js' }).runInContext(context);
  const plugin = context.createPlugin({ log() {}, emit() {}, storage() {} });
  const res = await plugin.__httpRequestHandler({ requestId: '1', method: 'POST', endpoint: 'save-recipe', body });
  return { res, rows: kv.recipes };
}

const held = [1, 2, 3, 4, 5].map((n) => ({ id: 'r' + n, name: 'R' + n, stripSlot: n }));

{
  const { res, rows } = await save(held.map((r) => ({ ...r })), null);
  assert.equal(res.status, 200, 'all five slots held and no slot asked: still saves (no 409)');
  assert.equal(rows.length, 6);
  assert.equal(rows[5].stripSlot, null, 'new recipe is library-only');
  assert.deepEqual(rows.slice(0, 5).map((r) => r.stripSlot), [1, 2, 3, 4, 5], 'no other row changed slot');
  // Only what a recipe apply may write is saved: Streamline refuses an apply carrying anything else.
  const ctx = rows[5].workflow.context;
  assert.equal(ctx.coffeeName, 'Ethiopia');
  assert.equal(ctx.finalBeverageType, undefined);
  assert.deepEqual(Object.keys(ctx.extras).sort(), ['dye', 'rpm']);
}
{
  const { rows } = await save([{ id: 'a', stripSlot: null }], { name: 'X' });
  assert.equal(rows[1].stripSlot, null, 'free slots exist, none is claimed');
}
{
  const { rows } = await save(held.map((r) => ({ ...r })), { slot: 9 });
  assert.equal(rows[5].stripSlot, null, 'invalid slot -> library');
  assert.deepEqual(rows.slice(0, 5).map((r) => r.stripSlot), [1, 2, 3, 4, 5]);
}
{
  const { res, rows } = await save(held.map((r) => ({ ...r })), { slot: 3 });
  assert.equal(res.status, 200);
  assert.equal(rows[5].stripSlot, 3, 'explicit slot honoured');
  const prev = rows.find((r) => r.id === 'r3');
  assert.ok(prev && prev.stripSlot === null, 'previous holder kept in the library, slot cleared');
  assert.equal(rows.length, 6, 'nothing deleted');
  assert.deepEqual(rows.filter((r) => r.id !== 'r3' && r.id !== rows[5].id).map((r) => r.stripSlot), [1, 2, 4, 5]);
}
console.log('ok   save-recipe: no slot -> library, explicit slot honoured, holder demoted');

// auto-fav-edit: SAVE TO RECIPE always writes a NEW recipes[] row (library only, no stripSlot),
// and nothing else; the F-strip pin saves when it is tapped.
{
  const page = readFileSync(new URL('../src/pages/auto-fav-edit.ts', import.meta.url), 'utf8');
  assert.ok(!/afe-fav-num\$\{n === 1/.test(page), 'no button is rendered active');
  assert.ok(page.includes('Assign Fav Number'), 'picker label is left as it is');
  assert.ok(page.includes('>SAVE TO RECIPE<'), 'the save button says where it saves');
  assert.ok(/await updateRecipe\(newId\('recipe'\), \{/.test(page), 'SAVE creates a new recipe row');
  assert.ok(!/stripSlot\s*[:=]/.test(page), 'nothing on this page targets a recipe strip slot');
  assert.ok(!page.includes('REPLACE RECIPE'), 'no recipe-replace confirm left on this page');
  // The pin saves on the tap itself, not on SAVE: SAVE TO RECIPE only makes the recipe.
  assert.ok(/highlightSlot\(btn\.dataset\.idx === '0' \? \(getAssignedSlot\(\) \|\| await nextFreeFavSlot\(\)\) : null\);\s*queuePinSave\(\);/.test(page),
    'Yes pins the next free cell (No unpins) and saves at once');
  assert.ok(/setAlwaysDisplay\(!was\);\s*queuePinSave\(\);/.test(page), 'a number tap saves at once');
  const savePin = page.match(/async function savePin\(\) \{[\s\S]*?\n\}/)[0];
  assert.ok(/updateAutoFavourite\(currentFav\.id, \{ \.\.\.currentFav, \.\.\.pin \}\)/.test(savePin),
    'a saved favourite gets only its pin changed');
  assert.ok(/createAutoFavourite\(\{ \.\.\.collectFavData\(\), \.\.\.pin \}\)/.test(savePin), 'pinning a recent makes it a real row');
  assert.ok(/recent-favs', \{ method: 'POST' \}/.test(savePin), 'and asks for a strip recompute');
  const saveBtn = page.match(/el\('afe-save-btn'\)\?\.addEventListener[\s\S]*?\n  \}\);/)[0];
  assert.ok(!/AutoFavourite\(/.test(saveBtn), 'SAVE TO RECIPE does not write the favourite');

  // The pin target: lowest 1..4 no SAVED favourite holds; recents never block one; all four
  // held means the leftmost cell, whose holder SAVE's takeSlot then frees.
  const src = page.match(/async function nextFreeFavSlot\(\) \{[\s\S]*?\n\}/)[0];
  const pick = (favs) => new Function('getAutoFavourites', 'FAV_SLOT_MAX',
    src + '; return nextFreeFavSlot;')(async () => favs, 4)();
  assert.equal(await pick([]), 1, 'empty strip: the first cell');
  assert.equal(await pick([{ favSlot: 1 }, { favSlot: 3 }]), 2, 'the lowest cell no saved row holds');
  assert.equal(await pick([{ favSlot: 1, auto: true }, { favSlot: 2, auto: true }]), 1, 'recents do not block a pin');
  assert.equal(await pick([{ favSlot: 1 }, { favSlot: 2 }, { favSlot: 3 }, { favSlot: 4 }]), 1,
    'all four held: overwrite the leftmost');
  assert.equal(await pick([{ favSlot: null }, { favSlot: 1 }]), 2, 'an unpinned favourite holds nothing');
}
console.log('ok   auto-fav-edit: SAVE adds a library recipe, and pins the favourite when Yes');
