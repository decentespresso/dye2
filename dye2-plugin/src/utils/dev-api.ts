/**
 * Browser-side API client for dev-style pages.
 * Exported as a string to be inlined as a <script> block in served HTML.
 * Covers all functions used by dye.js and dyeDashboard.js.
 */
export const devApiScript = `
// HTML-escape user text before it goes into markup. Every page loads this script first.
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const API_BASE_URL = '/api/v1';

// Every GET. no-store because on history.back() Chrome answers a page's reads from its HTTP
// cache however old, and Decaid sends no cache headers: the page then showed values that had
// changed on the machine since.
function apiGet(url) { return fetch(url, { cache: 'no-store' }); }

// What the dashboard last showed (wf, shot, meas, total, grinders, recipes), so returning to it
// paints a full page at once instead of an empty one while it reads (dashboard.ts paintSnapshot).
// Display only: the live read always follows and is what every edit works on. The writers below
// keep it current, so a value just picked on another page does not flash the old one.
function snapPut(key, value) {
  try { sessionStorage.setItem('dye_snap_' + key, JSON.stringify(value)); }
  catch (e) { try { sessionStorage.removeItem('dye_snap_' + key); } catch (e2) {} }
}
function snapGet(key) {
  try { return JSON.parse(sessionStorage.getItem('dye_snap_' + key)); } catch (e) { return null; }
}

// Every DYE2 page runs inside Decaid's skin WebView, whose console is piped to
// webview_console.log (skin_view.dart onConsoleMessage -> WebViewLogService) and shipped in
// the support package a user sends -- at any app log level, unlike the plugin runtime's
// host.log, which Dart records at FINEST and the default INFO level drops. So the WebView
// console is the channel a bug report actually carries: one '[dye2]' prefix to grep for.
// The file is capped at 1MB and truncated from the front, so log decisions and writes, not
// renders. ponytail: console only -- no ring buffer, no log endpoint; add one if a report
// ever needs the plugin runtime's own lines too.
function dlog(what, detail) {
  try {
    console.log('[dye2] ' + what + (detail === undefined ? '' : ' ' + JSON.stringify(detail)));
  } catch (e) { console.log('[dye2] ' + what); }
}
// Guarded: the tests evaluate this whole string in node, where there is no location.
if (typeof location !== 'undefined') dlog('page', { at: location.pathname + location.search });

async function getBeans(includeArchived = false) {
  const params = includeArchived ? '?includeArchived=true' : '';
  const res = await apiGet(API_BASE_URL + '/beans' + params);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

async function getBeanBatches(beanId, includeArchived = false) {
  const params = includeArchived ? '?includeArchived=true' : '';
  const res = await apiGet(API_BASE_URL + '/beans/' + beanId + '/batches' + params);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

async function getBean(id) {
  const res = await apiGet(API_BASE_URL + '/beans/' + id);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

async function createBean(data) {
  const res = await fetch(API_BASE_URL + '/beans', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

async function updateBean(id, data) {
  const res = await fetch(API_BASE_URL + '/beans/' + id, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

async function deleteBeanBatch(batchId) {
  const res = await fetch(API_BASE_URL + '/bean-batches/' + batchId, { method: 'DELETE' });
  if (!res.ok) throw new Error('HTTP ' + res.status + ': ' + await res.text().catch(() => ''));
}

async function deleteBean(beanId) {
  const res = await fetch(API_BASE_URL + '/beans/' + beanId, { method: 'DELETE' });
  if (!res.ok) throw new Error('HTTP ' + res.status + ': ' + await res.text().catch(() => ''));
}

async function createBeanBatch(beanId, data) {
  const res = await fetch(API_BASE_URL + '/beans/' + beanId + '/batches', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

async function updateBeanBatch(batchId, data) {
  const res = await fetch(API_BASE_URL + '/bean-batches/' + batchId, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

async function getGrinders(includeArchived = false) {
  const params = includeArchived ? '?includeArchived=true' : '';
  const res = await apiGet(API_BASE_URL + '/grinders' + params);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

async function createGrinder(data) {
  const res = await fetch(API_BASE_URL + '/grinders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

async function updateGrinder(id, data) {
  const res = await fetch(API_BASE_URL + '/grinders/' + id, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

async function getWorkflow() {
  const res = await apiGet(API_BASE_URL + '/workflow');
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

/* Streamline clears, after each shot, only the context fields DYE2 flagged in
   context.extras.dye = { v: 1, <field>: true } (streamline_project src/modules/dye-context.js).
   markDye(ctx, keys) flags the \`keys\` this write set on \`ctx\` (a WorkflowContext about to be
   PUT); with no \`keys\` it flags every known field present, for a ctx built fresh by a
   builder. A field written null is DYE2 clearing it, so its flag goes null too. An undefined
   one was not written and is left alone. The plugin runtime never writes these fields, so it
   has no copy of this. */
const DYE_TOP_KEYS = ['beanBatchId', 'coffeeName', 'coffeeRoaster', 'grinderId', 'grinderModel', 'baristaName', 'drinkerName'];
const DYE_EXTRAS_KEYS = ['basketId', 'basketName', 'rpm', 'feedRate', 'note'];
function markDye(ctx, keys) {
  const ex = ctx.extras || {};
  const flags = {};
  for (const k of keys || [...DYE_TOP_KEYS, ...DYE_EXTRAS_KEYS]) {
    const v = DYE_EXTRAS_KEYS.includes(k) ? ex[k] : ctx[k];
    if (v !== undefined) flags[k] = v === null ? null : true;
  }
  if (Object.keys(flags).length) ctx.extras = { ...ex, dye: { ...(ex.dye || {}), v: 1, ...flags } };
  return ctx;
}

async function updateWorkflow(data) {
  /* extras.dye.selection is the retired stored selection (plugin.ts only nulls it, in the
     one-time dye2#36 migration); a whole-workflow PUT carrying a stale copy would bring it
     back, so it never leaves this page. */
  const dye = data && data.context && data.context.extras && data.context.extras.dye;
  if (dye && 'selection' in dye) {
    const { selection, ...rest } = dye;
    data = { ...data, context: { ...data.context, extras: { ...data.context.extras, dye: rest } } };
  }
  const ctx = (data && data.context) || {};
  // A workflow PUT deep-merges on the host (workflow_handler.dart _applyUpdate), so a report
  // needs to show what was sent, not what the page displayed. Steps are summarised by count:
  // a whole profile would swamp the 1MB log, and the count is what tells a stub from a profile.
  dlog('PUT /workflow', {
    keys: Object.keys(data || {}),
    dose: ctx.targetDoseWeight, yield: ctx.targetYield, grind: ctx.grinderSetting,
    bean: ctx.coffeeName, batch: ctx.beanBatchId, grinder: ctx.grinderId,
    profile: data && data.profile ? { id: data.profile.id, title: data.profile.title, steps: (data.profile.steps || []).length } : null,
    dye: (ctx.extras || {}).dye,
  });
  const res = await fetch(API_BASE_URL + '/workflow', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  dlog('PUT /workflow ->', res.status);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const live = await res.json();   // the whole merged workflow, not just what was sent
  snapPut('wf', live);
  return live;
}

async function getShots(opts = {}) {
  const params = new URLSearchParams();
  if (opts.limit) params.set('limit', String(opts.limit));
  if (opts.offset) params.set('offset', String(opts.offset));
  if (opts.order) params.set('order', opts.order);
  if (opts.grinderId) params.set('grinderId', opts.grinderId);
  if (opts.beanId) params.set('beanId', opts.beanId);
  if (opts.beanBatchId) params.set('beanBatchId', opts.beanBatchId);
  if (opts.coffeeName) params.set('coffeeName', opts.coffeeName);
  if (opts.coffeeRoaster) params.set('coffeeRoaster', opts.coffeeRoaster);
  if (opts.profileTitle) params.set('profileTitle', opts.profileTitle);
  if (opts.search) params.set('search', opts.search);
  if (opts.minEnjoyment != null) params.set('minEnjoyment', String(opts.minEnjoyment));
  const query = params.toString() ? '?' + params.toString() : '';
  const res = await apiGet(API_BASE_URL + '/shots' + query);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

async function getLatestShot() {
  const res = await apiGet(API_BASE_URL + '/shots/latest');
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

async function getShot(id) {
  const res = await apiGet(API_BASE_URL + '/shots/' + id);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

async function deleteShot(id) {
  const res = await fetch(API_BASE_URL + '/shots/' + id, { method: 'DELETE' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  if ((snapGet('shot') || {}).id === id) snapPut('shot', null);
}

async function updateShot(id, data) {
  const res = await fetch(API_BASE_URL + '/shots/' + id, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const saved = await res.json();
  const snap = snapGet('shot');
  if (snap && saved && snap.id === saved.id) snapPut('shot', { ...saved, measurements: undefined });
  return saved;
}

/* ── DYE2 plugin KV store: auto-favourites + recipes ──────────────────────────
   The bridge has no /recipes or /auto-favourites REST resource. DYE2 persists each
   collection as a JSON array under one key in the generic plugin KV store, which the
   Streamline dashboard also reads to render its P/F/R strip.
   ponytail: whole-array rewrite per mutation — fine for one tablet's dozens of items;
   move to key-per-item if it ever grows. */
const DYE_KV_NS = 'dye2.reaplugin';

async function kvGetArray(key) {
  const res = await apiGet(API_BASE_URL + '/store/' + DYE_KV_NS + '/' + key);
  if (res.status === 404) return [];
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const val = await res.json();
  return Array.isArray(val) ? val : [];
}

async function kvSetArray(key, arr) {
  const res = await fetch(API_BASE_URL + '/store/' + DYE_KV_NS + '/' + key, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(arr),
  });
  // The KV store is last-write-wins over the whole array (KV_CONTRACT), so the ids and the
  // row count are what a lost-row report turns on.
  dlog('kv write ' + key, { rows: (arr || []).length, ids: (arr || []).map(x => x && x.id), status: res.status });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  if (key === 'recipes') snapPut('recipes', arr);
}

function kvUpsert(arr, item) {
  const i = arr.findIndex(x => x && x.id === item.id);
  if (i >= 0) arr[i] = { ...arr[i], ...item };
  else arr.push(item);
  return arr;
}

function newId(prefix) {
  return (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : prefix + '-' + Date.now();
}

/* ── Filter baskets: same "bridge has no equipment resource" situation as
   recipes/auto-favourites (see bc-map.ts bcMapEquipment) — parked in the KV store. */
/* Archived baskets are set aside, not deleted: they keep working in the shots and recipes
   that name them, but no picker offers one. Same opt-in signature as getGrinders/getBeans,
   so auto-fav-edit and recipe-edit need no filter of their own -- only basket-picker.ts
   passes true, and it is the only place an archived basket is listed (and un-archived). */
async function getBaskets(includeArchived = false) {
  const arr = await kvGetArray('baskets');
  return includeArchived ? arr : arr.filter(b => b && !b.archived);
}

async function createBasket(data) {
  const arr = await kvGetArray('baskets');
  const item = { ...data, id: newId('bskt'), createdAt: new Date().toISOString() };
  arr.push(item);
  await kvSetArray('baskets', arr);
  return item;
}

async function updateBasket(id, data) {
  const arr = await kvGetArray('baskets');
  const existing = arr.find(x => x && x.id === id);
  const item = { ...data, id, createdAt: (existing && existing.createdAt) || new Date().toISOString() };
  kvUpsert(arr, item);
  await kvSetArray('baskets', arr);
  return item;
}

async function deleteBasket(id) {
  const arr = await kvGetArray('baskets');
  await kvSetArray('baskets', arr.filter(x => !(x && x.id === id)));
}

/* ── Equipment: free-text kit the user attaches to a shot (scale, tamper, WDT, kettle…).
   No bridge resource either — same KV table shape as baskets: one row per item,
   { id, name, custom?: [{key,value}], createdAt }. createEquipment() also accepts a bare
   name string for the edit-shot quick-add flow. Shots reference a row by
   annotations.extras.equipmentId/Name. */
async function getEquipment() { return kvGetArray('equipment'); }

async function createEquipment(data) {
  const body = typeof data === 'string' ? { name: data } : data;
  const arr = await kvGetArray('equipment');
  const existing = arr.find(x => x && String(x.name).toLowerCase() === String(body.name).toLowerCase());
  if (existing) return existing;
  const item = { ...body, id: newId('eqp'), createdAt: new Date().toISOString() };
  arr.push(item);
  await kvSetArray('equipment', arr);
  return item;
}

async function updateEquipment(id, data) {
  const arr = await kvGetArray('equipment');
  const existing = arr.find(x => x && x.id === id);
  const item = { ...data, id, createdAt: (existing && existing.createdAt) || new Date().toISOString() };
  kvUpsert(arr, item);
  await kvSetArray('equipment', arr);
  return item;
}

async function deleteEquipment(id) {
  const arr = await kvGetArray('equipment');
  await kvSetArray('equipment', arr.filter(x => !(x && x.id === id)));
}

/* PUT /api/v1/workflow deep-merges its body onto whatever workflow is already
   loaded on the machine (reaprime workflow_handler.dart _applyUpdate) rather
   than replacing it, so a profile field of only { id, title } overwrites just
   those two keys on the profile ALREADY loaded -- the steps array (the actual
   brew recipe) stays whatever was there before, and the machine keeps brewing
   the old profile mislabeled with the new one's name. Resolve a stored
   profileId to its full Profile record (steps included) via GET /profiles so
   the WorkflowRequest embeds the real thing. Returns null (never throws) when
   the id can't be resolved -- an ad-hoc/deleted profile with no library record
   has nothing else to load; callers fall back to the thin { id, title } stub
   and a warning is logged. */
/* Is a stored profileSnapshot worth applying? Only with steps in it. Rows written by an older
   DYE2 carry { id, title, steps: [] }, and an Array.isArray test alone lets that win over
   resolving profileId: PUT /workflow then deep-merges a profile with no steps, so the live curve
   keeps running under the recipe's name and the recipe looks like it never loaded. */
function usableProfileSnapshot(p) {
  return !!(p && Array.isArray(p.steps) && p.steps.length);
}

async function resolveFullProfileById(id) {
  if (!id) return null;
  try {
    const records = await getProfiles({ includeHidden: true });
    const record = Array.isArray(records) ? records.find(r => r && r.id === id) : null;
    if (record && record.profile) return record.profile;
  } catch (e) {
    console.warn('resolveFullProfileById: failed to fetch profiles while resolving ' + id, e);
  }
  console.warn('resolveFullProfileById: could not resolve profile ' + id + ' to a full record (deleted/ad-hoc profile?) -- saving id/title only, brew steps will not change on apply');
  return null;
}

/* ── Brew temperature that keeps a profile's shape. Port of profileAtBrewTemp /
   shiftedTemperatures in streamline_project/src/modules/brew-temp.js (browser string, so it
   cannot import it). Setting brew temp to N puts the FIRST step at N and moves every other
   step by the same amount: 94, 90, 88 set to 92 becomes 92, 88, 86. */
const roundTemp = n => Math.round(n * 100) / 100;

// -> the shifted list, or null when there is no usable first step to measure offsets from.
function shiftedTemperatures(baseTemps, first) {
  if (!Array.isArray(baseTemps) || baseTemps.length === 0) return null;
  const target = Number(first);
  const origin = baseTemps[0];
  if (!Number.isFinite(target) || typeof origin !== 'number' || !Number.isFinite(origin)) return null;
  const shift = target - origin;
  return baseTemps.map(t => (typeof t === 'number' && Number.isFinite(t) ? roundTemp(t + shift) : roundTemp(target)));
}

// A COPY of \`profile\` with its first step at \`first\`. Without a usable first step every step
// gets \`first\`, as in Streamline. Never mutates \`profile\`; a profile with no steps comes back as is.
function profileAtBrewTemp(profile, first) {
  if (!profile || !Array.isArray(profile.steps)) return profile;
  const target = Number(first);
  if (!Number.isFinite(target)) return profile;
  const temps = shiftedTemperatures(profile.steps.map(step => step.temperature), target)
    || profile.steps.map(() => target);
  return { ...profile, steps: profile.steps.map((step, i) => ({ ...step, temperature: temps[i] })) };
}

/* ── Denormalised fields written for the Streamline dashboard (read-only consumer).
   Both builders return a ready-to-PUT WorkflowRequest body { context, profile? }.
   They mirror dashboard.ts applyAutoFavourite/applyRecipe, but build a fresh ctx
   and RETURN it instead of mutating currentWorkflow. Legacy fields are kept; these
   are additive and consumers MUST treat them as optional. See ../../../docs/KV_CONTRACT.md. */
async function buildFavouriteWorkflow(fav) {
  const snp = (fav && fav.snapshot) || {};
  const mask = (fav && fav.copyMask) || {};
  const on = k => mask[k] !== false;
  const ctx = {};
  const wf = { context: ctx };
  if (on('dose')  && snp.dose  != null) ctx.targetDoseWeight = snp.dose;
  if (on('drink') && snp.drink != null) ctx.targetYield = snp.drink;
  if (on('grindSetting')) {
    if (snp.grindSetting != null) ctx.grinderSetting = String(snp.grindSetting);
    if (snp.rpm != null) ctx.extras = { ...(ctx.extras || {}), rpm: snp.rpm };
    if (snp.feedRate != null) ctx.extras = { ...(ctx.extras || {}), feedRate: snp.feedRate };
  }
  if (on('grinder')) {
    if (snp.grinderId) ctx.grinderId = snp.grinderId;
    if (snp.grinderModel) ctx.grinderModel = snp.grinderModel;
  }
  if (on('basket')) {
    if (snp.basketId)   ctx.extras = { ...(ctx.extras || {}), basketId: snp.basketId };
    if (snp.basketName) ctx.extras = { ...(ctx.extras || {}), basketName: snp.basketName };
  }
  if (on('beans')) {
    // Same rule as a recipe (buildRecipeWorkflow) and as a recent, whose context has carried
    // explicit bean nulls all along (recent-favs.ts toRecentFavourite): a favourite that
    // copies beans but captured none CLEARS the live one, because PUT deep-merges and the
    // previously applied item's coffee would otherwise stand. copyMask beans:false is the
    // way to leave the live bean alone — then nothing here is written at all.
    if (snp.beanBatchId || snp.coffeeName || snp.coffeeRoaster) {
      ctx.beanBatchId   = snp.beanBatchId   || null;
      ctx.coffeeName    = snp.coffeeName    || null;
      ctx.coffeeRoaster = snp.coffeeRoaster || null;
    } else {
      ctx.beanBatchId = null; ctx.coffeeName = null; ctx.coffeeRoaster = null;
    }
  }
  if (on('roastDate') && snp.roastDate) ctx.roastDate = snp.roastDate;
  if (on('barista')   && snp.barista)   ctx.baristaName = snp.barista;
  if (on('drinker')   && snp.drinker)   ctx.drinkerName = snp.drinker;
  if (on('note')      && snp.note)      ctx.extras = { ...(ctx.extras || {}), note: snp.note };
  if (on('profile') && (snp.profileId || snp.profileTitle)) {
    if (usableProfileSnapshot(snp.profileSnapshot)) {
      wf.profile = snp.profileSnapshot;
    } else {
      const full = snp.profileId ? await resolveFullProfileById(snp.profileId) : null;
      // No full profile, no profile: a { id, title } stub would deep-merge into the live
      // profile and rename its steps rather than replace them (see dashboard.ts applyRecipe).
      if (full) wf.profile = full;
    }
  }
  markDye(ctx);
  return wf;
}

// CONFIRM on the favourites page when no DYE2 page is waiting for the pick. A recent's stored
// body carries the shot's recorded values and nulls; a saved favourite is built from its snapshot.
async function applyFavouriteWorkflow(fav) {
  const wf = fav.auto && fav.workflow
    ? JSON.parse(JSON.stringify(fav.workflow))
    : await buildFavouriteWorkflow(fav);
  markDye(wf.context);
  const ex = wf.context.extras || {};
  wf.context.extras = { ...ex, dye: { ...(ex.dye || {}), v: 1, recipeId: null } };   // not a recipe
  return updateWorkflow(wf);
}

// Why this recipe form must not be saved, as the SAVE button's label; null when it may. A blank
// recipe still clears every field it does not hold when applied.
function recipeSaveBlocker(data) {
  if (!String(data.name || '').trim()) return 'ENTER A NAME';
  const { steamMode, hotWaterMode, equipmentCustom, ...dv } = data.dashboardVariables || {};
  const values = [data.beanId, data.beanName, data.profileId, data.profileTitle, data.barista, data.drinker,
    ...Object.values(dv)];
  const has = v => Array.isArray(v) ? v.length > 0 : v != null && v !== '';
  return values.some(has) ? null : 'ADD A VALUE';
}

/* The machine settings a recipe can hold, dashboardVariables name -> Workflow field. Each is
   optional: absent/null means leave the machine's value alone, and 0 is a real value
   (stopAtTemperature 0 is "off"). steamMode/hotWaterMode are not here: they only choose which
   value the recipe editor shows, so apply writes every setting held, not just the active mode's.
   Decaid's SteamSettings / HotWaterData / RinseData (workflow.dart). */
const RECIPE_MACHINE_FIELDS = {
  steamSettings: { steamTempC: 'targetTemperature', steamTimeS: 'duration', steamFlowMls: 'flow', steamStopAtTempC: 'stopAtTemperature' },
  hotWaterData:  { hotWaterTempC: 'targetTemperature', hotWaterTimeS: 'duration', hotWaterMl: 'volume', hotWaterFlowMls: 'flow' },
  rinseData:     { flushTempC: 'targetTemperature', flushS: 'duration', flushFlowMls: 'flow' },
};

/* -> { steamSettings?: {...}, hotWaterData?: {...}, rinseData?: {...} } holding only the fields
   \`dv\` (a recipe's dashboardVariables) holds, and only the sub-objects with at least one. */
function recipeMachineSettings(dv) {
  const out = {};
  for (const [sub, names] of Object.entries(RECIPE_MACHINE_FIELDS)) {
    for (const [name, field] of Object.entries(names)) {
      if (dv && dv[name] != null) (out[sub] = out[sub] || {})[field] = dv[name];
    }
  }
  // Steam off is one state, not two independent zeros (dye2#46): Decaid reads a target below
  // 135 as off regardless of duration, and Streamline reads duration 0 as off regardless of
  // target, and writes both together. The editor now keeps the two paired on save, but a
  // recipe saved before that rule (or shared in from elsewhere) can still hold only one half
  // -- apply must not turn the heater on under a tile reading Off, or leave it running under
  // one that reads Off.
  const ss = out.steamSettings;
  if (ss && (ss.duration === 0 || (ss.targetTemperature != null && ss.targetTemperature < 135))) {
    ss.targetTemperature = 0;
    ss.duration = 0;
  }
  return out;
}

async function buildRecipeWorkflow(recipe) {
  const dv = (recipe && recipe.dashboardVariables) || {};
  const ctx = {};
  const wf = { context: ctx };
  // The numbers follow the same clear rule as the identities below: a recipe naming no
  // dose, grind, rpm or feed rate — or naming it as 0 — CLEARS the live one instead of
  // inheriting the previously applied recipe's. A recipe is the whole shot, not an overlay
  // on the last one. PUT deep-merges, so an omission left the earlier number standing and
  // it read as if it belonged to this recipe. The grind alone has a real 0, a dial position
  // (dye2#47), so only null and '' name none there.
  ctx.targetDoseWeight = dv.dose || null;
  ctx.grinderSetting = dv.grind != null && dv.grind !== '' ? String(dv.grind) : null;
  ctx.extras = { ...(ctx.extras || {}), rpm: dv.rpm || null, feedRate: dv.feedRate || null };
  // targetYield clears to 0, not null, and Decaid forces it: workflow_handler.dart passes
  // targetYield to rejectExplicitNulls, so {"context":{"targetYield":null}} answers 400 and
  // takes the whole apply down with it. 0 is Decaid's own clear for the field — stop-at-
  // weight off — so that is what a recipe naming no yield writes.
  if (dv.drink != null) ctx.targetYield = dv.drink;
  else if (dv.ratio != null && dv.dose != null) ctx.targetYield = Math.round(dv.dose * dv.ratio * 10) / 10;
  else ctx.targetYield = 0;
  // The bean rule below (dye2#27), now for the rest of the identities (streamline-js#189):
  // a recipe naming no grinder, basket, barista or drinker CLEARS the live one instead of
  // inheriting it. PUT deep-merges, so omitting these left the previously applied item's
  // grinder standing — tap a recipe that records a grinder, then one that does not, and the
  // second shot is filed under the first one's grinder, basket and barista.
  ctx.grinderId    = dv.grinderId    || null;
  ctx.grinderModel = dv.grinderModel || null;
  ctx.extras = { ...(ctx.extras || {}), basketId: dv.basketId || null, basketName: dv.basketName || null };
  // One pick, written together: a recipe naming a bean with no batch clears the previous
  // batch (PUT deep-merges, so omitting it would keep another roast's id). See dye2#27.
  if (recipe && (recipe.beanId || recipe.beanName)) {
    ctx.coffeeName    = recipe.beanName    || null;
    ctx.coffeeRoaster = recipe.beanRoaster || null;
    ctx.beanBatchId   = recipe.beanBatchId || null;
  } else {
    // A recipe naming NO bean clears the live one rather than inheriting it. PUT deep-merges,
    // so omitting these left the previously applied recipe's coffee standing: tap recipe A
    // (Ethiopia) then recipe B (no bean) and the shot recorded B under Ethiopia. Decaid takes
    // an explicit null here — workflow_handler.dart rejectExplicitNulls guards only
    // context.targetYield — which is how a recent already clears bean and grinder.
    ctx.coffeeName    = null;
    ctx.coffeeRoaster = null;
    ctx.beanBatchId   = null;
  }
  ctx.baristaName = (recipe && recipe.barista) || null;
  ctx.drinkerName = (recipe && recipe.drinker) || null;
  if (recipe && (recipe.profileId || recipe.profileTitle)) {
    if (usableProfileSnapshot(recipe.profileSnapshot)) {
      wf.profile = recipe.profileSnapshot;
    } else {
      const full = recipe.profileId ? await resolveFullProfileById(recipe.profileId) : null;
      // No full profile, no profile: a { id, title } stub would deep-merge into the live
      // profile and rename its steps rather than replace them (see dashboard.ts applyRecipe).
      if (full) wf.profile = full;
    }
  }
  // The brew temperature belongs to the loaded profile. A recipe naming no profile applies to
  // whatever is live at apply time, which this stored body cannot know: dashboard.ts applyRecipe
  // covers that case, and the body then carries no profile to shift (dye2#26).
  if (dv.brewC != null && wf.profile) wf.profile = profileAtBrewTemp(wf.profile, dv.brewC);
  // Only the held fields, as partial sub-objects: PUT /workflow deep-merges them onto the live,
  // complete ones and omitted fields keep their value (rea_restapi.yml), so nothing partial
  // reaches the machine.
  Object.assign(wf, recipeMachineSettings(dv));
  markDye(ctx);
  return wf;
}

function favSubtitle(fav) {
  const snp = (fav && fav.snapshot) || {};
  return [snp.coffeeRoaster, snp.coffeeName].filter(Boolean).join(' · ') || (fav && fav.beverage) || '';
}

function recipeSubtitle(r) {
  return (r && r.beanName) || (r && r.beverage) || '';
}

// Recipes (R mode)
async function getRecipes() { return kvGetArray('recipes'); }

// Barista / Drinker names used before — saved recipes plus shot history — for the name combos.
// Case-insensitive: "Mark" and "mark" keep the first seen.
//
// Speed matters here: this is what a name dropdown waits on. Both keys come out of ONE pass,
// memoised for the life of the page, and the shot pages (Decaid caps a page at 100,
// shots_handler.dart) are fetched in parallel off the first page's \`total\` — a page with two
// combos used to run two scans of ten sequential round trips each, which is seconds of empty
// dropdown on the tablet.
// ponytail: still stops at 1000 shots; a names endpoint if history outgrows it.
let namesScanPromise = null;
function namesScan() {
  if (!namesScanPromise) {
    namesScanPromise = scanNames()
      // A scan that never reached the shots must not be the answer for the rest of the page's
      // life: scanNames catches its own requests and reports the failure by resolving null, so
      // without this the memo pinned one unlucky request (a busy bridge at page load) and every
      // combo stayed on its cached list until the next navigation.
      .then(r => { if (r.baristaName == null) namesScanPromise = null; return r; })
      .catch(e => { namesScanPromise = null; throw e; });
  }
  return namesScanPromise;
}
async function scanNames() {
  const seen = { baristaName: new Map(), drinkerName: new Map() };
  const add = (key, n) => {
    const t = typeof n === 'string' ? n.trim() : '';
    if (t && !seen[key].has(t.toLowerCase())) seen[key].set(t.toLowerCase(), t);
  };
  const recipes = getRecipes().catch(() => []);
  const scan = (res) => {
    const items = Array.isArray(res) ? res : ((res && res.items) || []);
    items.forEach(s => {
      const ctx = (s.workflow && s.workflow.context) || {};
      const meta = s.metadata || {};
      add('baristaName', ctx.baristaName || meta.barista);
      add('drinkerName', ctx.drinkerName || meta.drinker);
    });
    return items.length;
  };
  const first = await getShots({ limit: 100 }).catch(() => null);
  const got = scan(first);
  const reported = first && first.total != null ? Number(first.total) : (got === 100 ? 1000 : 0);
  const total = Math.min(reported || 0, 1000);
  const rest = [];
  for (let offset = 100; offset < total; offset += 100) rest.push(getShots({ limit: 100, offset }).catch(() => null));
  (await Promise.all(rest)).forEach(scan);
  (await recipes).forEach(r => { if (r) { add('baristaName', r.barista); add('drinkerName', r.drinker); } });
  const out = {};
  for (const key of ['baristaName', 'drinkerName']) {
    // Names are additive: fold in what this device already had, so one unreachable request
    // cannot shrink the list. Cached either way — with the shots down the scan still collected
    // every name the saved recipes carry, and dropping those left combos emptier than before.
    const merged = [...seen[key].values()];
    const lower = {};
    merged.forEach(n => { lower[String(n).toLowerCase()] = 1; });
    cachedNames(key).forEach(n => { const k = String(n).toLowerCase(); if (n && !lower[k]) { lower[k] = 1; merged.push(n); } });
    try { localStorage.setItem('dye_names_' + key, JSON.stringify(merged)); } catch (e) {}
    // null reports "the shots were unreachable, nothing authoritative here" — the caller keeps
    // its seeded list and asks again later (namesScan drops the memo for the same reason).
    out[key] = first != null ? merged : null;
  }
  return out;
}
// null when the scan could not reach the shots — the caller keeps whatever it already had.
async function distinctNames(key) {
  const all = await namesScan();
  return all[key];
}

// The names this device saw last time, readable with no await at all, so a combo can paint its
// list on the tap and swap in the fresh one when distinctNames() returns. Reads edit-shot's
// pre-combo stores too: names typed there that no shot carries are only in those keys.
const LEGACY_NAME_STORES = { baristaName: 'dye_baristaNames', drinkerName: 'dye_drinkerNames' };
function cachedNames(key) {
  const out = [], seen = {};
  const read = (k) => {
    if (!k) return [];
    try { const v = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(v) ? v : []; }
    catch (e) { return []; }
  };
  for (const list of [read('dye_names_' + key), read(LEGACY_NAME_STORES[key])]) {
    list.forEach(n => {
      const t = typeof n === 'string' ? n.trim() : '';
      const lk = t.toLowerCase();
      if (t && !seen[lk]) { seen[lk] = 1; out.push(t); }
    });
  }
  return out;
}

// Remember a name the moment it is typed, so it is in the list before any shot carries it.
function rememberCachedName(key, v) {
  const t = typeof v === 'string' ? v.trim() : '';
  if (!t) return;
  const list = cachedNames(key);
  if (!list.some(n => String(n).toLowerCase() === t.toLowerCase())) {
    list.push(t);
    try { localStorage.setItem('dye_names_' + key, JSON.stringify(list)); } catch (e) {}
  }
}

async function getRecipe(id) {
  const arr = await kvGetArray('recipes');
  return arr.find(x => x && x.id === id) || null;
}

// The fields of \`data\` that differ from \`base\` (the record as the editor loaded it), for
// updateRecipe. Dial-in recording writes recipes while the editor is open, so saving the
// whole form would revert every field the barista never touched. A cleared field arrives
// as null (or undefined, which the editor uses for an inactive mode) and is written as null;
// an untouched one is absent from the patch. dashboardVariables is diffed key by key.
// Mirrors changedFields in workflow-record.ts, which the plugin runtime cannot share.
function recipeChanges(base, data) {
  const same = (a, b) => JSON.stringify(a == null ? null : a) === JSON.stringify(b == null ? null : b);
  const diff = (b, d) => {
    const out = {};
    for (const k of Object.keys(d || {})) {
      if (!same((b || {})[k], d[k])) out[k] = d[k] === undefined ? null : d[k];
    }
    return out;
  };
  const { dashboardVariables, ...rest } = data || {};
  const patch = diff(base, rest);
  const dv = diff((base || {}).dashboardVariables, dashboardVariables);
  if (Object.keys(dv).length) patch.dashboardVariables = dv;
  return patch;
}

// \`patch\` is only what changed (see recipeChanges), laid over the freshly re-read record so
// edits made elsewhere since the page loaded survive. Derived fields are recomputed from
// the merged result, never from the patch.
async function updateRecipe(id, patch) {
  const arr = await kvGetArray('recipes');
  const fresh = arr.find(x => x && x.id === id) || {};
  const { dashboardVariables, ...rest } = patch || {};
  const item = { ...fresh, ...rest, id, capturedAt: new Date().toISOString() };
  if (!fresh.id && item.stripSlot === undefined) item.stripSlot = null;   // a new row: saved, not on the strip
  // One rule for "on the strip", shared with Streamline's recipeStripCells: a row hidden from
  // the strip holds no slot. Streamline's long-press clear leaves the old stripSlot behind, and
  // keeping it made DYE2 show the recipe placed while the R strip showed a blank.
  if (item.showOnStreamlineDashboard === false) item.stripSlot = null;
  if (dashboardVariables) item.dashboardVariables = { ...(fresh.dashboardVariables || {}), ...dashboardVariables };
  item.title = item.name || 'Recipe';
  item.subtitle = recipeSubtitle(item);
  item.workflow = await buildRecipeWorkflow(item);
  kvUpsert(arr, item);
  takeSlot(arr, 'stripSlot', item);   // one slot, one recipe
  await kvSetArray('recipes', arr);
  return item;
}

// Removes the recipe row. If the live workflow still names it (the recipe was loaded last), the
// id is cleared there too: a selection left on a missing row stands in for it from shot history
// (workflow-record resolveRecipeFromHistory), and the strip's "Save changes" would write it back.
// Shots keep their recipeId; they are history.
async function deleteRecipe(id) {
  const arr = await kvGetArray('recipes');
  await kvSetArray('recipes', arr.filter(x => !(x && x.id === id)));
  const wf = await getWorkflow().catch(() => null);
  const dye = wf && wf.context && wf.context.extras && wf.context.extras.dye;
  if (dye && String(dye.recipeId) === String(id)) {
    await updateWorkflow({ context: { extras: { dye: { recipeId: null } } } });   // PUT deep-merges
  }
}

// One slot, one holder: taking a slot frees it on whoever else held it, in the same array the
// caller is about to write. The single rule behind stripSlot (recipes) and favSlot (favourites).
function takeSlot(arr, field, item) {
  if (item[field] == null) return;
  arr.forEach(x => { if (x && x.id !== item.id && x[field] === item[field]) x[field] = null; });
}

// The F strip shows 4 favourites (its 5th cell is VIEW ALL AUTO FAV), so favSlot is 1..4 or null.
// Keep in step with FAV_SLOT_MAX in recent-favs.ts.
const FAV_SLOT_MAX = 4;
function cleanFavSlot(item) {
  const n = Number(item.favSlot);
  item.favSlot = item.favSlot != null && Number.isInteger(n) && n >= 1 && n <= FAV_SLOT_MAX ? n : null;
}

// Auto-favourites (F mode). Rows with auto: true ("recent" entries, see recent-favs.ts)
// belong to the plugin runtime, not this browser-side file — it only ever reads them.

async function getAutoFavourites() { return kvGetArray('autoFavourites'); }

async function getAutoFavourite(id) {
  const arr = await kvGetArray('autoFavourites');
  return arr.find(x => x && x.id === id) || null;
}

// A favourite must carry the WHOLE profile, never a thin { id, title }. Two ways it ends up thin:
// Decaid drops profile.id, so a snapshot taken from the live workflow has no id to resolve later,
// and a live profile without steps leaves profileSnapshot null — which is how a favourite ends up
// naming 'Adaptive v2' with nothing behind it. KV rows also outlive the library (a profile can be
// edited, hidden or deleted), and a stub deep-merges into whatever profile is loaded instead of
// replacing it. So resolve the real record here, by id and then by title, and keep it on the
// snapshot. Mutates the snapshot in place; the single writer calls it before every write.
async function fattenFavouriteProfile(fav) {
  const snp = fav && fav.snapshot;
  if (!snp || usableProfileSnapshot(snp.profileSnapshot)) return;
  let full = snp.profileId ? await resolveFullProfileById(snp.profileId) : null;
  if (!usableProfileSnapshot(full) && snp.profileTitle) {
    try {
      const records = await getProfiles({ includeHidden: true });
      const list = Array.isArray(records) ? records : (records && records.items) || [];
      // Best effort: several library rows can share a title, so this never overrides an id the
      // caller gave — it only fills one in when there was none.
      const hit = list.find(r => r && r.profile && r.profile.title === snp.profileTitle
        && usableProfileSnapshot(r.profile));
      if (hit) { full = hit.profile; if (!snp.profileId) snp.profileId = hit.id; }
    } catch (e) {
      console.warn('fattenFavouriteProfile: could not fetch profiles to resolve ' + snp.profileTitle, e);
    }
  }
  if (usableProfileSnapshot(full)) {
    snp.profileSnapshot = full;
    if (!snp.profileTitle && full.title) snp.profileTitle = full.title;
  }
}

async function createAutoFavourite(data) {
  const arr = await kvGetArray('autoFavourites');
  const fav = { ...data, id: newId('af'), capturedAt: new Date().toISOString() };
  cleanFavSlot(fav);
  fav.subtitle = favSubtitle(fav);
  await fattenFavouriteProfile(fav);          // the whole profile, never a thin { id, title }
  fav.workflow = await buildFavouriteWorkflow(fav);
  arr.push(fav);
  takeSlot(arr, 'favSlot', fav);
  await kvSetArray('autoFavourites', arr);
  return fav;
}

async function updateAutoFavourite(id, data) {
  const arr = await kvGetArray('autoFavourites');
  const existing = arr.find(x => x && x.id === id);
  const item = { ...data, id, capturedAt: data.capturedAt ?? (existing && existing.capturedAt) ?? new Date().toISOString() };
  cleanFavSlot(item);
  item.subtitle = favSubtitle(item);
  await fattenFavouriteProfile(item);         // the whole profile, never a thin { id, title }
  item.workflow = await buildFavouriteWorkflow(item);
  kvUpsert(arr, item);
  takeSlot(arr, 'favSlot', item);
  await kvSetArray('autoFavourites', arr);
  return item;
}

async function getBeanBatch(batchId) {
  const res = await apiGet(API_BASE_URL + '/bean-batches/' + batchId);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

async function getProfiles(opts = {}) {
  const params = new URLSearchParams();
  if (opts.visibility) params.set('visibility', opts.visibility);
  if (opts.includeHidden) params.set('includeHidden', 'true');
  const query = params.toString() ? '?' + params.toString() : '';
  const res = await apiGet(API_BASE_URL + '/profiles' + query);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

/* ── Visualizer plugin helpers ────────────────────────────────────────────── */

async function getVisualizerSettings() {
  const res = await fetch('/api/v1/plugins/visualizer.reaplugin/settings');
  if (!res.ok) return null;
  return res.json();
}

async function verifyVisualizerCredentials(username, password) {
  const res = await fetch('/api/v1/plugins/visualizer.reaplugin/verifyCredentials', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) return false;
  const data = await res.json();
  return !!data.valid;
}

async function saveVisualizerSettings(username, password, autoUpload, minDuration) {
  return postVisualizerSettings({ Username: username, Password: password, AutoUpload: autoUpload, LengthThreshold: minDuration });
}

// Logged in already: only the upload preferences. Decaid merges this into the stored settings
// (plugin_loader_service.dart savePluginSettings), so the login is left untouched.
async function saveVisualizerPrefs(autoUpload, minDuration) {
  return postVisualizerSettings({ AutoUpload: autoUpload, LengthThreshold: minDuration });
}

async function postVisualizerSettings(body) {
  const res = await fetch('/api/v1/plugins/visualizer.reaplugin/settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  // dye2#48: Decaid 0.9.2 requires a management token on this route, which a page must not
  // hold. Point the user at Decaid's own settings instead of a bare status code.
  if (res.status === 401 || res.status === 403) {
    throw new Error("this version of Decaid blocks it here (HTTP " + res.status + "). Change Visualizer settings in Decaid's own Settings, or update Decaid.");
  }
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

async function uploadShotToVisualizer(shotId) {
  const res = await fetch('/api/v1/plugins/visualizer.reaplugin/upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ shotId }),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}
`;
