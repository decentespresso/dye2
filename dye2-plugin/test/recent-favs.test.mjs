/**
 * Recent auto-favourites — computed from shot history, not saved by hand.
 * Run: npm test   (node --experimental-strip-types, so the .ts import works)
 *
 * Unlike the browser-side utils (dev-api.ts, bc-map.ts, ...), recent-favs.ts is real
 * TypeScript that runs in the PLUGIN runtime, so it is imported directly here rather
 * than evaluated as a script string.
 */
import assert from 'node:assert/strict';
import {
  recentGroupKey,
  rankGroups,
  foldShot,
  pruneTail,
  dropSuggestedRecipes,
  noteShotUpdated,
  toRecentFavourite,
  isExecutableRecordedProfile,
  applyTitleDisambiguation,
  assignSlots,
  refreshRecentFavourites,
  noteShotsImported,
} from '../src/utils/recent-favs.ts';

function makeShot(id, timestamp, overrides) {
  overrides = overrides || {};
  const context = Object.assign({
    beanBatchId: 'batch-' + id,
    coffeeName: 'Coffee ' + id,
    coffeeRoaster: 'Roaster',
    grinderId: 'grinder-1',
    grinderModel: 'EG1',
    grinderSetting: '4.2',
    targetDoseWeight: 18,
    targetYield: 36,
  }, overrides.context || {});
  // Executable by default (PUT /workflow's Profile.fromJson requirement — see
  // isExecutableRecordedProfile) so tests that don't care about this get a profile
  // attached, same as a normally-run shot.
  const profile = Object.assign({
    title: 'Profile A', steps: [{ name: 'step-1' }],
    tank_temperature: 90, target_volume_count_start: 0,
  }, overrides.profile || {});
  return { id: id, timestamp: timestamp, workflow: { context: context, profile: profile } };
}

// --- recentGroupKey ------------------------------------------------------------

{
  // dye2#44: grouping is by name, never the batch id — a fresh bag of the same coffee
  // (a new beanBatchId every time) must still land in the one existing group.
  const a = makeShot('a', 't1', { context: { beanBatchId: 'bag-1', coffeeName: 'Same Coffee' } });
  const b = makeShot('b', 't2', { context: { beanBatchId: 'bag-2', coffeeName: '  Same Coffee ' } });
  const c = makeShot('c', 't3', { context: { beanBatchId: 'bag-3', coffeeName: 'Other Coffee' } });
  assert.equal(recentGroupKey(a), recentGroupKey(b), 'a new bag (different batch id) of the same coffee is the same group, trim/case-insensitive');
  assert.notEqual(recentGroupKey(a), recentGroupKey(c), 'a different coffee name is a different group');
}

{
  const base = makeShot('x', 't1');
  const diffProfile = makeShot('x', 't1', { profile: { title: 'Profile B' } });
  const diffGrinderId = makeShot('x', 't1', { context: { grinderId: 'grinder-2' } });
  // Same model text, but no grinderId this time — must NOT collide with the grinderId-based key.
  const modelOnly = makeShot('x', 't1', { context: { grinderId: null, grinderModel: 'EG1' } });
  assert.notEqual(recentGroupKey(base), recentGroupKey(diffProfile), 'different profile title -> new group');
  assert.notEqual(recentGroupKey(base), recentGroupKey(diffGrinderId), 'different grinderId -> new group');
  assert.notEqual(recentGroupKey(base), recentGroupKey(modelOnly), 'grinderModel-without-id never collides with a grinderId-keyed group');
}

{
  const noBatchA = makeShot('n1', 't1', { context: { beanBatchId: null, coffeeRoaster: 'Square Mile', coffeeName: 'Yirgacheffe' } });
  const noBatchB = makeShot('n2', 't2', { context: { beanBatchId: null, coffeeRoaster: '  square mile ', coffeeName: 'YIRGACHEFFE' } });
  const noBatchOther = makeShot('n3', 't3', { context: { beanBatchId: null, coffeeRoaster: 'Other Roaster', coffeeName: 'Yirgacheffe' } });
  assert.equal(recentGroupKey(noBatchA), recentGroupKey(noBatchB), 'no batch id -> groups by roaster+name, case/whitespace-insensitive');
  assert.notEqual(recentGroupKey(noBatchA), recentGroupKey(noBatchOther), 'a different roaster is a different group with no batch id');
}

