import { devPageShell } from "../utils/dev-shell";
import { devApiScript } from "../utils/dev-api";
import { nameComboCss, nameComboHtml, nameComboScript } from "../utils/name-combo";
import { grindStepScript } from "../utils/grinder-form";
import { lucideIcon } from "../utils/lucide";
import {
  stepperCss, stepperHtml,
  starRatingHtml, starRatingScript,
  enjoymentScaleScript,
  expandFieldHtml,
  dyeConfirmCss, dyeConfirmScript,
} from "../utils/shared-components";
import { recordedShotScript } from "../utils/recorded-shot";
import { shotWeightsScript } from "../utils/shot-weights";
import { shotSearchCss, shotSearchPopupHtml, shotSearchScript } from "../utils/shot-search";

const styles = `
  ${nameComboCss}
  ${stepperCss()}
  .edit-divider { height: 2px; background: var(--profile-button-outline-color); flex-shrink: 0; }
  .edit-label { font-weight: 700; font-size: 24px; color: var(--mimoja-blue); }
  .edit-value { font-size: 24px; font-weight: 400; color: var(--text-primary); }
  .beans-card {
    border: 1px solid var(--profile-button-outline-color);
    border-radius: 18px; padding: 24px 28px;
    background: var(--dye-surface, #F8FAFC);
    display: flex; flex-direction: column; gap: 12px;
  }
  .beans-card-name { font-size: 26px; font-weight: 700; color: var(--text-primary); }
  .beans-card-roaster { font-size: 22px; font-weight: 400; color: var(--text-primary); }
  .beans-card-age { font-size: 20px; font-weight: 400; color: var(--low-contrast-white); }
  .beans-card-notes { font-size: 20px; font-weight: 400; color: var(--text-primary); line-height: 1.5; display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; }
  .beans-read-more { font-size: 20px; font-weight: 700; color: var(--mimoja-blue); cursor: pointer; margin-top: 4px; }
  .notes-overlay {
    display: none; position: fixed; inset: 0; background: var(--overlay-scrim-light);
    z-index: 100; align-items: center; justify-content: center;
  }
  .notes-overlay.open { display: flex; }
  .notes-modal {
    background: var(--box-color); border-radius: 24px;
    padding: 40px 48px; max-width: 900px; width: 90%;
    max-height: 80vh; overflow-y: auto; font-size: 22px;
    line-height: 1.6; color: var(--text-primary);
  }
  .notes-modal h2 { font-size: 28px; font-weight: 700; margin-bottom: 20px; color: var(--mimoja-blue); }
  /* The tablet's keyboard leaves about half the screen: keep Cancel / Save on it. */
  @media (max-height: 500px) {
    #es-drinker-notes-overlay .notes-modal { padding: 20px 32px; max-height: 95vh; }
    #es-drinker-notes-input { min-height: 100px !important; height: 100px; }
  }
  .notes-modal-close {
    margin-top: 30px; padding: 14px 40px;
    background: var(--mimoja-blue); color: var(--on-accent);
    border-radius: 9999px; font-size: 22px; font-weight: 700; cursor: pointer;
  }
  .footer-btn-danger {
    border: 2px solid var(--danger); color: var(--danger); border-radius: 23px;
    padding: 0 28px; height: 60px; font-size: 21px; font-weight: 600; cursor: pointer;
    font-family: 'Inter', sans-serif;
  }
  .footer-btn-ghost {
    border: 2px solid var(--mimoja-blue); color: var(--mimoja-blue); border-radius: 23px;
    padding: 0 28px; height: 60px; font-size: 21px; font-weight: 600; cursor: pointer;
    font-family: 'Inter', sans-serif;
  }
  .read-from-dropdown {
    display: none; position: absolute; bottom: calc(100% + 4px); left: 0;
    min-width: 220px; background: var(--box-color);
    border: 2px solid var(--profile-button-outline-color);
    border-radius: 15px; overflow: hidden;
    box-shadow: 0 -4px 16px rgba(0,0,0,0.12); z-index: 50;
  }
  .read-from-dropdown.open { display: block; }
  .read-from-item {
    padding: 16px 23px; font-family: 'Inter', sans-serif;
    font-size: 21px; font-weight: 600; color: var(--text-primary);
    cursor: pointer; white-space: nowrap;
  }
  .read-from-item + .read-from-item { border-top: 1px solid var(--profile-button-outline-color); }
  .read-from-item:hover { background: var(--mimoja-blue); color: var(--on-accent); }
  .equip-edit-icon { display: flex; flex-shrink: 0; color: var(--mimoja-blue); }
  .read-from-item:hover .equip-edit-icon { color: var(--on-accent); }
  .dye-name-dropdown {
    position: absolute; top: calc(100% + 4px); left: 0; right: 0;
    max-height: 320px; overflow-y: auto;
    background: var(--box-color); border: 2px solid var(--profile-button-outline-color);
    border-radius: 15px; box-shadow: 0 4px 16px rgba(0,0,0,0.12); z-index: 50;
  }
  /* Matches the right-hand column's field rows (expandFieldHtml): gray page background,
     white bordered field boxes — not the plain white notes-modal look. */
  #es-equip-values-overlay .notes-modal { background: var(--bgmain-color); }
  .equip-value-row { display: flex; align-items: center; gap: 18px; margin-bottom: 18px; }
  .equip-value-row label { width: 160px; flex-shrink: 0; font-weight: 700; font-size: 24px; color: var(--mimoja-blue); }
  .equip-value-row input {
    flex: 1; font: inherit; font-size: 24px; font-weight: 400; color: var(--text-primary);
    border: 1px solid var(--profile-button-outline-color); border-radius: 12px;
    padding: 0 20px; height: 72px; outline: none; background: var(--box-color);
  }
`;

