# AI Data Notes

Read this when touching bridge REST calls, the KV store, equipment, baskets, recipes,
auto-favourites, the workflow, or shot fields.

`docs/KV_CONTRACT.md` is the **authority** for the KV schemas and the read-only consumer
contract. This note covers how the code uses them and what bites. Do not duplicate schema
detail here — go read that file.

## Where Data Access Lives

Almost all bridge access is **browser-side**, by convention rather than necessity — the
plugin runtime does have a permission-gated `fetch` (`AI_RUNTIME_NOTES.md`), but only
`recent-favs.ts` uses it so far, because it must run on `shotStored`/`shotUpdated` and on
plugin load, not on a page open. `src/utils/dev-api.ts` is one large string of plain `async
function` declarations that become page globals when inlined — `getBeans()`, `updateShot()`,
`getWorkflow()` and so on, called directly with no namespace.

There is **no fetch wrapper, no retry, no caching, no request dedupe**. Every helper is
`fetch` → `if (!res.ok) throw new Error('HTTP ' + status)` → `res.json()`. A failed call
throws a bare Error with no body; callers handle it or it surfaces as an unhandled
rejection. Do not assume a shared error path exists.

## Two Persistence Tiers

| Tier | Resources | Shape |
| --- | --- | --- |
| Typed bridge resources | beans, bean-batches, grinders, shots, profiles, workflow | Real REST, real schemas in `rea_restapi.yml` |
| Generic KV store | `autoFavourites`, `recipes`, `baskets`, `equipment` | One JSON **array** per key |

KV lives at `/api/v1/store/dye2.reaplugin/{key}`. Read with GET, **write with POST** (not
PUT). `kvGetArray` coerces anything non-array — including the `null` an unwritten key
returns — to `[]`.

DYE2 also **reads** (never writes) one key it does not own: `GET /store/streamlineSettings/theme`
(a JSON string, `"light"` or `"dark"`), the skin's durable theme preference. An unset key is
**200 with a JSON `null`**, not a 404 — `kv_store_handler.dart:18` hands `store.get` straight
to `jsonOk`, so this is true of every key in every namespace, DYE2's own included. The page
shell does the read in the browser; see "Dark mode" in `AI_UI_NOTES.md`.

Three things about this store matter more than the schemas:

1. **It is unscoped.** Any skin or plugin can read *and write* these keys. DYE2's ownership
   is a convention, not an enforcement. `docs/KV_CONTRACT.md` describes the single-writer
   convention that everything relies on.
2. **Every mutation rewrites the whole array.** `create*`/`update*`/`delete*` do
   get-array → modify → put-array. Two concurrent writers means last-writer-wins over the
   *entire collection*, not just one row. There is a `ponytail:` comment at `dev-api.ts:160`
   acknowledging this as acceptable at one-tablet scale; if you add a second writer, it
   stops being acceptable.
3. **Derived fields are recomputed on write.** `updateAutoFavourite` / `updateRecipe`
   overwrite `subtitle`, `title` and `workflow` from the source fields every time. Hand-editing
   those in the store is pointless — they will be regenerated.
   `updateRecipe(id, patch)` takes only the fields that changed (`recipeChanges(baseline, form)`,
   `dashboardVariables` key by key; a cleared field is `null`) and lays them on the re-read
   record, because a record can write the same recipe while the editor is open.

`baskets` is transitional. Decaid PR #727 adds a real `/api/v1/equipment` resource; check
whether it has landed before building anything new against the `baskets` key.

## Equipment Lives In Three Different Places

A shot, an auto-favourite and a recipe can each reference **multiple** equipment rows
(RDT, WDT, dosing ring…), always as two parallel arrays in lockstep — ids and names:

| Record | Path |
| --- | --- |
| Shot | `annotations.extras.equipmentIds` / `equipmentNames` (`pages/edit-shot.ts:401`) |
| Auto-favourite | `snapshot.equipmentIds` / `equipmentNames` (`pages/auto-fav-edit.ts:593`) |
| Recipe | `dashboardVariables.equipmentIds` / `equipmentNames` (`pages/recipe-edit.ts:722`) |

Same concept, three homes — there is no shared accessor. When adding a consumer, handle the
one shape you actually read and say which.