{
  const cleaning = makeShot('cl', 't1', { profile: { beverage_type: 'cleaning' } });
  const calibrate = makeShot('ca', 't1', { profile: { beverage_type: 'calibrate' } });
  const noBean = makeShot('nb', 't1', { context: { beanBatchId: null, coffeeName: null } });
  assert.equal(recentGroupKey(cleaning), null, 'a cleaning run is skipped');
  assert.equal(recentGroupKey(calibrate), null, 'a calibrate run is skipped');
  assert.equal(recentGroupKey(noBean), null, 'a shot with no bean identity at all is skipped');
}

console.log('ok   recentGroupKey: trim/lowercase, id-vs-name splits, skip rules');

// --- toRecentFavourite -------------------------------------------------------------

{
  const shot = makeShot('rep', 't9', {
    context: {
      grinderId: null, grinderModel: null, beanBatchId: null,
      targetYield: null, // omitted, not sent as null (host rejects that)
      grinderSetting: '3.0', targetDoseWeight: 18,
    },
  });
  // annotations would carry ACTUALS on a real shot; toRecentFavourite must ignore them
  // and use the workflow context's TARGET dose/yield instead (first-gen target values).
  shot.annotations = { actualDoseWeight: 99, actualYield: 99 };
  const fav = toRecentFavourite(shot, 3);

  assert.equal(fav.id, 'recent:rep');
  assert.equal(fav.auto, true);
  assert.equal(fav.recentRank, 3);
  assert.equal(fav.sourceShotId, 'rep');
  assert.equal(fav.capturedAt, 't9');
  assert.deepEqual(fav.workflow.profile, shot.workflow.profile, 'the full recorded profile, not a {id,title} reference');
  // Both stores, because the skin applies workflow.profile and DYE2 applies the snapshot.
  assert.deepEqual(fav.snapshot.profileSnapshot, shot.workflow.profile, 'and on the snapshot as well');

  assert.equal(fav.workflow.context.grinderId, null, 'missing grinderId is an explicit null, not omitted');
  assert.equal(fav.workflow.context.beanBatchId, null, 'missing beanBatchId is an explicit null, not omitted');
  assert.equal('targetYield' in fav.workflow.context, false, 'a target the shot never had is omitted, not sent as null');
  assert.equal(fav.workflow.context.targetDoseWeight, 18, 'dose is the shot TARGET, not annotations.actualDoseWeight');
  assert.equal(fav.snapshot.drink, null, 'snapshot mirrors the same target-only rule');
  assert.equal(fav.snapshot.dose, 18);

  assert.deepEqual(fav.copyMask, {
    profile: true, beans: true, grinder: true, grindSetting: true, dose: true, drink: true,
    roastDate: false, basket: false, equipment: false, barista: false, drinker: false, note: false,
  });
}

console.log('ok   toRecentFavourite: target values, explicit nulls, omitted-when-absent, full profile');

// --- toRecentFavourite RPM precedence (issue #15) ----------------------------------

{
  // annotations.extras.rpm (an Edit Shot correction) wins over the pre-shot
  // workflow.context.extras.rpm, same precedence as shotBasketRpm() in recorded-shot.ts.
  const shot = makeShot('rpm-1', 't1');
  shot.workflow.context.extras = { rpm: 600 };
  shot.annotations = { extras: { rpm: 900 } };
  const fav = toRecentFavourite(shot, 0);
  assert.equal(fav.workflow.context.extras.rpm, 900, 'corrected RPM wins in the workflow to apply');
  assert.equal(fav.snapshot.rpm, 900, 'corrected RPM wins in the snapshot too');
}

{
  // No annotation correction: falls back to the pre-shot workflow.context.extras.rpm.
  const shot = makeShot('rpm-2', 't1');
  shot.workflow.context.extras = { rpm: 600 };
  const fav = toRecentFavourite(shot, 0);
  assert.equal(fav.workflow.context.extras.rpm, 600);
  assert.equal(fav.snapshot.rpm, 600);
}

