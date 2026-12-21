import { html } from "./html";
// Tailwind compiled at build time (scanned from src/**/*.ts) and inlined below,
// so pages style themselves with no network — the offline tablet has no CDN.
// Regenerate via `npm run build:css` (runs automatically as part of `npm run build`).
import tailwindCss from "../styles/tailwind.generated.css?inline";
import { themeBootstrap } from "./theme";
import { kbPlanScript } from "./kb-plan";

interface DevShellOptions {
  echarts?: boolean;
}

// Pages are authored at a fixed 1920x1200 design reference (the Figma canvas at 75%,
// 16:10 like the tablet). Ported from streamline_project/src/modules/scaling.js:
// scale x and y independently instead of a uniform min(w,h) zoom, so a non-16:10
// screen (e.g. an 8" tablet at 1340x800) fills edge-to-edge instead of leaving thick
// letterbox gutters. The stretch ratio is clamped at 1.15 so round controls don't
// become visible ellipses on far-off aspects; 16:10 screens are unaffected either way.
// Transform (not zoom) is applied to <body> itself — a transformed element becomes the
// containing block for its position:fixed descendants, so modal overlays (which are
// siblings of the page's root div, both direct children of body) scale correctly too.
const fitScript = `
(function () {
  var DESIGN_W = 1920, DESIGN_H = 1200;
  var MAX_STRETCH = 1.15;
  function fit(vw, vh) {
    var sx = vw / DESIGN_W, sy = vh / DESIGN_H;
    var stretch = Math.max(sx, sy) / Math.min(sx, sy);
    if (stretch > MAX_STRETCH) {
      var k = MAX_STRETCH / stretch;
      if (sx > sy) { sx *= k; } else { sy *= k; }
    }
    var offsetX = (vw - DESIGN_W * sx) / 2;
    var offsetY = (vh - DESIGN_H * sy) / 2;
    document.body.style.width = DESIGN_W + 'px';
    document.body.style.height = DESIGN_H + 'px';
    document.body.style.transformOrigin = 'top left';
    document.body.style.transform =
      'translate(' + offsetX + 'px, ' + offsetY + 'px) scale(' + sx + ', ' + sy + ')';
    // body is no longer a flex container, so its root child (a plain block div) won't
    // auto-fill body's height on its own the way it auto-fills width — pin it explicitly.
    var root = document.body.firstElementChild;
    if (root) { root.style.width = '100%'; root.style.height = '100%'; }
    lastSy = sy;
    window.__dyeScale = { x: sx, y: sy };   // read by chart.ts to size the chart from unscaled px
  }
  var lastSy = 1;
  // Android's soft keyboard shrinks the viewport height (interactive-widget=overlays-content
  // only lands on newer WebViews, so we cannot rely on it). Refitting against that height
  // recomputes sy and visibly squashes the page mid-edit.
  //
  // Deciding by document.activeElement does NOT work: the WebView fires resize as the
  // keyboard animates in, often before focus has landed on the field, so the guard sees no
  // editing and refits anyway. Instead key off the only thing that is always true — the
  // keyboard can shrink the viewport but never widen or grow it. So: a width change is a
  // real resize (rotation), a taller viewport means the keyboard went away, and a
  // same-width-but-shorter viewport is the keyboard and gets ignored. No focus, no timers.
  var fitW = 0, fitH = 0;
  function apply() {
    var vw = window.innerWidth, vh = window.innerHeight;
    if (vw !== fitW || vh > fitH) { fitW = vw; fitH = vh; fit(vw, vh); }
  }
  apply();
  window.addEventListener('resize', apply);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', apply);

  // The page never moves for the keyboard (see above), so a field near the bottom of a
  // modal ends up underneath it. Shift just that modal up by however much the keyboard
  // covers the focused field. The overlay is a child of the scaled <body>, so its own
  // translate is in design px -> divide the on-screen overlap by the current scale.
  // A field with no fixed-position ancestor (i.e. inline in the page, not a modal) has no
  // wrapper worth translating -- instead scroll its nearest scrollable ancestor so the
  // field clears the keyboard, same goal via the mechanism that already fits inline content.
  var kbTarget = null;
  var kbScroller = null, kbScrollerPrevTop = 0, kbScrollerPrevPad = '';
  var kbRoot = null, kbRootPrev = '';
  var kbTimers = [];
  // Idempotent: undoes whatever kbAdjust applied (modal/root transform, scrollTop, padding).
  function kbReset() {
    if (kbTarget) { kbTarget.style.transform = kbTarget.__kbPrev || ''; kbTarget = null; }
    if (kbScroller) {
      kbScroller.style.paddingBottom = kbScrollerPrevPad;
      kbScroller.scrollTop = kbScrollerPrevTop;
      kbScroller = null;
    }
    if (kbRoot) { kbRoot.style.transform = kbRootPrev; kbRoot = null; }
  }
  function kbCancel() { while (kbTimers.length) clearTimeout(kbTimers.pop()); }
  function fixedAncestor(node) {
    while (node && node !== document.body) {
      if (getComputedStyle(node).position === 'fixed') return node;
      node = node.parentElement;
    }
    return null;
  }
  function scrollableAncestor(node) {
    while (node && node !== document.body) {
      var cs = getComputedStyle(node);
      if (/(auto|scroll)/.test(cs.overflowY) && node.scrollHeight > node.clientHeight) return node;
      node = node.parentElement;
    }
    return null;
  }
${kbPlanScript}
  // Last resort: translate the page root (a direct child of the scaled <body>, so the
  // scaling transform on body is untouched) up by amount design px.
  function kbShiftRoot(amount) {
    var root = document.body.firstElementChild;
    if (!root || !(amount > 0)) return;
    kbRoot = root;
    kbRootPrev = root.style.transform;
    root.style.transform = (kbRootPrev ? kbRootPrev + ' ' : '') + 'translateY(' + (-amount) + 'px)';
  }
  function kbAdjust() {
    var vv = window.visualViewport;
    kbReset();
    if (!vv) return;
    var el = document.activeElement;
    if (!el || !/^(INPUT|TEXTAREA)$/.test(el.tagName)) return;
    // With interactive-widget=overlays-content the layout viewport keeps its full height
    // and only the visual viewport shrinks; without it innerHeight shrinks too and this
    // difference is 0 -- either way what is hidden is what sits past the visual viewport.
    var box = el.getBoundingClientRect();
    var modal = fixedAncestor(el.parentElement);
    var scroller = modal ? null : scrollableAncestor(el.parentElement);
    // A popup has to keep its buttons above the keyboard too, not just the field: aim for the
    // bottom of its card (the field's top still caps the shift). A tall card shrinks with the
    // viewport and scrolls inside itself, so bring the field into view there first.
    var bottom = box.bottom;
    if (modal && modal !== el) {
      var inner = scrollableAncestor(el.parentElement);
      if (inner) {
        var view = inner.getBoundingClientRect();
        if (box.top < view.top || box.bottom > view.bottom) {
          inner.scrollTop += ((box.top + box.bottom) - (view.top + view.bottom)) / 2 / lastSy;
          box = el.getBoundingClientRect();
        }
      }
      var card = el;
      while (card.parentElement && card.parentElement !== modal) card = card.parentElement;
      bottom = card.getBoundingClientRect().bottom;
    }
    var plan = kbPlan({
      fieldBottom: bottom, fieldTop: box.top, vvTop: vv.offsetTop, vvHeight: vv.height,
      margin: modal ? 8 : undefined,
      scale: lastSy, hasModal: !!modal,
      scrollerRoom: scroller ? scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop : null
    });
    if (plan.mode === 'none') return;
    if (plan.mode === 'modal') {
      kbTarget = modal;
      modal.__kbPrev = modal.style.transform;
      modal.style.transform = (modal.__kbPrev ? modal.__kbPrev + ' ' : '') +
        'translateY(' + (-plan.amount) + 'px)';
      return;
    }
    if (plan.mode === 'shift') { kbShiftRoot(plan.amount); return; }
    kbScroller = scroller;
    kbScrollerPrevTop = scroller.scrollTop;
    kbScrollerPrevPad = scroller.style.paddingBottom;
    if (plan.mode === 'pad') {
      scroller.style.paddingBottom =
        ((parseFloat(getComputedStyle(scroller).paddingBottom) || 0) + plan.pad) + 'px';
    }
    scroller.scrollTop += plan.amount;
    // Still covered (e.g. padding did not extend the scroll range)? Shift the root by the rest.
    box = el.getBoundingClientRect();
    var rest = kbPlan({
      fieldBottom: box.bottom, fieldTop: box.top, vvTop: vv.offsetTop, vvHeight: vv.height,
      scale: lastSy, hasModal: false, scrollerRoom: null
    });
    if (rest.mode === 'shift') kbShiftRoot(rest.amount);
  }
  // The WebView fires the viewport resize while the keyboard animates in, often before
  // focus has landed and before the viewport has finished shrinking -- so re-check at a few
  // increasing delays (bounded; no polling), cancelling any still pending from earlier.
  // Also covers focus changes, one frame late so the field is laid out (and, on blur, so
  // the next focus is already set).
  function kbSoon() {
    kbCancel();
    [50, 150, 350, 600].forEach(function (ms) { kbTimers.push(setTimeout(kbAdjust, ms)); });
  }
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', kbSoon);
    window.visualViewport.addEventListener('scroll', kbSoon);
  }
  document.addEventListener('focusin', kbSoon);
  document.addEventListener('focusout', kbSoon);
})();
`;