Shots also carry a **legacy singular** `equipmentId` / `equipmentName`. `equipmentArrays()`
(`edit-shot.ts:407`) reads either shape and normalises; writes delete the singular keys.
Read through that helper, never off `extras.equipmentId` directly. The comment at
`dev-api.ts:217` still describes the singular form — it is stale.

Per-record custom field **values** override the equipment row's saved defaults without
touching the row: `annotations.extras.equipmentCustom`, keyed by equipment id.

The shared widget is `src/utils/equipment-field.ts` (`initEquipmentField` +
`wireEquipmentValuesModal`). `edit-shot.ts` deliberately keeps its **own copy** rather than
migrate and risk a regression — so an equipment-field change may need making twice. Check
both.

## Workflow

`GET /api/v1/workflow` / `PUT` via `getWorkflow()` / `updateWorkflow(data)`.

PUTs are **partial** — `{ context: {...}, profile?: {...} }` — and the host merges with
`deepMergeJson`, where an explicit `null` overwrites and an empty `{}` is a no-op. So
clearing a field needs an explicit per-field `null`; omitting it leaves the old value.

**Never PUT a profile stub.** Because the merge is deep, a `{ id, title }` profile *renames the
live profile* rather than replacing it — its steps stay, so the barista gets the name they picked
and somebody else's steps. A write carries either the whole profile or no `profile` key at all.
`usableProfileSnapshot(p)` (`dev-api.ts`) is the single test for "whole":
`Array.isArray(p.steps) && p.steps.length`. An empty `steps` array passes a bare `Array.isArray`,
which is what made a tapped recipe apply nothing; both repos had that bug. Decaid also drops
`profile.id` on a PUT, so a profile captured back off the live workflow has no id to resolve with
later — resolve by title as a fallback and backfill the id when you find it.

`buildFavouriteWorkflow(fav)` and `buildRecipeWorkflow(recipe)` (`dev-api.ts:250,285`)
return a ready-to-PUT body. They mirror `dashboard.ts`'s apply functions but build a fresh
context and **return** it instead of mutating `currentWorkflow` — if you change how a
favourite maps onto the workflow, both sides need the change.

Auto-favourites gate each field through `copyMask`: `mask[k] !== false` means copy, so an
absent mask copies everything.

Fields with no schema slot ride in `context.extras` — `rpm`, `feedRate`, `basketId`,
`basketName`, `note`. Note that `extras` is rebuilt by spread on each branch, so it merges
rather than clobbers within a single build. `feedRate` (grinder feed — manual "FF"/"MF"/"SF" or
a feeder RPM) is always free text, gated by the same `grindSetting` copy-mask key as `rpm`, and
follows `rpm` everywhere: `recorded-shot.ts`, `workflow-record.ts` (not adoptable into dial-in
recording), `recent-favs.ts`'s recents. It has no legacy fallback — unlike `rpm`'s
`workflow.grinderData.rpm` — since it is a new field.

