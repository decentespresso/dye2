/**
 * Most / Least Used for coffees, roasters, grinders and favourites: counts shotIndex.tail rows.
 * Evals the same useSortScript string the pages inline. Run: npm test
 */
import assert from 'node:assert/strict';
import { useSortScript } from '../src/utils/recipe-sort.ts';
import { recentGroupKey } from '../src/utils/recent-favs.ts';

const s = new Function(useSortScript + '\nreturn { sortByUse, tailBeanKey, tailRoaster, tailGrinderKey, beanUseKeys, grinderUseKeys };')();
const row = (coffee, roaster, grinder) => ({
  key: recentGroupKey({ workflow: { profile: { title: 'P' }, context: { coffeeName: coffee, coffeeRoaster: roaster, ...grinder } } }),
});
const tail = [
  row('Kenya', 'Acme', { grinderId: 'G1' }), row('Kenya', 'Acme', { grinderId: 'G1' }),
  row('Kenya', 'Acme', { grinderModel: 'Niche' }),
  row('Brazil', 'Beta', { grinderId: 'G2' }),
];
const names = (l) => l.map((x) => x.name);

const beans = [{ name: 'Brazil', roaster: 'Beta' }, { name: 'Unused', roaster: 'Acme' }, { name: ' kenya ', roaster: 'ACME' }];
assert.deepEqual(names(s.sortByUse(beans, tail, s.beanUseKeys, s.tailBeanKey, 'most-used')), [' kenya ', 'Brazil', 'Unused']);
assert.deepEqual(names(s.sortByUse(beans, tail, s.beanUseKeys, s.tailBeanKey, 'least-used')), ['Unused', 'Brazil', ' kenya ']);

const roasters = [{ name: 'Beta' }, { name: 'Acme' }];
assert.deepEqual(names(s.sortByUse(roasters, tail, (r) => [r.name.toLowerCase()], s.tailRoaster, 'most-used')), ['Acme', 'Beta']);

// A grinder answers to its id and, for shots that only recorded the model, its model.
const grinders = [{ name: 'g2', id: 'G2', model: 'X' }, { name: 'g1', id: 'G1', model: 'Niche' }];
assert.deepEqual(names(s.sortByUse(grinders, tail, s.grinderUseKeys, s.tailGrinderKey, 'most-used')), ['g1', 'g2']);

// No index -> the given order; ties keep it too.
assert.deepEqual(names(s.sortByUse(beans, null, s.beanUseKeys, s.tailBeanKey, 'most-used')), names(beans));
assert.deepEqual(names(s.sortByUse(roasters, [], (r) => [r.name], s.tailRoaster, 'most-used')), ['Beta', 'Acme']);
console.log('use-sort: ok');