{
  // No extras anywhere: legacy workflow.grinderData.rpm is the last resort.
  const shot = makeShot('rpm-3', 't1');
  shot.workflow.grinderData = { rpm: 450 };
  const fav = toRecentFavourite(shot, 0);
  assert.equal(fav.workflow.context.extras.rpm, 450);
  assert.equal(fav.snapshot.rpm, 450);
}

{
  // No RPM anywhere: omitted from the workflow to apply, null in the snapshot.
  const shot = makeShot('rpm-4', 't1');
  const fav = toRecentFavourite(shot, 0);
  assert.equal('extras' in fav.workflow.context, false);
  assert.equal(fav.snapshot.rpm, null);
}

console.log('ok   toRecentFavourite: RPM prefers an Edit Shot correction over the pre-shot value (issue #15)');

// --- toRecentFavourite feed rate: same precedence as RPM, no legacy fallback -------------

{
  const shot = makeShot('fr-1', 't1');
  shot.workflow.context.extras = { feedRate: 'MF' };
  shot.annotations = { extras: { feedRate: 'FF' } };
  const fav = toRecentFavourite(shot, 0);
  assert.equal(fav.workflow.context.extras.feedRate, 'FF', 'corrected feed rate wins in the workflow to apply');
  assert.equal(fav.snapshot.feedRate, 'FF', 'corrected feed rate wins in the snapshot too');
}

{
  const shot = makeShot('fr-2', 't1');
  shot.workflow.context.extras = { feedRate: 'MF' };
  const fav = toRecentFavourite(shot, 0);
  assert.equal(fav.workflow.context.extras.feedRate, 'MF');
  assert.equal(fav.snapshot.feedRate, 'MF');
}

{
  // No feed rate anywhere: omitted from the workflow to apply, null in the snapshot (no
  // legacy grinderData fallback — unlike RPM, this is a new field).
  const shot = makeShot('fr-3', 't1');
  const fav = toRecentFavourite(shot, 0);
  assert.equal('extras' in fav.workflow.context, false);
  assert.equal(fav.snapshot.feedRate, null);
}

{
  // RPM and feed rate can be corrected independently, both landing in the same extras object.
  const shot = makeShot('fr-4', 't1');
  shot.annotations = { extras: { rpm: 900, feedRate: 'SF' } };
  const fav = toRecentFavourite(shot, 0);
  assert.deepEqual(fav.workflow.context.extras, { rpm: 900, feedRate: 'SF' });
}

console.log('ok   toRecentFavourite: feed rate follows RPM precedence, no legacy fallback');

// --- isExecutableRecordedProfile / toRecentFavourite profile omission -------------------------------------------------------------

{
  const full = { title: 'D-Flow', steps: [{ name: 's1' }], tank_temperature: 90, target_volume_count_start: 0 };
  assert.equal(isExecutableRecordedProfile(full), true);
  assert.equal(isExecutableRecordedProfile(null), false);
  assert.equal(isExecutableRecordedProfile({ ...full, title: '' }), false, 'empty title fails PUT /workflow');
  assert.equal(isExecutableRecordedProfile({ ...full, title: '   ' }), false, 'whitespace-only title fails PUT /workflow');
  assert.equal(isExecutableRecordedProfile({ ...full, steps: [] }), false, 'empty steps array fails PUT /workflow');
  assert.equal(isExecutableRecordedProfile({ ...full, steps: undefined }), false, 'missing steps fails PUT /workflow');
  assert.equal(isExecutableRecordedProfile({ ...full, tank_temperature: null }), false);
  assert.equal(isExecutableRecordedProfile({ ...full, target_volume_count_start: null }), false);
  // target_volume_count_start: 0 is a valid value, not "missing" — must not be treated as falsy.
  assert.equal(isExecutableRecordedProfile({ ...full, target_volume_count_start: 0 }), true);
}

{
  // An imported shot can carry an incomplete recorded profile (missing the fields
  // PUT /workflow's Profile.fromJson requires). Attaching it anyway would fail the
  // WHOLE apply PUT, context included — see doc-cited profile.dart:59-71.
  const shot = makeShot('incomplete', 't1', { profile: { steps: [] } });
  const fav = toRecentFavourite(shot, 1);
  assert.equal('profile' in fav.workflow, false, 'an unexecutable recorded profile is omitted, not attached');
  assert.ok(fav.workflow.context, 'context is still present — only profile is dropped');
}

