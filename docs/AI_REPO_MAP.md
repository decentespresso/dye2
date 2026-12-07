# AI Repository Map

Use this file for orientation. Read the smallest matching topic note, inspect the named
source, and widen only when the task crosses a boundary. **Do not preload all notes.**

DYE2 is a plugin for Decaid (the Decent Espresso tablet software). It manages beans, roast
batches, grinders and equipment, and adds a shot dashboard, auto-favourites and recipe
editing on top of the stock DYE workflow.

## The One Thing To Know First

The repo has **two runtimes, and the split runs through files rather than between them.**
`dye2-plugin/src/` is TypeScript that runs inside `flutter_js` with no DOM and no `fetch`,
acting as a server-side HTML renderer. The browser-side JavaScript it serves lives in the
same files as exported **template-literal strings**, which are inert until the WebView
parses them — so they get no type checking and no build error.

If you are about to edit anything under `dye2-plugin/src/`, read `AI_RUNTIME_NOTES.md`.

## Task Routing

| Work | Start with | Then read |
| --- | --- | --- |
| Adding a page, or a route 404ing | `src/plugin.ts`, `dev-server.mjs`, `manifest.src.json` | `AI_RUNTIME_NOTES.md` |
| Page shell, scaling, stretch, keyboard avoidance | `src/utils/dev-shell.ts` | `AI_RUNTIME_NOTES.md` |
| Writing or debugging browser-side JS | The page module, then the `src/utils/*` string it pulls in | `AI_RUNTIME_NOTES.md` |
| HTML escaping, user data in markup | `esc()` in `src/utils/dev-api.ts`, the interpolation site | `AI_RUNTIME_NOTES.md` |
| Dev server, proxying, reload | `dye2-plugin/dev-server.mjs` | `AI_RUNTIME_NOTES.md` |
| Beans, grinders, shots, profiles — typed resources | `src/utils/dev-api.ts`, the call site, `rea_restapi.yml` | `AI_DATA_NOTES.md` |
| Auto-favourites, recipes, baskets, equipment | `src/utils/dev-api.ts` KV section | `docs/KV_CONTRACT.md`, then `AI_DATA_NOTES.md` |
| Equipment on a shot / favourite / recipe | `src/utils/equipment-field.ts`, `pages/edit-shot.ts` | `AI_DATA_NOTES.md` |
| Workflow, applying a favourite or recipe | `dev-api.ts` `buildFavouriteWorkflow`, `pages/dashboard.ts` | `AI_DATA_NOTES.md` |
| A stored profile that is a name only, or an apply that loads no profile | `dev-api.ts` `usableProfileSnapshot` / `fattenFavouriteProfile`, `recent-favs.ts` `fattenFavouriteProfiles` | `docs/KV_CONTRACT.md` whole-profile rule |
| A one-time migration or self-heal on plugin load | `src/plugin.ts` `migrate*` / `run*Migration` | `AI_DATA_NOTES.md`, `docs/KV_CONTRACT.md` |
| Dial-in recorded onto a recipe/favourite, the derived selection, the `changed` push | `src/utils/workflow-record.ts`, `plugin.ts` | `AI_DATA_NOTES.md` |
| Recipe library, Select Recipe, strip slot (`stripSlot`) | `src/pages/select-recipe.ts`, `pages/recipe-edit.ts`, `dev-api.ts` `updateRecipe` | `AI_UI_NOTES.md`, `docs/KV_CONTRACT.md` |
| Shot history, paging, ratings | `src/utils/shot-paging.ts`, `pages/edit-shot.ts` | `AI_DATA_NOTES.md` |
| A shot's basket, RPM or note (set before the shot vs edited after) | `src/utils/recorded-shot.ts`, `pages/edit-shot.ts` | `AI_DATA_NOTES.md` |
| Beanconqueror import | `src/utils/bc-map.ts`, `pages/bc-import.ts`, `test/bc-map.test.mjs` | `AI_DATA_NOTES.md` |
| A control, stepper, toggle, star rating | `src/utils/shared-components.ts` | `AI_UI_NOTES.md` |
| A dropdown, combo or picker | `.afe-combo*` in `pages/auto-fav-edit.ts` | `AI_UI_NOTES.md` |
| A Barista / Drinker / Beverage name field, or its dropdown | `src/utils/name-combo.ts` | `AI_UI_NOTES.md` |
| Which names a name combo offers, and how fast | `dev-api.ts` `namesScan` / `distinctNames` / `cachedNames` | `AI_DATA_NOTES.md` |
| Icons | `src/utils/lucide.ts` | `AI_UI_NOTES.md` |
| Colours, CSS variables, Tailwind classes | `dev-shell.ts` `cssVarFallbacks()`, `tailwind.config.js` | `AI_UI_NOTES.md` |
| Charts | `src/utils/chart.ts`, `src/utils/echarts-asset.ts` | `AI_UI_NOTES.md` |
| Translating a Figma frame | The frame, then `src/utils/shared-components.ts` | `AI_FIGMA_NOTES.md` |
| Vite, Tailwind generation, manifest, tests | `vite.config.ts`, `package.json` | `AI_BUILD_NOTES.md` |
| Cutting a release, versions, tags | `.github/workflows/release.yml` | `AI_BUILD_NOTES.md` |
| REA's native DYE pages (no build step) | `dev/dye.js`, `dev/dyeDashboard.js`, `dev/dye/*.html` | `AI_RUNTIME_NOTES.md` for the shared ideas |
| Host behaviour — what the bridge actually does | Decaid's Dart source (see below) | `AI_DATA_NOTES.md` |

