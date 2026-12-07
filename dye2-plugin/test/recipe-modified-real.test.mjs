// The user's real recipe shapes (device-bugs plan, FIX 2.1): does the `*` flip?
import assert from 'node:assert/strict';
import { recipeModified, deriveSelection, withMachineSettings, machineFields, resolveRecipeFromHistory } from '../src/utils/workflow-record.ts';

const wfBase = () => ({
  context: { targetDoseWeight: 18, targetYield: 36, grinderSetting: '20.30',
    extras: { basketId: null, basketName: null, rpm: 19, dye: { v: 1, recipeId: 'be96' } } },
  profile: { title: 'p', steps: [{ temperature: 88 }] },
  steamSettings: { targetTemperature: 165, duration: 1, flow: 16.0, stopAtTemperature: 0 },
  hotWaterData: { targetTemperature: 80, duration: 30, volume: 15, flow: 8 },
  rinseData: { targetTemperature: 25, duration: 17, flow: 10 },
});
// the live be96feb2 row: only dose and drink are held; the rest are mode strings / equipment.
const slotless = () => ({ id: 'be96', stripSlot: null,
  dashboardVariables: { dose: 18, drink: 36, steamMode: 'flow', hotWaterMode: 'vol',
    equipmentIds: ['x'], equipmentNames: ['wdt tool'], equipmentCustom: {} } });
// a legacy row 1: holds grind, rpm, brewC, steamFlowMls, flushS, hotWaterMl, mode strings.
const legacy = () => ({ id: '1', stripSlot: 1,
  dashboardVariables: { dose: 18, drink: 36, brewC: 90, steamMode: 'flow', steamFlowMls: 0.8,
    flushS: 10, hotWaterMode: 'vol', hotWaterMl: 215, grind: 10, rpm: 500, basketId: null },
  workflow: { profile: { title: 'x' } } });

assert.equal(recipeModified(slotless(), wfBase()), false, 'untouched: no star');
for (const [label, mut] of [
  ['dose', (w) => { w.context.targetDoseWeight = 19; }],
  ['drink', (w) => { w.context.targetYield = 40; }],
]) {
  const w = wfBase(); mut(w);
  assert.equal(recipeModified(slotless(), w), true, `slotless recipe: ${label} moved -> modified`);
  const d = deriveSelection(w, { recipes: [slotless()], favourites: [] });
  assert.deepEqual(d, { kind: 'recipe', id: 'be96', modified: true });
}
// a field the recipe does not hold never stars it
const w2 = wfBase(); w2.context.grinderSetting = '25'; w2.context.extras.rpm = 99;
assert.equal(recipeModified(slotless(), w2), false, 'unheld grind/rpm do not star');

// legacy row: each held field flips it
const mk = (f) => { const w = wfBase(); w.context.targetDoseWeight = 18; w.context.targetYield = 36; w.context.grinderSetting = '10';
  w.context.extras.rpm = 500; w.profile.steps[0].temperature = 90; w.steamSettings = { targetTemperature: 165, flow: 0.8 };
  w.rinseData = { duration: 10 }; w.hotWaterData = { volume: 215 }; f && f(w); return w; };
assert.equal(recipeModified(legacy(), mk()), false, 'legacy row matching its own fields: no star');
for (const [label, f] of [
  ['grind', (w) => { w.context.grinderSetting = '11'; }],
  ['rpm', (w) => { w.context.extras.rpm = 400; }],
  ['brewC', (w) => { w.profile.steps[0].temperature = 91; }],
  ['steamFlow', (w) => { w.steamSettings.flow = 1.2; }],
  ['flushS', (w) => { w.rinseData.duration = 12; }],
  ['hotWaterMl', (w) => { w.hotWaterData.volume = 200; }],
]) assert.equal(recipeModified(legacy(), mk(f)), true, `legacy: ${label} moved -> modified`);
console.log('ok   recipeModified / deriveSelection flip for the real recipe shapes');

// The DE1-only flush pair (dye2: permanent ` *` on the tablet). No workflow carries flushTemp /
// flushFlow — they are read from GET /machine/settings and overlaid (DE1_ONLY) — and the arm the
// plugin takes at apply time holds the overlaid values. Comparing that arm against the raw
// workflow's rinseData is comparing two different things: on the tablet the DE1 reported
// flushTemp 25 while the live workflow's rinseData.targetTemperature was 90, so flushTempC read
// as "moved since arming" from the apply's own first event and the pill starred for good.
{
  const de1 = { flushTemp: 25, flushFlow: 6 };
  const live = wfBase();                       // rinseData.targetTemperature 25 here...
  live.rinseData = { targetTemperature: 90, duration: 17, flow: 6 };   // ...90 as Decaid serves it
  const armed = { ...machineFields(withMachineSettings(wfBase(), de1)), basketId: null };
  assert.equal(armed.flushTempC, 25, 'the arm holds the DE1 value, not the workflow rinse temp');

  assert.equal(
    recipeModified(slotless(), withMachineSettings(live, de1), armed), false,
    'overlaid live workflow: nothing moved, so no star',
  );
  // What the bug looked like, kept as the reason the overlay is not optional.
  assert.equal(
    recipeModified(slotless(), live, armed), true,
    'raw workflow vs an overlaid arm: flushTempC reads as moved',
  );
  // A real flush change still stars a recipe that holds flushS.
  const moved = withMachineSettings(live, { flushTemp: 25, flushFlow: 6 });
  moved.rinseData = { ...moved.rinseData, duration: 25 };
  assert.equal(recipeModified(legacy(), moved, armed), true, 'a held flush time still stars');
}
// A recipe whose KV row is gone is rebuilt from the shot that carried its id, and its
// dashboardVariables come from that shot's own workflow -- raw, never overlaid. Keeping the
// DE1-only flush pair in there put a permanent ` *` on it the moment the live workflow was
// overlaid for comparison, with no row left for a save to clear.
{
  const de1 = { flushTemp: 25, flushFlow: 6 };
  const shotWf = wfBase();
  shotWf.rinseData = { targetTemperature: 90, duration: 17, flow: 6 };
  shotWf.context.extras.dye.recipeId = 'hist-1';
  const fakeFetch = async () => ({ ok: true, status: 200, json: async () => ({ items: [{ workflow: shotWf }] }) });
  const row = await resolveRecipeFromHistory(fakeFetch, 'hist-1', 'http://x/api/v1');
  assert.ok(row, 'the shot carrying the id resolves a row');
  for (const k of ['flushTempC', 'flushFlowMls']) {
    assert.ok(!(k in row.dashboardVariables), k + ' is not the shot\'s to report');
  }
  const live = { ...shotWf };
  const armed = { ...machineFields(withMachineSettings(shotWf, de1)), basketId: null };
  assert.equal(recipeModified(row, withMachineSettings(live, de1), armed), false, 'history row: no star');
  // The flush TIME is a real workflow field, so a move in it still stars the row.
  const moved = withMachineSettings({ ...live, rinseData: { ...live.rinseData, duration: 25 } }, de1);
  assert.equal(recipeModified(row, moved, armed), true, 'a moved flush time still stars');
}

console.log('recipe-modified-real: ok');
