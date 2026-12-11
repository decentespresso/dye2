// Confirm applies a favourite and a blank recipe is refused. Evals the shared browser script
// with a fake bridge.
import assert from 'node:assert/strict';
const { devApiScript } = await import('../src/utils/dev-api.ts');

function load() {
  const puts = [];
  const api = new Function('fetch', 'console', devApiScript +
    '\nreturn { applyFavouriteWorkflow, recipeSaveBlocker };')(
    async (url, opts) => { puts.push(JSON.parse(opts.body)); return { ok: true, status: 200, json: async () => ({}) }; },
    { log() {}, warn() {} },
  );
  return { api, puts };
}

// CONFIRM: a saved favourite is built from its snapshot, a recent sends its recorded body.
{
  const { api, puts } = load();
  await api.applyFavouriteWorkflow({ id: 'a', snapshot: { dose: 18, drink: 36, coffeeName: 'Kenya' } });
  await api.applyFavouriteWorkflow({ id: 'recent:1', auto: true, snapshot: {}, workflow: { context: { grinderId: null, targetDoseWeight: 17 } } });
  assert.equal(puts[0].context.targetDoseWeight, 18);
  assert.equal(puts[0].context.coffeeName, 'Kenya');
  assert.equal(puts[0].context.extras.dye.recipeId, null, 'a favourite releases the selected recipe');
  assert.equal(puts[1].context.targetDoseWeight, 17);
  assert.equal(puts[1].context.grinderId, null);
}

// Blank recipes are refused; a single value is enough.
{
  const { api } = load();
  const blank = { name: '', dashboardVariables: { steamMode: 'flow', hotWaterMode: 'vol', equipmentIds: [], equipmentCustom: {}, dose: null } };
  assert.equal(api.recipeSaveBlocker(blank), 'ENTER A NAME');
  assert.equal(api.recipeSaveBlocker({ ...blank, name: '  ' }), 'ENTER A NAME');
  assert.equal(api.recipeSaveBlocker({ ...blank, name: 'A' }), 'ADD A VALUE');
  assert.equal(api.recipeSaveBlocker({ name: 'A', dashboardVariables: { grind: 0 } }), null);
}
console.log('ok   favourite confirm, blank recipe guard');
