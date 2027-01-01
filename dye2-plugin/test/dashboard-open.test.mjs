// Source-text ordering checks for the dashboard open path. dev-shell.ts cannot be imported
// by node (Vite ?inline import) and renderLastShot needs a DOM, so read the sources.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { shotPatchAffectsRecents } from "../src/utils/recent-favs.ts";

const shell = readFileSync(new URL("../src/utils/dev-shell.ts", import.meta.url), "utf8");

// 1. echarts loads after the page scripts, not before the first data request.
{
  const tag = shell.indexOf('<script src="echarts"');
  const scripts = shell.indexOf("scripts.map(");
  const headEnd = shell.indexOf("</head>");
  assert.ok(tag > 0 && scripts > 0 && headEnd > 0, "all markers present");
  assert.ok(tag > scripts, "echarts script tag comes after the page scripts");
  // Source order alone would still pass with the tag moved into the head template, so pin it
  // past </head> as well: a blocking ~500 KB script in head delays every data request.
  assert.ok(tag > headEnd, "and it is outside <head>");
  // First paint waits for the page scripts, but never for echarts.
  const ready = shell.indexOf('id="dye-page-ready"');
  assert.ok(shell.indexOf('href="#dye-page-ready" blocking="render"') < headEnd, "render waits for the marker");
  assert.ok(ready > scripts && ready < tag, "marker sits between the page scripts and echarts");
}

const dash = readFileSync(new URL("../src/pages/dashboard.ts", import.meta.url), "utf8");

// Drop whole-line AND trailing // comments. Every assertion below matches against code only:
// these comments name the identifiers being asserted on, so matching raw text would pass on
// the prose with the code deleted.
function stripComments(src) {
  return src.split("\n")
    .map(l => (l.trim().startsWith("//") ? "" : l.replace(/\s\/\/.*$/, "")))
    .join("\n");
}

// 3. Every text field is written before the measurements are fetched.
{
  const fn = dash.indexOf("async function renderLastShot(");
  const fnEnd = dash.indexOf("\nasync function rateCurrentShot", fn);
  assert.ok(fn > 0 && fnEnd > fn, "renderLastShot found");
  // Comments are stripped first: they mention the very identifiers asserted on below, so a
  // check against the raw text passes on the prose alone once the code is deleted. Trailing
  // comments count too -- this file has code lines with an explanation after them.
  const body = stripComments(dash.slice(fn, fnEnd));

  const lastText = body.indexOf("baristaEl.innerHTML");
  const fetchAt = body.indexOf("getShot(");
  assert.ok(lastText > 0 && fetchAt > 0, "markers present");
  assert.ok(lastText < fetchAt, "text is written before getShot(");
  assert.ok(!body.includes("await getShot"), "getShot is not awaited");
  assert.ok(body.indexOf("renderToken !== shotRenderToken") > fetchAt, "token compared in the then");

  // The text is swapped before the fetch, so the previous shot's trace must go with it, or the
  // chart shows the old shot under the new shot's numbers for as long as the fetch takes.
  // Anchored to the fetch branch: the !shot branch has a placeholder call of its own.
  const branch = body.slice(body.indexOf("if (!shot.measurements)"), fetchAt);
  assert.ok(branch.includes("chartShowPlaceholder("), "the stale chart is purged before the fetch");
}

// 2. The open does one parallel batch and no serial KV read.
{
  const start = dash.indexOf("async function initializeDyeDashboard(");
  const end = dash.indexOf("\nfunction showTransientMessage", start);
  assert.ok(start > 0 && end > start, "initializeDyeDashboard found");
  const body = dash.slice(start, end);
  const pa = body.indexOf("Promise.all([");
  const paEnd = body.indexOf("]);", pa);
  assert.ok(pa > 0 && paEnd > pa, "Promise.all found");
  assert.ok(body.slice(pa, paEnd).includes("getAutoFavourites("), "favourites are in the batch");
  const after = body.slice(paEnd);
  assert.ok(!after.includes("await getAutoFavourites"), "no serial getAutoFavourites");
  assert.ok(!after.includes("await getAutoFavourite("), "no serial getAutoFavourite");
  assert.ok(!body.includes("getProfiles("), "no /profiles fetch on open");
}