function buildContent(): string {
  const searchSvg   = lucideIcon('search',       42, 'var(--mimoja-blue)', 2);
  // Arrows, not chevrons, and the same size as the search icon beside them: the three header
  // icons are one 114px row in Figma (2345:2058/2064/2066), with no container around the pair.
  const prevSvg     = lucideIcon('arrow-left',    42, 'var(--mimoja-blue)', 2);
  const nextSvg     = lucideIcon('arrow-right',   42, 'var(--mimoja-blue)', 2);
  const expandSvg   = lucideIcon('maximize-2',    26, 'var(--mimoja-blue)', 2);
  const pencilSvg   = lucideIcon('pencil',        26, 'var(--text-primary-disabled)', 2);
  const chevUpSvg   = lucideIcon('chevron-up',    24, 'var(--mimoja-blue)', 2.5);

  return `
<div class="relative bg-[var(--bgmain-color)] overflow-hidden flex flex-col font-['Inter',sans-serif]">
  <!-- The dashboard's shot search (shot-search.ts), dropped under the header's search icon. -->
  ${shotSearchPopupHtml("top-[118px] right-[38px] w-[900px]")}

  <!-- Header bar -->
  <div class="flex items-center justify-between px-[38px] h-[110px] shrink-0 bg-[var(--box-color)] border-b border-[var(--profile-button-outline-color)]">
    <div>
      <div class="text-[30px] font-bold text-[var(--text-primary)]">
        Editing &nbsp;<span id="es-shot-label" class="text-[var(--mimoja-blue)]">Last Shot</span>
      </div>
      <div id="es-shot-subtitle" class="text-[22px] font-normal text-[var(--text-primary)] mt-[4px]">—</div>
    </div>
    <div class="flex items-center gap-[27px]">
      <button id="es-search-btn" class="relative">${searchSvg}
        <!-- Dot shows while a search or filter is on, as on the dashboard. -->
        <span id="dye-search-badge-dot" class="hidden absolute top-0 right-0 w-[12px] h-[12px] rounded-full bg-[var(--mimoja-blue)] border-2 border-[var(--box-color)]"></span>
      </button>
      <!-- Figma 2345:2057: bare icons, 26px apart at canvas scale (x0.75), no outlined pill. -->
      <div class="flex items-center gap-[20px]">
        <button id="es-prev-btn" class="flex items-center justify-center w-[54px] h-[54px]">${prevSvg}</button>
        <button id="es-next-btn" class="flex items-center justify-center w-[54px] h-[54px]">${nextSvg}</button>
      </div>
    </div>
  </div>

  <!-- Two-column body -->
  <div class="flex flex-1 overflow-hidden">

    <!-- LEFT COLUMN -->
    <div class="flex flex-col w-[960px] shrink-0 bg-[var(--card-bg)] border-r border-[var(--profile-button-outline-color)] overflow-y-auto px-[38px] py-[32px] gap-[28px]">

      <!-- Dose / Drink (top row) -->
      <div class="flex items-center gap-[60px]">
        ${stepperHtml('es-dose', 'Dose', '80px')}
        ${stepperHtml('es-drink', 'Drink', '80px', true)}
      </div>
      <div class="edit-divider"></div>

      <!-- TDS / EY (second row) -->
      <div class="flex items-center gap-[60px]">
        ${stepperHtml('es-tds', 'TDS', '80px')}
        ${stepperHtml('es-ey', 'EY', '80px')}
      </div>
      <div class="edit-divider"></div>

      <!-- Beans card -->
      <div>
        <div class="edit-label mb-[14px]">Beans</div>
        <div class="beans-card" id="es-beans-card" style="cursor:pointer">
          <div class="beans-card-name" id="es-bean-name">—</div>
          <div class="beans-card-roaster" id="es-bean-roaster"></div>
          <div class="beans-card-age" id="es-bean-age"></div>
          <div class="beans-card-notes" id="es-bean-notes"></div>
          <div class="beans-read-more" id="es-read-more" style="display:none">READ MORE</div>
        </div>
      </div>
    </div>

    <!-- RIGHT COLUMN -->
    <div class="flex flex-col flex-1 bg-[var(--bgmain-color)] overflow-y-auto px-[38px] py-[32px] gap-[28px]">

      <!-- Grinder -->
      ${expandFieldHtml('es-grinder', 'Grinder')}
      <div class="edit-divider"></div>

      <!-- Setting / RPM -->
      <!-- Setting's label is 120px, matching expandFieldHtml's fixed label width above it
           (Grinder), so the minus button lines up under the white field's left edge. -->
      <div class="flex items-center gap-[60px]">
        ${stepperHtml('es-setting', 'Setting', '120px')}
        ${stepperHtml('es-rpm', 'RPM', '100px')}
      </div>
      <div class="edit-divider"></div>

      <!-- Feed Rate (free text: FF / MF / SF, or a feeder RPM — no schema field, same home as RPM) -->
      <div class="flex items-center gap-[18px]">
        <span class="dye-stepper-label" style="width:120px;flex-shrink:0">Feed Rate</span>
        <input id="es-feedrate-input" type="text" autocomplete="off" placeholder="FF / MF / SF or RPM"
          class="flex-1 border border-[var(--profile-button-outline-color)] rounded-[12px] px-[20px] h-[72px] bg-[var(--box-color)] text-[24px] font-normal text-[var(--text-primary)]" />
      </div>
      <div class="edit-divider"></div>

      <!-- Basket -->
      ${expandFieldHtml('es-basket', 'Basket')}
      <div class="edit-divider"></div>

      <!-- Equipment (free text, remembered in the plugin KV store) -->
      ${expandFieldHtml('es-equipment', 'Equipment')}
      <div class="edit-divider"></div>

      <!-- Barista / Drinker: the recipe-edit name combo (name-combo.ts) -->
      ${nameComboHtml('es-barista', 'Barista', { labelWidth: '120px', height: '72px' })}
      ${nameComboHtml('es-drinker', 'Drinker', { labelWidth: '120px', height: '72px' })}

      <!-- Drinker Notes -->
      <div class="flex items-center gap-[18px]">
        <span class="dye-stepper-label" style="width:120px;flex-shrink:0">Drinker Notes</span>
        <div class="flex items-center flex-1 border border-[var(--profile-button-outline-color)] rounded-[12px] px-[20px] h-[72px] bg-[var(--box-color)] gap-[12px]">
          <span id="es-notes-preview" class="flex-1 text-[22px] font-normal text-[var(--text-primary)] truncate">—</span>
          <button id="es-notes-edit">${pencilSvg}</button>
        </div>
      </div>
      <div class="edit-divider"></div>

      <!-- Rating -->
      <div class="flex items-center gap-[18px]">
        <span class="dye-stepper-label" style="width:120px;flex-shrink:0">Rating</span>
        ${starRatingHtml('es-stars')}
      </div>
    </div>
  </div>

  <!-- Footer -->
  <div class="flex items-center px-[38px] h-[90px] shrink-0 bg-[var(--box-color)] border-t border-[var(--profile-button-outline-color)] gap-[18px]">
    <button id="es-delete-btn" class="footer-btn-danger">Delete Shot</button>
    <button id="es-clear-btn" class="footer-btn-ghost">Clear all</button>
    <button id="es-save-recipe-btn" class="footer-btn-ghost">Save as Recipe</button>
    <div class="relative">
      <button id="es-read-from-btn" class="footer-btn-ghost flex items-center gap-[8px]">
        Read From ${chevUpSvg}
      </button>
      <div id="es-read-from-dropdown" class="read-from-dropdown">
        <div class="read-from-item" id="es-read-from-workflow">Current Workflow</div>
        <div class="read-from-item" id="es-read-from-prev">Previous Shot</div>
      </div>
    </div>
    <div class="flex-1"></div>
    <button id="es-cancel-btn" class="text-[24px] font-bold text-[var(--text-primary)] px-[30px] h-[62px]">CANCEL</button>
    <button id="es-save-btn" class="bg-[var(--mimoja-blue)] text-[var(--on-accent)] rounded-[68px] h-[62px] px-[40px] text-[24px] font-bold cursor-pointer">SAVE SHOT DATA</button>
  </div>
</div>

<!-- Bean notes full modal (read-only) -->
<div id="es-notes-overlay" class="notes-overlay">
  <div class="notes-modal">
    <h2 id="es-modal-bean-name">Bean Notes</h2>
    <div id="es-modal-notes-body"></div>
    <button class="notes-modal-close" id="es-modal-close">Close</button>
  </div>
</div>

<!-- Drinker notes editor modal -->
<div id="es-drinker-notes-overlay" class="notes-overlay">
  <div class="notes-modal">
    <h2>Drinker Notes</h2>
    <textarea id="es-drinker-notes-input" placeholder="Add tasting notes…"
      style="width:100%;min-height:220px;font-family:'Inter',sans-serif;font-size:22px;line-height:1.6;color:var(--text-primary);border:2px solid var(--profile-button-outline-color);border-radius:15px;padding:16px 20px;outline:none;resize:vertical;box-sizing:border-box"></textarea>
    <div style="display:flex;gap:16px;margin-top:24px;justify-content:flex-end">
      <button class="notes-modal-close" id="es-drinker-notes-cancel" style="margin-top:0;background:transparent;color:var(--text-primary);border:2px solid var(--profile-button-outline-color)">Cancel</button>
      <button class="notes-modal-close" id="es-drinker-notes-save" style="margin-top:0">Save</button>
    </div>
  </div>
</div>

<!-- Equipment per-shot value editor: same equipment item, different values per shot
     (e.g. a dosing ring dialed differently) -->
<div id="es-equip-values-overlay" class="notes-overlay">
  <div class="notes-modal">
    <h2 id="es-equip-values-title">Equipment</h2>
    <div id="es-equip-values-fields"></div>
    <div style="display:flex;gap:16px;margin-top:24px;justify-content:flex-end">
      <button class="notes-modal-close" id="es-equip-values-cancel" style="margin-top:0;background:transparent;color:var(--text-primary);border:2px solid var(--profile-button-outline-color)">Cancel</button>
      <button class="notes-modal-close" id="es-equip-values-save" style="margin-top:0">Save</button>
    </div>
  </div>
</div>
`;
}