/**
 * The colour tokens every page is styled against. The host injects nothing into plugin
 * pages (grep plugin_manager.dart / webui_service.dart), so these values ARE the production
 * ones, not dev-server stand-ins. Names match the Streamline skin's where it has an
 * equivalent; the dark values are the skin's own (main.css `[data-theme='dark']`).
 *
 * This block is the only place colour is decided: new markup uses a token, not a hex.
 * `:root[data-theme="dark"]` (not bare `[data-theme="dark"]`) so a page that redeclares a
 * token in its own `:root` rule, which comes later in the cascade, cannot beat it.
 */
// Streamline's tap feedback on every − / + (streamline_project ui.js flashPlusMinusButton,
// main.css @keyframes button-flash): 280ms through two darker shades, then back to the fill.
// Shared steppers carry .dye-stepper-btn; the dashboard's own carry .dye-pm.
const pmFlashScript = `
document.addEventListener('click', function (e) {
  var b = e.target && e.target.closest && e.target.closest('.dye-stepper-btn, .dye-pm');
  if (!b) return;
  b.classList.remove('dye-pm-flash'); void b.offsetWidth; b.classList.add('dye-pm-flash');
  setTimeout(function () { b.classList.remove('dye-pm-flash'); }, 280);
});`;

function cssVarFallbacks(): string {
  return `
    :root {
      --bgmain-color: #f5f7fa;
      --mimoja-blue: #385a92;
      --profile-button-outline-color: #e2e8f0;
      --box-color: #ffffff;
      --text-primary: #1e293b;
      --text-primary-disabled: #94a3b8;
      --low-contrast-white: #94a3b8;
      --fav-button-wait: #e2e8f0;
      --profile-button-background-color: #f8fafc;
      /* Beyond the skin's names. Light value = the literal each one replaced. */
      --card-bg: #ffffff;
      --input-bg: #ffffff;
      --input-text: #111111;
      --input-placeholder: #9ca3af;
      --field-bg: #edf0f4;
      --button-grey: #ededed;
      --stepper-btn-bg: #ededed;   /* the − / + squares; same as --button-grey in light */
      /* Streamline's plus/minus press flash (main.css --plus-minus-flash-on-color*). */
      --plus-minus-flash-on-color: #b8b8b8;
      --plus-minus-flash-on-color2: #cfcfcf;
      --on-accent: #ffffff;        /* text on --mimoja-blue fills */
      --toggle-off: #d1d5db;
      --chip-stroke: #c5cdda;
      --chip-text: #5f7ba8;
      --tab-idle: #b6c3d7;
      --box-border: #c9c9c9;
      --ink: #121212;
      --muted-grey: #959595;
      --danger: #da515e;
      --danger-text: #c0392b;
      --overlay-scrim: rgba(0, 0, 0, 0.45);
      --overlay-scrim-light: rgba(0, 0, 0, 0.4);
      /* DYE2 redesign extras */
      --dye-chart-red:   #C0392B;
      --dye-chart-blue:  #2F6BD1;
      --dye-chart-green: #2E8B57;
      /* Figma Light Mode/Status/Ongoing — the green on the Show on Streamline Dashboard check. */
      --status-ok:       #0CA581;
      --dye-chart-pink:  #E89AB0;
      --dye-surface:     #F8FAFC;
      --dye-border:      #E5E9EE;
    }
    :root[data-theme="dark"] {
      color-scheme: dark;
      --bgmain-color: #101217;
      --mimoja-blue: #415996;
      --profile-button-outline-color: #3d4255;
      --box-color: #17191e;
      --text-primary: #e8e8e8;
      /* DELIBERATE DEVIATION from the skin, which has #4a4a4a here. The skin spends this
         token only on genuinely disabled text; DYE2 spends it on muted-secondary text —
         every form label in the grinder/basket/equipment editors, search placeholders and
         icons, "No grinders" empty states, combo empty rows, the off value on a toggle row
         and the preset strips. At #4a4a4a those are ~2:1 on --box-color and unreadable,
         while their light value (#94a3b8) reads fine. #707485 is still the skin's own
         Text/Tertiary — the value it substitutes for --text-primary-inactive for the same
         reason — so nothing here is invented. ~3.9:1 on --box-color. */
      --text-primary-disabled: #707485;
      --low-contrast-white: #707485;
      /* Colours below follow Figma Style Guide 432:2710 (Dark Mode/…). */
      --fav-button-wait: #1d2332;   /* Action/Action.Primary.Inactive: a disabled CONFIRM */
      --profile-button-background-color: #292c38;
      --card-bg: #101217;
      --input-bg: #17191e;
      --input-text: #e8e8e8;
      --input-placeholder: #707485;
      --field-bg: #292c38;
      --button-grey: #292c38;
      /* As Streamline's main screen (index.html grind/dose/drink steppers use --button-grey,
         Primary.Background.Inactive). The skin keeps Adjust.Active #101115 for its profile
         editor only; on DYE2's #101217 ground that colour makes the buttons vanish. */
      --stepper-btn-bg: #292c38;
      --plus-minus-flash-on-color: #272a34;
      --plus-minus-flash-on-color2: #1b1d24;
      --on-accent: #e8e8e8;        /* Button Text/FavButton.Text.Selected */
      --status-ok: #17c29a;        /* Status/Ongoing */
      --toggle-off: #292c38;        /* Buttons/Primary.Background.Inactive */
      --chip-stroke: #3d4255;
      --chip-text: #707485;         /* Text/Secondary */
      --tab-idle: #707485;
      --box-border: #3d4255;
      --ink: #e8e8e8;
      --muted-grey: #707485;
      --danger: #da515e;
      --danger-text: #e8626c;
      --overlay-scrim: rgba(0, 0, 0, 0.65);
      --overlay-scrim-light: rgba(0, 0, 0, 0.65);
      --dye-surface:     #17191e;
      --dye-border:      #3d4255;
    }
    /* Text with no colour of its own would fall back to the UA black. Dark only: in light mode
       that default is part of the look. */
    :root[data-theme="dark"] body { color: var(--text-primary); }
    /* The skin's themed scrollbars (dark-mode.css): a light scrollbar on a dark panel is the
       obvious tell. Pages that size their own scrollbar keep their width; colour comes from
       the tokens. */
    :root[data-theme="dark"] { scrollbar-color: #707485 transparent; }
    [data-theme="dark"] ::-webkit-scrollbar { width: 10px; height: 10px; }
    [data-theme="dark"] ::-webkit-scrollbar-track { background: transparent; }
    [data-theme="dark"] ::-webkit-scrollbar-thumb { background-color: #707485; border-radius: 8px; }
    [data-theme="dark"] ::-webkit-scrollbar-thumb:hover { background-color: #8a8fa3; }
    @keyframes dye-pm-flash {
      0%   { background-color: var(--plus-minus-flash-on-color2); }
      14%  { background-color: var(--plus-minus-flash-on-color); }
      71%  { background-color: var(--plus-minus-flash-on-color2); }
      100% { background-color: transparent; }
    }
    .dye-pm-flash { animation: dye-pm-flash 0.28s linear forwards; }
    /* Same-origin page changes cross-fade instead of cutting (Chromium 126+; ignored elsewhere). */
    @view-transition { navigation: auto; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    /* Pages are authored at the fixed 1920x1200 design reference and fit into the
       viewport by the fit script, which scales+positions <body> directly (see
       fitScript) — the page never scrolls. Any leftover space on a non-16:10 screen
       becomes an even letterbox margin filled by this background, so it reads as
       intentional page chrome rather than empty space. */
    html {
      width: 100%; height: 100%;
      background: var(--bgmain-color);
    }
    /* width/height/transform set by the fit script (design px + computed scale). */
    body {
      overflow: hidden;
      background: var(--bgmain-color);
    }
    body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; }
    /* No border:none here — Tailwind preflight already zeroes border-width by
       default, and this used to win on specificity over button.border-2 etc.,
       silencing every bordered button (Add Note, Clear, Settings, Visualizer). */
    button { font-family: inherit; cursor: pointer; background: none; }
    input, textarea, select { font-family: inherit; }
    /* This is a tablet app, not a document: a long press should trigger our own gestures
       (e.g. long-press-to-edit on the favourites cards) rather than Android's text
       selection handles and paste callout. Fields opt back in below so typing, caret
       placement and clipboard still work where they matter. */
    body {
      user-select: none; -webkit-user-select: none;
      -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent;
    }
    input, textarea, [contenteditable="true"] {
      user-select: text; -webkit-user-select: text; -webkit-touch-callout: default;
    }
    .no-select { user-select: none; -webkit-user-select: none; }

    /* Focus mode: the field being edited goes white (light) / lifts to --box-color (dark) so
       it stands out across the page. Fields drawn transparent inside a bordered wrapper
       paint the wrapper instead. */
    input:focus, textarea:focus, select:focus, [contenteditable="true"]:focus {
      background: var(--input-bg);
      color: var(--input-text);
      caret-color: var(--mimoja-blue);
    }
    input:focus::placeholder, textarea:focus::placeholder { color: var(--input-placeholder); }
    .dye-form-input-wrap:focus-within, .re-input-row:focus-within {
      background: var(--input-bg);
      border-color: var(--mimoja-blue);
    }
    .dye-form-input-wrap:focus-within .dye-form-input,
    .dye-form-input-wrap:focus-within .dye-form-textarea,
    .re-input-row:focus-within .re-input { color: var(--input-text); }
  `;
}