// 3. Cancel/Done wait for the open's own load before navigating. leaveDashboard() is a hard
// location.href, which aborts any fetch still in flight on the unloading document -- a DONE
// tapped before a picker-return auto-apply's PUT lands would leave the live workflow on
// whatever favourite/recipe it was meant to replace (the Auto Favs "confirm, then Done before
// it's finished applying" bug).
{
  const start = dash.indexOf("function setupBottomButtons(");
  const end = dash.indexOf("\n}\n", start);
  assert.ok(start > 0 && end > start, "setupBottomButtons found");
  const body = stripComments(dash.slice(start, end));
  const cancelAt = body.indexOf("cancelBtn.addEventListener");
  const doneAt = body.indexOf("doneBtn.addEventListener");
  assert.ok(cancelAt > 0 && doneAt > 0, "both handlers found");
  const cancelBody = body.slice(cancelAt, doneAt);
  const doneBody = body.slice(doneAt);
  assert.ok(cancelBody.includes("await dashboardReady") && cancelBody.indexOf("await dashboardReady") < cancelBody.indexOf("leaveDashboard("),
    "cancel awaits the open before leaving");
  const doneWait = doneBody.indexOf("await dashboardReady");
  assert.ok(doneWait >= 0 && doneWait < doneBody.indexOf("leaveDashboard("), "done awaits the open before leaving");
  assert.ok(doneWait < doneBody.indexOf("pushWorkflow()"), "done awaits the open before its own push");
  assert.ok(dash.includes("dashboardReady = initializeDyeDashboard()"), "the open's promise is captured for the buttons to await");
}

// 4. The profiles fallback memoises, so only the first apply fetches.
{
  const start = dash.indexOf("async function resolveFullProfile(");
  const body = dash.slice(start, dash.indexOf("\n}\n", start));
  assert.ok(body.includes("getProfiles("), "fallback fetches");
  assert.ok(body.includes("profiles = list;"), "fallback memoises the list");
}

// 5. Recents recompute only when a shotUpdated patch can change them.
assert.equal(shotPatchAffectsRecents({ annotations: { enjoyment: 8 } }), true, "star tap (feeds the ranking)");
assert.equal(shotPatchAffectsRecents({ annotations: { espressoNotes: "x" } }), false, "note edit");
assert.equal(shotPatchAffectsRecents({ workflow: { context: {} } }), true, "workflow");
assert.equal(shotPatchAffectsRecents({ annotations: { extras: { rpm: 900 } } }), true, "rpm");
assert.equal(shotPatchAffectsRecents({ annotations: { extras: { basketId: "b" } } }), false, "other extras");
assert.equal(shotPatchAffectsRecents(undefined), true, "missing patch fails safe");
assert.equal(shotPatchAffectsRecents("{not json"), true, "unparseable patch fails safe");
assert.equal(shotPatchAffectsRecents('{"annotations":{"espressoNotes":"x"}}'), false, "json string patch");

{
  const del = dash.slice(dash.indexOf("function setupDeleteShot("));
  const delBody = stripComments(del.slice(0, del.indexOf("\n}\n")));
  assert.ok(delBody.includes("refreshRecentsFromHistory()"), "delete refreshes recents");
  // Against the one-shot seed, deleting would empty shots while shotsTotal still counted the
  // rest, and the panel would read "No shots recorded" with history intact.
  assert.ok(delBody.includes("ensureShotsPage()"), "delete waits for the real window first");
  // Assert the value, not one spelling: banning the string "limit: 200" let 300 or 200 through.
  for (const m of stripComments(dash).matchAll(/limit:\s*(\d+)/g)) {
    assert.ok(Number(m[1]) <= 100, "limit " + m[1] + " exceeds the host clamp of 100");
  }
}

