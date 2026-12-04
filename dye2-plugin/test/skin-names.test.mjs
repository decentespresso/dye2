// skinSurfaces: each location answers the surfaces Streamline draws, from the live context.
import assert from "node:assert/strict";
import { skinSurfaces } from "../src/utils/skin-names.ts";

const ctx = { coffeeName: "Ethiopia Guji", grinderModel: "EG-1" };

assert.deepEqual(skinSurfaces("off", ctx), []);
assert.deepEqual(skinSurfaces(undefined, ctx), []);
assert.deepEqual(skinSurfaces("tile-line", ctx), [
  { id: "coffee", kind: "tile-line", tile: "dose", text: "Ethiopia Guji" },
  { id: "grinder", kind: "tile-line", tile: "grind", text: "EG-1" },
]);
assert.deepEqual(skinSurfaces("tile-hint", { grinderModel: "EG-1" }).map((s) => s.id), ["grinder"]);
assert.deepEqual(skinSurfaces("header", ctx), [{ id: "names", kind: "header-button", label: "Ethiopia Guji", text: "EG-1" }]);
assert.deepEqual(skinSurfaces("header", { grinderModel: "EG-1" }), [{ id: "names", kind: "header-button", label: "EG-1" }]);
assert.equal(skinSurfaces("strip", ctx)[0].cells.length, 2);
assert.deepEqual(skinSurfaces("strip", { coffeeName: " ", grinderModel: null }), []);
// Recipe A -> B: the answer follows whatever context is live now.
assert.equal(skinSurfaces("tile-line", { coffeeName: "Kenya", grinderModel: "Niche" })[0].text, "Kenya");
console.log("skin-names: ok");