console.log('ok   isExecutableRecordedProfile: PUT /workflow\'s Profile.fromJson requirements, profile omitted when unmet');

// --- applyTitleDisambiguation -------------------------------------------------------------

{
  const shotA = makeShot('ta', 't2', { context: { beanBatchId: 'same', coffeeName: 'Same Coffee' }, profile: { title: 'Alpha' } });
  const shotB = makeShot('tb', 't1', { context: { beanBatchId: 'same2', coffeeName: 'Same Coffee' }, profile: { title: 'Beta' } });
  const recents = applyTitleDisambiguation([toRecentFavourite(shotA, 1), toRecentFavourite(shotB, 2)]);
  assert.equal(recents[0].title, 'Same Coffee · Alpha');
  assert.equal(recents[1].title, 'Same Coffee · Beta');
}

{
  // Same bean AND same profile title (only the grinder differs) — profile-title alone
  // doesn't break the tie, so the grinder model gets appended too.
  const shotA = makeShot('ga', 't2', { context: { beanBatchId: 'same', coffeeName: 'Same Coffee', grinderId: null, grinderModel: 'P64' } });
  const shotB = makeShot('gb', 't1', { context: { beanBatchId: 'same2', coffeeName: 'Same Coffee', grinderId: null, grinderModel: 'EG1' } });
  const recents = applyTitleDisambiguation([toRecentFavourite(shotA, 1), toRecentFavourite(shotB, 2)]);
  assert.equal(recents[0].title, 'Same Coffee · Profile A · P64');
  assert.equal(recents[1].title, 'Same Coffee · Profile A · EG1');
}

console.log('ok   applyTitleDisambiguation: profile title then grinder model, only where titles collide');

// --- assignSlots -------------------------------------------------------------

{
  const recents = [1, 2, 3, 4, 5].map((n) => ({ id: 'recent:' + n, recentRank: n }));
  const saved = [
    { id: 'saved-1', favSlot: 1, alwaysOnDashboard: true },
    { id: 'saved-3', favSlot: 3, alwaysOnDashboard: true },
    { id: 'saved-off', favSlot: 2, alwaysOnDashboard: false },   // opted out — claims nothing
  ];
  const placed = assignSlots(recents, saved);
  assert.deepEqual(placed.map((r) => r.favSlot), [2, 4, null, null, null], 'recents fill the free slots in rank order, then run out at slot 4 (the strip shows four)');
  assert.deepEqual(placed.map((r) => r.alwaysOnDashboard), [true, true, false, false, false]);
}

console.log('ok   assignSlots: saved claims win, alwaysOnDashboard:false claims nothing, overflow gets no slot');

// --- rankGroups -------------------------------------------------------------------------------

const DAY = 86400000;
const NOW = Date.parse('2026-06-01T12:00:00Z');
const t = (id, key, daysAgo, rating = null) => ({ id, key, ts: NOW - daysAgo * DAY, rating });
const many = (prefix, key, n, daysAgo, rating = null) => Array.from({ length: n }, (_, i) => t(prefix + i, key, daysAgo, rating));

{
  // The month rule: six unrated shots a month old beat a one-off this week, but lose to a
  // well-rated group pulled this week.
  const tail = [
    ...many('old', 'six-stale', 6, 30),
    t('one', 'one-off', 0),
    ...many('good', 'rated-fresh', 3, 1, 0.9),
  ];
  const order = rankGroups(tail, NOW).map((r) => r.key);
  assert.deepEqual(order, ['rated-fresh', 'six-stale', 'one-off']);
}

{
  // Rated vs unrated: same recency, a high rating outranks the prior, a low one falls below it.
  const tail = [t('a', 'loved', 1, 1), t('b', 'unrated', 1), t('c', 'hated', 1, 0)];
  assert.deepEqual(rankGroups(tail, NOW).map((r) => r.key), ['loved', 'unrated', 'hated']);
  const s = Object.fromEntries(rankGroups(tail, NOW).map((r) => [r.key, r.score]));
  const w = Math.pow(0.5, 1 / 15);
  assert.ok(Math.abs(s.unrated - 0.6 * w / (w + 1)) < 1e-12, 'unrated scores at the prior');
}