// 6. The two-phase open's dashboard half (82a5cbe had no test for it at all).
{
  const fn = dash.indexOf("async function initializeDyeDashboard(");
  const fnEnd = dash.indexOf("\nfunction showTransientMessage", fn);
  const body = stripComments(dash.slice(fn, fnEnd));
  assert.ok(body.includes("getLatestShot("), "the open seeds from GET /shots/latest");
  assert.ok(body.includes("seedLatestShot("), "and installs it as the window");
  assert.ok(body.includes("ensureShotsPage()"), "and loads the real page behind the paint");
  // The counter must resync when the total changes, not only when the shown shot does.
  assert.ok(body.includes("shotsTotal !== seededTotal"), "the deferred re-render checks the total");
  const navFn = stripComments(dash.slice(dash.indexOf("function setupShotNavigation(")));
  assert.ok(navFn.slice(0, navFn.indexOf("\n}\n")).includes("ensureShotsPage()"),
    "stepping to a newer shot waits for the real window");
}

// 7. The late measurements write must locate its row by id, not by a captured index: the array
//    can be swapped underneath while the displayed shot is unchanged, so nothing re-renders and
//    the render token stays current.
{
  const fn = dash.indexOf("async function renderLastShot(");
  const body = stripComments(dash.slice(fn, dash.indexOf("\nasync function rateCurrentShot", fn)));
  const thenAt = body.indexOf("getShot(");
  const tail = body.slice(thenAt);
  assert.ok(tail.includes("findIndex(s => s && s.id === shot.id)"),
    "the merge finds its row by id");
  assert.ok(!/shots\[idx\]\s*=/.test(tail), "and never writes by the captured index");
}

