import { devPageShell } from "../utils/dev-shell";
import { devApiScript } from "../utils/dev-api";
import { lucideIcon } from "../utils/lucide";
import {
  toggleCss, toggleRowScript,
  segmentControlHtml, segmentControlScript,
  stepperCss, favNumCss,
} from "../utils/shared-components";
import { datePickerCss, datePickerScript } from "../utils/date-picker";
import { equipmentFieldCss, equipmentValuesModalHtml, equipmentFieldScript } from "../utils/equipment-field";

const styles = `
  ${datePickerCss()}
  ${stepperCss()}
  ${toggleCss()}
  ${equipmentFieldCss}
  .afe-header-sub { font-size: 22px; font-weight: 400; color: var(--text-primary); margin-top: 4px; }
  .afe-section-title { font-size: 28px; font-weight: 700; color: var(--text-primary); margin-bottom: 18px; }
  .afe-label { font-size: 24px; font-weight: 600; color: var(--mimoja-blue); margin-bottom: 8px; }
  .afe-input {
    width: 100%; border: 1px solid var(--profile-button-outline-color);
    border-radius: 12px; padding: 0 20px; height: 72px;
    font-family: 'Inter', sans-serif; font-size: 24px; font-weight: 400;
    color: var(--text-primary); background: var(--box-color);
    outline: none;
  }
  .afe-input:focus { border-color: var(--mimoja-blue); }
  ${favNumCss()}
  .afe-divider { height: 2px; background: var(--profile-button-outline-color); margin: 8px 0; }

  /* Every row shows a read-only value; the pencil reveals its editor. */
  .afe-editor { flex: 1; min-width: 0; display: flex; }
  .afe-editor > * { flex: 1; min-width: 0; }

  /* Searchable lookup field (Profile / Beans / Grinder / Barista / Drinker) */
  .afe-combo { position: relative; }
  .afe-combo-input {
    width: 100%; border: 1px solid var(--profile-button-outline-color);
    border-radius: 12px; padding: 0 18px; height: 60px;
    font-family: 'Inter', sans-serif; font-size: 22px; font-weight: 400;
    color: var(--text-primary); background: var(--box-color); outline: none;
  }
  .afe-combo-input:focus { border-color: var(--mimoja-blue); }
  .afe-combo-drop {
    display: none; position: absolute; top: calc(100% + 4px); left: 0; right: 0;
    z-index: 40; max-height: 300px; overflow-y: auto;
    background: var(--box-color); border: 1px solid var(--profile-button-outline-color);
    border-radius: 12px; box-shadow: 0 8px 24px rgba(0,0,0,0.12);
  }
  .afe-combo-drop.open { display: block; }
  .afe-combo-opt {
    padding: 14px 18px; font-size: 22px; color: var(--text-primary); cursor: pointer;
    border-bottom: 1px solid var(--profile-button-outline-color);
  }
  .afe-combo-opt:last-child { border-bottom: none; }
  .afe-combo-opt:hover { background: var(--bgmain-color); }
  .afe-combo-empty { padding: 14px 18px; font-size: 20px; color: var(--text-primary-disabled); }

  /* Roast date — native date picker, styled to match the combo inputs */
  .afe-date-input {
    border: 1px solid var(--profile-button-outline-color);
    border-radius: 12px; padding: 0 18px; height: 60px;
    font-family: 'Inter', sans-serif; font-size: 22px; font-weight: 400;
    color: var(--text-primary); background: var(--box-color); outline: none;
  }
  .afe-date-input:focus { border-color: var(--mimoja-blue); }
  .afe-date-input::-webkit-calendar-picker-indicator { display: none; }

  /* Note — collapsed single line; grows while editing. */
  .afe-note-row.dye-toggle-row { align-items: flex-start; flex-wrap: wrap; }
  .afe-note-head { display: flex; align-items: center; gap: 20px; width: 100%; height: 60px; }
  .afe-note-pencil { margin-left: auto; }
  .afe-note-value {
    width: 100%; min-height: 40px; display: flex; align-items: center;
    font-size: 22px; color: var(--text-primary);
  }
  .afe-note-value.off { color: var(--text-primary-disabled); }
  .afe-note-field {
    width: 100%; box-sizing: border-box; display: none; resize: none; overflow: hidden;
    min-height: 132px; border: 1px solid var(--profile-button-outline-color);
    border-radius: 12px; padding: 14px 18px; line-height: 1.5;
    font-family: 'Inter', sans-serif; font-size: 22px; font-weight: 400;
    color: var(--text-primary); background: var(--box-color); outline: none;
    white-space: pre-wrap; transition: height 0.18s ease, border-color 0.15s, box-shadow 0.15s;
  }
  .afe-note-field::placeholder { color: var(--text-primary-disabled); }
  .afe-note-field:focus { border-color: var(--mimoja-blue); box-shadow: 0 0 0 4px rgba(56,90,146,0.15); }

  /* Toggled-off row: value greyed + pencil dimmed (handled inline) */
  .dye-toggle-value.off { color: var(--text-primary-disabled); }
`;

// id → kind. Drives which editor the pencil reveals and how the value displays.
const FIELD_KINDS: Record<string, string> = {
  'afe-profile': 'lookup', 'afe-beans': 'lookup', 'afe-grinder': 'lookup', 'afe-basket': 'lookup',
  'afe-barista': 'lookup', 'afe-drinker': 'lookup', 'afe-equipment': 'multilookup',
  'afe-roast-date': 'date', 'afe-grind-setting': 'text',
  'afe-dose': 'number', 'afe-drink': 'number', 'afe-note': 'note',
};

