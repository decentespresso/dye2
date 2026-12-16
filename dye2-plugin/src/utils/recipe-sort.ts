import { recentGroupKey } from "./recent-favs.ts";

/**
 * Select Recipe's use sorts, as a browser-side script string that
 * test/select-recipe.test.mjs evals directly. `uses` is shotIndex.uses: shots per recipe id in the
 * last TAIL_DAYS. A recipe with no shots counts 0; ties go newest capturedAt first.
 */
export const recipeUseSortScript = `
function sortRecipesByUse(list, uses, dir) {
  const u = uses || {};
  const n = r => u[r.id] || 0;
  const t = r => new Date(r.capturedAt || 0).getTime() || 0;
  return [...list].sort((a, b) => (dir === 'asc' ? n(a) - n(b) : n(b) - n(a)) || t(b) - t(a));
}
`;



/**
 * Rating sort for Select Recipe and Auto Favs. `tail` is shotIndex.tail: rows { id, ts, rating, key,
 * rid }, rating null when unrated. An item's rating is the plain mean of its non-null ratings;
 * rated items go best first, unrated last, ties and unrated newest capturedAt first.
 * `idOf(item)` and `fieldOf(row)` pick what to match: recipe id vs rid, or favourite group key vs
 * key. recentGroupKey is embedded from recent-favs.ts itself (it is self-contained for exactly
 * that reason), so a favourite is keyed by the one formula the index used; no usable workflow ->
 * null -> unrated. The embedded source is assigned to a `const` of a name we choose rather than
 * relied on to declare one: what the bundler calls the function is its business, and a rename
 * would otherwise leave the pages calling a name that no longer exists -- in string code, with
 * nothing to catch it before the tablet.
 */
export const ratingSortScript = `
const recentGroupKey = (${recentGroupKey.toString()});
// A recent favourite's own shot is a tail row, so take that row's key instead of recomputing it:
// a shot whose recorded profile is not executable is stored with no workflow.profile at all
// (recent-favs.ts toRecentFavourite), and a recomputed key would then miss its own group.
function favouriteGroupKey(fav, tail) {
  if (fav && fav.sourceShotId) {
    const own = tail.find(t => t && t.id === fav.sourceShotId);
    if (own && own.key) return own.key;
  }
  return recentGroupKey(fav);
}
function sortByMeanRating(list, tail, idOf, fieldOf) {
  const sum = {}, n = {};
  for (const row of tail) {
    if (!row || typeof row.rating !== 'number' || isNaN(row.rating)) continue;
    const k = fieldOf(row);
    if (k == null) continue;
    sum[k] = (sum[k] || 0) + row.rating; n[k] = (n[k] || 0) + 1;
  }
  const mean = item => { const k = idOf(item); return k != null && n[k] ? sum[k] / n[k] : null; };
  const captured = r => new Date(r.capturedAt || 0).getTime() || 0;
  const m = new Map(list.map(i => [i, mean(i)]));
  return [...list].sort((a, b) => {
    const x = m.get(a), y = m.get(b);
    if (x == null && y == null) return captured(b) - captured(a);
    if (x == null) return 1;
    if (y == null) return -1;
    return (y - x) || captured(b) - captured(a);
  });
}
`;

/**
 * Most / Least Used for the coffee, roaster and grinder lists and Auto Favs, as a browser-side
 * script string that test/use-sort.test.mjs evals. Counts shotIndex.tail rows (the last TAIL_DAYS,
 * the window the recipe use sort counts too). A row's key is recentGroupKey's
 * "name:<roaster>::<coffee>|profile:<title>|gid:<id>" (or "|gmodel:<model>"), lower-cased.
 * ponytail: shots with no coffee are not in the tail, so a grinder's count misses them.
 * `keysOf(item)` lists the keys an item answers to; `fieldOf(rowKey)` picks that part of a row;
 * `sortKey` 'least-used' sorts up, anything else down. loadShotTail fills useTail, the pages' tail.
 * No tail -> the list comes back as given (the pages pass it A-Z). Ties keep the given order.
 */
export const useSortScript = `
const useNorm = v => String(v == null ? '' : v).trim().toLowerCase();
function tailBeanKey(key) { const i = key.indexOf('|profile:'); return i < 0 ? null : key.slice(0, i); }
function tailRoaster(key) {
  const b = tailBeanKey(key);
  return b && b.indexOf('name:') === 0 && b.indexOf('::') > 0 ? b.slice(5, b.indexOf('::')) : null;
}
function tailGrinderKey(key) {
  const i = Math.max(key.lastIndexOf('|gid:'), key.lastIndexOf('|gmodel:'));
  return i < 0 ? null : key.slice(i + 1);
}
let useTail = null;   // null until loadShotTail lands (or if it cannot): those sorts stay A-Z
function sortByUse(list, tail, keysOf, fieldOf, sortKey) {
  if (!Array.isArray(tail)) return list;
  const c = {};
  for (const r of tail) {
    const k = r && typeof r.key === 'string' ? fieldOf(r.key) : null;
    if (k) c[k] = (c[k] || 0) + 1;
  }
  const n = new Map(list.map(i => [i, keysOf(i).reduce((s, k) => s + (c[k] || 0), 0)]));
  return [...list].sort((a, b) => sortKey === 'least-used' ? n.get(a) - n.get(b) : n.get(b) - n.get(a));
}
async function loadShotTail() {
  try {
    const res = await fetch(API_BASE_URL + '/store/' + DYE_KV_NS + '/shotIndex');
    if (res.ok) { const idx = await res.json(); if (idx && Array.isArray(idx.tail)) return (useTail = idx.tail); }
  } catch (e) {}
  return null;
}
const beanUseKeys = b => ['name:' + useNorm(b.roaster) + '::' + useNorm(b.name)];
const grinderUseKeys = g => ['gid:' + useNorm(g.id), 'gmodel:' + useNorm(g.model)];
`;