{
  // Stale cutoff: newest shot older than 60 days is dropped; 59 days stays.
  const tail = [t('a', 'stale', 61), t('b', 'edge', 59), t('c', 'stale', 90)];
  assert.deepEqual(rankGroups(tail, NOW).map((r) => r.key), ['edge']);
}

{
  // Monotonic: more shots, better rating, or a newer shot never lowers the score.
  const score = (tail) => rankGroups(tail, NOW)[0].score;
  assert.ok(score([t('a', 'k', 1), t('b', 'k', 2)]) > score([t('a', 'k', 1)]), 'more shots');
  assert.ok(score([t('a', 'k', 1, 0.8)]) > score([t('a', 'k', 1, 0.7)]), 'better rating');
  assert.ok(score([t('a', 'k', 1, 0.8)]) > score([t('a', 'k', 10, 0.8)]), 'newer shot');
}

{
  // Ties: same score and same newest shot -> key ascending; stable under input order.
  const a = [t('1', 'b', 2), t('2', 'a', 2), t('3', 'c', 2)];
  const order = (x) => rankGroups(x, NOW).map((r) => r.key);
  assert.deepEqual(order(a), ['a', 'b', 'c']);
  assert.deepEqual(order(a.slice().reverse()), ['a', 'b', 'c']);
}

console.log('ok   rankGroups: month rule, rated vs unrated, stale cutoff, monotonic, tie-break');

// --- dropSuggestedRecipes -----------------------------------------------------------------------

{
  const real = [{ id: '1', name: 'Mine', stripSlot: 1 }, { id: 'u', name: 'Other', stripSlot: null }, null];
  assert.equal(dropSuggestedRecipes(real), real, 'nothing to drop: the same array comes back (no write)');
  assert.equal(dropSuggestedRecipes(undefined), undefined);
  const mixed = [real[0], { id: 'sug-x', stripSlot: 2, suggested: true }, real[1], { id: 'sug-y', stripSlot: 3, suggested: true }];
  const out = dropSuggestedRecipes(mixed);
  assert.deepEqual(out, [real[0], real[1]], 'only suggested: true rows go; real recipes are untouched');
  assert.equal(dropSuggestedRecipes(out), out, 'idempotent');
  assert.deepEqual(dropSuggestedRecipes([{ id: 'k', suggested: false }]), [{ id: 'k', suggested: false }], 'only === true');
}

console.log('ok   dropSuggestedRecipes: drops only suggested rows, idempotent');

// --- foldShot / pruneTail ------------------------------------------------------------------------

{
  const idx = { tail: [] };
  const a = makeShot('a', '2026-05-30T00:00:00Z');
  a.annotations = { enjoyment: 5 };
  foldShot(idx, a);
  assert.equal(idx.tail[0].rating, 0.5, 'enjoyment 0..10 -> 0..1');
  a.annotations = { enjoyment: 9 };
  foldShot(idx, a);
  assert.equal(idx.tail.length, 1, 'same id replaces');
  assert.equal(idx.tail[0].rating, 0.9, 'rating patch');
  foldShot(idx, makeShot('x', '2026-05-30T00:00:00Z', { profile: { beverage_type: 'cleaning' } }));
  const ab = makeShot('ab', '2026-05-30T00:00:00Z'); ab.stopReason = 'error';
  foldShot(idx, ab);
  assert.equal(idx.tail.length, 1, 'cleaning and aborted shots never count');
  const ok = makeShot('ok', '2026-05-30T00:00:00Z'); ok.stopReason = 'someFutureReason';
  foldShot(idx, ok);
  assert.equal(idx.tail.length, 2, 'an unknown stopReason is tolerated');
  pruneTail(idx, Date.parse('2026-06-01T00:00:00Z'), new Set(['ok']));
  assert.deepEqual(idx.tail.map((x) => x.id), ['ok'], 'prune drops ids the bridge no longer lists');
  pruneTail(idx, Date.parse('2027-06-01T00:00:00Z'));
  assert.equal(idx.tail.length, 0, 'prune drops rows past TAIL_DAYS');
}