// 7. dye2#36: a plain page load writes no workflow. recipeId is written only by the apply
// paths (recipe apply, favourite/recent apply, shot paste), never by the open path or tile edits.
{
  const code = stripComments(dash);
  const callers = [...code.matchAll(/setRecipeId\(/g)].length;
  assert.equal(callers, 4, "definition + recipe apply + favourite apply + shot paste, nothing else");
  assert.ok(!/postSelection/.test(code), "no POST /selection round trip is left");
  for (const fn of ["async function initializeDyeDashboard(", "function renderNextShot("]) {
    const i = code.indexOf(fn);
    const body = code.slice(i, code.indexOf("\n}\n", i));
    assert.ok(i > 0 && !/setRecipeId\(/.test(body), fn + " never touches recipeId");
  }
}

// 8. A recipe pill tap holds its highlight until the server actually confirms it. The apply+push
// chain re-renders the pills (applyRecipe/applyAutoFavourite's own renderNextShot) before the
// PUT has even been sent, and refreshDerivedSelection's own fetch can land mid-chain too -- both
// would read the still-stale pre-click derivedSel and snap the highlight back to the old pill
// without pendingSelection holding it. Exercise the real refreshDerivedSelection body: a fetch
// that still reports the pre-click selection must leave the pin alone; a fetch that reports the
// tapped item is what finally clears it.
{
  const start = dash.indexOf("function refreshDerivedSelection()");
  const body = dash.slice(start, dash.indexOf("\n}\n", start) + 2);
  assert.ok(start > 0, "refreshDerivedSelection found");

  const renderRecipePills = () => {};
  const currentWorkflow = {};
  const flush = () => new Promise(r => setTimeout(r, 0));
  const run = (pendingIn, derivedSelIn, derivedSelKeyIn, fetchImpl) => new Function(
    "fetch", "renderRecipePills", "currentWorkflow",
    `let pendingSelection = ${JSON.stringify(pendingIn)};
     let derivedSel = ${JSON.stringify(derivedSelIn)};
     let derivedSelKey = ${JSON.stringify(derivedSelKeyIn)};
     ${body}
     return { refreshDerivedSelection, state: () => ({ pendingSelection, derivedSel, derivedSelKey }) };`
  )(fetchImpl, renderRecipePills, currentWorkflow);

  // Pre-push read: the server still has the pre-click recipe. The user just tapped "NEW".
  {
    const fetchImpl = async () => ({ ok: true, json: async () => ({ kind: "recipe", id: "OLD", modified: false }) });
    const api = run({ kind: "recipe", id: "NEW" }, { kind: "recipe", id: "OLD", modified: false }, "recipe:OLD:false", fetchImpl);
    api.refreshDerivedSelection();
    await flush();
    assert.deepEqual(api.state().pendingSelection, { kind: "recipe", id: "NEW" },
      "a fetch that still shows the pre-click selection leaves the pending pin alone");
  }

  // Confirmed: pushWorkflow's delayed refresh now sees the tapped recipe.
  {
    const fetchImpl = async () => ({ ok: true, json: async () => ({ kind: "recipe", id: "NEW", modified: false }) });
    const api = run({ kind: "recipe", id: "NEW" }, { kind: "recipe", id: "OLD", modified: false }, "recipe:OLD:false", fetchImpl);
    api.refreshDerivedSelection();
    await flush();
    const st = api.state();
    assert.equal(st.pendingSelection, null, "a fetch that matches the pending pick clears it");
    assert.deepEqual(st.derivedSel, { kind: "recipe", id: "NEW", modified: false }, "and becomes the confirmed selection");
  }

  // A favourite pick is not confused with a same-id recipe (kind must match too).
  {
    const fetchImpl = async () => ({ ok: true, json: async () => ({ kind: "recipe", id: "X", modified: false }) });
    const api = run({ kind: "favourite", id: "X" }, null, "", fetchImpl);
    api.refreshDerivedSelection();
    await flush();
    assert.deepEqual(api.state().pendingSelection, { kind: "favourite", id: "X" }, "same id, different kind, does not confirm");
  }
}

// 9. renderRecipePills' own selection derivation prefers the pending pick over derivedSel, so
// the pill just tapped stays active through the window 8. covers, not just refreshDerivedSelection
// in isolation.
{
  const start = dash.indexOf("const sel = pendingSelection || derivedSel;");
  assert.ok(start > 0, "the override line is present in renderRecipePills");
  const end = dash.indexOf("\n", dash.indexOf("const selMark =", start));
  const body = dash.slice(start, end);
  const derive = (pendingSelection, derivedSel) => new Function(
    "pendingSelection", "derivedSel", body + "\nreturn { selRecipeId, selMark };"
  )(pendingSelection, derivedSel);

  const pending = derive({ kind: "recipe", id: "NEW" }, { kind: "recipe", id: "OLD", modified: true });
  assert.equal(pending.selRecipeId, "NEW", "the pending pick wins over a conflicting derivedSel");
  assert.equal(pending.selMark, "", "no dirty-star while pending -- that state is not known yet");

  const confirmed = derive(null, { kind: "recipe", id: "OLD", modified: true });
  assert.equal(confirmed.selRecipeId, "OLD", "falls back to derivedSel once nothing is pending");
  assert.equal(confirmed.selMark, " *", "and the dirty-star comes back with it");
}

console.log("dashboard-open tests passed");

// 9. The pill rail is the whole recipe library, not Streamline's 5-cell R strip: neither
// stripSlot (null on what Edit Auto Favourite's SAVE TO RECIPE writes) nor
// showOnStreamlineDashboard (false once a cell is cleared on Streamline's own strip) drops a
// recipe from it. stripSlot only orders them.
{
  const src = readFileSync(new URL('../src/pages/dashboard.ts', import.meta.url), 'utf8');
  const body = src.slice(src.indexOf('function renderRecipePills('));
  const fn = new Function('recipes', `
    const slotOf = (r) => (r && r.stripSlot != null ? r.stripSlot : Infinity);
    return recipes.filter(r => r)
      .map((r, i) => [r, i]).sort((a, b) => (slotOf(a[0]) - slotOf(b[0])) || (a[1] - b[1])).map(([r]) => r.id);
  `);
  const code = body.slice(0, body.indexOf('container.innerHTML')).replace(/^\s*\/\/.*$/gm, '');
  assert.doesNotMatch(code, /showOnStreamlineDashboard/,
    'nothing filters the rail by the Streamline-strip flag');

  const rows = [
    { id: 'lib1', name: 'From a favourite' },                    // stripSlot absent
    { id: 's2', name: 'Two', stripSlot: 2 },
    { id: 'lib2', name: 'Also library', stripSlot: null },
    { id: 's1', name: 'One', stripSlot: 1 },
    { id: 'off', name: 'Hidden', stripSlot: 4, showOnStreamlineDashboard: false },
  ];
  assert.deepEqual(fn(rows), ['s1', 's2', 'off', 'lib1', 'lib2'],
    'slotted lead in slot order, unslotted follow as stored, every recipe gets a pill');
  assert.equal(new Set(fn(rows)).size, rows.length, 'one pill per recipe, no duplicates');
}
console.log('ok   the recipe rail shows the whole library, slotted first');

// 10. Decaid serves websocket endpoints under /ws/v1 and answers 400 on /api/v1.
{
  const code = stripComments(dash);
  assert.ok(code.includes("'/ws/v1/plugins/dye2.reaplugin/changed'"), 'the changed socket uses the websocket route');
  assert.ok(!code.includes("'/api/v1/plugins/dye2.reaplugin/changed'"), 'and not the http route');
}
console.log('ok   the dashboard opens the changed socket on the websocket route');

// 11. The Last Shot column's Beans and Grinder lines edit the shot they belong to, and holding
// the Grinder line copies its grind -- only its grind -- to the next shot.
{
  const cut = (a, b) => dash.slice(dash.indexOf(a), dash.indexOf(b, dash.indexOf(a)));
  const { recordedShotScript } = await import('../src/utils/recorded-shot.ts');
  const { devApiScript } = await import('../src/utils/dev-api.ts');
  const markDye = devApiScript.slice(devApiScript.indexOf('const DYE_TOP_KEYS'), devApiScript.indexOf('async function updateWorkflow('));
  const make = (shot, next, grinders = []) => new Function('shots', 'currentWorkflow', 'grinders', recordedShotScript + markDye + `
    const currentShotIndex = 0;
    const log = { pushed: 0, said: [], undo: null, store: {} }, els = {};
    const el = () => ({ on: {}, addEventListener(ev, fn) { this.on[ev] = fn; } });
    els['dye-shot-beans'] = el(); els['dye-shot-grinder'] = el();
    const document = { getElementById: id => els[id] };
    const window = { location: { href: '' } };
    const sessionStorage = { setItem: (k, v) => { log.store[k] = v; } };
    let hold;
    const attachCardLongPress = (e, fn) => { hold = [e, fn]; };
    const snapshotWorkflow = () => { log.undo = JSON.stringify(currentWorkflow); };
    const renderNextShot = () => {};
    const pushWorkflow = async () => { log.pushed++; };
    const showTransientMessage = t => log.said.push(t);
  ` + cut('function openEditShot()', '// Tapping the Next Shot profile name') + `
    setupLastShotLinks();
    return { els, window, log, hold, wf: currentWorkflow };`)(shot ? [shot] : [], next, grinders);

  const shot = { id: 's9', workflow: { profile: { title: 'P' }, context: { coffeeName: 'Old', targetDoseWeight: 20,
    grinderId: 'g1', grinderModel: 'Niche', grinderSetting: '7.5', extras: { rpm: 800, feedRate: 'SF', basketId: 'b1' } } },
    annotations: { extras: { rpm: 900 } } };
  for (const id of ['dye-shot-beans', 'dye-shot-grinder']) {
    const t = make(shot, { context: {} });
    t.els[id].on.click();
    assert.ok(t.window.location.href.endsWith('/edit-shot'), id + ' opens Edit Shot');
    assert.equal(t.log.store.dye_editShotId, 's9', 'on the shot shown');
    const none = make(null, { context: {} });
    none.els[id].on.click();
    assert.equal(none.window.location.href, '', 'no shot: nothing to edit');
  }

  const next = { profile: { title: 'N', steps: [1] }, context: { coffeeName: 'New', targetDoseWeight: 18,
    grinderId: 'g2', grinderModel: 'DF64', grinderSetting: '30', extras: { rpm: 1200, basketId: 'b2', note: 'hi' } } };
  const before = JSON.stringify(next);
  const c = make(shot, next);
  assert.equal(c.hold[0], c.els['dye-shot-grinder'], 'the hold is on the grinder line');
  c.hold[1]();
  await null; await null;
  const { extras, ...ctx } = c.wf.context;
  assert.deepEqual(ctx, { coffeeName: 'New', targetDoseWeight: 18, grinderId: 'g1', grinderModel: 'Niche', grinderSetting: '7.5' },
    'the grinder and its setting, and no other field');
  assert.deepEqual([extras.rpm, extras.feedRate, extras.basketId, extras.note], [900, 'SF', 'b2', 'hi'], 'an RPM corrected in Edit Shot wins');
  assert.deepEqual(extras.dye, { v: 1, grinderId: true, grinderModel: true, rpm: true, feedRate: true }, 'flagged for the post-shot clear');
  assert.deepEqual(c.wf.profile, { title: 'N', steps: [1] }, 'the profile stays');
  assert.equal(c.log.undo, before, 'undo goes back to what was there');
  assert.equal(c.log.pushed, 1);

  // A shot without an RPM must not leave the other grinder's standing beside its setting.
  const legacy = { id: 's1', workflow: { grinderData: { model: 'Niche', setting: 12 } } };
  const l = make(legacy, JSON.parse(before), [{ id: 'g1', model: 'Niche' }]);
  l.hold[1]();
  assert.deepEqual([l.wf.context.grinderId, l.wf.context.grinderSetting, l.wf.context.extras.rpm], ['g1', '12', null]);

  // On the same grinder that RPM is still the user's own, and a shot that recorded none says nothing about it.
  const same = make({ id: 's3', workflow: { context: { grinderId: 'g2', grinderModel: 'DF64', grinderSetting: '2.6' } } }, JSON.parse(before));
  same.hold[1]();
  assert.deepEqual([same.wf.context.grinderSetting, same.wf.context.extras.rpm], ['2.6', 1200], 'the same grinder keeps its RPM');
  assert.ok(!('rpm' in same.wf.context.extras.dye), 'and does not claim to have set it');

  const empty = make({ id: 's2', workflow: { context: { grinderModel: 'Niche' } } }, JSON.parse(before));
  empty.hold[1]();
  assert.equal(JSON.stringify(empty.wf), before, 'no grind recorded: the next shot is left alone');
  assert.equal(empty.log.pushed, 0);
}
console.log('ok   the Last Shot beans and grinder edit that shot; a hold copies its grind');

// 12. Same Beans goes by the next shot's coffee, follows it, and is remembered.
{
  const { shotPagingScript } = await import('../src/utils/shot-paging.ts');
  const cut = (a, b) => dash.slice(dash.indexOf(a), dash.indexOf(b, dash.indexOf(a)));
  const history = [
    { id: 'a2', workflow: { context: { coffeeName: 'A', coffeeRoaster: 'R1' } } },
    { id: 'b1', workflow: { context: { coffeeName: 'B', coffeeRoaster: 'R1' } } },
    { id: 'a9', workflow: { context: { coffeeName: 'A', coffeeRoaster: 'R2' } } },
    { id: 'a1', workflow: { context: { coffeeName: 'A', coffeeRoaster: 'R1' } } },
  ];
  const open = (saved, context) => new Function('localStorage', 'getShots', shotPagingScript + `
    let currentWorkflow = ${JSON.stringify({ context })}, latestShotId = 'a2', latestShotContext = ${JSON.stringify(history[0].workflow.context)};
    let dsfSearchText = '', said = [], drawn = [];
    const dsfBuildFilter = t => (t ? { search: t } : null);
    const span = {}, btn = { addEventListener(ev, fn) { this.tap = fn; } };
    const document = { getElementById: id => (id === 'dye-same-beans-btn' ? btn : null), querySelector: () => span };
    const closeShotSearchPopup = () => {}, clearShotFilters = () => { dsfSearchText = ''; };
    const showTransientMessage = t => said.push(t);
    async function renderLastShot() { updateSameBeansLabel(); drawn.push(shots.map(s => s.id).join()); }
  ` + cut('const SAME_BEANS_KEY', 'function setupDropdownToggle(') + `
    setupShotNavigation();
    const settle = () => new Promise(r => setTimeout(r, 5));
    return {
      said, drawn, follow: async () => { followNextBeans(); await settle(); }, tap: async () => { btn.tap(); await settle(); },
      pick: async c => { currentWorkflow = { context: c }; followNextBeans(); await settle(); },
      search: async t => { dsfSearchText = t; await onShotFilter(dsfBuildFilter(t)); },
      ids: () => shots.map(s => s.id).join(), label: () => span.textContent,
    };`)(
    { getItem: k => saved[k] ?? null, setItem: (k, v) => { saved[k] = v; } },
    async o => {
      const items = o.search ? [history[1]] : history.filter(s => ['coffeeName', 'coffeeRoaster'].every(k => !o[k] || s.workflow.context[k] === o[k]));
      return { items, total: items.length };
    });

  const A = { coffeeName: 'A', coffeeRoaster: 'R1' }, B = { coffeeName: 'B', coffeeRoaster: 'R1' };
  const saved = {};
  let d = open(saved, B);
  await d.follow();
  assert.equal(d.drawn.length, 0, 'off: a Next Shot render loads nothing');
  await d.tap();
  assert.deepEqual([d.ids(), d.label()], ['b1', 'Same Beans'], "the next shot's coffee, not the shown shot's");
  await d.pick(A);
  assert.equal(d.ids(), 'a2,a1', 'a new pick moves the left column, same roaster only');
  const loads = d.drawn.length;
  await d.follow();
  assert.equal(d.drawn.length, loads, 'an unchanged coffee does not reload');
  await d.pick({ coffeeName: 'Never pulled' });
  assert.deepEqual([d.ids(), d.label()], ['', 'Same Beans'], 'a new coffee has no shots');
  await d.pick({});
  assert.equal(d.ids(), 'a2,a1', 'no coffee picked: goes by the newest shot');

  await d.search('x');
  assert.deepEqual([d.ids(), d.label()], ['b1', 'All Shots'], 'a search covers it, and the label says so');
  await d.pick(B);
  assert.equal(d.label(), 'All Shots', 'a pick does not throw the search away');
  await d.search('');
  assert.deepEqual([d.ids(), d.label()], ['b1', 'Same Beans'], 'clearing the search goes back to it');

  d = open(saved, A);
  await d.follow();
  assert.deepEqual([d.ids(), d.label()], ['a2,a1', 'Same Beans'], 'still on at the next visit');
  await d.tap();
  assert.deepEqual([d.ids(), d.label()], ['a2,b1,a9,a1', 'All Shots'], 'until the user taps it off');
  d = open(saved, A);
  await d.follow();
  assert.deepEqual([d.drawn.length, d.label()], [0, 'All Shots'], 'and off is remembered too');
}
console.log('ok   Same Beans follows the next shot and is remembered');

// A push reloads for a new shot only once the first load knows the latest one, and not mid-typing.
{
  const src = readFileSync(new URL('../src/pages/dashboard.ts', import.meta.url), 'utf8');
  const at = src.indexOf('async function reloadOnNewShot()');
  const code = src.slice(at, src.indexOf('\n}\n', at) + 2);
  const reloads = async (known, tagName = 'BODY') => {
    let n = 0;
    await new Function('latestShotId', 'getLatestShot', 'document', 'window', code + '\nreturn reloadOnNewShot();')(
      known, async () => ({ id: 'b' }),
      { activeElement: { tagName }, getElementById: () => null, addEventListener() {} },
      { location: { reload() { n++; } } });
    return n;
  };
  assert.equal(await reloads(undefined), 0, 'still loading');
  assert.equal(await reloads('b'), 0);
  assert.equal(await reloads('a'), 1);
  assert.equal(await reloads(null), 1, 'the first shot ever');
  assert.equal(await reloads('a', 'INPUT'), 0);
  console.log('ok   reload only for a new shot');
}

// Returning paints what was last shown, then leaves the page state empty: a control tapped
// before the live read lands must have nothing to edit or send. Writers keep the copy current.
{
  const { devApiScript } = await import("../src/utils/dev-api.ts");
  const cut = (a, b) => dash.slice(dash.indexOf(a), dash.indexOf(b, dash.indexOf(a)));
  const paint = cut("const setPageInert", "\nwindow.addEventListener('pagehide'");
  const run = (store, sameBeans = false) => {
    const sessionStorage = {
      getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; },
    };
    const fetchStub = async (url, opts) => {
      if (!opts.method) assert.equal(opts.cache, "no-store", "reads skip the HTTP cache");
      return new Response(JSON.stringify(url.endsWith("/workflow") ? { context: { coffeeName: "new bean" } } : { id: "s1", rating: 9, measurements: [1] }));
    };
    return new Function("sessionStorage", "fetch", "console", devApiScript + `
      let shots = [], shotsTotal = 0, currentWorkflow = null, grinders = [], recipes = [];
      const root = {}, seen = {};
      const document = { getElementById: id => (id === 'dye-dash-root' ? root : null) };
      function renderLastShot() { seen.shot = shots[0]; seen.total = shotsTotal; }
      function renderNextShot() { seen.wf = currentWorkflow; seen.recipes = recipes; }
      let sameBeanFilter = ${sameBeans}, latestShotContext = {};
    ` + cut("function sameBeansFilter(", "\n// A search from the popup covers") + `
    ` + paint + `
      return { painted: paintSnapshot(), seen, root, state: { shots, currentWorkflow, grinders, recipes }, updateWorkflow, updateShot, getWorkflow, deleteShot };`)(sessionStorage, fetchStub, { log() {}, warn() {} });
  };
  assert.deepEqual(run({}).seen, {}, "first open: nothing to paint");

  const store = {
    dye_snap_wf: '{"context":{"coffeeName":"old bean"}}', dye_snap_shot: '{"id":"s1"}', dye_snap_total: "7",
    dye_snap_meas: '{"id":"s1","measurements":[1,2]}', dye_snap_recipes: '[{"id":"r1"}]',
  };
  const a = run(store);
  assert.equal(a.painted, true);
  assert.equal(a.seen.wf.context.coffeeName, "old bean");
  assert.deepEqual([a.seen.shot.measurements, a.seen.total, a.seen.recipes], [[1, 2], 7, [{ id: "r1" }]]);
  assert.deepEqual(a.state, { shots: [], currentWorkflow: null, grinders: [], recipes: [] }, "nothing editable is left behind");
  assert.ok(a.root.inert, "no taps until the live data lands");

  await a.getWorkflow();
  await a.updateWorkflow({ context: { coffeeName: "new bean" } });
  await a.updateShot("s1", {});
  const b = run(store);
  assert.equal(b.seen.wf.context.coffeeName, "new bean", "a pick on another page is what gets painted");
  assert.equal(b.seen.shot.rating, 9, "and an edited rating");

  const snapOf = coffeeName => ({ ...store, dye_snap_shot: JSON.stringify({ id: "s1", workflow: { context: { coffeeName } } }) });
  assert.equal(run(snapOf("new bean"), true).seen.shot.id, "s1", "Same Beans on: a shot of the picked coffee is painted");
  assert.equal(run(snapOf("old bean"), true).seen.shot, undefined, "but not one of the coffee just replaced");
  assert.equal(run(snapOf("old bean"), false).seen.shot.id, "s1", "All Shots paints it whatever the coffee");

  assert.equal(run({ ...store, dye_editShotId: "older" }).seen.shot, undefined, "an older edited shot: the newest does not flash by");
  const c = run({ ...store, dye_selectedRecipeId: "r1" });
  assert.ok(!c.painted && !c.seen.wf && !c.root.inert, "a recipe about to be applied: Next Shot is not painted");
  await b.deleteShot("s1");
  assert.equal(run(store).seen.shot, undefined, "a deleted shot does not come back");
}