The grinder *record* (`/api/v1/grinders`, `grinders.ts`, `grinder-form.ts`) has its own,
separate `feedRate` — a free-text capability note (e.g. "manual FF/MF/SF" or "feeder RPM
0-3000"), not the same field as `context.extras.feedRate` above: one describes what the grinder
supports, the other is what a shot actually used. Unlike `burrs`/`notes`, it has no top-level
slot on the grinder schema — confirmed live, a top-level `feedRate` is silently dropped — so it
rides in the grinder's own `extras` map (already used for a Beanconqueror `bcUuid`). That map is
**not** deep-merged: reaprime's `grinders_handler.dart` `_updateGrinder` does a shallow
`{...existing.toJson(), ...json}`, so sending `extras` replaces the whole thing. `buildGrinderBody`
takes the grinder's current `extras` as a third argument and spreads it under the new value so an
unrelated key (like `bcUuid`) survives; `grinders.ts` must pass the grinder being edited's
`extras`, not just the feed-rate field.

The grinder's **range and defaults** ride in that same `extras` map, for the same reason:
`settingMin`, `settingMax`, `settingDefault`, `rpmMin`, `rpmMax`, `rpmDefault`, each a plain
number or `null` ("this grinder declares none" — never `0`, which is a legitimate setting).
`grinder-form.ts` owns them: `buildGrinderBody` writes them, and `grinderLimitsScript` reads
them back (`grinderLimits`, `clampToRange`, `grinderDefaultsPatch`). A **preset** grinder
stores no setting range — its positions are named, so a numeric min/max over them means
nothing — while rpm is independent of the setting type. A reversed range is refused on save,
at the one place it can be typed, rather than defended at each place it is read.

`extras.settingHighest` is the one text field there (dye2#49): a multi-part dial's top reading
in its own notation, e.g. `"3.39.4"`, or `null`. Each part runs from 0 to that number and
carries into the part before it, which is how the three grind steppers (dashboard, edit-shot,
recipe-edit) step a value like `1.12.4` → `1.13.0` (`grindStepScript` in `grinder-form.ts`).
Without it, +/− move only the last number in the text, never below 0. A value with no number
at all, such as `Fine`, dims the buttons, and tapping one opens the value for typing. Only the
grinders page edits it, and anything but whole numbers separated by dots is refused on save.

Two things use them. The dashboard's grind and rpm steppers take their bounds from whichever
grinder the live workflow names, resolved at the moment of the tap rather than at wiring time
(`wireAdjuster`'s `min`/`max` accept a function). And a **manual** grinder change — the
dashboard's grinder tabs, the grinders page card tap, the grinder picker's CONFIRM — writes
that grinder's defaults along with its id, clamped to its own range: a dial position belongs
to the grinder it was read off, so 7.5 on the Niche is not 7.5 on the DF64. A grinder that
bounds a value but names no default opens on the **middle of its range** — bounding it is
already saying the middle is a fair first guess, and it still beats carrying the previous
grinder's number over. Both bounds are required (the middle of a half-open range is not a
number), and the midpoint is snapped to the grinder's own `settingSmallStep`/`rpmSmallStep`
measured from `min`, so a grinder stepping in whole numbers from 1 to 10 opens at 6 rather
than an unreachable 5.5. A **recipe apply
never** goes through that path: the recipe's own numbers win, and a recipe naming no grind
leaves it cleared (streamline-js#189) rather than borrowing the grinder's default.

Streamline reads the same two keys for its Grind tile (`grinder-sync.js` `workflowGrindRange`,
fed to `ui.js` by the workflow poll), so the tile stops where the grinder stops.

Every DYE2 write of a bean, grinder, barista/drinker, basket, rpm, feed rate or note field also flags it in
`context.extras.dye = { v: 1, <field>: true }` through `markDye()` (`dev-api.ts`). Streamline's
post-shot clear (`dye-context.js`) wipes only flagged fields, so an unflagged write is cleared
along with everything else, or an unrelated plugin's value is. Flag exactly what a write sets;
a field written `null` gets a `null` flag. A new workflow write site must call `markDye`.
The plugin runtime writes none of these fields, so it has no copy.

`WorkflowContext` and `BeanBatch` are different schemas that share some field names, and not
all of them: `roastDate` is a `BeanBatch` field, not a `WorkflowContext` one — the bridge
accepts and drops it from workflow context, which is why `dashboard.ts` reads a shot's
`ctx.roastDate` only as a fallback before going to the linked batch. Name the schema when you
make a claim about a field.

Bean deletion: `DELETE /beans/{id}` removes only the bean row, and batches reference it with no cascade
while the host enforces foreign keys, so delete every batch first, archived included (`bean-delete.ts`).

### Dial-in recording: derived selection, opt-in writes

`src/utils/workflow-record.ts` (plugin runtime, DOM-free, node-tested) derives the selection from
the live workflow (dye2#36; contract in `KV_CONTRACT.md`, "Selection") and writes dial-in edits
onto the selected **recipe** — but only when asked. There is no armed pointer any more:
`deriveSelection(wf, {recipes, favourites})` is a pure function, and `plugin.ts` calls it on
every `workflowUpdated`, mirrors the result to storage key `selection` and pushes `changed` when
`kind:id:modified` moves. `recordWorkflow()` is the only write, called from the `record` route.

Why opt-in: a workflow change is not by itself a decision to change the recipe. Recording every
change meant the machine's state became the recipe (dye2#30, #31, #33).

- The state is `context.extras.dye.recipeId`. The dashboard sets it on a recipe apply
  (`setRecipeId` in `dashboard.ts`, inside the one `PUT /workflow` diff) and nulls it on a
  favourite/recent apply and a pasted shot. The plugin nulls it when the live
  `profileFingerprint` differs from the one taken when the id first appeared (live vs live; only
  after a plugin restart is the recipe's stored profile compared), so a profile change from any
  source clears it. After a restart, a recipe naming no profile has nothing to compare and keeps the id.
- Reuse `recipeFields` / `favouriteFields` / `changedFields` / `heldFields`; never re-derive a
  field map, or every cell is permanently starred. Compare **held fields only** (one exception:
  `recipeModified` also admits `basketId` when the armed baseline says the basket moved).
- The host pushes `workflowUpdated` with the **whole** workflow (`events.workflow`;
  `plugin_manager.dart:3091`), so "which field did the user touch" is unknowable; diff instead.
- **Only record what apply writes.** `applyRecipe` writes every steam / hot-water / flush
  setting the recipe holds, so all are recorded, but only those the recipe already holds.
  `brewC` and settings the recipe does not hold are gated on a baseline (`machineFields` +
  live brewC, plus `basketId`) snapshotted in memory when a new `recipeId` first appears (the
  dye2#23 adoption path). The basket is the safest member: only `basket-picker.ts`, an apply and
  the dashboard's Clear (writes null) ever write `context.extras.basketId`, so a move off the armed
  value is a human act; an absent live basket (Clear) is not drift and is never adopted or starred.
  A recipe can therefore acquire a basket from a dial-in (recipes only: `favouriteFields` carries
  no basket, so a favourite never adopts one). The name is written as the picker sent it, which
  can be blank. No baseline (plugin restarted) means those fields are not adopted; degrade, do not guess.
- Dangling id: `resolveRecipeFromHistory` uses the newest shot carrying it as the recipe.
- `POST /selection` is a compat shim (still used by `recipe-edit.ts reapplyIfSelected` and
  the skin): it stores nothing, writes/nulls `recipeId`, and goes away with streamline-js#159.
  `armSelection` / `trackWorkflow` / the echo guard in `workflow-record.ts` are the retired
  armed-pointer API: unused by `plugin.ts`, kept only for their tests, to delete with the shim.
- Storage reads cannot be awaited (`host.storage` is void; the value returns as a
  `storageRead` event); only the one-shot migration flags use it: `selectionMigrated`,
  `recipesMigrated` (the `recipes` migration and self-heal), `favSlotsMigrated`
  (`dedupeFavSlots` over the saved rows) and `favProfilesMigrated` (`fattenFavouriteProfiles`,
  for favourites stored with a profile in name only). Each pass's writer rule is in
  `KV_CONTRACT.md`. A flag is written whether or not the pass changed anything and a failed
  pass is not retried, so every pass must be idempotent and must re-read its key immediately
  before writing it. Flags are read in `onLoad` and handled in the `storageRead` event; the
  no-storage path runs all three passes directly.
- `host.emit('changed', ...)` on the `changed` websocket endpoint tells Streamline to re-read. A
  payload of `{"what":"skin"}` refreshes only its surfaces, so KV changes push something else.
- `skin` answers coffee/grinder name surfaces from the live workflow at the location in KV
  `skinDisplay` (`src/utils/skin-names.ts`, page `display-settings`); a name change pushes `{"what":"skin"}`.

## Shots

Paging via `getShots({limit, offset, order, grinderId, beanId, beanBatchId, coffeeName,
coffeeRoaster, search})`; `getLatestShot()`, `getShot(id)`, `updateShot(id, data)`,
`deleteShot(id)`. Paging logic is `src/utils/shot-paging.ts`, covered by
`test/shot-paging.test.mjs`.

**Barista / Drinker suggestions** come from `namesScan()` in `dev-api.ts`: ONE pass over the
shot history (plus saved recipes) that fills both keys at once, memoised for the life of the
page. A page listing is capped at 100 by Decaid, so it reads page one, takes `total` from it
and fetches the rest in parallel, stopping at 1000 shots. Each successful scan is written to
`localStorage` under `dye_names_<key>`; `cachedNames(key)` reads that back with no await, which
is what lets a name combo paint its list on the tap instead of waiting on the scan. A scan that
could not reach the shots returns `null` from `distinctNames(key)` and writes nothing — callers
must keep whatever they already had rather than treat it as an empty list.

**`annotations.enjoyment` is 0–10**, Decaid's own field — not de1app's or
visualizer.coffee's 0–100 `espresso_enjoyment`, and not a 0–5 star index. Decaid converts at
those two boundaries itself (decentespresso/decaid#887): its importer rescales on the way in,
its Visualizer plugin multiplies by 10 on the way out, and `PUT /api/v1/shots/<id>` rejects
anything outside 0–10. So DYE2's only job is 0–10 ↔ 5 stars, a halving and a doubling
(`shared-components.ts`), in quarter-star (0.5) steps, with both directions clamped.

This replaced an earlier 0–100 reading. Two rules are now gone and should not come back:

- **No ×20 / ÷20.** Writing `stars * 20` sends 80 for four stars, which Decaid rejects with
  HTTP 400; reading `enjoyment / 20` renders a stored 8 as zero stars.
- **No "an integer in [1,5] is a raw star index" branch** (issue #7). Under 0–10 those are
  ordinary canonical ratings, so that branch misreads normal data: a stored 4 is 2 stars,
  not 4. Rows written by the old raw-star bug are now indistinguishable from valid values,
  so repairing them needs a version or provenance marker, never a guess from the number.

Basket and RPM have no field on `WorkflowContext` or `ShotAnnotations`, so they live in two
places on a shot. The dashboard sets them before the shot in the live workflow's
`context.extras`, which Decaid saves as the shot's `workflow.context.extras`. Edit Shot
writes later changes to `annotations.extras`. Read them through `shotBasketRpm()`
(`src/utils/recorded-shot.ts`), which prefers the annotation and falls back to the shot's
workflow. Never read `annotations.extras` alone, or a basket picked on the dashboard shows
as "—". To copy a shot back into the live workflow (the dashboard's clipboard paste), use
`shotWorkflowExtras()`, which folds the same resolved values into the shot's
`context.extras`.

The drinker note follows the same rule with a schema field: `annotations.espressoNotes`,
falling back to a note attached before the shot in `workflow.context.extras.note`. Read it
through `shotNote()` in the same file (the dashboard's Read Note and Edit Shot both do).
Only a missing or null annotation falls back; an empty string means the note was
explicitly cleared and stays empty, so the note editor saves `''` (`noteToSave()`).

This disagrees with `rea_restapi.yml`, where a `null` `espressoNotes` on update clears the
note. Decaid drops null fields when it saves (`ShotAnnotations.toJson`), so a note cleared
with `null` is stored exactly like one never written, and DYE2 shows the pre-shot note
again. DYE2's editor and Decaid's own history editor both clear with `''`, so only other
clients that follow the contract hit this. The fix is to copy the pre-shot
note into `annotations.espressoNotes` when the shot is stored, then drop the fallback.

## Ranking And The Shot Index

Auto-favourites ranking and caching live in the **plugin runtime** (`src/utils/recent-favs.ts`),
not the pages, and there is no IndexedDB (no DOM in `flutter_js`). The cache is the KV key
`shotIndex` (schema and score in `KV_CONTRACT.md`). Lifecycle: each run `GET /shots?limit=1`
(`If-None-Match` on the stored etag when fetch exposes headers); same newest id and total means
no scanning. Otherwise it pages newest-first until the stored newest id or past `TAIL_DAYS`. A
total that does not add up reconciles against `GET /shots/ids` (a delete). `shotUpdated` queues
the edited shot (`noteShotUpdated`) and the next run replaces its tail row, so a rating edit
re-ranks without a rescan. A missing index or a different `v` is a full build of the last
`TAIL_DAYS` only. Scoring uses the tail alone, so a shot older than that cannot change a rank and
editing one needs no work. Pages read the resulting `autoFavourites` / `recipes`; the one exception is Select Recipe, which reads
`shotIndex.uses` (shots per `recipeId`) for its Most/Least Used sorts. Like the score, `uses` only
covers `TAIL_DAYS` (120 days): a recipe last used earlier counts 0.

Select Recipe and Auto Favs also read `shotIndex.tail` for the **Rating** sort
(`utils/recipe-sort.ts` `ratingSortScript`): the plain mean of a row's non-null `rating`
(`annotations.enjoyment / 10`), best first, items with no rated shot last in `capturedAt` order.
A recipe's rows are those whose `rid` is its id; a favourite's are those sharing its group key,
which is `recentGroupKey` on the favourite's own stored workflow — embedded into the page from
`recent-favs.ts` rather than copied, which is why that function must stay self-contained. For a
recent, the key comes from the tail row matching its `sourceShotId` instead: a shot whose recorded
profile is not executable is stored with no `workflow.profile`, and recomputing would then miss its
own group. An unreadable `shotIndex` leaves the order untouched, as with the use sorts.
The refresh writes only `autoFavourites` and `shotIndex`; it never writes `recipes`. The R strip is
the barista's own recipes only.

## Cross-Plugin Calls

`/api/v1/plugins/visualizer.reaplugin/*` — settings, `verifyCredentials`, `upload`. These
fail soft: `getVisualizerSettings()` returns `null` and `verifyVisualizerCredentials()`
returns `false` on a non-OK response, because the Visualizer plugin may not be installed.
Preserve that; do not make them throw.

## Verifying Host Behaviour

Decaid's Dart source is the authority for anything the bridge does — request handling,
merge semantics, KV responses, plugin lifecycle. It is checked out at
`/Users/markc/Documents/streamline_js/reaprime/reaprime/`. Read it rather than guessing.
Useful: `lib/src/services/webserver/` (REST handlers),
`lib/src/models/data/json_utils.dart` (`deepMergeJson`),
`lib/src/models/data/workflow_context.dart`.

Before asserting a field does not exist, grep the whole of `rea_restapi.yml` and the Dart
models, and scope the claim to the schema you checked.

## Troubleshooting

| Symptom | First place to inspect |
| --- | --- |
| A whole collection lost rows | Concurrent whole-array KV rewrite — `kvSetArray` |
| Edited `subtitle`/`workflow` in KV, change vanished | Recomputed on every `update*` write |
| Clearing a workflow field does nothing | `deepMergeJson` — omitted ≠ null; send explicit `null` |
| Equipment shows on the shot but not the favourite | Different paths; see the three-homes table |
| Equipment change works on one page only | `edit-shot.ts` keeps its own copy of the field |
| Ratings read back near zero, or a star click 400s | ×20/÷20 crept back in; the scale is 0–10 |
| Every rating reads two stars too high | The old [1,5] pass-through branch came back |
| KV read returns an object, code expects array | `kvGetArray` coerces; a direct `fetch` does not |
| Visualizer calls throw | They are meant to fail soft — plugin may be absent |
| Field exists in one schema, missing in another | `WorkflowContext` vs `BeanBatch` — name the schema |

## Focused Checks

```sh
cd dye2-plugin
npm test                       # bc-map, shot-paging, equipment, enjoyment-scale suites
```

Against a running bridge:

```sh
curl -s localhost:8080/api/v1/store/dye2.reaplugin/equipment | jq 'type, length'
curl -s localhost:8080/api/v1/workflow | jq '.context | keys'
```

For a KV schema change, re-read `docs/KV_CONTRACT.md` and update it in the same commit —
the Streamline dashboard reads these keys and will not be updated with you.

## Returning to the dashboard

Decaid's WebView has the back-forward cache off, so every return is a full page load.

- `apiGet` reads with `cache: 'no-store'`. Without it, `history.back()` answers from Chrome's
  HTTP cache and the page shows values the machine no longer holds.
- The dashboard paints first from `sessionStorage` `dye_snap_*` (`paintSnapshot`), then from the
  live reads. The snapshot is display only: page state is emptied again straight after the paint,
  so no edit or PUT is ever based on it. `updateWorkflow`, `updateShot` and `kvSetArray('recipes')`
  keep it current from other pages; a new writer of that data should too.
- The chart comes back as a picture (`dye_snap_chart`) and is redrawn live once the page
  cross-fade ends. Drawing takes ~200ms on the tablet and froze the fade when it ran inside it.
