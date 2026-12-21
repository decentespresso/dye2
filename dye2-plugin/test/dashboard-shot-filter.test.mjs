/**
 * One runnable check for the search popup's pure merge logic (dsfBuildFilter): free text and
 * several picked fields all compose into one AND-ed loadShots() filter, and nothing
 * picked/typed means no filter at all (not an empty object, which loadShots/shot-paging.ts
 * treats differently).
 *
 * new Function (not vm), same realm as shot-paging.test.mjs's harness -- a real vm context
 * makes every object it returns fail assert/strict's deepEqual against a plain literal here
 * (different realm, different Object.prototype), which a pure-logic check has no reason to pay.
 * Run: npm test
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const dash = readFileSync(new URL('../src/utils/shot-search.ts', import.meta.url), 'utf8');

const start = dash.indexOf('function dsfBuildFilter(');
const end = dash.indexOf('\nfunction updateShotFilterBadge', start);
assert.ok(start > 0 && end > start, 'dsfBuildFilter found');
const src = dash.slice(start, end);

// DSF_FIELDS only needs the field-name slot here; dsfBuildFilter ignores the loader function.
const env = new Function(
  'let dsfSelection = {};\n' +
  'const DSF_FIELDS = [["bean"], ["roaster"], ["grinder"], ["profile"], ["rating"]];\n' +
  src +
  '\nreturn { build: dsfBuildFilter, set: (s) => { dsfSelection = s; } };'
)();

env.set({});
assert.equal(env.build(''), null, 'nothing typed or picked means All Shots, not {}');

env.set({ bean: { label: 'Square Mile Red Brick', param: { beanId: 'b1' } } });
assert.deepEqual(env.build(''), { beanId: 'b1' }, 'one field');

// Several popup fields compose together (AND), unlike Same Beans which replaces the whole
// filter -- this is the "more control" the popup exists to give.
env.set({
  grinder: { label: 'Niche Zero', param: { grinderId: 'g1' } },
  profile: { label: 'Classic Italian', param: { profileTitle: 'Classic Italian' } },
});
assert.deepEqual(env.build(''), { grinderId: 'g1', profileTitle: 'Classic Italian' }, 'multiple picked fields AND together');

// A field cleared back to null drops out of the merge.
env.set({
  grinder: null,
  profile: { label: 'Classic Italian', param: { profileTitle: 'Classic Italian' } },
});
assert.deepEqual(env.build(''), { profileTitle: 'Classic Italian' }, 'cleared field drops out');

// Free text composes with picked fields too (the bridge ANDs search with every other param).
assert.deepEqual(env.build('decaf'), { search: 'decaf', profileTitle: 'Classic Italian' },
  'free text composes with picked fields, not replaces them');

env.set({});
assert.deepEqual(env.build('decaf'), { search: 'decaf' }, 'free text alone, no fields picked');

// Rating rides the same dsfSelection/DSF_FIELDS slots as the combo fields (it's wired by
// setupShotRatingFilter, not setupFilterCombo, but dsfBuildFilter doesn't care which).
env.set({
  rating: { label: '4★ & up', param: { minEnjoyment: 8 } },
  grinder: { label: 'Niche Zero', param: { grinderId: 'g1' } },
});
assert.deepEqual(env.build(''), { grinderId: 'g1', minEnjoyment: 8 }, 'rating composes with the other fields too');

console.log('ok   search popup: dsfBuildFilter composes free text and picked fields');

// The typed-filter narrowing inside setupFilterCombo's paintDrop. Extracted and run for real
// (not grepped) so a change to the match rule has to stay case-insensitive and substring:
// "square" and "RED" both have to find "Square Mile Red Brick".
{
  const sig = 'function paintDrop(query) {';
  const body = dash.slice(dash.indexOf(sig) + sig.length);
  const lines = body.slice(0, body.indexOf('drop.innerHTML'));
  const narrow = new Function('cache', 'query', lines + 'return matches;');
  const cache = [
    { label: 'Square Mile Red Brick' },
    { label: 'Hasbean Jailbreak' },
    { label: 'Square Mile Sweetshop' },
  ];
  assert.equal(narrow(cache, '').length, 3, 'empty query shows the whole list');
  assert.equal(narrow(cache, '   ').length, 3, 'whitespace only is not a query');
  assert.deepEqual(narrow(cache, 'square').map(o => o.label),
    ['Square Mile Red Brick', 'Square Mile Sweetshop'], 'typing narrows, case-insensitively');
  assert.deepEqual(narrow(cache, 'RED').map(o => o.label), ['Square Mile Red Brick'],
    'matches mid-label, not just the start');
  assert.deepEqual(narrow(cache, 'oatmilk'), [], 'no match is an empty list, not everything');
}

console.log('ok   search popup: typing narrows a combo dropdown');

// Enter in a filter field: closes the popup, taking typed text's one match first. Several
// matches keep it open, since closing would drop what was typed.
{
  const { shotSearchScript } = await import("../src/utils/shot-search.ts");
  const src = shotSearchScript.slice(shotSearchScript.indexOf("function setupFilterCombo("), shotSearchScript.indexOf("async function dsfBeanRecords"));
  const press = async (typed) => {
    const on = {}, picks = [];
    let closed = false;
    const cls = { add() {}, remove() {}, toggle() {} };
    const input = { value: "", select() {}, addEventListener: (t, f) => { on[t] = f; } };
    const drop = { classList: cls, insertAdjacentHTML() {}, appendChild() {} };
    const document = {
      getElementById: id => (id === "f-input" ? input : id === "f-drop" ? drop : null),
      createElement: () => ({ addEventListener() {} }),
    };
    new Function("document", "closeShotSearchPopup", src + "return setupFilterCombo;")(document, () => { closed = true; })(
      "f-input", "f-drop", async () => [{ label: "Alpha" }, { label: "Alto" }], o => picks.push(o.label));
    if (typed) { input.value = typed; on.input(); await new Promise(r => setTimeout(r)); }
    on.keydown({ key: "Enter" });
    return [closed, picks];
  };
  assert.deepEqual(await press(""), [true, []], "nothing typed: just closes");
  assert.deepEqual(await press("alph"), [true, ["Alpha"]], "one match: picked, then closes");
  assert.deepEqual(await press("al"), [false, []], "several: stays open");
  assert.deepEqual(await press("zz"), [false, []], "none: stays open");
}