function toggleMarkup(id: string, on: boolean): string {
  const checkSvg = lucideIcon('check', 16, '#fff', 2.5);
  const xSvg     = lucideIcon('x', 16, '#9CA3AF', 2.5);
  return `<div id="${id}-track" class="dye-toggle-track${on ? ' on' : ''}" data-toggle="${id}">
    <div class="dye-toggle-thumb">
      <span class="dye-toggle-icon-on">${checkSvg}</span>
      <span class="dye-toggle-icon-off">${xSvg}</span>
    </div>
  </div>`;
}

// Standard row: toggle · label · read-only value · (hidden) editor · pencil.
function rowHtml(id: string, label: string, on: boolean, editorInner: string): string {
  const pencilSvg = lucideIcon('pencil', 26, 'var(--mimoja-blue)', 2);
  return `<div class="dye-toggle-row">
    ${toggleMarkup(id, on)}
    <span class="dye-toggle-label">${label}</span>
    <span id="${id}-value" class="dye-toggle-value">—</span>
    <div id="${id}-editor" class="afe-editor" style="display:none">${editorInner}</div>
    <button class="dye-toggle-edit" data-editrow="${id}">${pencilSvg}</button>
  </div>`;
}

// readonly by default so tapping to pick an existing option doesn't pop the keyboard —
// see beginEdit()/renderDrop(). LOOKUP_ALLOW_NEW fields take it out of readonly to type.
function lookupEditor(id: string, label: string): string {
  return `<div class="afe-combo">
    <input id="${id}-input" class="afe-combo-input" type="text" placeholder="${label}" autocomplete="off" data-field="${id}" readonly />
    <div id="${id}-drop" class="afe-combo-drop"></div>
  </div>`;
}

function rowFor(id: string, label: string, on: boolean): string {
  const kind = FIELD_KINDS[id];
  if (kind === 'lookup') return rowHtml(id, label, on, lookupEditor(id, label));
  if (kind === 'date')   return rowHtml(id, label, on, `<input id="${id}-input" class="afe-date-input" type="date" required readonly data-dye-datepicker />`);
  if (kind === 'text')   return rowHtml(id, label, on, `<input id="${id}-input" class="afe-combo-input" type="text" inputmode="decimal" autocomplete="off" placeholder="e.g. 2.5 or 15 clicks" />`);
  if (kind === 'number') return rowHtml(id, label, on, `<input id="${id}-input" class="afe-combo-input" type="text" inputmode="decimal" data-unit="g" autocomplete="off" />`);
  // multi-select equipment: no separate editor panel — the pencil opens the shared
  // dropdown directly (see beginEdit's multilookup case), same as edit-shot's field.
  if (kind === 'multilookup') return rowHtml(id, label, on, '');
  // note
  const pencilSvg = lucideIcon('pencil', 26, 'var(--mimoja-blue)', 2);
  return `<div class="dye-toggle-row afe-note-row">
    <div class="afe-note-head">
      ${toggleMarkup(id, on)}
      <span class="dye-toggle-label">${label}</span>
      <button class="dye-toggle-edit afe-note-pencil" data-editrow="${id}">${pencilSvg}</button>
    </div>
    <span id="${id}-value" class="afe-note-value">—</span>
    <textarea id="${id}-input" class="afe-note-field" rows="1"
      autocapitalize="sentences" autocorrect="on" spellcheck="true"
      placeholder="e.g. chocolate & stone fruit, syrupy finish…"></textarea>
  </div>`;
}

function buildContent(): string {
  const copyFields: Array<[string, string]> = [
    ['afe-profile',      'Profile'],
    ['afe-beans',        'Beans'],
    ['afe-roast-date',   'Roast Date'],
    ['afe-grinder',      'Grinder'],
    ['afe-basket',       'Basket'],
    ['afe-equipment',    'Equipment'],
    ['afe-grind-setting','Grind Setting'],
    ['afe-dose',         'Dose'],
    ['afe-drink',        'Drink'],
    ['afe-barista',      'Barista'],
    ['afe-drinker',      'Drinker'],
    ['afe-note',         'Note'],
  ];
  const defaultOn = new Set(['afe-profile', 'afe-beans', 'afe-grinder', 'afe-basket', 'afe-equipment', 'afe-grind-setting', 'afe-dose', 'afe-drink']);

  return `
<div class="bg-[var(--bgmain-color)] overflow-hidden flex flex-col font-['Inter',sans-serif]">

  <!-- Header bar -->
  <div class="flex items-center justify-between px-[38px] h-[110px] shrink-0 bg-[var(--box-color)] border-b border-[var(--profile-button-outline-color)]">
    <div>
      <div class="text-[30px] font-bold text-[var(--text-primary)]">Edit Auto Favourite</div>
      <div id="afe-subtitle" class="afe-header-sub">—</div>
    </div>
    <div class="flex items-center gap-[16px]">
      <button id="afe-cancel-btn" class="flex justify-center items-center w-[240px] h-[82px] rounded-[68px] font-bold text-[24px] text-[var(--text-primary)]">CANCEL</button>
      <button id="afe-save-btn" class="bg-[var(--mimoja-blue)] text-[var(--on-accent)] flex items-center justify-center w-[310px] h-[82px] rounded-[68px] font-bold text-[24px]">SAVE TO RECIPE</button>
    </div>
  </div>

  <!-- Two-column body -->
  <div class="flex flex-1 overflow-hidden">

    <!-- LEFT: metadata fields -->
    <div class="flex flex-col w-[720px] shrink-0 bg-[var(--card-bg)] border-r border-[var(--profile-button-outline-color)] overflow-y-auto px-[48px] py-[36px] gap-[28px]">

      <div>
        <div class="afe-label">Favourite Title</div>
        <input id="afe-title-input" class="afe-input" type="text" placeholder="Enter a title…" />
      </div>

      <div>
        <div class="afe-label">Beverage</div>
        <input id="afe-beverage-input" class="afe-input" type="text" placeholder="e.g. Cappucino" />
      </div>

      <div>
        <div class="afe-label">Always display on Dashboard</div>
        ${segmentControlHtml('afe-always-display', ['Yes', 'No'], 0)}
      </div>

      <div>
        <div class="afe-label">Assign Fav Number</div>
        <div class="flex gap-[18px] mt-[4px]">
          ${[1, 2, 3, 4]
            .map(n => `<button class="afe-fav-num" data-num="${n}">${n}</button>`)
            .join('')}
        </div>
      </div>
    </div>

    <!-- RIGHT: Data to Copy toggles -->
    <div class="flex flex-col flex-1 overflow-y-auto px-[48px] py-[36px]">
      <div class="afe-section-title">Data to Copy</div>
      <div id="afe-toggles">
        ${copyFields.map(([id, label]) => rowFor(id, label, defaultOn.has(id))).join('')}
      </div>
    </div>
  </div>
</div>

${equipmentValuesModalHtml()}
`;
}