console.log('ok   foldShot / pruneTail');

// --- refreshRecentFavourites (index + strips) ---------------------------------------------------

const BASE = 'http://localhost:8080/api/v1';
const recent = (days) => new Date(Date.now() - days * DAY).toISOString();

// A fake bridge: shots (newest first), a KV map, and a log of every call.
function makeBridge(shots, kv) {
  const calls = [];
  const fetchFn = async (url, init) => {
    const method = (init && init.method) || 'GET';
    calls.push(method + ' ' + url.replace(BASE, ''));
    const ok = (v) => ({ ok: true, status: 200, json: async () => v });
    if (url.indexOf('/shots?') >= 0) {
      const q = new URL(url).searchParams;
      const off = Number(q.get('offset')) || 0, lim = Number(q.get('limit'));
      return ok({ items: shots.slice(off, off + lim), total: shots.length });
    }
    if (url.endsWith('/shots/ids')) return ok(shots.map((s) => s.id));
    const one = url.match(/\/shots\/([^/?]+)$/);
    if (one) return ok(shots.find((s) => s.id === decodeURIComponent(one[1])));
    const k = url.match(/\/store\/dye2\.reaplugin\/(\w+)$/);
    if (k) {
      if (method === 'POST') { kv[k[1]] = JSON.parse(init.body); return ok({}); }
      return ok(k[1] in kv ? kv[k[1]] : null);
    }
    throw new Error('Unexpected URL: ' + url);
  };
  return { fetchFn, calls };
}
// `bean` stands in for "same bag" in these tests: a distinct batch id so a real run would
// still tell the shots apart, but the same coffeeName so they group together (dye2#44 —
// grouping is by name now, not batch id; see recentGroupKey).
const shotAt = (id, days, bean, extra) => makeShot(id, recent(days), { context: { beanBatchId: bean + '-batch-' + id, coffeeName: bean }, ...(extra || {}) });
const scans = (calls) => calls.filter((c) => c.indexOf('/shots?limit=100') >= 0).length;

{
  // Full build, saved favourites untouched, autos first, recipes never written.
  const shots = [shotAt('s3', 1, 'B'), shotAt('s2', 2, 'A'), shotAt('s1', 3, 'A')];
  const kv = {
    autoFavourites: [
      { id: 'recent:old', auto: true, recentRank: 1, title: 'Stale' },
      { id: 'saved-1', title: 'My Favourite', favSlot: 2 },
    ],
    recipes: [
      { id: '1', name: 'Mine' },
      { id: '4', name: 'Also mine' },
      { id: 'stray-uuid', name: 'stray' },
    ],
  };
  const recipesBefore = JSON.parse(JSON.stringify(kv.recipes));
  const { fetchFn, calls } = makeBridge(shots, kv);
  const autos = await refreshRecentFavourites(fetchFn, BASE);

  assert.deepEqual(autos.map((a) => a.sourceShotId), ['s2', 's3'], 'group A (2 shots) outranks group B (1)');
  assert.equal(kv.autoFavourites[0].id, 'recent:s2', 'autos first');
  assert.deepEqual(kv.autoFavourites.at(-1), { id: 'saved-1', title: 'My Favourite', favSlot: 2 }, 'saved passes through');
  assert.equal(kv.autoFavourites.some((a) => a.id === 'recent:old'), false, 'stale auto replaced');

  assert.deepEqual(kv.recipes, recipesBefore, 'the refresh leaves recipes exactly as stored (not even the slot migration)');
  assert.equal(calls.some((c) => c.indexOf('POST /store/dye2.reaplugin/recipes') >= 0), false, 'the refresh never writes the recipes key');
  // 3 since dye2#44: a stored tail row keeps the key it was folded with, so the switch to
  // name-keyed groups needs the version bump to force one full rebuild.
  assert.equal(kv.shotIndex.v, 4);
  assert.equal(kv.shotIndex.total, 3);
}

