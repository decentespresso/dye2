/// <reference path="./host.d.ts" />

import { renderGrindersPage } from "./pages/grinders";
import { renderEquipmentPage } from "./pages/equipment";
import { renderBeanPickerPage } from "./pages/bean-picker";
import { renderGrinderPickerPage } from "./pages/grinder-picker";
import { renderBasketPickerPage } from "./pages/basket-picker";
import { renderProfilePickerPage } from "./pages/profile-picker";
import { renderRoastersPage } from "./pages/roasters";
import { renderAddBeanPage } from "./pages/add-bean";
import { renderDashboardPage } from "./pages/dashboard";
import { renderEchartsAsset } from "./utils/echarts-asset";
import { decrementBatchForShot } from "./utils/batch-weight";
import { skinSurfaces } from "./utils/skin-names";
import { renderDisplaySettingsPage } from "./pages/display-settings";
import { renderEditShotPage } from "./pages/edit-shot";
import { renderAutoFavsPage } from "./pages/auto-favs";
import { renderAutoFavEditPage } from "./pages/auto-fav-edit";
import { renderRecipeEditPage } from "./pages/recipe-edit";
import { renderSelectRecipePage } from "./pages/select-recipe";
import { renderBcImportPage } from "./pages/bc-import";
import { refreshRecentFavourites, shotPatchAffectsRecents, noteShotUpdated, noteShotsImported, explicitRecipeSlot, migrateRecipeSlots, dropSuggestedRecipes, dedupeRecipeSlots, clearBeanlessRecipeWorkflows, restoreZeroGrindRecipeWorkflows, clearBeanlessFavouriteWorkflows, dedupeFavSlots, fattenFavouriteProfiles, favouritesNeedProfileRepair } from "./utils/recent-favs";
import {
  deriveSelection,
  recipeIdOf,
  recipeModified,
  idProfileChanged,
  recipeProfileChanged,
  profileFingerprint,
  resolveRecipeFromHistory,
  proposeRecipeName,
  ownedRecipeFields,
  machineFields,
  withMachineSettings,
  readMachineSettings,
  forgetMachineSettings,
  recordWorkflow,
  type Selection,
} from "./utils/workflow-record";

const API = "http://localhost:8080/api/v1";
const NS = "dye2.reaplugin";
const EMPTY_BASELINE: Selection = {
  kind: "recipe", id: "", profileFingerprint: null, armedBrewC: null,
  armedBeanBatchId: null, armedGrinderId: null, armedMachine: null,
};