const pageScript = `
${toggleRowScript}
${segmentControlScript}
${equipmentFieldScript}

let currentFav = null;
// The pin saves the moment it is tapped; SAVE TO RECIPE only makes the recipe. Taps queue so the
// last one wins. A saved favourite gets just its pin changed (unsaved form edits stay unsaved).
// A recent or new favourite has no row yet, so pinning creates one from the form, and the
// editor then works on that row. No on a recent saves it unpinned, which takes the recent off the
// strip (dropPinnedRecents); No on a new favourite has nothing to write.
let pinWrites = Promise.resolve();
let openedRecent = false;
function queuePinSave() {
  pinWrites = pinWrites.then(savePin).catch(e => console.error('Failed to save favourite pin:', e));
}
async function savePin() {
  const favSlot = getAlwaysDisplay() ? getAssignedSlot() : null;
  const pin = { favSlot, alwaysOnDashboard: favSlot != null };
  if (currentFav && currentFav.id) {
    currentFav = await updateAutoFavourite(currentFav.id, { ...currentFav, ...pin });
  } else if (favSlot != null || openedRecent) {
    currentFav = await createAutoFavourite({ ...collectFavData(), ...pin });
  } else return;
  // assignSlots places the recents around the saved pins, so the strip needs a recompute.
  await fetch('/api/v1/plugins/dye2.reaplugin/recent-favs', { method: 'POST' }).catch(() => {});
}
const el = id => document.getElementById(id);

const FIELD_KINDS = {
  'afe-profile':'lookup','afe-beans':'lookup','afe-grinder':'lookup','afe-basket':'lookup','afe-barista':'lookup','afe-drinker':'lookup','afe-equipment':'multilookup',
  'afe-roast-date':'date','afe-grind-setting':'text','afe-dose':'number','afe-drink':'number','afe-note':'note'
};
const ALL_COPY_FIELDS = Object.keys(FIELD_KINDS);

// ── Equipment (multi-select) ─────────────────────────────────────────────────
let equipmentSelIds = [];
let equipmentSelNames = [];
let equipmentCustomOverrides = {};   // per-favourite value overrides, keyed by equipment id

const afeEquipmentField = {
  textElId: 'afe-equipment-value',
  expandElId: 'afe-equipment-value',   // no separate expand icon on this row kind — the value itself is the trigger
  getSelected: () => ({ ids: equipmentSelIds, names: equipmentSelNames }),
  toggle: (item) => {
    const idx = equipmentSelIds.indexOf(item.id);
    if (idx >= 0) { equipmentSelIds.splice(idx, 1); equipmentSelNames.splice(idx, 1); }
    else { equipmentSelIds.push(item.id); equipmentSelNames.push(item.name); }
  },
  getCustomOverrides: () => equipmentCustomOverrides,
  setCustomOverride: (id, arr) => { equipmentCustomOverrides[id] = arr; },
  goToNewEquipment: () => {
    sessionStorage.setItem('dye_autoFavDraft', JSON.stringify(collectFavData()));
    sessionStorage.setItem('dye_editShotReturn', '1');   // tells the equipment page to auto-open "add" and hand the new row back
    window.location.href = '/api/v1/plugins/dye2.reaplugin/equipment';
  },
};

// ── Lookup sources (real data) ──────────────────────────────────────────────
function normList(result, labelFn) {
  const items = Array.isArray(result) ? result : (result.items || []);
  return items.map(it => ({ id: it.id || labelFn(it), label: labelFn(it) })).filter(o => o.label && o.label !== '—');
}
const LOOKUP_SOURCES = {
  'afe-profile': { load: async () => normList(await getProfiles(), p => (p.profile && p.profile.title) || p.title || p.name || p.id) },
  'afe-beans':   { load: async () => normList(await getBeans(), b => [b.roaster, b.name].filter(Boolean).join(' ') || b.name || b.id) },
  'afe-grinder': { load: async () => normList(await getGrinders(), g => g.model || g.name || g.id) },
  'afe-basket':  { load: async () => normList(await getBaskets(), b => b.name || b.id) },
  // distinctNames returns null when it could not reach the shots: fall back to the names this
  // device already cached rather than showing an empty list.
  'afe-barista': { load: async () => ((await distinctNames('baristaName')) || cachedNames('baristaName')).map(n => ({ id: n, label: n })) },
  'afe-drinker': { load: async () => ((await distinctNames('drinkerName')) || cachedNames('drinkerName')).map(n => ({ id: n, label: n })) },
};
// Profile/Beans/Grinder/Basket only ever point at a real existing row (pick-only — a new
// one is created on its own page, not here). Barista/Drinker are free-form names, so they
// keep a "+ New…" escape hatch that takes the field out of readonly to type one.
const LOOKUP_ALLOW_NEW = { 'afe-barista': true, 'afe-drinker': true };
const lookupCache = {};
const lookupState = {};   // field -> {id, label}

async function loadOptions(field) {
  if (!lookupCache[field]) {
    try { lookupCache[field] = await LOOKUP_SOURCES[field].load(); }
    catch (e) { console.warn('Lookup load failed for', field, e); lookupCache[field] = []; }
  }
  return lookupCache[field];
}
function filterOptions(opts, q) {
  const s = (q || '').trim().toLowerCase();
  return s ? opts.filter(o => o.label.toLowerCase().includes(s)) : opts;
}
function startTypingNew(field) {
  const input = el(field + '-input');
  const drop = el(field + '-drop');
  if (drop) drop.classList.remove('open');
  input.readOnly = false;
  input.value = '';
  lookupState[field] = { id: null, label: '' };
  input.focus();
  // Belt-and-braces alongside the 'blur' listener: a tap on a plain non-focusable area
  // doesn't reliably blur a focused input on every WebView, so also watch for a click
  // anywhere outside the field itself.
  const pencil = document.querySelector('[data-editrow="' + field + '"]');
  setTimeout(() => document.addEventListener('click', function outside(ev) {
    if (ev.target !== input && ev.target !== pencil && !(drop && drop.contains(ev.target))) {
      document.removeEventListener('click', outside);
      if (editing === field) endEdit(field);
    }
  }), 0);
}
function renderDrop(field, opts) {
  const drop = el(field + '-drop');
  if (!drop) return;
  drop.innerHTML = '';
  if (LOOKUP_ALLOW_NEW[field]) {
    const newRow = document.createElement('div');
    newRow.className = 'afe-combo-opt';
    newRow.textContent = '＋ New…';
    newRow.addEventListener('mousedown', (ev) => { ev.preventDefault(); startTypingNew(field); });
    drop.appendChild(newRow);
  }
  if (!opts.length) {
    drop.insertAdjacentHTML('beforeend', '<div class="afe-combo-empty">No matches</div>');
  } else {
    opts.slice(0, 50).forEach((o, i) => {
      const row = document.createElement('div');
      row.className = 'afe-combo-opt';
      row.textContent = o.label;
      row.addEventListener('mousedown', (ev) => { ev.preventDefault(); chooseLookup(field, o); });
      drop.appendChild(row);
    });
  }
  drop.classList.add('open');
}
// Not readonly only while actively typing a "+ New…" value (see startTypingNew) — that's
// the only time input.value holds anything, so this doubles as the live filter query.
async function openMatches(field) {
  const input = el(field + '-input');
  renderDrop(field, filterOptions(await loadOptions(field), input ? input.value : ''));
}
function chooseLookup(field, opt) {
  lookupState[field] = opt;
  const drop = el(field + '-drop');
  if (drop) drop.classList.remove('open');
  if (field === 'afe-beans' && opt.id) fillRoastDateFromBean(opt.id);
  if (field === 'afe-beans' || field === 'afe-grinder') fillGrindFromShots();
  endEdit(field);
}

// ── Autofills ───────────────────────────────────────────────────────────────
let grindManual = false;
async function fillGrindFromShots() {
  const grindInput = el('afe-grind-setting-input');
  if (!grindInput || grindManual) return;
  const bean = lookupState['afe-beans'], grinder = lookupState['afe-grinder'];
  if (!bean || !bean.id || !grinder || !grinder.id) return;
  try {
    const res = await getShots({ grinderId: grinder.id, beanId: bean.id, limit: 1, order: 'desc' });
    const shots = Array.isArray(res) ? res : (res.items || []);
    const ctx = shots[0] && shots[0].workflow && shots[0].workflow.context;
    const gs = ctx ? ctx.grinderSetting : null;
    if (gs != null && gs !== '') { grindInput.value = String(gs); refreshValue('afe-grind-setting'); }
  } catch (e) { console.warn('Grind autofill failed:', e); }
}
let roastDateManual = false;
async function fillRoastDateFromBean(beanId) {
  const dateInput = el('afe-roast-date-input');
  if (!dateInput || roastDateManual) return;
  try {
    const batches = await getBeanBatches(beanId);
    const dates = (Array.isArray(batches) ? batches : (batches.items || [])).map(b => b.roastDate).filter(Boolean).sort();
    const latest = dates[dates.length - 1];
    dateInput.value = latest ? new Date(latest).toISOString().slice(0, 10) : '';
    refreshValue('afe-roast-date');
  } catch (e) { console.warn('Roast date autofill failed:', e); }
}

// ── Value display ───────────────────────────────────────────────────────────
const editVals = { 'afe-dose': null, 'afe-drink': null };   // parsed numeric values
function fmtDate(v) { return v ? new Date(v + 'T00:00:00').toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' }) : '—'; }
function fieldDisplay(id) {
  const kind = FIELD_KINDS[id], input = el(id + '-input');
  if (kind === 'lookup') { const s = lookupState[id]; return s && s.label ? s.label : '—'; }
  if (kind === 'date')   return input && input.value ? fmtDate(input.value) : '—';
  if (kind === 'text')   return input && input.value.trim() ? input.value.trim() : '—';
  if (kind === 'number') { const n = editVals[id]; return n != null ? n + 'g' : '—'; }
  if (kind === 'note')   { const t = input ? input.value.trim() : ''; return t ? (t.length > 60 ? t.slice(0, 60) + '…' : t) : '—'; }
  if (kind === 'multilookup') return equipmentFieldText(afeEquipmentField);
  return '—';
}
function refreshValue(id) { const v = el(id + '-value'); if (v) v.textContent = fieldDisplay(id); }
function refreshAllValues() { ALL_COPY_FIELDS.forEach(refreshValue); }

// ── Edit reveal ─────────────────────────────────────────────────────────────
let editing = null;
function beginEdit(id) {
  if (!isToggleOn(id)) return;             // off rows aren't editable
  // Equipment has no single "-input" to focus — its pencil opens the shared multi-select
  // dropdown directly, positioned off the row's value span (its parent).
  if (FIELD_KINDS[id] === 'multilookup') {
    if (editing && editing !== id) endEdit(editing);
    openEquipmentDropdown(afeEquipmentField);
    return;
  }
  if (editing && editing !== id) endEdit(editing);
  editing = id;
  const kind = FIELD_KINDS[id], input = el(id + '-input');
  const value = el(id + '-value'), editor = el(id + '-editor');
  if (value) value.style.display = 'none';
  if (editor) editor.style.display = 'flex';
  if (kind === 'number' && input) input.value = editVals[id] != null ? String(editVals[id]) : '';
  if (kind === 'note' && input) { input.style.display = 'block'; sizeNote(input); }
  if (!input) return;
  input.focus();
  if (kind === 'lookup') openMatches(id);
  // Open the themed picker (never showPicker(), which is the OS dialog). Deferred so this
  // click finishes bubbling first — the document handler would otherwise treat it as an
  // outside click and close the popup immediately.
  else if (kind === 'date') setTimeout(() => input.click(), 0);
  else if (kind === 'note') setTimeout(() => input.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
  else input.select();
}
function endEdit(id) {
  const kind = FIELD_KINDS[id], input = el(id + '-input');
  if (kind === 'number' && input) { const v = input.value.trim(); const n = Number(v); editVals[id] = (v === '' || isNaN(n)) ? null : n; }
  // No-op unless "+ New..." took it out of readonly. Clearing value too, so the next
  // openMatches() (which filters by input.value) shows the full list again, not just
  // whatever was last typed/picked.
  if (kind === 'lookup' && input) { input.readOnly = true; input.value = ''; }
  const drop = el(id + '-drop'); if (drop) drop.classList.remove('open');
  refreshValue(id);
  if (kind === 'note' && input) input.style.display = 'none';
  const editor = el(id + '-editor'); if (editor && kind !== 'note') editor.style.display = 'none';
  const value = el(id + '-value'); if (value) value.style.display = '';
  if (editing === id) editing = null;
}

// Note auto-grow while editing.
function sizeNote(elm) { elm.style.height = 'auto'; elm.style.height = Math.max(132, elm.scrollHeight) + 'px'; }

// ── Toggle state → row appearance ───────────────────────────────────────────
function applyRowState(id, on) {
  const value = el(id + '-value');
  if (value) value.classList.toggle('off', !on);
  const pencil = document.querySelector('[data-editrow="' + id + '"]');
  if (pencil) { pencil.disabled = !on; pencil.style.opacity = on ? '' : '0.4'; pencil.style.pointerEvents = on ? '' : 'none'; }
  if (!on && editing === id) endEdit(id);
}
function syncAllRowStates() { ALL_COPY_FIELDS.forEach(id => applyRowState(id, isToggleOn(id))); }

function getToggleMask() {
  return {
    profile: isToggleOn('afe-profile'), beans: isToggleOn('afe-beans'), roastDate: isToggleOn('afe-roast-date'),
    grinder: isToggleOn('afe-grinder'), basket: isToggleOn('afe-basket'), equipment: isToggleOn('afe-equipment'),
    grindSetting: isToggleOn('afe-grind-setting'),
    dose: isToggleOn('afe-dose'), drink: isToggleOn('afe-drink'),
    barista: isToggleOn('afe-barista'), drinker: isToggleOn('afe-drinker'), note: isToggleOn('afe-note'),
  };
}
function getAlwaysDisplay() {
  const btn = document.querySelector('#afe-always-display .dye-seg-btn.active');
  return btn ? btn.textContent === 'Yes' : true;
}
function getAssignedSlot() {
  const active = document.querySelector('.afe-fav-num.active');
  return active ? parseInt(active.dataset.num) : null;
}
function highlightSlot(n) {
  document.querySelectorAll('.afe-fav-num').forEach(b => b.classList.toggle('active', parseInt(b.dataset.num) === n));
}
function setAlwaysDisplay(on) {
  document.querySelectorAll('#afe-always-display .dye-seg-btn').forEach((b, i) => {
    const active = on ? i === 0 : i === 1;
    b.classList.toggle('active', active);
    b.style.background = active ? 'var(--mimoja-blue)' : 'transparent';
    b.style.color = active ? '#fff' : 'var(--text-primary)';
  });
}
// The F strip has four cells (FAV_SLOT_MAX, declared once in dev-api's script -- every page
// script shares one global scope, so re-declaring it here is a SyntaxError that kills the whole
// page). A SAVED favourite holds its slot for good; a recent is re-placed around the saved ones
// on every recompute (recent-favs assignSlots), so it never blocks a pin. All four held -> 1,
// the leftmost, and SAVE's takeSlot displaces whoever held it.
async function nextFreeFavSlot() {
  const favs = await getAutoFavourites().catch(() => []);
  const held = new Set((Array.isArray(favs) ? favs : []).filter(f => f && !f.auto).map(f => f.favSlot));
  for (let n = 1; n <= FAV_SLOT_MAX; n++) if (!held.has(n)) return n;
  return 1;
}
function set(id, val) { const e = el(id); if (e) e.textContent = val == null ? '—' : val; }
// input.value is only ever the "+ New..." typing buffer now (see startTypingNew /
// renderDrop) — the read-only value span shows lookupState[field].label instead, so
// there's no reason to mirror label into the input; doing so would make the next
// openMatches() filter the picker down to just what's currently selected.
function initLookup(field, label, id) {
  lookupState[field] = label ? { id: id || null, label } : null;
}

// Older snapshots stored only the id (no grinderModel/profileTitle), so initLookup falls
// back to showing the raw uuid. Swap in the real name from the field's lookup source.
async function resolveLookupLabel(field, id) {
  if (!id) return;
  const st = lookupState[field];
  if (!st || st.label !== String(id)) return;   // already showing a real name
  const opt = (await loadOptions(field)).find(o => String(o.id) === String(id));
  if (!opt) return;
  lookupState[field] = opt;
  refreshValue(field);
}

function renderFav(fav) {
  if (!fav) return;
  currentFav = fav;
  if (el('afe-title-input')) el('afe-title-input').value = fav.title || '';
  if (el('afe-beverage-input')) el('afe-beverage-input').value = fav.beverage || '';

  const ts = fav.capturedAt || fav.createdAt;
  const snp = fav.snapshot || {};
  const subtitle = (ts ? new Date(ts).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' }) + ', ' + new Date(ts).toLocaleTimeString('en-GB', { hour:'2-digit', minute:'2-digit' }) : '') + (snp.coffeeName ? '  |  ' + snp.coffeeName : '');
  set('afe-subtitle', subtitle || '—');

  initLookup('afe-profile', snp.profileTitle || snp.profileId || '', snp.profileId);
  initLookup('afe-beans',   snp.coffeeName || '', snp.beanBatchId);
  initLookup('afe-grinder', snp.grinderModel || snp.grinderId || '', snp.grinderId);
  initLookup('afe-basket',  snp.basketName || snp.basketId || '', snp.basketId);
  initLookup('afe-barista', snp.barista || '');
  initLookup('afe-drinker', snp.drinker || '');
  resolveLookupLabel('afe-grinder', snp.grinderId);
  resolveLookupLabel('afe-basket', snp.basketId);
  resolveLookupLabel('afe-profile', snp.profileId);

  const dateInput = el('afe-roast-date-input');
  if (dateInput) { dateInput.value = snp.roastDate ? new Date(snp.roastDate).toISOString().slice(0, 10) : ''; roastDateManual = !!snp.roastDate; }
  const grindInput = el('afe-grind-setting-input');
  if (grindInput) { grindInput.value = snp.grindSetting != null ? String(snp.grindSetting) : ''; grindManual = snp.grindSetting != null; }

  editVals['afe-dose']  = snp.dose  != null ? snp.dose  : null;
  editVals['afe-drink'] = snp.drink != null ? snp.drink : null;

  const noteInput = el('afe-note-input');
  if (noteInput) noteInput.value = snp.note || '';

  equipmentSelIds = Array.isArray(snp.equipmentIds) ? snp.equipmentIds.slice() : [];
  equipmentSelNames = Array.isArray(snp.equipmentNames) ? snp.equipmentNames.slice() : [];
  equipmentCustomOverrides = (snp.equipmentCustom && typeof snp.equipmentCustom === 'object') ? { ...snp.equipmentCustom } : {};

  if (fav.copyMask) {
    const keyMap = { 'afe-profile':'profile','afe-beans':'beans','afe-roast-date':'roastDate','afe-grinder':'grinder','afe-basket':'basket',
      'afe-equipment':'equipment',
      'afe-grind-setting':'grindSetting','afe-dose':'dose','afe-drink':'drink','afe-barista':'barista','afe-drinker':'drinker','afe-note':'note' };
    Object.keys(keyMap).forEach(id => { const t = el(id + '-track'); if (t) t.classList.toggle('on', fav.copyMask[keyMap[id]] !== false); });
  }
  syncAllRowStates();
  refreshAllValues();

  const alwaysOn = fav.alwaysOnDashboard !== false;
  // Show the cell this favourite would take, so "Yes" is never a number-less promise. A record
  // that names its own slot keeps it; otherwise the same pick SAVE would make.
  if (fav.favSlot) highlightSlot(fav.favSlot);
  else if (alwaysOn) nextFreeFavSlot().then(n => { if (getAlwaysDisplay() && getAssignedSlot() == null) highlightSlot(n); });

  setAlwaysDisplay(alwaysOn);
}

// Builds the favourite-shaped save payload — also used to stash a draft before the
// equipment "+ New…" round trip, since a draft is just a save payload not yet sent.
function collectFavData() {
  if (editing) endEdit(editing);   // flush any in-progress edit
  const snapshot = { ...((currentFav && currentFav.snapshot) || {}) };
  // Picking a different profile via the lookup means picking a library profile (whose id
  // will always resolve fine later) or retyping a plain label — either way any previously
  // captured ad-hoc profileSnapshot is now stale and must be cleared, or it would wrongly
  // shadow the newly chosen profile (mirrors recipe-edit.ts's chip-pick handler).
  const p = lookupState['afe-profile']; if (p) { snapshot.profileTitle = p.label; snapshot.profileId = p.id; snapshot.profileSnapshot = null; }
  const b = lookupState['afe-beans'];   if (b) { snapshot.coffeeName = b.label; if (b.id) snapshot.beanBatchId = b.id; }
  const g = lookupState['afe-grinder']; if (g) { snapshot.grinderModel = g.label; snapshot.grinderId = g.id; }
  const bk = lookupState['afe-basket']; if (bk) { snapshot.basketName = bk.label; snapshot.basketId = bk.id; }
  const ba = lookupState['afe-barista']; if (ba) snapshot.barista = ba.label;
  const dr = lookupState['afe-drinker']; if (dr) snapshot.drinker = dr.label;
  const noteInput = el('afe-note-input'); if (noteInput) snapshot.note = noteInput.value.trim() || null;
  const dateInput = el('afe-roast-date-input'); if (dateInput) snapshot.roastDate = dateInput.value ? new Date(dateInput.value).toISOString() : null;
  const grindInput = el('afe-grind-setting-input');
  if (grindInput) { const v = grindInput.value.trim(); const n = Number(v); snapshot.grindSetting = v === '' ? null : (isNaN(n) ? v : n); }
  snapshot.dose = editVals['afe-dose'];
  snapshot.drink = editVals['afe-drink'];
  snapshot.equipmentIds = equipmentSelIds.slice();
  snapshot.equipmentNames = equipmentSelNames.slice();
  snapshot.equipmentCustom = { ...equipmentCustomOverrides };

  return {
    ...(currentFav || {}),
    title: el('afe-title-input') ? el('afe-title-input').value : '',
    beverage: el('afe-beverage-input') ? el('afe-beverage-input').value : '',
    alwaysOnDashboard: getAlwaysDisplay(),
    favSlot: getAssignedSlot(),
    copyMask: getToggleMask(),
    snapshot,
  };
}

function setupControls() {
  setupToggleRows(applyRowState);
  setupSegmentControls();
  wireEquipmentValuesModal();
  loadEquipmentCache();

  // Pencil reveals the row's editor.
  document.querySelectorAll('[data-editrow]').forEach(btn => btn.addEventListener('click', () => beginEdit(btn.dataset.editrow)));

  // Lookup comboboxes: filter as you type, blur commits (delay lets an option's mousedown land first).
  Object.keys(LOOKUP_SOURCES).forEach(field => {
    const input = el(field + '-input');
    if (!input) return;
    input.addEventListener('input', () => { lookupState[field] = { id: null, label: input.value }; openMatches(field); });
    input.addEventListener('blur', () => setTimeout(() => { if (editing === field) endEdit(field); }, 150));
  });

  // Manual edits opt out of autofill.
  el('afe-roast-date-input')?.addEventListener('input', () => { roastDateManual = true; });
  el('afe-grind-setting-input')?.addEventListener('input', () => { grindManual = true; });

  // Commit-on-blur / Enter for the simple inputs; Enter also commits for date.
  ['afe-roast-date', 'afe-grind-setting', 'afe-dose', 'afe-drink'].forEach(id => {
    const input = el(id + '-input');
    if (!input) return;
    input.addEventListener('blur', () => { if (editing === id) endEdit(id); });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); input.blur(); } });
    if (FIELD_KINDS[id] === 'date') input.addEventListener('change', () => { if (editing === id) endEdit(id); });
  });

  const noteInput = el('afe-note-input');
  if (noteInput) {
    noteInput.addEventListener('input', () => sizeNote(noteInput));
    noteInput.addEventListener('blur', () => { if (editing === 'afe-note') endEdit('afe-note'); });
  }

  // "Always display on Dashboard" and "Assign Fav Number" are two views of ONE decision: pin
  // this favourite to an F-strip cell, and which cell. Whichever the barista touches last wins,
  // and the other follows, so the page never shows Yes with no number or a number with No.
  //   Yes  -> pick a slot now (lowest 1..4 no SAVED favourite holds; all taken -> 1, the
  //           leftmost, whose holder loses it on SAVE) and light it up.
  //   No   -> no pin, no number.
  //   tap n-> pin to n, which turns Yes on.
  //   tap the lit number again -> unpin, which turns No on.
  document.querySelectorAll('.afe-fav-num').forEach(btn => btn.addEventListener('click', () => {
    const was = btn.classList.contains('active');
    highlightSlot(was ? null : parseInt(btn.dataset.num));
    setAlwaysDisplay(!was);
    queuePinSave();
  }));
  document.querySelectorAll('#afe-always-display .dye-seg-btn').forEach(btn => btn.addEventListener('click', async () => {
    // After setupSegmentControls' own handler, which paints the segment; this one follows it.
    highlightSlot(btn.dataset.idx === '0' ? (getAssignedSlot() || await nextFreeFavSlot()) : null);
    queuePinSave();
  }));

  // The pin is already saved; wait for an in-flight write so leaving can't cut it off.
  el('afe-cancel-btn')?.addEventListener('click', async () => { await pinWrites; window.history.back(); });

  // SAVE TO RECIPE: the edited favourite becomes a NEW library recipe (recipes[]), never a
  // row in autoFavourites[]. updateRecipe on an unseen id defaults stripSlot to null, so the
  // recipe lands in the library only and the barista places it later (Select Recipe / the R
  // strip's blank cell). The pin is not part of this: it saved when it was tapped (queuePinSave).
  el('afe-save-btn')?.addEventListener('click', async () => {
    const data = collectFavData();
    const s = data.snapshot || {};
    try {
      // Match the bean by name so recipe-edit's bean chip has something to highlight, the same
      // best-effort lookup favouriteToRecipePatch does on the way in.
      const beans = s.coffeeName ? await getBeans().catch(() => []) : [];
      const bean = (Array.isArray(beans) ? beans : (beans.items || [])).find(b => b && b.name === s.coffeeName);
      await updateRecipe(newId('recipe'), {
        name: data.title.trim() || s.coffeeName || 'Recipe', beverage: data.beverage || '',
        beanId: bean ? bean.id : null,
        beanName: s.coffeeName, beanRoaster: s.coffeeRoaster, beanBatchId: s.beanBatchId,
        profileId: s.profileId, profileTitle: s.profileTitle, profileSnapshot: s.profileSnapshot,
        barista: s.barista, drinker: s.drinker,
        dashboardVariables: {
          dose: s.dose, drink: s.drink, grind: s.grindSetting, rpm: s.rpm, feedRate: s.feedRate,
          grinderId: s.grinderId, grinderModel: s.grinderModel, basketId: s.basketId, basketName: s.basketName,
          equipmentIds: s.equipmentIds, equipmentNames: s.equipmentNames, equipmentCustom: s.equipmentCustom,
        },
      });
      await pinWrites;
      window.history.back();
    } catch (e) { console.error('Failed to save recipe:', e); }
  });
}

function snapshotFromWorkflow(wf) {
  const ctx = (wf && wf.context) || {};
  const profile = (wf && wf.profile) || {};
  const extras = ctx.extras || {};
  return {
    profileId: profile.id || null, profileTitle: profile.title || null,
    profileSnapshot: usableProfileSnapshot(profile) ? profile : null,
    beanBatchId: ctx.beanBatchId || null, coffeeName: ctx.coffeeName || null, coffeeRoaster: ctx.coffeeRoaster || null,
    roastDate: ctx.roastDate || null, grinderId: ctx.grinderId || null, grinderModel: ctx.grinderModel || null,
    basketId: extras.basketId || null, basketName: extras.basketName || null,
    grindSetting: ctx.grinderSetting != null ? ctx.grinderSetting : null, rpm: extras.rpm != null ? extras.rpm : null,
    // No dedicated UI field, same as rpm: captured passively here, preserved by collectFavData's
    // snapshot spread on every later save.
    feedRate: extras.feedRate != null ? extras.feedRate : null,
    dose: ctx.targetDoseWeight != null ? ctx.targetDoseWeight : null, drink: ctx.targetYield != null ? ctx.targetYield : null,
    barista: ctx.baristaName || null, drinker: ctx.drinkerName || null, note: extras.note || null,
  };
}

async function initAutoFavEdit() {
  setupControls();

  // Streamline names the favourite in the URL (?id=): it is on another origin, so it cannot set
  // our sessionStorage. Dropped from the address bar once read, so the equipment round trip
  // comes back to its draft. A fresh ?id= beats a draft left by an abandoned edit.
  const qs = new URLSearchParams(location.search);
  const askedId = qs.get('id');
  if (askedId) {
    sessionStorage.removeItem('dye_autoFavDraft');
    qs.delete('id');
    const rest = qs.toString();
    try { history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '')); } catch (e) { /* not fatal */ }
  }

  // Returning from the equipment manage page's "+ New…" round trip: the draft is the
  // whole in-progress form (collectFavData()'s own shape), so just fold in the new
  // selection and render it — same as loading any other favourite.
  const draftRaw = sessionStorage.getItem('dye_autoFavDraft');
  sessionStorage.removeItem('dye_autoFavDraft');
  if (draftRaw) {
    try {
      const draft = JSON.parse(draftRaw);
      const eqId = sessionStorage.getItem('dye_selectedEquipmentId');
      if (eqId) {
        draft.snapshot = draft.snapshot || {};
        const ids = Array.isArray(draft.snapshot.equipmentIds) ? draft.snapshot.equipmentIds.slice() : [];
        const names = Array.isArray(draft.snapshot.equipmentNames) ? draft.snapshot.equipmentNames.slice() : [];
        if (!ids.includes(eqId)) { ids.push(eqId); names.push(sessionStorage.getItem('dye_selectedEquipmentName') || ''); }
        draft.snapshot.equipmentIds = ids;
        draft.snapshot.equipmentNames = names;
      }
      ['dye_selectedEquipmentId','dye_selectedEquipmentName','dye_editShotReturn'].forEach(k => sessionStorage.removeItem(k));
      renderFav(draft);
      return;
    } catch (e) { console.warn('Could not restore auto-fav draft:', e); }
  }

  // Consume the edit id immediately (like dashboard/recipe-edit do): if left set it
  // would hijack the next "new favourite" open — silently editing (and re-saving) the
  // old one instead of creating, or, if it was since deleted, breaking renderFav.
  const favId = askedId || sessionStorage.getItem('dye_editAutoFavId');
  sessionStorage.removeItem('dye_editAutoFavId');

  let fav = null;
  if (favId) {
    try { fav = await getAutoFavourite(favId); }
    catch (e) { console.warn('Could not load auto-favourite:', e); }
  }
  // A recent (auto: true) is computed and rewritten wholesale by the plugin runtime,
  // not something this page owns — editing and re-saving it under its own id would
  // just get clobbered (or would itself get treated as a recent) on the next refresh.
  // Keep only what a fresh favourite should start from — its title, snapshot and copyMask —
  // and drop id/auto/recentRank/sourceShotId/workflow so pinning it creates a real one.
  if (fav && fav.auto) {
    openedRecent = true;
    // The pin shows where the recent sits now (a cell, or No if it is off the strip), since a
    // tap saves it as it reads.
    fav = { title: fav.title, snapshot: fav.snapshot || {}, copyMask: fav.copyMask, alwaysOnDashboard: fav.favSlot != null, favSlot: fav.favSlot ?? null };
  }
  // New favourite, or the requested one is gone: seed a fresh one from the workflow so
  // renderFav always runs (populating defaults + disabling off-row pencils).
  if (!fav) {
    // Not on the strip until a pin is tapped, so it opens on No.
    try { const wf = await getWorkflow(); fav = { snapshot: snapshotFromWorkflow(wf), alwaysOnDashboard: false }; }
    catch (e) { console.warn('Could not load workflow for new auto-favourite:', e); fav = { snapshot: {}, alwaysOnDashboard: false }; }
  }
  renderFav(fav);
}

initAutoFavEdit().catch(e => console.error('initAutoFavEdit failed:', e));

// history.back() from the equipment manage page can restore this page frozen from bfcache,
// so init (and the draft round-trip fold-in) never re-runs — reload so it does.
window.addEventListener('pageshow', function(e) { if (e.persisted) window.location.reload(); });
`;

export function renderAutoFavEditPage(request: HttpRequest): HttpResponse {
  return {
    requestId: request.requestId,
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
    body: devPageShell("Edit Auto Favourite", buildContent(), styles, [devApiScript, datePickerScript(), pageScript]),
  };
}