{
  // Cached: nothing changed -> one probe, no scanning, no re-write of the index.
  const shots = [shotAt('s2', 1, 'B'), shotAt('s1', 2, 'A')];
  const kv = {};
  const first = makeBridge(shots, kv);
  await refreshRecentFavourites(first.fetchFn, BASE);
  assert.equal(scans(first.calls), 1, 'full build pages once for a small history');
  const second = makeBridge(shots, kv);
  await refreshRecentFavourites(second.fetchFn, BASE);
  assert.equal(scans(second.calls), 0, 'unchanged history: no scanning at all');
  assert.equal(second.calls.filter((c) => c.indexOf('POST /store/dye2.reaplugin/shotIndex') >= 0).length, 0, 'index not rewritten');

  // Delta: a new shot is folded in without a full re-scan; deletes are pruned via /shots/ids.
  shots.unshift(shotAt('s3', 0, 'C'));
  const third = makeBridge(shots, kv);
  const autos = await refreshRecentFavourites(third.fetchFn, BASE);
  assert.ok(autos.some((a) => a.sourceShotId === 's3'));
  assert.equal(third.calls.some((c) => c.indexOf('/shots/ids') >= 0), false, 'a pure add never reconciles');
  assert.equal(kv.shotIndex.tail.length, 3);

  shots.splice(0, 1);   // delete s3
  const fourth = makeBridge(shots, kv);
  const after = await refreshRecentFavourites(fourth.fetchFn, BASE);
  assert.ok(fourth.calls.some((c) => c.indexOf('/shots/ids') >= 0), 'a total mismatch reconciles against /shots/ids');
  assert.equal(after.some((a) => a.sourceShotId === 's3'), false, 'the deleted shot is pruned');
  assert.equal(kv.shotIndex.tail.length, 2);
}

{
  // Decaid #1388: a de1app import lands behind the newest shot. The delta scan stops at the known
  // head and misses it; noteShotsImported rescans the window once, with no by-id fetches.
  const shots = [shotAt('live', 0.5, 'L'), shotAt('old', 10, 'O')];
  const kv = {};
  await refreshRecentFavourites(makeBridge(shots, kv).fetchFn, BASE);
  shots.splice(1, 0, shotAt('de1app-2', 2, 'I'), shotAt('de1app-1', 3, 'I'));
  shots.push(shotAt('de1app-0', 200, 'I'));   // outside TAIL_DAYS: never indexed
  await refreshRecentFavourites(makeBridge(shots, kv).fetchFn, BASE);
  assert.equal(kv.shotIndex.tail.some((t) => t.id === 'de1app-2'), false, 'plain delta misses imports behind the head');

  noteShotsImported();
  const { fetchFn, calls } = makeBridge(shots, kv);
  const autos = await refreshRecentFavourites(fetchFn, BASE);
  assert.deepEqual(kv.shotIndex.tail.map((t) => t.id).sort(), ['de1app-1', 'de1app-2', 'live', 'old'], 'rescan folds the window once, no dupes');
  assert.ok(autos.some((a) => a.sourceShotId === 'de1app-2'), 'imported group reaches the strip');
  assert.ok(calls.some((c) => c.indexOf('/shots?limit=10&') >= 0), 'rescan pages 10 rows');
  assert.equal(calls.some((c) => c.indexOf('/shots/ids') >= 0), false, 'rescan does not reconcile');
  assert.equal(kv.shotIndex.total, shots.length);

  // Upgrade from a stale <= 0.1.49 index (v3, imports missing): one full rebuild recovers them.
  const stale = { ...kv.shotIndex, v: 3, tail: kv.shotIndex.tail.filter((t) => t.id === 'live' || t.id === 'old') };
  const kvUp = { shotIndex: stale };
  await refreshRecentFavourites(makeBridge(shots, kvUp).fetchFn, BASE);
  assert.deepEqual(kvUp.shotIndex.tail.map((t) => t.id).sort(), ['de1app-1', 'de1app-2', 'live', 'old'], 'v3 index rebuilds on upgrade');
  assert.equal(kvUp.shotIndex.v, 4);

  const again = makeBridge(shots, kv);
  await refreshRecentFavourites(again.fetchFn, BASE);
  assert.equal(scans(again.calls) + again.calls.filter((c) => c.indexOf('/shots?limit=10&') >= 0).length, 0, 'the flag is one-shot');
}

