// skinSurfaces: each location answers the surfaces Streamline draws, from the live context.
import assert from "node:assert/strict";
import { skinSurfaces } from "../src/utils/skin-names.ts";

const ctx = { coffeeName: "Ethiopia Guji", grinderModel: "EG-1" };

assert.deepEqual(skinSurfaces("off", ctx), []);
assert.deepEqual(skinSurfaces(undefined, ctx), []);
// Every drawable name is a tap target: coffee opens the bean picker, grinder the grinders
// page, both through the plugin's `ui` router (the only endpoint the skin's `open` reaches).
const BEANS = { type: "open", view: "beans" };
const GRINDER = { type: "open", view: "grinder" };
assert.deepEqual(skinSurfaces("tile-line", ctx), [
  { id: "coffee", kind: "tile-line", tile: "dose", text: "Ethiopia Guji", action: BEANS },
  { id: "grinder", kind: "tile-line", tile: "grind", text: "EG-1", action: GRINDER },
]);
assert.deepEqual(skinSurfaces("tile-hint", ctx).map((s) => s.action), [BEANS, GRINDER]);
assert.deepEqual(skinSurfaces("tile-hint", { grinderModel: "EG-1" }).map((s) => s.id), ["grinder"]);
// One header button, so one destination: whatever the label line shows.
assert.deepEqual(skinSurfaces("header", ctx), [{ id: "names", kind: "header-button", label: "Ethiopia Guji", text: "EG-1", action: BEANS }]);
assert.deepEqual(skinSurfaces("header", { grinderModel: "EG-1" }), [{ id: "names", kind: "header-button", label: "EG-1", action: GRINDER }]);
// Info row: the stock row's layout; default is everything in stock order.
const row = skinSurfaces("strip", ctx)[0];
assert.equal(row.layout, "row");
assert.deepEqual(row.cells.map((c) => c.cell || c.label), ["Coffee", "Grinder", "waterTemp", "steamTemp", "tank", "clock", "weight"]);
assert.deepEqual(row.cells.at(-1), { cell: "weight", goal: false, end: true });
assert.deepEqual(row.cells[2], { cell: "waterTemp", goal: false });
// Chosen subset and order; unknown/duplicate ids dropped; a missing name left out.
const some = skinSurfaces("strip", { coffeeName: "Kenya" }, ["clock", "grinder", "coffee", "clock", "bogus"])[0].cells;
assert.deepEqual(some.map((c) => c.cell || c.label), ["clock", "Coffee"]);
assert.deepEqual(skinSurfaces("strip", ctx, []), []);
// The info row's own two cells are tap targets too (Streamline gained cell actions in
// plugin-surfaces 03c75b9); its built-in readings are not ours to make tappable.
assert.deepEqual(row.cells.map((c) => c.action), [BEANS, GRINDER, ...Array(5).fill(undefined)]);
assert.deepEqual(skinSurfaces("strip", ctx, ["grinder", "coffee"])[0].cells.map((c) => c.action),
  [GRINDER, BEANS], "the action follows the name, not the slot");
// Recipe A -> B: the answer follows whatever context is live now.
assert.equal(skinSurfaces("tile-line", { coffeeName: "Kenya", grinderModel: "Niche" })[0].text, "Kenya");
console.log("skin-names: ok");
