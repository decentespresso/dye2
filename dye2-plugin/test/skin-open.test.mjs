/**
 * Tapping a coffee or grinder name on Streamline's main page. The skin's `open` action can
 * only ever navigate to the plugin endpoint literally named `ui`
 * (streamline_project src/settings/plugin-view.js `pluginUiUrl`), with ?view= and
 * ?returnTo=, so three separate things have to agree or the tap silently does nothing:
 * the manifest must declare `ui`, plugin.ts's router must know every `view` id, and
 * skin-names.ts must only emit ids the router knows. Run: npm test
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { skinSurfaces, SKIN_LOCATIONS } from '../src/utils/skin-names.ts';

const manifest = JSON.parse(readFileSync(new URL('../manifest.src.json', import.meta.url), 'utf8'));
const src = readFileSync(new URL('../src/plugin.ts', import.meta.url), 'utf8');

// Without this endpoint the skin draws the surface but binds no click handler at all
// (plugin-surfaces-ui.js: `if (url && ...)`), so the names look tappable and are not.
assert.ok(manifest.api.some((e) => e.id === 'ui' && e.type === 'http'),
  'the manifest declares the `ui` endpoint the skin opens');

// The route table, run for real. Strip the one type annotation so plain JS can eval it.
const start = src.indexOf('const SKIN_VIEWS');
const end = src.indexOf('};', start) + 2;
assert.ok(start > 0, 'SKIN_VIEWS found');
const views = new Function('return ' + src.slice(start, end)
  .replace('const SKIN_VIEWS: Record<string, (ret: string) => string> =', '')
  .replace(/;$/, ''))();

const ret = 'http://tablet.local:3000/?page=main';
assert.equal(views.beans(ret), 'bean-picker?apply=1&return=' + encodeURIComponent(ret),
  'coffee opens the bean picker, told to write the workflow and come back');
assert.equal(views.beans(''), 'bean-picker', 'no returnTo -> no empty return= to fall over');
assert.equal(views.grinder(ret), 'grinders',
  'the grinder page writes on tap and exits with history.back(), so it needs no return');
// Relative, so the Location resolves under the plugin path on the tablet and the dev server
// alike. A leading slash would send the tablet to Decaid's root.
Object.values(views).forEach((build) => assert.ok(!build(ret).startsWith('/'), 'relative Location'));

// Every view id any location emits is one the router knows. This is the link that rots:
// renaming a view in skin-names.ts alone leaves a tap that lands on the dashboard.
const ctx = { coffeeName: 'Ethiopia Guji', grinderModel: 'EG-1' };
const emitted = new Set();
SKIN_LOCATIONS.forEach(({ id }) => skinSurfaces(id, ctx).forEach((s) => {
  if (s.action) emitted.add(s.action.view);
  // The info row carries its actions one level down, on the cells.
  (s.cells || []).forEach((c) => { if (c.action) emitted.add(c.action.view); });
}));
assert.deepEqual([...emitted].sort(), Object.keys(views).sort(), 'every emitted view has a route');
// Both destinations are actually reachable from some location -- a route no surface emits is
// dead code, and a name with no route is a dead tap.
assert.ok(emitted.has('beans') && emitted.has('grinder'), 'both pages are reachable');
// Every location that draws a name draws a tappable one -- the whole point of the feature.
SKIN_LOCATIONS.filter(({ id }) => id !== 'off').forEach(({ id }) => {
  const taps = skinSurfaces(id, ctx).flatMap((s) => [s.action, ...(s.cells || []).map((c) => c.action)]).filter(Boolean);
  assert.ok(taps.length, `${id} has at least one tap target`);
});

// 302 with no body: the redirect carries everything, and each page keeps its own URL so its
// relative links and its history.back() still work.
assert.ok(/status: 302/.test(src), 'the ui route answers 302');
assert.ok(/Location: build\(/.test(src), 'with the built route as Location');


// bean-picker has to read ?apply=1, or the beans tap hands the pick back to a caller that
// isn't there (the skin) and the workflow is never written -- the one thing the tap is for.
const picker = readFileSync(new URL('../src/pages/bean-picker.ts', import.meta.url), 'utf8');
assert.ok(/get\('apply'\) === '1'/.test(picker), 'bean-picker honours apply=1');
assert.ok(/applyHere \? null : pickerReturn\(\)/.test(picker),
  'and apply=1 takes the write path instead of the hand-back path');

console.log('skin-open: ok');

// The skin opens DYE2 in a frame. Every page must allow it, and the dashboard must leave by
// message there: its other exits are URLs that would boot a second skin inside the frame.
const pages = new URL('../src/pages/', import.meta.url);
for (const file of readdirSync(pages)) {
  const page = readFileSync(new URL(file, pages), 'utf8');
  assert.ok(page.includes('headers: HTML_HEADERS'), `${file} sends the frame-ancestors header`);
}
const shellSrc = readFileSync(new URL('../src/utils/dev-shell.ts', import.meta.url), 'utf8');
assert.match(shellSrc, /frame-ancestors 'self' http:\/\/localhost:\*/);
assert.match(shellSrc, /<script>\$\{frameReadyScript\}<\/script>/);
const dash = readFileSync(new URL('dashboard.ts', pages), 'utf8');
const leave = dash.slice(dash.indexOf('function leaveDashboard('), dash.indexOf('function setupReadNote('));
assert.ok(leave.indexOf("'streamline:close'") > 0
  && leave.indexOf("'streamline:close'") < leave.indexOf('referrerBack()'), 'a framed dashboard closes by message');

console.log('skin-open framing: ok');