/**
 * Decaid adds X-Frame-Options: SAMEORIGIN, and before 0.9.5 nothing that lets the skin, on its
 * own port, frame a plugin page. A browser ignores that header where frame-ancestors is present.
 */
export const HTML_HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Content-Security-Policy": "frame-ancestors 'self' http://localhost:* http://127.0.0.1:*",
};

// Streamline opens DYE2 in a full-screen frame over its dashboard. This says the frame was
// allowed; without it the skin falls back to opening the page on its own.
const frameReadyScript = `
if (window.parent !== window) window.parent.postMessage({ type: 'streamline:ready' }, '*');`;

/**
 * Page shell for dev-style pages (Tailwind + REA CSS variables).
 * Use this instead of pageShell() for pages ported from dev/.
 */
export function devPageShell(
  title: string,
  content: string,
  styles: string = "",
  scripts: string[] = [],
  opts: DevShellOptions = {}
): string {
  return html`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <!-- interactive-widget=overlays-content: on-screen keyboard overlays the page instead of resizing/shrinking it -->
  <meta name="viewport" content="width=device-width, initial-scale=1, interactive-widget=overlays-content" />
  <title>DYE2 - ${title}</title>
  <!-- No paint until the page scripts have run (the marker after them). The cross-fade below
       otherwise starts on a half-parsed page: unscaled, then empty, then filled. The old page
       stays up meanwhile. Chromium 124+; ignored elsewhere. -->
  <link rel="expect" href="#dye-page-ready" blocking="render" />
  <!-- First in <head>, ahead of the stylesheets, so data-theme is set before first paint. -->
  <script>${themeBootstrap}</script>
  <script>${frameReadyScript}</script>
  <style>${tailwindCss}</style>
  <style>${cssVarFallbacks()}${styles}</style>
</head>
<body>
  ${content}
  <script>${fitScript}</script>
  <script>${pmFlashScript}</script>
  ${scripts.map((s) => `<script>${s}</script>`).join("\n")}
  <i id="dye-page-ready" hidden></i>
  ${/* Last in body so the ~500 KB parse does not block the first data request; a page script that touches echarts at top level would now fail. Served by our own "echarts" route, never a CDN — the tablet is offline. Deliberately
        page-relative so it resolves under both runtimes: /api/v1/plugins/dye2.reaplugin/
        dashboard -> .../echarts on the tablet, and /dashboard -> /echarts on the dev server. */
    opts.echarts ? '<script src="echarts" charset="utf-8" onload="window.dispatchEvent(new Event(\'dye2-echarts-ready\'))"></script>' : ""}
</body>
</html>`;
}
