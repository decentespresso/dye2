import assert from 'node:assert/strict';
import { decrementBatchForShot } from '../src/utils/batch-weight.ts';

const now = Date.now();
const puts = [];
const shots = {
  s1: { timestamp: new Date(now - 2 * 60000).toISOString(), annotations: { actualDoseWeight: 18.2 }, workflow: { context: { beanBatchId: 'b1' } } },
  s3: { timestamp: new Date(now - 2 * 86400000).toISOString(), annotations: { actualDoseWeight: 18 }, workflow: { context: { beanBatchId: 'b1' } } },
  s4: { timestamp: new Date(now - 60000).toISOString(), annotations: { actualDoseWeight: 18 }, workflow: { context: {} } },
  s5: { timestamp: new Date(now - 60000).toISOString(), annotations: { actualDoseWeight: 18 }, workflow: { context: { beanBatchId: 'b2' } } },
};
const batches = { b1: { weightRemaining: 250 }, b2: { weightRemaining: 10 } };
const fetchFn = async (url, init) => {
  const [, kind, id] = url.match(/\/(shots|bean-batches)\/(\w+)$/);
  const data = (kind === 'shots' ? shots : batches)[id];
  if (init && init.method === 'PUT') { puts.push([id, JSON.parse(init.body)]); return { ok: true, status: 200, json: async () => ({}) }; }
  return { ok: !!data, status: data ? 200 : 404, json: async () => data };
};
const run = (id) => decrementBatchForShot(fetchFn, 'http://x', id, now);

await run('s1');
assert.deepEqual(puts, [['b1', { weightRemaining: 231.8 }]]);
await run('s1');
assert.equal(puts.length, 1, 'same id twice');
await run('s3');
assert.equal(puts.length, 1, 'old shot');
await run('s4');
assert.equal(puts.length, 1, 'no batch');
await run('de1app-1710510622');
assert.equal(puts.length, 1, 'older hosts: a de1app import id never fetches or decrements');
await run('s5');
assert.deepEqual(puts[1], ['b2', { weightRemaining: 0 }]);
console.log('ok   batch-weight: decrement, dedupe, age guard, no batch, clamp');