// currentColor so it follows .equip-edit-icon's color (blue normally, white on the row's
// hover highlight) instead of staying a fixed color that goes invisible against the highlight.
const equipPencilSvgJs = JSON.stringify(lucideIcon('pencil', 20, 'currentColor', 2));

const pageScript = `
${nameComboScript}
${enjoymentScaleScript}
${recordedShotScript}
${shotWeightsScript}
const PENCIL_SVG = ${equipPencilSvgJs};
let currentShot = null;
let esGrinders = [];   // only for the grind stepper's highest setting
let currentStarRating = 0;
let allShots = [];
let shotIndex = 0;
// The unfiltered list while a search is on (allShots then holds the matches); null otherwise.
let esBaseShots = null;

// While searching, the popup's count is the only place the position among the matches shows.
function updateSearchCount() {
  const countEl = document.getElementById('dye-search-count');
  if (!countEl) return;
  if (!esBaseShots) { countEl.textContent = ''; return; }
  countEl.textContent = allShots.length
    ? (shotIndex + 1) + ' of ' + allShots.length + (allShots.length === 1 ? ' match' : ' matches')
    : 'No matches';
}

// shot-search.ts's hook. A filter swaps allShots for the matches, newest first (the arrows then
// step through them); null puts the unfiltered list back on the shot being edited. The shot on
// screen keeps its unsaved edits either way.
// ponytail: matches are capped at 100, the bridge's own page limit; page further if it matters.
async function onShotFilter(filter) {
  flushNameCombos();
  const keep = s => (currentShot && s && s.id === currentShot.id ? currentShot : s);
  if (!filter) {
    if (!esBaseShots) return;
    allShots = esBaseShots.map(keep);
    esBaseShots = null;
    const at = currentShot ? allShots.findIndex(s => s.id === currentShot.id) : -1;
    if (at >= 0) shotIndex = at;
    else if (currentShot) { allShots.push(currentShot); shotIndex = allShots.length - 1; }
    updateSearchCount();
    return;
  }
  const res = await getShots(Object.assign({ limit: 100, order: 'desc' }, filter)).catch(() => null);
  const items = (res && res.items) ? res.items : (Array.isArray(res) ? res : []);
  if (!esBaseShots) esBaseShots = allShots;
  allShots = items.map(keep);
  shotIndex = 0;
  if (allShots.length) { renderShot(allShots[0]); loadFullShotAt(0); }
  updateSearchCount();
}

function formatShotDate(ts) {
  const d = new Date(ts);
  const now = new Date();
  const diff = Math.floor((now - d) / 86400000);
  const label = diff === 0 ? 'Today' : diff === 1 ? 'Yesterday' : diff + ' days ago';
  const time = d.toLocaleTimeString('en-GB', { hour:'2-digit', minute:'2-digit', hour12:true });
  const date = d.toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' });
  return { label, full: date + ', ' + time };
}

function calcRatio(doseIn, doseOut) {
  if (!doseIn || !doseOut || doseIn === 0) return '';
  return '(1:' + (doseOut / doseIn).toFixed(1) + ')';
}

function set(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val ?? '—';
}
// Steppers (stepperHtml) are a real <input>, not a <span> -- set its value, not its textContent.
function setVal(id, val) {
  const el = document.getElementById(id);
  if (el) el.value = val ?? '—';
}

// A grind setting is free text on the host (WorkflowContext.grinderSetting is a String?):
// "1.1.0" on a three-dial grinder, "15 clicks" on a stepped one. parseFloat keeps "1.1" and
// drops the rest, so the fields that carry one are wired with allowText and go through here.
function isNumericText(t) {
  const s = (t == null ? '' : String(t)).trim();
  return s !== '' && Number.isFinite(Number(s));
}

function wireAdjuster(minusId, plusId, valueId, step, min, max, formatter, onChange, allowText) {
  [minusId, plusId].forEach(btnId => {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    let t = null;
    btn.addEventListener('click', () => {
      const el = document.getElementById(valueId);
      if (!el) return;
      // Text that is not plainly a number steps as text, never through parseFloat (dye2#49):
      // see grindStepScript. An empty field falls through to the numeric path below.
      const tv = el.value.trim();
      if (allowText && !isNumericText(tv) && tv !== '' && tv !== '—') {
        const next = stepGrindText(tv, typeof allowText === 'function' ? allowText() : null, btnId === minusId ? -1 : 1);
        if (next == null) { el.focus(); return; }   // no number to move: type it instead
        el.value = next;
        syncGrindButtons(valueId);
        clearTimeout(t);
        t = setTimeout(() => onChange(next), 500);
        return;
      }
      const raw = parseFloat(el.value);
      // Empty field shows "—" → start from min (or 0) so + / − begin working.
      const base = isNaN(raw) ? (min != null ? min : 0) : raw;
      const delta = btnId === minusId ? -step : step;
      let val = parseFloat((base + delta).toFixed(3));
      if (min != null) val = Math.max(min, val);
      if (max != null) val = Math.min(max, val);
      el.value = formatter(val);
      clearTimeout(t);
      t = setTimeout(() => onChange(val), 500);
    });
  });
  makeValueEditable(valueId, min, max, formatter, onChange, allowText);
  if (allowText) {
    const el = document.getElementById(valueId);
    if (el) ['input', 'blur'].forEach(ev => el.addEventListener(ev, () => syncGrindButtons(valueId)));
    syncGrindButtons(valueId);
  }
}

// Tap the number to type a value directly (tablet-friendly).
//
// valueId names a real, always-present <input> (stepperHtml), not a <span> that grows an
// <input> child on tap. A WebView reliably pops the keyboard for an element it already knew
// about when it focuses it synchronously inside the tap handler, but is unreliable about doing
// so for a node that handler just created and inserted -- the first tap then only shows the
// focus ring, and the keyboard needs a second, separate tap on the now-real input. One
// persistent input sidesteps that: native tap-to-focus already shows the keyboard with no JS
// in the way, and this just adds the select-on-entry/commit-on-exit rules around it.
function makeValueEditable(valueId, min, max, formatter, onChange, allowText) {
  const input = document.getElementById(valueId);
  if (!input || input.dataset.editable) return;
  input.dataset.editable = '1';
  input.addEventListener('click', (e) => e.stopPropagation());
  let prev = input.value;
  let done = true;
  input.addEventListener('focus', () => {
    prev = input.value;
    done = false;
    const cur = parseFloat(input.value);
    // A free-text field keeps what is shown, so opening the editor on "1.1.0" and tapping
    // away cannot quietly rewrite it to 1.1.
    input.value = allowText && prev !== '—' ? prev.trim() : (isNaN(cur) ? '' : String(cur));
    input.select();
  });
  const commit = (apply) => {
    if (done) return; done = true;
    const raw = input.value.trim();
    // Not plainly a number and the field allows text: store it as typed. parseFloat
    // would read "1.1.0" as 1.1 and "15 clicks" as 15.
    if (apply && allowText && raw !== '' && !isNumericText(raw)) {
      input.value = raw;
      onChange(raw);
      return;
    }
    let v = parseFloat(raw);
    if (apply && !isNaN(v)) {
      if (min != null) v = Math.max(min, v);
      if (max != null) v = Math.min(max, v);
      input.value = formatter(v);
      onChange(v);
    } else {
      input.value = prev;
    }
  };
  input.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') { ev.preventDefault(); commit(true); input.blur(); }
    else if (ev.key === 'Escape') { ev.preventDefault(); commit(false); input.blur(); }
  });
  input.addEventListener('blur', () => commit(true));
}

function wfctx() {
  if (!currentShot) return {};
  currentShot.workflow = currentShot.workflow || {};
  currentShot.workflow.context = currentShot.workflow.context || {};
  return currentShot.workflow.context;
}

// ── Equipment: free text, rows remembered in the plugin KV store ('equipment' key).
// Kept out of localStorage on purpose — the list is shared across
// devices and readable by the skin, so it lives in the same KV table as baskets.
// A shot can carry MULTIPLE equipment rows (RDT, WDT, dosing ring, ...), stored as
// parallel annotations.extras.equipmentIds/equipmentNames arrays.
let equipmentCache = [];

// Reads either the current array shape or a legacy single equipmentId/equipmentName
// (pre-multi-select shots) and always returns the array shape.
function equipmentArrays(extras) {
  const ex = extras || {};
  if (Array.isArray(ex.equipmentIds)) return { ids: ex.equipmentIds.slice(), names: (ex.equipmentNames || []).slice() };
  if (ex.equipmentId != null || ex.equipmentName != null) return { ids: [ex.equipmentId], names: [ex.equipmentName] };
  return { ids: [], names: [] };
}

function renderEquipmentText() {
  const textEl = document.getElementById('es-equipment-text');
  if (!textEl) return;
  const { names } = equipmentArrays(currentShot && currentShot.annotations && currentShot.annotations.extras);
  textEl.textContent = names.filter(Boolean).join(', ') || '—';
}

// Toggle one equipment row on/off the shot's selection.
function toggleEquipment(item) {
  if (!currentShot) return;
  currentShot.annotations = currentShot.annotations || {};
  currentShot.annotations.extras = currentShot.annotations.extras || {};
  const ex = currentShot.annotations.extras;
  const { ids, names } = equipmentArrays(ex);
  const idx = ids.indexOf(item.id);
  if (idx >= 0) { ids.splice(idx, 1); names.splice(idx, 1); }
  else { ids.push(item.id); names.push(item.name); }
  ex.equipmentIds = ids;
  ex.equipmentNames = names;
  delete ex.equipmentId; delete ex.equipmentName;   // fully migrated off the legacy singular fields
  renderEquipmentText();
}

// Per-shot value overrides: the same equipment item can carry different custom-field values
// from shot to shot (e.g. a dosing ring dialed differently), stored keyed by item id in
// annotations.extras.equipmentCustom. Falls back to the item's own saved defaults until edited.
function equipmentCustomFor(extras, item) {
  const overrides = (extras && extras.equipmentCustom) || {};
  const stored = overrides[item.id];
  if (Array.isArray(stored)) return stored.map(f => ({ ...f }));
  return (Array.isArray(item.custom) ? item.custom : []).map(f => ({ ...f }));
}

let editingEquipItem = null;

function openEquipmentValuesEditor(item) {
  if (!currentShot) return;
  editingEquipItem = item;
  const fields = equipmentCustomFor(currentShot.annotations && currentShot.annotations.extras, item);
  document.getElementById('es-equip-values-title').textContent = item.name;
  const container = document.getElementById('es-equip-values-fields');
  container.innerHTML = '';
  fields.forEach(f => {
    const row = document.createElement('div');
    row.className = 'equip-value-row';
    const label = document.createElement('label');
    label.textContent = f.key;
    const input = document.createElement('input');
    input.type = 'text';
    input.value = f.value || '';
    input.dataset.key = f.key;
    row.appendChild(label);
    row.appendChild(input);
    container.appendChild(row);
  });
  document.getElementById('es-equip-values-overlay')?.classList.add('open');
}

function closeEquipmentValuesEditor() {
  document.getElementById('es-equip-values-overlay')?.classList.remove('open');
  editingEquipItem = null;
}

function saveEquipmentValues() {
  if (!currentShot || !editingEquipItem) { closeEquipmentValuesEditor(); return; }
  currentShot.annotations = currentShot.annotations || {};
  currentShot.annotations.extras = currentShot.annotations.extras || {};
  const ex = currentShot.annotations.extras;
  ex.equipmentCustom = ex.equipmentCustom || {};
  const inputs = [...document.querySelectorAll('#es-equip-values-fields input')];
  ex.equipmentCustom[editingEquipItem.id] = inputs.map(inp => ({ key: inp.dataset.key, value: inp.value.trim() }));
  closeEquipmentValuesEditor();
}

function openEquipmentDropdown() {
  const textEl = document.getElementById('es-equipment-text');
  if (!textEl) return;
  const box = textEl.parentElement;
  const existing = box.querySelector('.dye-name-dropdown');
  if (existing) { existing.remove(); return; }  // toggle off
  box.style.position = 'relative';
  const dd = document.createElement('div');
  dd.className = 'dye-name-dropdown';

  const renderRows = () => {
    dd.innerHTML = '';
    const { ids } = equipmentArrays(currentShot && currentShot.annotations && currentShot.annotations.extras);

    // "+ New…" hands off to the full equipment manage page — that's the only place to set
    // custom fields on a new row, not just its name. goToPicker() stashes the in-progress
    // draft first; the equipment page hands the saved row back via sessionStorage and
    // returns here, same round-trip as the grinder/basket/bean pickers.
    const newRow = document.createElement('div');
    newRow.className = 'read-from-item';
    newRow.textContent = '＋ New…';
    newRow.addEventListener('click', (ev) => {
      ev.stopPropagation();
      goToPicker('/api/v1/plugins/dye2.reaplugin/equipment');
    });
    dd.appendChild(newRow);

    equipmentCache.slice()
      .sort((a, b) => String(a.name).localeCompare(String(b.name)))
      .forEach(e => {
        const row = document.createElement('div');
        row.className = 'read-from-item';
        row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px';
        const label = document.createElement('span');
        label.textContent = (ids.includes(e.id) ? '✓ ' : '') + e.name;
        row.appendChild(label);
        // Only a selected item's values apply to this shot, and only when it has fields to edit.
        if (ids.includes(e.id) && Array.isArray(e.custom) && e.custom.length) {
          const editBtn = document.createElement('span');
          editBtn.innerHTML = PENCIL_SVG;
          editBtn.className = 'equip-edit-icon';
          editBtn.addEventListener('click', (ev) => { ev.stopPropagation(); dd.remove(); openEquipmentValuesEditor(e); });
          row.appendChild(editBtn);
        }
        row.addEventListener('click', (ev) => { ev.stopPropagation(); toggleEquipment(e); renderRows(); });
        dd.appendChild(row);
      });
  };
  renderRows();
  box.appendChild(dd);
  setTimeout(() => document.addEventListener('click', function close(ev) {
    if (!dd.contains(ev.target)) { dd.remove(); document.removeEventListener('click', close); }
  }), 0);
}

// Expand button → dropdown of remembered names (＋ New… falls back to inline typing).
// Full-page nav to a picker loses this page's unsaved edits, so stash the working shot
// (+ index + a return flag) first; initEditShot rehydrates it and applies the picker's pick.
function goToPicker(url) {
  try { sessionStorage.setItem('dye_editShotDraft', JSON.stringify(currentShot)); } catch (e) {}
  // By id as well as index: during a search the index counts matches, not the list we reload.
  if (currentShot && currentShot.id) sessionStorage.setItem('dye_editShotId', currentShot.id);
  sessionStorage.setItem('dye_editShotIdx', String(shotIndex));
  sessionStorage.setItem('dye_editShotReturn', '1');
  window.location.href = url;
}

// Fold any grinder / bean selection made in a picker into the shot being edited.
function applyPendingSelections(shot) {
  shot.workflow = shot.workflow || {};
  shot.workflow.context = shot.workflow.context || {};
  const ctx = shot.workflow.context;
  const gId = sessionStorage.getItem('dye_selectedGrinderId');
  if (gId) { ctx.grinderId = gId; ctx.grinderModel = sessionStorage.getItem('dye_selectedGrinderModel') || ctx.grinderModel; }
  // Basket has no schema field — lives in annotations.extras, same as RPM.
  const bskId = sessionStorage.getItem('dye_selectedBasketId');
  if (bskId) {
    shot.annotations = shot.annotations || {};
    shot.annotations.extras = shot.annotations.extras || {};
    shot.annotations.extras.basketId = bskId;
    shot.annotations.extras.basketName = sessionStorage.getItem('dye_selectedBasketName') || shot.annotations.extras.basketName;
  }
  const bName = sessionStorage.getItem('dye_selectedBeanName');
  if (bName) {
    ctx.coffeeName = bName;
    ctx.coffeeRoaster = sessionStorage.getItem('dye_selectedBeanRoaster') || '';
    const bb = sessionStorage.getItem('dye_selectedBatchId');
    if (bb) ctx.beanBatchId = bb;
    const rd = sessionStorage.getItem('dye_selectedRoastDate');
    if (rd) ctx.roastDate = rd;
  }
  // Equipment created via the "+ New…" round-trip to the manage page — add it to whatever
  // was already selected rather than replacing it, same as toggling an existing row on.
  const eqId = sessionStorage.getItem('dye_selectedEquipmentId');
  if (eqId) {
    shot.annotations = shot.annotations || {};
    shot.annotations.extras = shot.annotations.extras || {};
    const ex = shot.annotations.extras;
    const { ids, names } = equipmentArrays(ex);
    if (!ids.includes(eqId)) { ids.push(eqId); names.push(sessionStorage.getItem('dye_selectedEquipmentName') || ''); }
    ex.equipmentIds = ids;
    ex.equipmentNames = names;
    delete ex.equipmentId; delete ex.equipmentName;
  }
}

// Opening a picker pushes pages onto the stack (picker, then this page again on its
// return), so history.back() lands on the picker the user just left rather than the
// dashboard that opened this page. Route explicitly and clear the round-trip keys, or a
// later picker visit would still think it owes this page a selection.
const DASHBOARD_ROUTE = 'dashboard';
function leaveEditShot() {
  const ret = new URLSearchParams(location.search).get('return');
  const liveId = currentShot && currentShot.id;
  clearReturnKeys();
  let target = ret || DASHBOARD_ROUTE;
  // Hand back the shot actually on screen: the arrows may have moved off the one the
  // overlay was opened for, and the skin repaints that row when the frame comes back.
  if (ret && liveId) {
    try {
      const u = new URL(ret, location.href);
      u.searchParams.set('dyeShot', liveId);
      target = u.toString();
    } catch (e) { /* keep the plain return URL */ }
  }
  window.location.href = target;
}

function clearReturnKeys() {
  ['dye_editShotReturn','dye_editShotDraft','dye_editShotIdx',
   'dye_selectedGrinderId','dye_selectedGrinderModel',
   'dye_selectedBasketId','dye_selectedBasketName',
   'dye_selectedBeanId','dye_selectedBeanName','dye_selectedBeanRoaster','dye_selectedBatchId',
   'dye_selectedEquipmentId','dye_selectedEquipmentName']
    .forEach(k => sessionStorage.removeItem(k));
}


// Roast date of the batch this shot points at. Async fetch, cached, re-renders once.
let roastDateCache = {};
function batchRoastDate(batchId, shot) {
  if (!batchId) return '';
  if (roastDateCache[batchId] !== undefined) return roastDateCache[batchId] || '';
  roastDateCache[batchId] = null;
  getBeanBatch(batchId)
    .then(function (b) { roastDateCache[batchId] = (b && b.roastDate) || ''; renderShot(shot); })
    .catch(function () { roastDateCache[batchId] = ''; });
  return '';
}

function renderShot(shot) {
  if (!shot) return;
  currentShot = shot;
  const { label, full } = formatShotDate(shot.timestamp || shot.createdAt || Date.now());
  set('es-shot-label', label);
  const wf = shot.workflow || {};
  const ctx = wf.context || {};
  const gd = wf.grinderData || {};
  const profile = wf.profile || {};
  set('es-shot-subtitle', full + (profile.title ? '  •  ' + profile.title : ''));

  // Dose in / drink out: the same derivation as the dashboard's Last Shot stat, so the two
  // screens cannot disagree. A saved annotation wins; otherwise drink out comes from the last
  // scale sample, which only the full shot record carries (see loadFullShotAt).
  const { doseIn, doseOut } = shotWeights(shot);
  setVal('es-dose-value',  doseIn  != null ? doseIn  + 'g' : '—');
  setVal('es-drink-value', doseOut != null ? doseOut + 'g' : '—');
  set('es-drink-sub', calcRatio(doseIn, doseOut));

  const ann = shot.annotations || {};

  setVal('es-tds-value', ann.drinkTds != null ? ann.drinkTds + '%' : '—');
  setVal('es-ey-value',  ann.drinkEy  != null ? ann.drinkEy  + '%' : '—');

  const grinderName = ctx.grinderModel || gd.model || gd.name || '';
  const grinderEl = document.getElementById('es-grinder-text');
  if (grinderEl) grinderEl.textContent = grinderName || '—';

  setVal('es-setting-value', ctx.grinderSetting != null ? ctx.grinderSetting : (gd.setting != null ? gd.setting : '—'));
  syncGrindButtons('es-setting-value');
  // RPM and basket have no schema field: an edit made here (annotations.extras) wins over
  // what the dashboard set before the shot (the shot's workflow.context.extras).
  const basketRpm = shotBasketRpm(shot);
  setVal('es-rpm-value', basketRpm.rpm != null ? basketRpm.rpm : '—');
  const feedRateEl = document.getElementById('es-feedrate-input');
  if (feedRateEl) feedRateEl.value = shotFeedRate(shot) || '';
  const basketEl = document.getElementById('es-basket-text');
  if (basketEl) basketEl.textContent = basketRpm.basketName || '—';

  // Equipment, same annotations.extras home as basket/RPM. Multi-select: a shot can carry
  // several rows (RDT, WDT, dosing ring, ...), joined for display.
  renderEquipmentText();

  setNameCombo('es-barista', ctx.baristaName || ctx.barista || '');
  setNameCombo('es-drinker', ctx.drinkerName || ctx.drinker || '');

  // The drinker note, or the pre-shot note when none was saved (recorded-shot.ts).
  const notes = shotNote(shot);
  set('es-notes-preview', notes ? notes.slice(0, 60) + (notes.length > 60 ? '…' : '') : '—');

  // Beans
  const beanName = ctx.coffeeName || '';
  const roaster  = ctx.coffeeRoaster || '';
  set('es-bean-name', beanName || '—');
  set('es-bean-roaster', roaster);
  // WorkflowContext carries no roastDate (the bridge drops it), so fall back to the
  // roast date of the linked batch — that is where an imported bean keeps it.
  const roastDate = ctx.roastDate || batchRoastDate(ctx.beanBatchId, shot);
  if (roastDate) {
    const rd = new Date(roastDate);
    // Off-roast as of the shot's own date, not today's (dye2#44) -- a past shot's number
    // shouldn't keep climbing every time someone reopens it. roastDate is always a
    // date-only input round-tripped through toISOString(), a UTC-midnight instant, so its
    // calendar day is read in UTC (see fav-date.ts) rather than shifted by the viewer's zone.
    const shotDate = new Date(shot.timestamp || shot.createdAt || Date.now());
    const diff = Math.round((Date.UTC(shotDate.getFullYear(), shotDate.getMonth(), shotDate.getDate()) -
      Date.UTC(rd.getUTCFullYear(), rd.getUTCMonth(), rd.getUTCDate())) / 86400000);
    const ds = rd.toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric', timeZone: 'UTC' });
    set('es-bean-age', ds + ' (' + diff + ' days off-roast)');
  } else {
    set('es-bean-age', '');
  }
  const beanNotes = ctx.coffeeNotes || '';
  set('es-bean-notes', beanNotes);
  const readMoreBtn = document.getElementById('es-read-more');
  if (readMoreBtn) readMoreBtn.style.display = beanNotes.length > 200 ? 'block' : 'none';

  // Stars
  const rating = enjoymentToStars(ann.enjoyment);
  currentStarRating = rating;
  updateStars(rating);
}

// The list endpoint strips measurements, and the drink-out fallback (the last scale sample)
// lives there, so walking the arrows must load the row it lands on. The summary paints first
// and the full record replaces it when it arrives; a quick second tap discards the late answer.
let shotLoadToken = 0;
async function loadFullShotAt(index) {
  const shot = allShots[index];
  if (!shot || shot.measurements) return;
  const token = ++shotLoadToken;
  try {
    const full = await getShot(shot.id);
    if (token !== shotLoadToken || allShots[index]?.id !== shot.id) return;
    allShots[index] = { ...shot, ...full };
    if (shotIndex === index) renderShot(allShots[index]);
  } catch (e) { console.warn('Could not fetch full shot:', e); }
}

function updateStars(rating) {
  document.querySelectorAll('#es-stars .dye-star').forEach(s => {
    const idx = parseInt(s.getAttribute('data-index'));
    s.setAttribute('fill',   idx <= rating ? 'var(--mimoja-blue)' : 'none');
    s.setAttribute('stroke', idx <= rating ? 'var(--mimoja-blue)' : 'var(--profile-button-outline-color)');
  });
}

// Extract the dial-in numbers from a saved shot (annotations first, legacy dd/gd as fallback).
function shotDialing(shot) {
  const ann = (shot && shot.annotations) || {};
  const wf  = (shot && shot.workflow) || {};
  const ctx = wf.context || {}, gd = wf.grinderData || {};
  const weights = shotWeights(shot || {});
  const equip = equipmentArrays(ann.extras);
  const basketRpm = shotBasketRpm(shot);
  return {
    dose:  weights.doseIn,
    yield: weights.doseOut,
    grind: ctx.grinderSetting   != null ? ctx.grinderSetting   : gd.setting,
    rpm:   basketRpm.rpm,
    feedRate: shotFeedRate(shot),
    basketId:   basketRpm.basketId,
    basketName: basketRpm.basketName,
    equipmentIds:   equip.ids,
    equipmentNames: equip.names,
    equipmentCustom: (ann.extras && ann.extras.equipmentCustom) || null,
    barista: ctx.baristaName || ctx.barista,
    drinker: ctx.drinkerName || ctx.drinker,
  };
}

// Extract the dial-in numbers from the live workflow (uses target* field names).
async function workflowDialing() {
  const wf = await getWorkflow().catch(() => null);
  const ctx = (wf && wf.context) || {};
  const equip = equipmentArrays(ctx.extras);
  return {
    dose:  ctx.targetDoseWeight,
    yield: ctx.targetYield,
    grind: ctx.grinderSetting,
    rpm:   ctx.extras && ctx.extras.rpm,
    feedRate: ctx.extras && ctx.extras.feedRate,
    basketId:   ctx.extras && ctx.extras.basketId,
    basketName: ctx.extras && ctx.extras.basketName,
    equipmentIds:   equip.ids,
    equipmentNames: equip.names,
    barista: ctx.baristaName || ctx.barista,
    drinker: ctx.drinkerName || ctx.drinker,
  };
}

// Copy a dialing patch into the current shot's editable fields, then re-render.
function applyDialing(d) {
  if (!currentShot || !d) return;
  currentShot.annotations = currentShot.annotations || {};
  currentShot.workflow = currentShot.workflow || {};
  currentShot.workflow.context = currentShot.workflow.context || {};
  const ann = currentShot.annotations, ctx = currentShot.workflow.context;
  if (d.dose  != null) ann.actualDoseWeight = d.dose;
  if (d.yield != null) ann.actualYield = d.yield;
  if (d.grind != null) ctx.grinderSetting = String(d.grind);
  if (d.rpm   != null) { ann.extras = ann.extras || {}; ann.extras.rpm = d.rpm; }
  if (d.feedRate != null) { ann.extras = ann.extras || {}; ann.extras.feedRate = d.feedRate; }
  if (d.basketId != null) { ann.extras = ann.extras || {}; ann.extras.basketId = d.basketId; ann.extras.basketName = d.basketName; }
  if (d.equipmentNames && d.equipmentNames.length) {
    ann.extras = ann.extras || {};
    ann.extras.equipmentIds = d.equipmentIds.slice();
    ann.extras.equipmentNames = d.equipmentNames.slice();
    if (d.equipmentCustom) ann.extras.equipmentCustom = JSON.parse(JSON.stringify(d.equipmentCustom));
    delete ann.extras.equipmentId; delete ann.extras.equipmentName;
  }
  if (d.barista) ctx.baristaName = d.barista;
  if (d.drinker) ctx.drinkerName = d.drinker;
  renderShot(currentShot);
}

function setupControls() {
  // Shot nav
  // flushNameCombos first: the blur commit is deferred 150ms, so a name still being typed when
  // the arrow is tapped would otherwise land on the shot paged TO, not the one it was typed on.
  document.getElementById('es-prev-btn')?.addEventListener('click', () => {
    flushNameCombos();
    if (shotIndex < allShots.length - 1) { shotIndex++; renderShot(allShots[shotIndex]); loadFullShotAt(shotIndex); updateSearchCount(); }
  });
  document.getElementById('es-next-btn')?.addEventListener('click', () => {
    flushNameCombos();
    if (shotIndex > 0) { shotIndex--; renderShot(allShots[shotIndex]); loadFullShotAt(shotIndex); updateSearchCount(); }
  });

  // Steppers
  function ann() { currentShot.annotations = currentShot.annotations || {}; return currentShot.annotations; }
  wireAdjuster('es-dose-minus','es-dose-plus','es-dose-value', 0.5, 0, null, v => v + 'g', v => {
    if (currentShot) { ann().actualDoseWeight = v; set('es-drink-sub', calcRatio(v, parseFloat(document.getElementById('es-drink-value')?.value))); }
  });
  wireAdjuster('es-drink-minus','es-drink-plus','es-drink-value', 1, 0, null, v => v + 'g', v => {
    if (currentShot) { ann().actualYield = v; }
  });
  wireAdjuster('es-tds-minus','es-tds-plus','es-tds-value', 0.01, 0, null, v => v.toFixed(2) + '%', v => {
    if (currentShot) { ann().drinkTds = v; }
  });
  wireAdjuster('es-ey-minus','es-ey-plus','es-ey-value', 0.01, 0, null, v => v.toFixed(2) + '%', v => {
    if (currentShot) { ann().drinkEy = v; }
  });
  getGrinders().then(gs => { esGrinders = gs || []; }).catch(() => {});
  wireAdjuster('es-setting-minus','es-setting-plus','es-setting-value', 0.1, 0, null,
    v => (typeof v === 'number' ? v.toFixed(1) : String(v)), v => {
    if (currentShot) { currentShot.workflow = currentShot.workflow || {}; currentShot.workflow.context = currentShot.workflow.context || {}; currentShot.workflow.context.grinderSetting = String(v); }
  }, () => {   // grind is free text: see isNumericText. The shot's grinder says where it carries.
    const gid = ((currentShot && currentShot.workflow && currentShot.workflow.context) || {}).grinderId;
    return grinderHighest(esGrinders.find(g => g && g.id === gid));
  });
  wireAdjuster('es-rpm-minus','es-rpm-plus','es-rpm-value', 1, 1, null, v => String(v), v => {
    // RPM has no schema field — store in annotations.extras (see README: annotations.extras for DYE2 per-shot extras).
    if (currentShot) { ann().extras = ann().extras || {}; ann().extras.rpm = v; }
  });
  document.getElementById('es-feedrate-input')?.addEventListener('input', (e) => {
    // Same home as RPM — no schema field, free text (FF/MF/SF or a feeder RPM).
    if (currentShot) { ann().extras = ann().extras || {}; ann().extras.feedRate = e.target.value; }
  });

  // Stars
  document.querySelectorAll('#es-stars .dye-star').forEach(star => {
    star.addEventListener('click', () => {
      const idx = parseInt(star.getAttribute('data-index'));
      currentStarRating = idx;
      updateStars(idx);
      if (currentShot) { ann().enjoyment = starsToEnjoyment(idx); }
    });
  });

  // Beans card → picker (round-trips via draft; selection applied on return)
  document.getElementById('es-beans-card')?.addEventListener('click', () => goToPicker('/api/v1/plugins/dye2.reaplugin/bean-picker'));

  // Bean notes modal
  document.getElementById('es-read-more')?.addEventListener('click', e => {
    e.stopPropagation();
    const notes = document.getElementById('es-bean-notes')?.textContent || '';
    const name = document.getElementById('es-bean-name')?.textContent || 'Bean Notes';
    document.getElementById('es-modal-bean-name').textContent = name;
    document.getElementById('es-modal-notes-body').textContent = notes;
    document.getElementById('es-notes-overlay').classList.add('open');
  });
  document.getElementById('es-modal-close')?.addEventListener('click', () => {
    document.getElementById('es-notes-overlay').classList.remove('open');
  });

  // Grinder → picker (round-trips via draft; selection applied on return)
  const goGrinder = () => goToPicker('/api/v1/plugins/dye2.reaplugin/grinder-picker');
  document.getElementById('es-grinder-expand')?.addEventListener('click', goGrinder);
  document.getElementById('es-grinder-text')?.addEventListener('click', goGrinder);

  // Basket → picker (round-trips via draft; selection applied on return)
  const goBasket = () => goToPicker('/api/v1/plugins/dye2.reaplugin/basket-picker');
  document.getElementById('es-basket-expand')?.addEventListener('click', goBasket);
  document.getElementById('es-basket-text')?.addEventListener('click', goBasket);

  // Equipment → expand (or tapping the text) opens a multi-select dropdown of saved kit;
  // "＋ New…" in that dropdown types and adds a new row (saved to KV).
  document.getElementById('es-equipment-expand')?.addEventListener('click', (e) => {
    e.stopPropagation();
    openEquipmentDropdown();
  });
  document.getElementById('es-equipment-text')?.addEventListener('click', (e) => {
    e.stopPropagation();
    openEquipmentDropdown();
  });
  document.getElementById('es-equip-values-cancel')?.addEventListener('click', closeEquipmentValuesEditor);
  document.getElementById('es-equip-values-save')?.addEventListener('click', saveEquipmentValues);

  // Barista / Drinker: tap for the list of names used before, pencil to type a new one.
  setupNameCombo('es-barista', {
    seed: () => cachedNames('baristaName'),
    load: () => distinctNames('baristaName'),
    onCommit: v => { wfctx().baristaName = v; rememberCachedName('baristaName', v); },
  });
  setupNameCombo('es-drinker', {
    seed: () => cachedNames('drinkerName'),
    load: () => distinctNames('drinkerName'),
    onCommit: v => { wfctx().drinkerName = v; rememberCachedName('drinkerName', v); },
  });

  // Drinker notes → editable modal (writes annotations.espressoNotes)
  const openDrinkerNotes = () => {
    const ta = document.getElementById('es-drinker-notes-input');
    if (ta) ta.value = shotNote(currentShot);
    document.getElementById('es-drinker-notes-overlay')?.classList.add('open');
    ta?.focus();
  };
  document.getElementById('es-notes-edit')?.addEventListener('click', openDrinkerNotes);
  document.getElementById('es-notes-preview')?.addEventListener('click', openDrinkerNotes);
  document.getElementById('es-drinker-notes-cancel')?.addEventListener('click', () => {
    document.getElementById('es-drinker-notes-overlay')?.classList.remove('open');
  });
  document.getElementById('es-drinker-notes-save')?.addEventListener('click', () => {
    const ta = document.getElementById('es-drinker-notes-input');
    const v = noteToSave(ta && ta.value);
    if (currentShot) ann().espressoNotes = v;
    set('es-notes-preview', v ? v.slice(0, 60) + (v.length > 60 ? '…' : '') : '—');
    document.getElementById('es-drinker-notes-overlay')?.classList.remove('open');
  });

  // Turn the shot being looked at into a recipe. A favourite and a recent have no save target
  // of their own, so promoting the shot is the only way to keep a dial-in from one -- and
  // landing in recipe-edit means the slot is chosen on its tab strip (or left in the library),
  // rather than this page having to guess one.
  document.getElementById('es-save-recipe-btn')?.addEventListener('click', () => {
    if (!currentShot) return;
    // The shot's workflow, with dose in / drink out replaced by what this shot actually did —
    // the values this page shows and edits (annotations, else the last scale sample), not the
    // workflow's targets, which are the profile's numbers. A 0 g drink means no scale: keep the
    // target rather than seed a 0 g recipe.
    const wf = JSON.parse(JSON.stringify(currentShot.workflow || {}));
    const { doseIn, doseOut } = shotWeights(currentShot);
    wf.context = wf.context || {};
    if (doseIn > 0) wf.context.targetDoseWeight = doseIn;
    if (doseOut > 0) wf.context.targetYield = doseOut;
    try {
      sessionStorage.setItem('dye_recipeFromShotWf', JSON.stringify(wf));
    } catch (e) { console.warn('Could not hand the shot to recipe-edit:', e); return; }
    // goToPicker stashes this page's unsaved shot + its index and sets dye_editShotReturn, so
    // leaving recipe-edit comes back here with the edits intact.
    sessionStorage.setItem('dye_recipeEditBack', 'edit-shot');
    goToPicker('recipe-edit?new=1');
  });

  // Read From dropdown
  const rfBtn = document.getElementById('es-read-from-btn');
  const rfDrop = document.getElementById('es-read-from-dropdown');
  rfBtn?.addEventListener('click', e => { e.stopPropagation(); rfDrop?.classList.toggle('open'); });
  document.addEventListener('click', () => rfDrop?.classList.remove('open'));

  document.getElementById('es-read-from-workflow')?.addEventListener('click', async () => {
    applyDialing(await workflowDialing());
    rfDrop?.classList.remove('open');
  });
  document.getElementById('es-read-from-prev')?.addEventListener('click', () => {
    // The shot before this one in history, not the previous search match: read off the
    // unfiltered list (higher index = older shot).
    const base = esBaseShots || allShots;
    const at = currentShot ? base.findIndex(s => s.id === currentShot.id) : -1;
    const prev = at >= 0 ? base[at + 1] : null;
    if (prev) applyDialing(shotDialing(prev));
    rfDrop?.classList.remove('open');
  });

  // Footer buttons
  document.getElementById('es-cancel-btn')?.addEventListener('click', () => leaveEditShot());

  document.getElementById('es-save-btn')?.addEventListener('click', async () => {
    if (!currentShot) return;
    flushNameCombos();   // a name still being typed is part of this save
    try {
      // PUT supports partial updates — send only the edited fields, not the heavy measurements array.
      await updateShot(currentShot.id, { annotations: currentShot.annotations || {}, workflow: currentShot.workflow });
      leaveEditShot();
    } catch (e) { console.error('Failed to save shot:', e); }
  });

  document.getElementById('es-delete-btn')?.addEventListener('click', async () => {
    if (!currentShot) return;
    if (!await dyeConfirm('This cannot be undone.', { title: 'Delete this shot?', confirmText: 'DELETE', danger: true })) return;
    try {
      await deleteShot(currentShot.id);
      leaveEditShot();
    } catch (e) { console.error('Failed to delete shot:', e); }
  });

  document.getElementById('es-clear-btn')?.addEventListener('click', () => {
    if (!currentShot) return;
    currentShot.workflow = {};
    currentShot.annotations = {};
    renderShot(currentShot);
  });
}

async function initEditShot() {
  setupControls();
  setupShotSearch('es-search-btn');
  setupShotFilterFields();
  getEquipment().then(list => { equipmentCache = list; }).catch(e => console.warn('Could not load equipment:', e));
  // ?shotId= comes from Streamline's shot-history panel, which is normally on another
  // origin and so cannot set our sessionStorage. The URL wins over the stored id (the DYE2
  // dashboard's own Edit Shot button), except on a picker round trip: that draft is already
  // on the shot it stashed. Consumed once and dropped from the address bar, like
  // recipe-edit's ?id=, so a reload or a picker return falls back to the stored id.
  const qs = new URLSearchParams(location.search);
  const askedShotId = qs.get('shotId');
  const returning = sessionStorage.getItem('dye_editShotReturn') === '1';
  if (askedShotId && !returning) sessionStorage.setItem('dye_editShotId', askedShotId);
  if (qs.has('shotId')) {
    qs.delete('shotId');
    const rest = qs.toString();
    try { history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash); } catch (e) { /* not fatal */ }
  }
  try {
    const result = await getShots({ limit: 50, order: 'desc' }).catch(() => ({ items: [] }));
    allShots = (result && result.items) ? result.items : (Array.isArray(result) ? result : []);
    const storedId = sessionStorage.getItem('dye_editShotId');
    let fetchedDirect = false;
    let requestedShotMissing = false;
    if (storedId) {
      const idx = allShots.findIndex(s => s.id === storedId);
      if (idx >= 0) {
        shotIndex = idx;
      } else {
        // Older than the 50 newest (dye2#45): the id won't be in this page, so fetch it
        // directly rather than silently falling back to allShots[0], the newest shot.
        // Appended, not unshifted: this list is newest-first, and not being in the newest
        // page makes this shot older than all of them. The order is load-bearing -- the
        // arrows walk it, and "Read From > Previous shot" reads allShots[shotIndex + 1] as
        // the older shot, which at index 0 would have handed over the NEWEST shot's dial-in.
        // On a picker round trip too: dye_editShotIdx indexes THIS array, so skipping the
        // fetch there would leave the stored index pointing past its end.
        try {
          const full = await getShot(storedId);
          allShots.push(full);
          shotIndex = allShots.length - 1;
          fetchedDirect = true;
        } catch (e) { console.warn('Could not fetch requested shot:', e); requestedShotMissing = true; }
      }
    }
    if (returning) {
      // Bounds-checked: the window can be smaller than when the index was stashed (a shot
      // deleted meanwhile, or the deep-linked shot's fetch having failed), and an index past
      // the end would throw on the draft check below rather than just miss.
      const savedIdx = parseInt(sessionStorage.getItem('dye_editShotIdx') || '');
      if (!isNaN(savedIdx) && savedIdx >= 0 && savedIdx < allShots.length &&
          (!storedId || allShots[savedIdx].id === storedId)) shotIndex = savedIdx;
    }
    if (allShots.length === 0) {
      set('es-shot-label', 'No shots');
      clearReturnKeys();
      return;
    }
    if (returning) {
      // Came back from a picker: restore the in-progress draft (keeps unsaved edits) and
      // fold in whatever was selected, instead of re-fetching a clean copy from the bridge.
      try {
        const draft = JSON.parse(sessionStorage.getItem('dye_editShotDraft') || 'null');
        if (draft && draft.id === allShots[shotIndex].id) allShots[shotIndex] = draft;
      } catch (e) { console.warn('Could not restore shot draft:', e); }
      applyPendingSelections(allShots[shotIndex]);
      clearReturnKeys();
    } else {
      clearReturnKeys(); // drop any stale draft from an abandoned round-trip
      if (!fetchedDirect) {
        try {
          const full = await getShot(allShots[shotIndex].id);
          allShots[shotIndex] = { ...allShots[shotIndex], ...full };
        } catch (e) { console.warn('Could not fetch full shot:', e); }
      }
    }
    renderShot(allShots[shotIndex]);
    if (requestedShotMissing) {
      const sub = document.getElementById('es-shot-subtitle');
      if (sub) sub.textContent = (sub.textContent || '') + '  •  requested shot not found, showing newest';
    }
  } catch (e) {
    console.error('initEditShot failed:', e);
  }
}

initEditShot().catch(e => console.error('initEditShot failed:', e));

// history.back() from a picker can restore this page frozen from bfcache; reload so init
// re-runs and rehydrates the draft + applies the selection.
window.addEventListener('pageshow', function(e) { if (e.persisted) window.location.reload(); });
`;

export function renderEditShotPage(request: HttpRequest): HttpResponse {
  return {
    requestId: request.requestId,
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
    body: devPageShell("Edit Shot", buildContent(), styles + dyeConfirmCss + shotSearchCss, [devApiScript, dyeConfirmScript, shotSearchScript, grindStepScript, pageScript]),
  };
}