export default function createPlugin(host: PluginHost): PluginInstance {
  function log(msg: string) {
    host.log(`[dye2] ${msg}`);
  }

  // The dev-server vm context has no fetch (see dev-server.mjs); the real plugin
  // runtime does, gated by the "api" permission. Guard so a dev-server load never
  // throws trying to reference it.
  function refreshRecents(): void {
    if (typeof fetch !== "function") return;
    refreshRecentFavourites(fetch)
      .then(() => announce({ what: "workflow" }))
      .catch((e: unknown) => {
      log(`recent-favs refresh failed: ${e instanceof Error ? e.message : String(e)}`);
    });
  }

  // Push on the `changed` websocket endpoint (manifest api). The skin re-reads its
  // surfaces on any push but only the DYE strip's KV data when the push is NOT
  // {"what":"skin"} (plugin-surfaces-ui.js onPush), so KV changes push "workflow".
  let batchWeightQueue: Promise<void> = Promise.resolve();
  // dye2#55: off when a sync service keeps the batch weight itself. Set in onLoad.
  let decrementBatchWeight = true;

  function announce(payload: Record<string, unknown>): void {
    try {
      host.emit("changed", payload);
    } catch (e: unknown) {
      log(`emit failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // dye2#36: the selection is derived from the live workflow, never stored. It is mirrored to
  // plugin storage (= the KV key `selection`) so the skin keeps reading the same place.
  type Derived = { kind: string; id: string; modified: boolean; auto?: true } | null;
  let mirrored: string | null = null;

  async function kv(key: string): Promise<any[]> {
    const res = await fetch(`${API}/store/${NS}/${key}`);
    const val = res.ok ? await res.json() : null;
    return Array.isArray(val) ? val : [];
  }

  async function putWorkflow(body: unknown): Promise<void> {
    const res = await fetch(`${API}/workflow`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} writing workflow`);
  }

  // The recipe row `recipeId` names, else the newest shot carrying it (deleted recipe, or one
  // made on another Decaid), else null.
  async function recipeFor(rid: string | null, recipes: any[]): Promise<any | null> {
    if (!rid) return null;
    const row = recipes.find((r) => r && String(r.id) === rid);
    if (row) return row;
    try {
      return await resolveRecipeFromHistory(fetch, rid, API);
    } catch (e) {
      return null;
    }
  }

  async function derive(wf: any, known?: any[]): Promise<Derived> {
    const [recipes, favourites] = await Promise.all([known || kv("recipes"), kv("autoFavourites")]);
    const hist = await recipeFor(recipeIdOf(wf), recipes);
    const armed = baseline && baseline.id === recipeIdOf(wf) ? baseline.armedMachine : null;
    // Compare like for like. The arm above and the record path (workflow-record.ts
    // recordWorkflow) both hold the DE1's own flush pair, overlaid from GET /machine/settings,
    // because no workflow carries it (DE1_ONLY). Deriving off the raw workflow matched that arm
    // against wf.rinseData instead, which is a different number on a real machine — on the
    // tablet, DE1 flushTemp 25 against rinseData.targetTemperature 90 — so flushTempC read as
    // "moved since arming" from the apply's own first event and every recipe pill wore a
    // permanent ` *`.
    const full = armed ? withMachineSettings(wf, await readMachineSettings(fetch, API)) : wf;
    return deriveSelection(full, { recipes: hist ? recipes.concat(hist) : recipes, favourites }, armed);
  }

  // Apply-time baselines for record (dye2#23 adoption, brewC rule), keyed by the recipeId seen.
  // ponytail: in memory only; after a plugin restart those fields are simply not adopted.
  let baseline: Selection | null = null;
  let lastRinse: string | null = null;

  async function workflowChanged(wf: any, cold: boolean): Promise<void> {
    if (!wf) return;
    // A PUT carrying rinseData reaches the DE1 (de1_controller.updateWorkflowSettings) before this
    // event is published, so a moved value means the memo is stale even when the arm is skipped
    // (a recipe's own flush edit keeps its id and profile). dye2#40.
    const rinse = JSON.stringify(wf.rinseData || null);
    if (rinse !== lastRinse) { lastRinse = rinse; forgetMachineSettings(); }
    const rid = recipeIdOf(wf);
    let recipes: any[] | undefined;
    if (rid) {
      recipes = await kv("recipes");
      const recipe = await recipeFor(rid, recipes);
      // A recipe's identity is its profile: a profile change from any source drops the id.
      // A new id's first event is the apply itself, so only the baseline (or, right after a
      // plugin restart, the stored profile) is compared, never a stored profile against a fresh apply.
      // Unless the profile that arrived IS the recipe's own: re-applying a recipe whose profile
      // was edited since the apply that set the baseline is a re-apply, not a switch off it
      // (dye2#38), so keep the id and re-baseline below. A profile matching neither still clears.
      const known = baseline && baseline.id === rid ? baseline : null;
      if ((known || cold) && idProfileChanged(known, recipe, wf) && (!recipe || recipeProfileChanged(recipe, wf))) {
        await putWorkflow({ context: { extras: { dye: { recipeId: null } } } });
        return; // the PUT fires another workflowUpdated, which mirrors the result
      }
      // The fingerprint test re-baselines that re-apply: under one id the profile only ever
      // moves here when it moved onto the recipe's own, every other move having cleared above.
      if (!baseline || baseline.id !== rid || baseline.profileFingerprint !== profileFingerprint(wf.profile)) {
        forgetMachineSettings(); // an apply may have moved the flush: arm from the machine, re-warm for the save
        const full = withMachineSettings(wf, await readMachineSettings(fetch, API));
        const owned = ownedRecipeFields(wf);
        const live = owned.brewC;
        baseline = {
          kind: "recipe", id: rid, profileFingerprint: profileFingerprint(wf.profile),
          armedBrewC: live === undefined ? null : live,
          armedBeanBatchId: null, armedGrinderId: null, armedMachine: { ...machineFields(full), basketId: owned.basketId ?? null },
        };
      }
    } else baseline = null;
    await mirror(wf, recipes);
  }

  // Derive the selection and, when it differs from what was last mirrored, write the mirror
  // (the KV key `selection`) and push. Also called after a record: that rewrites the recipe
  // row but not the workflow, so no workflow event follows and the mirror would keep saying
  // modified:true (a stale star on the skin's strip).
  async function mirror(wf: any, recipes?: any[]): Promise<void> {
    const sel = await derive(wf, recipes);
    const key = sel ? `${sel.kind}:${sel.id}:${sel.modified}` : null;
    if (key === mirrored) return;
    mirrored = key;
    // Never null: Decaid's plugin storage does not store a null. `{}` has no `kind`.
    host.storage({ type: "write", key: "selection", namespace: NS, data: sel || {} });
    announce({ what: "workflow" });
  }

  // Recipe A -> B (or any bean/grinder change) moves the names the skin shows: push so it
  // re-reads `skin` now instead of on its minute poll.
  let lastNames: string | null = null;

  let chain: Promise<void> = Promise.resolve();
  function trackWorkflow(wf: any, cold = false): void {
    const ctx = (wf && wf.context) || {};
    const names = JSON.stringify([ctx.coffeeName, ctx.grinderModel]);
    if (names !== lastNames) {
      lastNames = names;
      announce({ what: "skin" });
    }
    if (typeof fetch !== "function" || typeof host.storage !== "function") return;
    chain = chain
      .then(() => workflowChanged(wf, cold))
      .catch((e: unknown) => log(`selection sync failed: ${e instanceof Error ? e.message : String(e)}`));
  }

  function json(request: HttpRequest, status: number, body: unknown): HttpResponse {
    return {
      requestId: request.requestId,
      status,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    };
  }

  async function liveWorkflow(): Promise<any | null> {
    try {
      const res = await fetch(`${API}/workflow`);
      return res.ok ? await res.json() : null;
    } catch (e) {
      log(`could not read workflow: ${e instanceof Error ? e.message : String(e)}`);
      return null;
    }
  }

  function parseBody(request: HttpRequest): any {
    let body: any = request.body;
    if (typeof body === "string") {
      try {
        body = JSON.parse(body);
      } catch (e) {
        body = null;
      }
    }
    return body;
  }

  // The skin gives this 2 s; both reads are local. A failed read just shows no names.
  async function handleSkin(request: HttpRequest): Promise<HttpResponse> {
    const answer = { version: 1, surfaces: [] as any[], live: { endpoint: "changed" } };
    if (typeof fetch !== "function") return json(request, 200, answer);
    try {
      const res = await fetch(`${API}/store/${NS}/skinDisplay`);
      const display = res.ok ? await res.json() : null;
      const location = display && display.location;
      if (location && location !== "off") {
        const wf = await liveWorkflow();
        answer.surfaces = skinSurfaces(location, wf && wf.context, display.strip);
      }
    } catch (e) {
      log(`skin read failed: ${e instanceof Error ? e.message : String(e)}`);
    }
    return json(request, 200, answer);
  }

  // Where each skin surface's tap goes. Keys are the `view` ids skinSurfaces() emits.
  // bean-picker gets the skin page as ?return= plus ?apply=1, which tells it to write the
  // workflow and *then* return (its plain ?return= hands the pick back unwritten, which is
  // what recipe-edit wants and the opposite of what a tap from the main page wants).
  // grinders writes on tap and exits with history.back(), so it needs neither.
  const SKIN_VIEWS: Record<string, (ret: string) => string> = {
    beans: (ret) => "bean-picker" + (ret ? `?apply=1&return=${encodeURIComponent(ret)}` : ""),
    grinder: () => "grinders",
  };

  // 302 rather than an HTML page with a script: nothing to render, and the Location header
  // is relative to this endpoint's own path, so it resolves under the plugin on the tablet
  // and under the dev server alike. An unknown view falls back to the dashboard instead of
  // 404ing -- a newer skin asking for a view this build does not have still lands somewhere.
  function skinOpenRedirect(request: HttpRequest): HttpResponse {
    const q = request.query || {};
    const build = SKIN_VIEWS[q.view] || (() => "dashboard");
    return {
      requestId: request.requestId,
      status: 302,
      headers: { Location: build(typeof q.returnTo === "string" ? q.returnTo : ""), "Content-Type": "text/plain" },
      body: "",
    };
  }

  // GET answers the derived selection { kind, id, modified } | null. When both a recipe and a
  // matching favourite/recent are live, the recipe (the explicit id) wins.
  async function handleSelection(request: HttpRequest): Promise<HttpResponse> {
    if (typeof fetch !== "function") return json(request, 503, { error: "no api permission" });
    if (request.method !== "GET") {
      // Permanent compat arm for an older skin/caller (tablets may hold an older DYE2 where this
      // is the only working path): nothing is stored, it PUTs recipeId (null for anything that
      // is not a recipe) and answers the derived selection. streamline-js#159 is closed; the
      // route stays.
      const body = parseBody(request);
      const id = body && body.kind === "recipe" && body.id != null ? String(body.id) : null;
      await putWorkflow({ context: { extras: { dye: { recipeId: id } } } });
    }
    const wf = await liveWorkflow();
    return json(request, 200, wf ? await derive(wf) : null);
  }

  // "Save changes": patch the selected recipe with what the live workflow now says (itemPatch
  // against the apply-time baseline), so only fields the barista actually moved are written.
  // ponytail: only recipes are a save target; a favourite or recent deselects on any drift.
  async function handleRecord(request: HttpRequest): Promise<HttpResponse> {
    if (typeof fetch !== "function") return json(request, 503, { saved: false, reason: "no api permission" });
    const wf = await liveWorkflow();
    if (!wf) return json(request, 502, { saved: false, reason: "could not read the workflow" });
    const sel = await derive(wf);
    if (!sel || sel.kind !== "recipe") return json(request, 200, { saved: false, reason: "no recipe is selected" });
    try {
      const armed = baseline && baseline.id === sel.id ? baseline : null;
      const wrote = await recordWorkflow(wf, fetch, armed || { ...EMPTY_BASELINE, id: sel.id });
      if (wrote) {
        announce({ what: "workflow" });
        try {
          await mirror(wf);
        } catch (e) {
          log(`mirror after record failed: ${e instanceof Error ? e.message : String(e)}`);
        }
      }
      return json(request, 200, { saved: wrote, kind: sel.kind, id: sel.id });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      log(`record failed: ${msg}`);
      return json(request, 502, { saved: false, reason: msg });
    }
  }

  // Only the context a recipe apply may write (Streamline's `dye.applyRecipe` writer). The live
  // context also carries other plugins' extras (beanJournal, streamlineBean), lockRatio, the note
  // and finalBeverageType; a saved body holding any of them made the skin refuse the whole apply.
  const SAVED_CONTEXT = ["targetDoseWeight", "targetYield", "grinderSetting", "coffeeName", "coffeeRoaster",
    "beanBatchId", "baristaName", "drinkerName", "grinderId", "grinderModel"];
  const SAVED_EXTRAS = ["rpm", "feedRate", "basketId", "basketName", "dye"];
  function savedContext(ctx: any, extras: any): any {
    const pick = (from: any, keys: string[]) =>
      Object.fromEntries(keys.filter((k) => from && from[k] !== undefined).map((k) => [k, from[k]]));
    return { ...pick(ctx, SAVED_CONTEXT), extras: pick(extras, SAVED_EXTRAS) };
  }

  // "Save to recipes": a new recipe from the live workflow, selected at once.
  // ponytail: writes the row directly; its `workflow` is the live one trimmed, exactly what an
  // apply would re-PUT, so dev-api.ts buildRecipeWorkflow is not ported here.
  async function handleSaveRecipe(request: HttpRequest): Promise<HttpResponse> {
    if (typeof fetch !== "function") return json(request, 503, { error: "no api permission" });
    let wf = await liveWorkflow();
    if (!wf) return json(request, 502, { error: "could not read the workflow" });
    try {
      const recipes = await kv("recipes");
      const body = parseBody(request);
      const ctx = wf.context || {};
      // The beverage is a DYE2 row field, not a workflow one, so the caller hands over the one
      // typed on the item being saved from -- it is the only reason a drink word is ever in the
      // name. Nothing typed, nothing guessed.
      const beverage = (body && typeof body.beverage === "string" && body.beverage.trim()) || "";
      const name =
        (body && typeof body.name === "string" && body.name.trim()) ||
        proposeRecipeName(wf, recipes.map((r) => r && (r.name || r.title)), beverage);
      // No automatic placement: without an explicit valid `slot` the recipe is saved to the library.
      const stripSlot = explicitRecipeSlot(body && body.slot);
      const id = `recipe-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      wf = withMachineSettings(wf, await readMachineSettings(fetch, API));
      // The plugin-side markDye: this blob is what a later apply PUTs, and Streamline's post-shot
      // clear acts on these flags. recipeId and selection stay out.
      const { dye, ...extras } = ctx.extras || {};
      const flags: any = {};
      const topKeys = ["beanBatchId", "coffeeName", "coffeeRoaster", "grinderId", "grinderModel", "baristaName", "drinkerName"];
      for (const k of topKeys.concat(["basketId", "basketName", "rpm", "note"])) {
        const v = topKeys.includes(k) ? ctx[k] : extras[k];
        if (v !== undefined) flags[k] = v === null ? null : true;
      }
      if (Object.keys(flags).length) extras.dye = { v: 1, ...flags };
      const dashboardVariables: any = ownedRecipeFields(wf);
      if (ctx.grinderId) {
        dashboardVariables.grinderId = ctx.grinderId;
        dashboardVariables.grinderModel = ctx.grinderModel;
      }
      const row: any = {
        id, stripSlot, name, title: name, beverage,
        barista: ctx.baristaName, drinker: ctx.drinkerName,
        beanName: ctx.coffeeName, beanRoaster: ctx.coffeeRoaster, beanBatchId: ctx.beanBatchId,
        profileTitle: wf.profile && wf.profile.title, profileSnapshot: wf.profile,
        dashboardVariables,
        workflow: {
          context: savedContext(ctx, extras),
          profile: wf.profile,
          steamSettings: wf.steamSettings, hotWaterData: wf.hotWaterData, rinseData: wf.rinseData,
        },
        capturedAt: new Date().toISOString(),
      };
      const res = await fetch(`${API}/store/${NS}/recipes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // An explicit slot's previous holder keeps its row and loses the slot; no slot leaves every row alone.
        body: JSON.stringify(recipes
          .map((r) => (stripSlot != null && r && r.stripSlot === stripSlot ? { ...r, stripSlot: null } : r)).concat(row)),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} writing recipes`);
      await putWorkflow({ context: { extras: { dye: { v: 1, recipeId: id } } } });
      announce({ what: "workflow" });
      return json(request, 200, { id, name });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      log(`save-recipe failed: ${msg}`);
      return json(request, 502, { error: msg });
    }
  }

  // One-time (the `recipesMigrated` storage flag, set by onLoad's storageRead): a legacy row id
  // '1'..'5' gains stripSlot, `suggested` rows are dropped, and rows sharing a stripSlot are
  // de-duplicated. The pages are `recipes`' only other writer, so the array is re-read right
  // before the write and written only if the fresh copy still needs the change (docs/KV_CONTRACT.md).
  const healRecipes = (rows: any[]) => dedupeRecipeSlots(dropSuggestedRecipes(migrateRecipeSlots(rows)));
  async function migrateRecipes(): Promise<void> {
    if (typeof fetch !== "function") return;
    const rows = await kv("recipes");
    if (healRecipes(rows) === rows) return;
    const fresh = await kv("recipes");
    const next = healRecipes(fresh);
    if (next === fresh) return;
    const res = await fetch(`${API}/store/${NS}/recipes`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} migrating recipes`);
  }

  // One-time (the `recipeBeansMigrated` flag — `recipesMigrated` is long set on existing
  // installs, so this needs a flag of its own): a recipe naming no bean gets explicit nulls in
  // its STORED workflow body, which is what the R strip PUTs (clearBeanlessRecipeWorkflows).
  // Same re-read-before-write shape as migrateRecipes.
  async function migrateRecipeBeans(): Promise<void> {
    if (typeof fetch !== "function") return;
    const rows = await kv("recipes");
    if (clearBeanlessRecipeWorkflows(rows) === rows) return;
    const fresh = await kv("recipes");
    const next = clearBeanlessRecipeWorkflows(fresh);
    if (next === fresh) return;
    const res = await fetch(`${API}/store/${NS}/recipes`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} clearing beanless recipe workflows`);
  }

  // ponytail: no one-time flag. A repaired row no longer matches, so a load with nothing to do
  // costs one KV read, and a run that fails or loses a write race heals on the next load.
  async function healZeroGrindRecipes(): Promise<void> {
    if (typeof fetch !== "function") return;
    const rows = await kv("recipes");
    const next = restoreZeroGrindRecipeWorkflows(rows);
    if (next === rows) return;
    const res = await fetch(`${API}/store/${NS}/recipes`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} restoring zero grind settings`);
  }

  // One-time (`favBeansMigrated`, a flag of its own so a tablet that already ran the recipe
  // pass still gets this one): a saved favourite that copies beans but captured none gets
  // explicit nulls in its STORED body, which is what the F strip PUTs.
  async function migrateFavBeans(): Promise<void> {
    if (typeof fetch !== "function") return;
    const rows = await kv("autoFavourites");
    if (clearBeanlessFavouriteWorkflows(rows) === rows) return;
    const fresh = await kv("autoFavourites");
    const next = clearBeanlessFavouriteWorkflows(fresh);
    if (next === fresh) return;
    const res = await fetch(`${API}/store/${NS}/autoFavourites`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} clearing beanless favourite workflows`);
  }

  // One-time, same shape (the `favSlotsMigrated` flag): saved favourites sharing a favSlot are
  // de-duplicated. Re-reads the key right before the write; recents (auto: true) are left alone.
  async function migrateFavSlots(): Promise<void> {
    if (typeof fetch !== "function") return;
    const rows = await kv("autoFavourites");
    if (dedupeFavSlots(rows) === rows) return;
    const fresh = await kv("autoFavourites");
    const next = dedupeFavSlots(fresh);
    if (next === fresh) return;
    const res = await fetch(`${API}/store/${NS}/autoFavourites`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} migrating favourite slots`);
  }

  // One-time (the `favProfilesMigrated` flag): favourites stored with a profile in name only get
  // the real record resolved onto their snapshot and their ready-to-PUT workflow, so applying one
  // loads the profile it names instead of leaving the live one running. Same re-read-before-write
  // dance as the recipe migration: the pages are the other writer of this key.
  async function migrateFavProfiles(): Promise<void> {
    if (typeof fetch !== "function") return;
    const rows = await kv("autoFavourites");
    if (!favouritesNeedProfileRepair(rows)) return;   // don't fetch the library for nothing
    const res = await fetch(`${API}/profiles?includeHidden=true`);
    if (!res.ok) throw new Error(`HTTP ${res.status} reading profiles`);
    const body = await res.json();
    const library = Array.isArray(body) ? body : (body && body.items) || [];
    const fresh = await kv("autoFavourites");
    const next = fattenFavouriteProfiles(fresh, library);
    if (next === fresh) return;
    const write = await fetch(`${API}/store/${NS}/autoFavourites`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next),
    });
    if (!write.ok) throw new Error(`HTTP ${write.status} repairing favourite profiles`);
    log(`repaired the stored profile on ${next.filter((r: any, i: number) => r !== fresh[i]).length} favourite(s)`);
  }

  function runFavProfileMigration(): void {
    migrateFavProfiles()
      .catch((e: unknown) => log(`favourite profile repair failed: ${e instanceof Error ? e.message : String(e)}`))
      // Set either way: the repair is idempotent and every write from here on carries the whole
      // profile (dev-api fattenFavouriteProfile), so a failed run has nothing to retry for.
      .then(() => host.storage({ type: "write", key: "favProfilesMigrated", namespace: NS, data: true }));
  }

  function runFavSlotMigration(): void {
    migrateFavSlots()
      .catch((e: unknown) => log(`favourite slot migration failed: ${e instanceof Error ? e.message : String(e)}`))
      .then(() => {
        host.storage({ type: "write", key: "favSlotsMigrated", namespace: NS, data: true });
        refreshRecents();
      });
  }

  function runFavBeanMigration(): void {
    migrateFavBeans()
      .catch((e: unknown) => log(`favourite bean migration failed: ${e instanceof Error ? e.message : String(e)}`))
      // Set either way, like the recipe pass: idempotent, and every write from here on carries
      // the nulls (dev-api buildFavouriteWorkflow).
      .then(() => host.storage({ type: "write", key: "favBeansMigrated", namespace: NS, data: true }));
  }

  function runRecipeBeanMigration(): void {
    migrateRecipeBeans()
      .catch((e: unknown) => log(`recipe bean migration failed: ${e instanceof Error ? e.message : String(e)}`))
      // Set either way: the pass is idempotent and every write from here on carries the nulls
      // (dev-api buildRecipeWorkflow), so a failed run has nothing to retry for.
      .then(() => host.storage({ type: "write", key: "recipeBeansMigrated", namespace: NS, data: true }));
  }

  function runRecipeMigration(): void {
    migrateRecipes()
      .catch((e: unknown) => log(`recipe slot migration failed: ${e instanceof Error ? e.message : String(e)}`))
      .then(() => {
        // Set whether or not anything changed; a failed run is not retried (the self-heal is idempotent
        // and the pages keep the slots exclusive from here on).
        host.storage({ type: "write", key: "recipesMigrated", namespace: NS, data: true });
        refreshRecents();
      });
  }

  // One-time cleanup (dye2#36): the stored armed selection and its workflow mirror no longer
  // mean anything. The other extras.dye keys are Streamline's field flags: left alone.
  function migrate(): void {
    host.storage({ type: "write", key: "selection", namespace: NS, data: {} });
    if (typeof fetch === "function") {
      putWorkflow({ context: { extras: { dye: { selection: null } } } }).catch((e: unknown) =>
        log(`selection migration failed: ${e instanceof Error ? e.message : String(e)}`)
      );
    }
    host.storage({ type: "write", key: "selectionMigrated", namespace: NS, data: true });
  }

  return {
    id: "dye2.reaplugin",
    version: "0.1.0",

    onLoad(settings: Record<string, unknown>) {
      log("DYE2 plugin loaded");
      // Absent means the manifest default (true): the host only stores keys the barista
      // touched. Saving a setting reloads the plugin, so onLoad is the only read needed.
      decrementBatchWeight = settings ? settings.decrementBatchWeight !== false : true;
      if (typeof host.storage === "function") {
        host.storage({ type: "read", key: "selectionMigrated", namespace: NS });
        host.storage({ type: "read", key: "recipesMigrated", namespace: NS });
        host.storage({ type: "read", key: "recipeBeansMigrated", namespace: NS });
        host.storage({ type: "read", key: "favBeansMigrated", namespace: NS });
        host.storage({ type: "read", key: "favSlotsMigrated", namespace: NS });
        host.storage({ type: "read", key: "favProfilesMigrated", namespace: NS });
      }
      if (typeof host.storage !== "function") { runRecipeMigration(); runRecipeBeanMigration(); runFavBeanMigration(); runFavSlotMigration(); runFavProfileMigration(); }
      else refreshRecents();
      healZeroGrindRecipes().catch((e: unknown) => log(`zero grind repair failed: ${e instanceof Error ? e.message : String(e)}`));
      // A restart loses the baseline: look at the workflow once, comparing the stored profile.
      if (typeof fetch === "function") liveWorkflow().then((wf) => trackWorkflow(wf, true));
    },

    onUnload() {
      log("DYE2 plugin unloaded");
    },

    onEvent(event: PluginEvent) {
      if (event.name === "shotStored") {
        // Older hosts (before Decaid #1388) send one shotStored per de1app import write.
        const id = event.payload && event.payload.id;
        if (typeof id === "string" && id.startsWith("de1app-")) noteShotsImported();
        refreshRecents();
        if (typeof fetch === "function" && decrementBatchWeight) {
          // ponytail: serialised so an import's burst of events means one shot fetch in flight, not thousands.
          batchWeightQueue = batchWeightQueue
            .then(() => decrementBatchForShot(fetch, API, event.payload && event.payload.id))
            .then((wrote) => { if (wrote) announce({ what: "workflow" }); })
            .catch((e: unknown) => log(`batch weight update failed: ${e instanceof Error ? e.message : String(e)}`));
        }
      } else if (event.name === "shotsImported") {
        // Decaid #1388: one event per de1app history import, replacing per-shot shotStored. Rescan
        // the tail window once. Imported history is not a bag being used: never touch batch weight.
        noteShotsImported();
        refreshRecents();
      } else if (event.name === "shotUpdated") {
        // The workflow, the rpm annotation and the rating feed the recents; a note edit does not.
        // A missing or unreadable patch refreshes (fail safe). The event carries the edited shot.
        if (shotPatchAffectsRecents(event.payload && event.payload.patch)) {
          noteShotUpdated(event.payload && event.payload.shot);
          refreshRecents();
        }
      } else if (event.name === "storageRead") {
        if (event.payload && event.payload.key === "selectionMigrated" && !event.payload.value) migrate();
        if (event.payload && event.payload.key === "recipesMigrated" && !event.payload.value) runRecipeMigration();
        if (event.payload && event.payload.key === "recipeBeansMigrated" && !event.payload.value) runRecipeBeanMigration();
        if (event.payload && event.payload.key === "favBeansMigrated" && !event.payload.value) runFavBeanMigration();
        if (event.payload && event.payload.key === "favSlotsMigrated" && !event.payload.value) runFavSlotMigration();
        if (event.payload && event.payload.key === "favProfilesMigrated" && !event.payload.value) runFavProfileMigration();
      } else if (event.name === "workflowUpdated") {
        // Nothing is written onto a recipe unless the barista asks (`record` route); this
        // only keeps the recipeId honest and the derived selection mirrored.
        trackWorkflow(event.payload);
      }
    },

    __httpRequestHandler(request: HttpRequest): HttpResponse | Promise<HttpResponse> {
      log(`HTTP ${request.method} ${request.endpoint}`);

      switch (request.endpoint) {
        case "grinders":
          return renderGrindersPage(request);


        case "equipment":
          return renderEquipmentPage(request);

        case "bean-picker":
          return renderBeanPickerPage(request);

        case "grinder-picker":
          return renderGrinderPickerPage(request);

        case "basket-picker":
          return renderBasketPickerPage(request);

        case "profile-picker":
          return renderProfilePickerPage(request);

        case "roasters":
          return renderRoastersPage(request);

        case "add-bean":
          return renderAddBeanPage(request);

        case "dashboard":
          return renderDashboardPage(request);

        case "edit-shot":
          return renderEditShotPage(request);

        case "auto-favs":
          return renderAutoFavsPage(request);

        case "auto-fav-edit":
          return renderAutoFavEditPage(request);

        case "recipe-edit":
          return renderRecipeEditPage(request);

        case "select-recipe":
          return renderSelectRecipePage(request);

        case "bc-import":
          return renderBcImportPage(request);

        // Not a page: recomputes recent auto-favourites and returns them. Called by
        // pages on load (belt-and-braces alongside onLoad/onEvent) since the dev
        // server never dispatches shotStored/shotUpdated.
        case "recent-favs":
          if (typeof fetch !== "function") {
            return {
              requestId: request.requestId,
              status: 503,
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ error: "fetch is not available in this runtime" }),
            };
          }
          return refreshRecentFavourites(fetch)
            .then((autos) => ({
              requestId: request.requestId,
              status: 200,
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(autos),
            }))
            .catch((e: unknown) => {
              const message = e instanceof Error ? e.message : String(e);
              log(`recent-favs refresh failed: ${message}`);
              return {
                requestId: request.requestId,
                status: 502,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ error: message }),
              };
            });

        // Not pages: the derived selection (GET), and a compat shim (POST).
        case "selection":
          return handleSelection(request);

        // Not a page: write the dial-in the barista has made onto the selected item. Explicit,
        // because a workflow change is not by itself a decision to change the recipe.
        case "record":
          return handleRecord(request);

        // Not a page: save the live workflow as a new recipe and select it.
        case "save-recipe":
          return handleSaveRecipe(request);

        // Streamline surface discovery: no surfaces (the F/R strip is the skin's own
        // code), just the live socket so the skin re-reads when `changed` pushes.
        // Plus the coffee/grinder names wherever the user put them (display-settings page).
        case "skin":
          return handleSkin(request);

        // The skin's `open` action always navigates to the endpoint named `ui` and nothing
        // else (streamline_project settings/plugin-view.js `pluginUiUrl`), passing
        // ?view=<id>&returnTo=<skin page>. So `ui` is a router: it 302s to the real page.
        // A redirect, not a rendered page, so each page keeps its own URL -- its relative
        // links ('roasters', 'add-bean') resolve against the plugin path either way, and a
        // 302 leaves no extra history entry, so the pages that exit with history.back()
        // (grinders' DONE) land back on the skin rather than on this route.
        case "ui":
          return skinOpenRedirect(request);

        case "display-settings":
          return renderDisplaySettingsPage(request);

        // Not a page: the local ECharts bundle for the dashboard chart.
        case "echarts":
          return renderEchartsAsset(request);

        default:
          return {
            requestId: request.requestId,
            status: 404,
            headers: { "Content-Type": "text/plain" },
            body: "Not found",
          };
      }
    },
  };
}