{
  // A rating edit (shotUpdated) re-ranks without a rescan: it folds into the tail.
  const A = [shotAt('a1', 1, 'A'), shotAt('a2', 2, 'A')];
  const B = [shotAt('b1', 1.5, 'B'), shotAt('b2', 2.5, 'B')];
  const shots = [A[0], B[0], A[1], B[1]];
  const kv = {};
  await refreshRecentFavourites(makeBridge(shots, kv).fetchFn, BASE);
  const before = kv.autoFavourites.filter((a) => a.auto).map((a) => a.sourceShotId);
  const edited = { ...B[0], annotations: { enjoyment: 10 } };
  noteShotUpdated(edited);
  const bridge = makeBridge(shots, kv);
  await refreshRecentFavourites(bridge.fetchFn, BASE);
  assert.equal(scans(bridge.calls), 0, 'no rescan for a rating edit');
  const afterIds = kv.autoFavourites.filter((a) => a.auto).map((a) => a.sourceShotId);
  assert.deepEqual(afterIds, ['b1', 'a1']);
  assert.notDeepEqual(before, afterIds, 'the rating moved B above A');
}

{
  // Plenty of qualifying groups still never produce recipe rows: the R strip is the barista's alone.
  const shots = [];
  for (let g = 0; g < 7; g++) { shots.push(shotAt('g' + g + 'a', 1 + g * 0.1, 'G' + g)); shots.push(shotAt('g' + g + 'b', 2 + g * 0.1, 'G' + g)); }
  shots.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
  const kv = {};
  const { fetchFn, calls } = makeBridge(shots, kv);
  await refreshRecentFavourites(fetchFn, BASE);
  const autos = kv.autoFavourites.filter((a) => a.auto);
  assert.equal(autos.length, 7, 'every qualifying group becomes a recent, no top-N cap');
  assert.deepEqual(autos.map((a) => a.recentRank), [1, 2, 3, 4, 5, 6, 7], 'ranked, best first');
  // The F strip is still 4 cells: the rest are readable from the KV array and off the strip.
  assert.deepEqual(autos.map((a) => a.favSlot), [1, 2, 3, 4, null, null, null]);
  assert.deepEqual(autos.map((a) => a.alwaysOnDashboard), [true, true, true, true, false, false, false]);
  assert.equal(kv.recipes, undefined, 'recipes key not created');
  assert.equal(calls.some((c) => c.indexOf('/store/dye2.reaplugin/recipes') >= 0 && c.startsWith('POST')), false);
}

console.log('ok   refreshRecentFavourites: full build, cached startup, delta, prune, rating patch, no recipes writes');

// Overlap: two calls made back to back coalesce into the in-flight run, then a rerun
// picks up a shot stored in between — the last write reflects the latest shots.
{
  let shots = [shotAt('o1', 1, 'X')];
  const kv = {};
  const puts = [];
  const inner = makeBridge(shots, kv).fetchFn;
  const fetchFn = async (url, init) => {
    if (url.indexOf('/shots') >= 0 && url.indexOf('/store/') < 0) return makeBridge(shots.slice(), kv).fetchFn(url, init);
    if (init && init.method === 'POST' && url.endsWith('/autoFavourites')) puts.push(JSON.parse(init.body));
    return inner(url, init);
  };
  const p1 = refreshRecentFavourites(fetchFn, BASE);
  const p2 = refreshRecentFavourites(fetchFn, BASE);
  assert.equal(p1, p2, 'a call made while one is in flight gets the SAME in-flight promise back');
  shots = [shotAt('o2', 0, 'X'), ...shots];
  await p1;
  for (let i = 0; i < 200 && puts.length < 2; i++) await new Promise((r) => setTimeout(r, 2));
  assert.equal(puts.length, 2, 'the coalesced call plus exactly one rerun — never more');
  assert.equal(puts[1].filter((f) => f.auto)[0].sourceShotId, 'o2', 'the rerun reflects the shot stored mid-refresh');
}

console.log('ok   refreshRecentFavourites: overlapping calls coalesce, rerun reflects the latest shots');