## Production Entry Points

- `dye2-plugin/src/plugin.ts` — `PluginInstance` and the `__httpRequestHandler` route switch.
  The whole plugin surface is one `switch`.
- `dye2-plugin/src/utils/dev-shell.ts` — the shell every live page is built with, plus the
  scaling and keyboard-avoidance scripts.
- `dye2-plugin/src/utils/dev-api.ts` — all browser-side bridge access, as a string.
- `dye2-plugin/src/pages/*.ts` — one module per route; each holds both runtimes' code.
- `dye2-plugin/manifest.src.json` — plugin identity, permissions, and the declared route list.
- `dye2-plugin/dev-server.mjs` — local host + bridge proxy.

## Read Late, Not First

- `dye2.reaplugin/` — **generated build output**, committed. Never edit by hand; rebuild.
- `dye2-plugin/src/styles/tailwind.generated.css` — generated by `npm run build:css`.
- `dye2-plugin/src/vendor/echarts-dye2.min.js`, `dev/plotly-3.1.0.min.js` — vendored bundles,
  two separate copies for the two page families (`dye2-plugin/` and `dev/` each chart on their
  own stack; `dev/` still uses Plotly).
- `BeanconquerorTestData.json` — import fixture, not app data.
- **Deleted dead code:** `src/components/` (Web Component experiment), `src/api/client.ts` and
  `src/pages/layout.ts` are gone. Older docs that describe them as the house style are stale.
- `DYE2_REDESIGN_PLAN.md`, `AUTOFAV_DASHBOARD_PLAN.md` — historical intent and design specs.
  Useful for *why* and for Figma measurements; not evidence of what the code does now.
- `MANUAL.md` — user manual. `README.md` — user and plugin-developer docs. Neither is an
  implementation reference.

## Source-Of-Truth Order

1. Current source and workflow files in this repo.
2. Machine-readable contracts: `rea_restapi.yml`, `websocket_v1.yml`, `docs/KV_CONTRACT.md`.
3. `dye2-plugin/test/*.mjs`.
4. Decaid's Dart source, for anything the *host* does — REST handling, merge semantics, KV
   responses, plugin lifecycle. Checked out at
   `/Users/markc/Documents/streamline_js/reaprime/reaprime/`. Read it rather than guessing;
   do not decompile the app bundle.
5. Plan documents, user documentation, and older agent files.

When sources disagree, describe the discrepancy and follow the higher item — unless the task
is specifically to reconcile documentation.

Before asserting that a field or behaviour does not exist, check the source and **name the
schema the claim applies to**. The same field name legitimately appears on different
resources here with different persistence, so "no `roastDate`" and "no `roastDate` on
`WorkflowContext`" are very different claims.
