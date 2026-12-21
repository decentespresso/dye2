/** Shared CSS + HTML factories for DYE2 redesign pages (1920×1200 layout) */

import { lucideIcon } from './lucide';

// ── Sort sidebar ─────────────────────────────────────────────────────────────

export function sortSidebarCss(): string {
  return `
  .dye-sort-btn {
    width: 135px; padding: 14px 0;
    border: 2px solid var(--mimoja-blue); border-radius: 23px;
    font-family: 'Inter', sans-serif; font-weight: 600; font-size: 21px;
    text-align: center; color: var(--mimoja-blue); background: transparent;
    cursor: pointer; white-space: nowrap;
  }
  .dye-sort-btn.dye-sort-active { background: var(--mimoja-blue); color: var(--on-accent); }
  `;
}

export function sortSidebarHtml(): string {
  const sorts = [
    ['recent', 'Recent'],
    ['oldest', 'Oldest'],
    ['az', 'A-Z'],
    ['za', 'Z-A'],
    ['most-used', 'Most Used'],
    ['least-used', 'Least Used'],
    ['rating', 'Rating'],
  ];
  const buttons = sorts
    .map(([key, label], i) =>
      `<button class="dye-sort-btn${i === 0 ? ' dye-sort-active' : ''}" data-sort="${key}">${label}</button>`
    )
    .join('\n    ');
  return `<div id="dye-sort-sidebar" class="flex flex-col gap-[30px] items-start pt-[30px] pl-[37px] pr-[30px] shrink-0">
    ${buttons}
  </div>`;
}

// ── Picker page cards ─────────────────────────────────────────────────────────

export function pickerCardCss(): string {
  return `
  .dye-card {
    border-radius: 15px; display: flex; flex-direction: column;
    align-items: flex-start; justify-content: center; padding: 16px 20px;
    font-family: 'Inter', sans-serif; font-size: 24px; font-weight: 400;
    cursor: pointer; background: var(--box-color);
    border: 1px solid var(--profile-button-outline-color);
    color: var(--text-primary); transition: background 0.15s, color 0.15s;
    user-select: none; min-height: 90px;
  }
  .dye-card:hover { opacity: 0.85; }
  .dye-card.dye-card-selected { background: var(--mimoja-blue); border-color: var(--mimoja-blue); color: var(--on-accent); }
  .dye-card-add {
    border-color: var(--mimoja-blue); color: var(--mimoja-blue);
    font-weight: 700; flex-direction: row; align-items: center;
    justify-content: center; gap: 8px; background: var(--box-color);
  }
  .dye-card-add svg { stroke: var(--mimoja-blue); }
  .dye-card-name { font-size: 24px; font-weight: 600; line-height: 1.3; }
  .dye-card-sub  { font-size: 20px; font-weight: 400; opacity: 0.7; margin-top: 2px; }
  .dye-card-divider { border: none; border-top: 1px solid var(--profile-button-outline-color); width: 100%; margin: 8px 0; }
  .dye-card-date { font-size: 18px; font-weight: 400; opacity: 0.6; }
  .dye-card.dye-card-selected .dye-card-divider { border-color: rgba(255,255,255,0.3); }
  #dye-cards-container::-webkit-scrollbar { width: 45px; }
  #dye-cards-container::-webkit-scrollbar-track { background: transparent; }
  #dye-cards-container::-webkit-scrollbar-thumb {
    background: var(--profile-button-outline-color);
    border-radius: 53px; border: 14px solid transparent;
    background-clip: padding-box;
  }
  `;
}

// ── Picker page header ────────────────────────────────────────────────────────

export function pickerHeaderHtml(
  title: string,
  primaryLabel: string,
  primaryDisabled = true
): string {
  const opacity = primaryDisabled ? ' opacity-50' : '';
  return `<div class="flex justify-between items-center px-[37px] border-b border-[var(--profile-button-outline-color)] bg-[var(--box-color)] h-[165px] shrink-0">
    <h1 class="text-[38px] font-bold text-[var(--text-primary)] no-select">${title}</h1>
    <div class="flex items-center gap-[16px]">
      <button id="dye-cancel-btn" class="flex justify-center items-center w-[240px] h-[82px] rounded-[68px] font-bold text-[24px] text-[var(--text-primary)]">CANCEL</button>
      <button id="dye-confirm-btn" class="bg-[var(--mimoja-blue)] text-[var(--on-accent)] flex items-center justify-center w-[240px] h-[82px] rounded-[68px] font-bold text-[24px]${opacity}">${primaryLabel}</button>
    </div>
  </div>`;
}

// The 1-5 slot circles (auto-fav-edit's "Assign Fav number", recipe-edit's "Assign recipe number").
export function favNumCss(): string {
  return `
  .afe-fav-num {
    width: 60px; height: 60px; border-radius: 9999px;
    border: 2px solid var(--profile-button-outline-color);
    font-family: 'Inter', sans-serif; font-size: 24px; font-weight: 600;
    color: var(--text-primary); background: transparent; cursor: pointer;
    display: flex; align-items: center; justify-content: center;
  }
  .afe-fav-num.active {
    background: var(--mimoja-blue); border-color: var(--mimoja-blue); color: var(--on-accent);
  }
  `;
}

// ── Stepper ──────────────────────────────────────────────────────────────────

// Streamline's own − / + glyph (streamline_project index.html grind/dose/drink steppers):
// 37.5px on a 50 box, 3-unit round stroke. Kept identical so the two apps' steppers match.
export function pmSvg(kind: 'minus' | 'plus'): string {
  const d = kind === 'plus' ? 'M24.9993 10.4165V39.5832M10.416 24.9998H39.5827' : 'M10.416 25H39.5827';
  return `<svg aria-hidden="true" width="37.5" height="37.5" viewBox="0 0 50 50" fill="none"><path d="${d}" stroke="var(--text-primary)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

export function stepperCss(): string {
  return `
  .dye-stepper-btn {
    display: flex; align-items: center; justify-content: center;
    width: 72px; height: 72px; background: var(--stepper-btn-bg);
    border-radius: 15px; cursor: pointer; flex-shrink: 0;
  }
  .dye-stepper-val {
    font-weight: 700; font-size: 26px; color: var(--text-primary);
    text-align: center; width: 72px;
    border: none; background: transparent; outline: none; padding: 0;
  }
  .dye-stepper-sub {
    font-size: 18px; font-weight: 600; color: var(--text-primary); text-align: center;
  }
  .dye-stepper-label { font-weight: 700; font-size: 25.5px; color: var(--mimoja-blue); }
  `;
}

export function stepperHtml(
  idPrefix: string,
  label: string,
  labelWidth = '75px',
  showSub = false,
  subHtml = ''
): string {
  const minusSvg = pmSvg('minus');
  const plusSvg  = pmSvg('plus');
  // subHtml renders under the label (e.g. a Flow|Time mode toggle) as a left column.
  const labelBlock = subHtml
    ? `<div class="flex flex-col" style="width:${labelWidth};flex-shrink:0">
         <span class="dye-stepper-label">${label}</span>
         ${subHtml}
       </div>`
    : `<span class="dye-stepper-label" style="width:${labelWidth};flex-shrink:0">${label}</span>`;
  return `<div class="flex items-center gap-[18px]">
    ${labelBlock}
    <div class="flex items-center gap-[15px]">
      <button id="${idPrefix}-minus" class="dye-stepper-btn">${minusSvg}</button>
      <div class="flex flex-col items-center" style="min-width:72px">
        <input id="${idPrefix}-value" type="text" inputmode="decimal" autocomplete="off" class="dye-stepper-val" value="—" />
        ${showSub ? `<span id="${idPrefix}-sub" class="dye-stepper-sub"></span>` : ''}
      </div>
      <button id="${idPrefix}-plus" class="dye-stepper-btn">${plusSvg}</button>
    </div>
  </div>`;
}

// ── Preset strip (beneath a stepper) ─────────────────────────────────────────

export function presetStripCss(): string {
  return `
  /* Figma 2396:856: semibold 21px throughout; the chosen preset is marked by colour alone
     (Text/Primary over Text/Tertiary), not by weight. */
  .dye-preset {
    font-family: 'Inter', sans-serif; font-size: 21px; font-weight: 600;
    color: var(--muted-grey); background: none; border: none;
    cursor: pointer; padding: 0; white-space: nowrap;
  }
  .dye-preset.dye-preset-active { color: var(--text-primary); }
  `;
}

// opts.kind='ratio' + opts.basis='re-dose' → a "1:R" preset sets the value to (basis dose × R), in grams.
export function presetStripHtml(idPrefix: string, presets: string[], opts: { kind?: string; basis?: string } = {}): string {
  const attrs = (opts.kind ? ` data-kind="${opts.kind}"` : '') + (opts.basis ? ` data-basis="${opts.basis}"` : '');
  const items = presets
    .map(p => `<button class="dye-preset" data-preset="${p}" data-for="${idPrefix}"${attrs}>${p}</button>`)
    .join('');
  return `<div id="${idPrefix}-presets" class="flex items-center gap-[30px] mt-[6px]">${items}</div>`;
}

// ── Toggle switch row ─────────────────────────────────────────────────────────

export function toggleCss(): string {
  return `
  .dye-toggle-track {
    position: relative; width: 64px; height: 36px; border-radius: 9999px;
    background: var(--toggle-off); transition: background 0.2s; cursor: pointer;
    flex-shrink: 0; display: flex; align-items: center; padding: 4px;
  }
  .dye-toggle-track.on { background: var(--mimoja-blue); justify-content: flex-end; }
  .dye-toggle-thumb {
    width: 28px; height: 28px; border-radius: 9999px; background: #fff;
    display: flex; align-items: center; justify-content: center;
  }
  .dye-toggle-icon-on  { display: none; }
  .dye-toggle-icon-off { display: flex; }
  .dye-toggle-track.on .dye-toggle-icon-on  { display: flex; }
  .dye-toggle-track.on .dye-toggle-icon-off { display: none; }
  .dye-toggle-row {
    display: flex; align-items: center; gap: 20px;
    padding: 20px 0; border-bottom: 1px solid var(--profile-button-outline-color);
  }
  .dye-toggle-row:last-child { border-bottom: none; }
  .dye-toggle-label { font-size: 24px; font-weight: 400; color: var(--text-primary); width: 160px; flex-shrink: 0; }
  .dye-toggle-value { font-size: 24px; font-weight: 700; color: var(--text-primary); flex: 1; }
  .dye-toggle-value.off { color: var(--text-primary-disabled); font-weight: 400; }
  .dye-toggle-edit { cursor: pointer; flex-shrink: 0; opacity: 0.55; }
  .dye-toggle-edit:hover { opacity: 1; }
  `;
}

// ── Segment control (Yes / No) ────────────────────────────────────────────────

export function segmentControlHtml(id: string, options: string[], initialIdx = 0): string {
  const buttons = options
    .map(
      (opt, i) =>
        `<button class="dye-seg-btn${i === initialIdx ? ' active' : ''}" data-idx="${i}" data-for="${id}" style="flex:1;font-family:'Inter',sans-serif;font-size:24px;font-weight:600;cursor:pointer;${i === initialIdx ? 'background:var(--mimoja-blue);color: var(--on-accent);' : 'background:transparent;color:var(--text-primary);'}">${opt}</button>`
    )
    .join('');
  return `<div id="${id}" class="flex rounded-[15px] overflow-hidden border-2 border-[var(--mimoja-blue)]" style="height:72px">${buttons}</div>`;
}

// ── Star rating ───────────────────────────────────────────────────────────────

// Tap a star for a whole rating, slide across the row for quarters. The value (#<id>-value)
// floats above the row only while sliding. With typeable, an input (#<id>-input) sits unseen
// beside the stars until it has focus: give the row's text a <label for="<id>-input"> to open it,
// and wire what it commits in the page. It is hidden by opacity, not display, because the
// WebView only raises the keyboard reliably for an input that is already laid out.
export function starRatingCss(): string {
  return `
  .dye-stars { position: relative; touch-action: pan-y; user-select: none; -webkit-user-select: none; }
  .dye-star-bubble {
    display: none; position: absolute; left: 50%; bottom: calc(100% + 8px); transform: translateX(-50%);
    min-width: 72px; padding: 6px 14px; border-radius: 12px; text-align: center; pointer-events: none; z-index: 20;
    background: var(--mimoja-blue); color: var(--on-accent); font-weight: 700; font-size: 26px; line-height: 1.2;
  }
  .dye-stars[data-drag] .dye-star-bubble { display: block; }
  .dye-star-input:not(:focus) { opacity: 0; pointer-events: none; }
  `;
}

export function starRatingHtml(id: string, typeable = false): string {
  const stars = [1, 2, 3, 4, 5].map(
    (i) =>
      `<svg class="dye-star" data-index="${i}" xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="var(--profile-button-outline-color)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="cursor:pointer"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`
  ).join('');
  // Hard-edged gradients: the fills of a quarter, half and three-quarter star.
  const fills = [25, 50, 75].map(
    (p) =>
      `<linearGradient id="dye-star-fill-${p}"><stop offset="${p}%" style="stop-color:var(--mimoja-blue)"/><stop offset="${p}%" style="stop-color:var(--mimoja-blue);stop-opacity:0"/></linearGradient>`
  ).join('');
  const defs = `<svg aria-hidden="true" width="0" height="0" style="position:absolute"><defs>${fills}</defs></svg>`;
  const input = typeable
    ? `<input id="${id}-input" type="text" inputmode="decimal" autocomplete="off" class="dye-stepper-val dye-star-input" value="—" />`
    : '';
  return `<div id="${id}" class="dye-stars flex items-center gap-[8px]">${defs}${stars}<span id="${id}-value" class="dye-star-bubble"></span></div>${input}`;
}

// ── Expandable text field (text + expand icon → picker) ───────────────────────

export function expandFieldHtml(id: string, label: string, placeholder = '—'): string {
  const expandSvg = lucideIcon('maximize-2', 26, 'var(--mimoja-blue)', 2);
  return `<div class="flex items-center gap-[18px]">
    <span class="dye-stepper-label" style="width:120px;flex-shrink:0">${label}</span>
    <div class="flex items-center flex-1 border border-[var(--profile-button-outline-color)] rounded-[12px] px-[20px] h-[72px] bg-[var(--box-color)] gap-[12px]">
      <span id="${id}-text" class="flex-1 text-[24px] font-normal text-[var(--text-primary)]">${placeholder}</span>
      <button id="${id}-expand" class="flex-shrink-0">${expandSvg}</button>
    </div>
  </div>`;
}

// ── Script helper: sort sidebar wiring ───────────────────────────────────────

export const sortSidebarScript = `
function setupSortButtons(onSort) {
  const sidebar = document.getElementById('dye-sort-sidebar');
  if (!sidebar) return;
  sidebar.querySelectorAll('.dye-sort-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      sidebar.querySelectorAll('.dye-sort-btn').forEach(b => b.classList.remove('dye-sort-active'));
      btn.classList.add('dye-sort-active');
      onSort(btn.dataset.sort);
    });
  });
}
`;

// ── Script helper: toggle row wiring ─────────────────────────────────────────

export const toggleRowScript = `
function setupToggleRows(onChange) {
  document.querySelectorAll('.dye-toggle-track').forEach(track => {
    track.addEventListener('click', () => {
      const id = track.dataset.toggle;
      const isOn = track.classList.toggle('on');
      const valEl = document.getElementById(id + '-value');
      if (valEl) valEl.classList.toggle('off', !isOn);
      if (onChange) onChange(id, isOn);
    });
  });
}
function isToggleOn(id) {
  const t = document.getElementById(id + '-track');
  return t ? t.classList.contains('on') : false;
}
`;

// ── Script helper: enjoyment <-> stars scale conversion ───────────────────────
// annotations.enjoyment is Decaid's own 0-10 field, not de1app's or
// visualizer.coffee's 0-100 espresso_enjoyment. Decaid converts at those two
// boundaries itself (decentespresso/decaid#887): its importer rescales on the
// way in, its Visualizer plugin multiplies by 10 on the way out, and
// PUT /api/v1/shots/<id> rejects anything outside 0-10. So DYE2's only job is
// 0-10 <-> 5 stars, a plain halving and doubling, in quarter-star (0.5) steps.
//
// There is deliberately no value-range heuristic here. Under the 0-10 contract
// 1-5 are ordinary canonical ratings, so the old "an integer in [1,5] must be a
// raw star index" rule (issue #7) would now misread normal data — a stored 4
// is 2 stars, not 4. Rows written by that old bug are indistinguishable from
// valid 0-10 values; repairing them needs provenance, not a guess from the
// number, and is out of scope here.

export const enjoymentScaleScript = `
function snapStars(stars) {
  return Math.round(Math.min(Math.max(stars, 0), 5) * 4) / 4;
}
function enjoymentToStars(enjoyment) {
  if (enjoyment == null || enjoyment === '') return 0;
  const n = parseFloat(enjoyment);
  if (isNaN(n)) return 0;
  return snapStars(n / 2);
}
function starsToEnjoyment(stars) {
  const n = Number(stars);
  if (!Number.isFinite(n)) return 0;
  return snapStars(n) * 2;
}
`;

// ── Script helper: star rating wiring ────────────────────────────────────────

// Needs enjoymentScaleScript (snapStars) on the same page.

export const starRatingScript = `
// The rating under screen x, given each star's on-screen box: quarters within a star, and the
// gap between two stars holds the whole number.
function starValueAt(x, boxes) {
  for (let i = 0; i < boxes.length; i++) {
    if (x < boxes[i].left) return i;
    if (x <= boxes[i].right) return snapStars(i + (x - boxes[i].left) / (boxes[i].right - boxes[i].left));
  }
  return boxes.length;
}

function paintStars(container, rating) {
  container.querySelectorAll('.dye-star').forEach(star => {
    const part = Math.min(Math.max((rating || 0) - (star.dataset.index - 1), 0), 1);
    star.setAttribute('fill', part === 1 ? 'var(--mimoja-blue)' : part > 0 ? 'url(#dye-star-fill-' + part * 100 + ')' : 'none');
    star.setAttribute('stroke', part > 0 ? 'var(--mimoja-blue)' : 'var(--profile-button-outline-color)');
  });
  const text = rating == null ? '—' : String(rating);
  const bubble = document.getElementById(container.id + '-value');
  const input = document.getElementById(container.id + '-input');
  if (bubble) bubble.textContent = text;
  if (input) input.value = text;
}

// Show a stored rating (null = unrated). Drops a slide in progress: a render means the shot may
// have changed under the finger, and releasing must not rate the new one.
function showStarRating(containerId, rating) {
  const container = document.getElementById(containerId);
  if (!container) return;
  delete container.dataset.drag;
  container.dataset.rating = rating == null ? '' : rating;
  paintStars(container, rating);
}

// onRate(stars) runs once per tap or finished slide, never during the slide.
function setupStarRating(containerId, onRate) {
  const container = document.getElementById(containerId);
  if (!container) return;
  let startX = null, pointer = null, value = 0, slid = false;
  const rate = v => { showStarRating(containerId, v); onRate(v); };

  container.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    startX = e.clientX; pointer = e.pointerId; slid = false;
  });
  container.addEventListener('pointermove', e => {
    if (startX === null || e.pointerId !== pointer) return;
    if (!slid) {
      if (Math.abs(e.clientX - startX) < 6) return;
      slid = true;
      container.dataset.drag = '1';
      container.setPointerCapture(pointer);
    }
    if (!container.dataset.drag) return;
    value = starValueAt(e.clientX, [...container.querySelectorAll('.dye-star')].map(s => s.getBoundingClientRect()));
    paintStars(container, value);
  });
  container.addEventListener('pointerup', e => {
    if (e.pointerId !== pointer) return;
    startX = null;
    if (container.dataset.drag) rate(value);
  });
  // The browser took the gesture over (a vertical scroll): put the stored rating back.
  container.addEventListener('pointercancel', e => {
    if (e.pointerId !== pointer) return;
    startX = null;
    if (container.dataset.drag) showStarRating(containerId, container.dataset.rating === '' ? null : Number(container.dataset.rating));
  });
  container.addEventListener('pointerleave', () => { if (!slid) startX = null; });
  container.addEventListener('click', e => {
    if (slid) { slid = false; return; }   // the click that ends a slide
    const star = e.target.closest('.dye-star');
    if (star) rate(Number(star.dataset.index));
  });
}
`;

// ── Script helper: segment control wiring ────────────────────────────────────

export const segmentControlScript = `
function setupSegmentControls() {
  document.querySelectorAll('.dye-seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const parentId = btn.dataset.for;
      const parent = document.getElementById(parentId);
      if (!parent) return;
      parent.querySelectorAll('.dye-seg-btn').forEach((b, i) => {
        const active = i === parseInt(btn.dataset.idx);
        b.classList.toggle('active', active);
        b.style.background = active ? 'var(--mimoja-blue)' : 'transparent';
        b.style.color = active ? 'var(--on-accent)' : 'var(--text-primary)';
      });
    });
  });
}
`;

// ── Script helper: preset strip wiring ───────────────────────────────────────

export const presetStripScript = `
// Apply a preset chip to its stepper value. Ratio chips ("1:R") compute grams from the basis dose.
function applyPreset(btn) {
  const idPrefix = btn.dataset.for;
  const valueEl = document.getElementById(idPrefix + '-value');
  if (btn.dataset.kind === 'ratio') {
    const m = /^1:([0-9.]+)$/.exec(btn.dataset.preset || '');
    const r = m ? parseFloat(m[1]) : NaN;
    const basisEl = document.getElementById((btn.dataset.basis || '') + '-value');
    const dose = basisEl ? parseFloat(basisEl.textContent) : NaN;
    if (valueEl && !isNaN(r) && !isNaN(dose)) {
      valueEl.textContent = (Math.round(dose * r * 10) / 10) + 'g';
      valueEl.dataset.ratio = String(r);
      const sub = document.getElementById(idPrefix + '-sub');
      if (sub) sub.textContent = '(1:' + r + ')';
    }
  } else if (valueEl) {
    valueEl.textContent = btn.dataset.preset;
  }
  const container = document.getElementById(idPrefix + '-presets');
  if (container) container.querySelectorAll('.dye-preset').forEach(b => b.classList.toggle('dye-preset-active', b === btn));
}
// Long-press a preset to COPY the current stepper value into that preset chip.
function attachPresetLongPress(btn) {
  if (btn.dataset.kind === 'ratio') return;   // ratio chips represent a ratio, not a grams value
  let longFired = false, timer = null;
  const clear = () => { if (timer) { clearTimeout(timer); timer = null; } };
  btn.addEventListener('pointerdown', () => {
    longFired = false; clear();
    timer = setTimeout(() => {
      timer = null;
      const valueEl = document.getElementById(btn.dataset.for + '-value');
      const v = valueEl ? valueEl.textContent : '';
      if (!v || v === '—') return;
      longFired = true;
      btn.dataset.preset = v;
      btn.textContent = v;
      const container = document.getElementById(btn.dataset.for + '-presets');
      if (container) container.querySelectorAll('.dye-preset').forEach(b => b.classList.toggle('dye-preset-active', b === btn));
    }, 500);
  });
  ['pointerup','pointerleave','pointercancel'].forEach(ev => btn.addEventListener(ev, clear));
  // Swallow the click that follows a long-press so it doesn't also write the preset back onto the value.
  btn.addEventListener('click', (e) => { if (longFired) { e.stopImmediatePropagation(); e.preventDefault(); longFired = false; } }, true);
}
function setupPresetStrips() {
  document.querySelectorAll('.dye-preset').forEach(btn => {
    btn.addEventListener('click', () => applyPreset(btn));
    attachPresetLongPress(btn);
  });
}
function syncPresetActive(idPrefix, currentVal) {
  const container = document.getElementById(idPrefix + '-presets');
  if (!container) return;
  container.querySelectorAll('.dye-preset').forEach(b => {
    b.classList.toggle('dye-preset-active', b.dataset.preset === String(currentVal));
  });
}
`;

// ── Bean-picker family (Figma "DYE_Select Coffee Beans", 2345:2457 / 2345:2577) ─────────────
// bean-picker.ts is the reference translation; select-recipe.ts reuses it. One copy of the CSS,
// header and rail here so the two pages cannot drift.

export const dyePickerCss = `
  .dye-sort-btn {
    width: 100%;
    padding: 12px 0;
    border: 2px solid var(--mimoja-blue);
    border-radius: 9999px;
    font-family: 'Inter', sans-serif;
    font-weight: 600;
    font-size: 19px;
    text-align: center;
    color: var(--mimoja-blue);
    background: transparent;
    cursor: pointer;
    white-space: nowrap;
  }
  .dye-sort-btn.dye-sort-active {
    background: var(--mimoja-blue);
    color: var(--on-accent);
    border-color: var(--mimoja-blue);
  }

  .dye-card {
    width: 100%;
    min-height: 80px;
    border-radius: 15px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    padding: 14px 18px;
    font-family: 'Inter', sans-serif;
    cursor: pointer;
    background: var(--box-color);
    border: 1px solid var(--profile-button-outline-color);
    color: var(--text-primary);
    transition: background 0.15s, color 0.15s;
    user-select: none;
    gap: 8px;
    position: relative;
  }

  .dye-card:hover { opacity: 0.85; }
  .dye-card.dye-card-selected {
    background: var(--mimoja-blue);
    border-color: var(--mimoja-blue);
    color: var(--on-accent);
  }
  .dye-card-add {
    border: 2px solid var(--mimoja-blue);
    color: var(--mimoja-blue);
    font-size: 22px;
    font-weight: 700;
    gap: 8px;
    background: var(--box-color);
    flex-direction: row;
    align-items: center;
    justify-content: center;
    min-height: 80px;
  }
  .dye-card-add svg { stroke: var(--mimoja-blue); }

  /* Keep the centred name clear of the absolutely-positioned pencil (34px wide, 8px in):
     the card's own 18px padding leaves 24px to make up, applied both sides so the text
     stays centred. Long names now wrap instead of running under the icon. */
  .dye-card-name  { font-size: 22px; font-weight: 600; line-height: 1.3; padding: 0 24px; }
  .dye-card-sub   { font-size: 20px; font-weight: 400; opacity: 0.7; }
  .dye-card-date  { font-size: 19px; font-weight: 400; opacity: 0.6; margin-top: 4px; }
  .dye-card.dye-card-selected .dye-card-sub,
  .dye-card.dye-card-selected .dye-card-date { opacity: 0.85; }

  .dye-confirm-disabled {
    background: var(--fav-button-wait, #e0e0e0);
    color: var(--text-primary-disabled, #aaa);
    cursor: not-allowed;
  }
  .dye-confirm-enabled {
    background: var(--mimoja-blue);
    color: var(--on-accent);
    cursor: pointer;
  }

  .dye-search-wrap { position: relative; width: 100%; margin-bottom: 10px; }
  .dye-search-input {
    width: 100%; height: 54px; border-radius: 12px; border: none;
    background: var(--field-bg); padding: 0 46px 0 16px;
    font-family: 'Inter', sans-serif; font-size: 19px;
    color: var(--text-primary); outline: none;
  }
  .dye-search-input::placeholder { color: var(--text-primary-disabled); }
  .dye-search-icon { position: absolute; right: 14px; top: 50%; transform: translateY(-50%); pointer-events: none; }

  #dye-cards-container::-webkit-scrollbar { width: 36px; }
  #dye-cards-container::-webkit-scrollbar-track { background: transparent; }
  #dye-cards-container::-webkit-scrollbar-thumb {
    background: var(--profile-button-outline-color);
    border-radius: 9999px;
    border: 12px solid transparent;
    background-clip: padding-box;
  }
`;

export const dyePickerSearchHtml = `<div class="dye-search-wrap">
        <input id="dye-search-input" class="dye-search-input" type="text" placeholder="Search" />
        <svg class="dye-search-icon" xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--text-primary-disabled)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
      </div>`;

// confirmInnerHtml is the button's content (a label span, optionally with a chevron).
export function dyePickerHeaderHtml(title: string, confirmInnerHtml: string): string {
  return `<div class="flex justify-between items-center px-[38px] border-b border-[var(--profile-button-outline-color)] bg-[var(--box-color)] h-[134px] shrink-0">
    <h1 class="text-[36px] font-bold text-[var(--text-primary)]">${title}</h1>
    <div class="flex items-center gap-[14px]">
      <button id="dye-cancel-btn" class="flex items-center justify-center h-[60px] px-[30px] rounded-[9999px] font-bold text-[24px] text-[var(--text-primary)] cursor-pointer">
        CANCEL
      </button>
      <button id="dye-confirm-btn" class="flex items-center gap-[10px] justify-center h-[60px] px-[30px] rounded-[9999px] font-bold text-[24px] dye-confirm-disabled" disabled>
        ${confirmInnerHtml}
      </button>
    </div>
  </div>`;
}

export function dyePickerRailHtml(sorts: [string, string][]): string {
  return `<div id="dye-sort-sidebar" class="flex flex-col gap-[18px] items-stretch pt-[28px] px-[20px] shrink-0 w-[180px]">
      ${dyePickerSearchHtml}
      ${sorts.map(([k, l], i) => `<button class="dye-sort-btn${i === 0 ? ' dye-sort-active' : ''}" data-sort="${k}">${l}</button>`).join('\n      ')}
    </div>`;
}

/* ── dyeConfirm: the app's own yes/no box, in place of the WebView's confirm().
   The native one renders a Chrome-looking alert on a Decent tablet, ignores the theme, and
   blocks the JS thread while it is up. Built from the classes a page already defines
   (.dye-modal-backdrop, .dye-modal, .dye-btn*), so it ships no CSS of its own -- include it
   only on a page that styles those. Returns a Promise<boolean>; a cancel resolves false,
   never rejects, so call sites stay `if (!await dyeConfirm(...)) return;`. */
/* The classes dyeConfirm builds from, for a page that has no modal of its own (grinders,
   equipment and baskets already style them for their edit modal). Same look as theirs. */
export const dyeConfirmCss = `
  .dye-modal-backdrop {
    position: fixed; inset: 0; background: var(--overlay-scrim);
    display: none; align-items: center; justify-content: center; z-index: 50;
  }
  .dye-modal-backdrop.open { display: flex; }
  .dye-modal {
    background: var(--box-color); color: var(--text-primary);
    max-height: 90vh; overflow-y: auto; border-radius: 18px; padding: 32px 36px;
    font-family: 'Inter', sans-serif;
  }
  .dye-modal h2 { font-size: 28px; font-weight: 700; margin-bottom: 20px; }
  .dye-modal-actions { display: flex; justify-content: flex-end; gap: 14px; margin-top: 24px; }
  .dye-btn {
    height: 56px; padding: 0 30px; border-radius: 9999px;
    font-weight: 700; font-size: 22px; cursor: pointer; border: none;
    font-family: 'Inter', sans-serif;
  }
  .dye-btn-primary { background: var(--mimoja-blue); color: var(--on-accent); }
  .dye-btn-ghost { background: transparent; color: var(--text-primary); }
  .dye-btn-danger { background: transparent; color: var(--danger-text); }
`;

export const dyeConfirmScript = `
function dyeConfirm(message, opts) {
  const o = opts || {};
  return new Promise(resolve => {
    // Built node by node rather than from a markup string: the message is user data (a
    // basket name can reach one of these), and textContent cannot be escaped wrong.
    // test/dye-confirm.test.mjs holds that line -- it asserts the script has no innerHTML.
    const el = (tag, cls, text) => {
      const n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text != null) n.textContent = text;
      return n;
    };
    const back = el('div', 'dye-modal-backdrop open');
    back.style.zIndex = '60';   // above the edit modal (50) this is usually asked from
    const box = el('div', 'dye-modal');
    box.style.width = 'min(560px, 92vw)';
    const msg = el('div', null, message || '');
    msg.style.fontSize = '20px';
    msg.style.lineHeight = '1.5';
    const actions = el('div', 'dye-modal-actions');
    const noBtn = el('button', 'dye-btn dye-btn-ghost', o.cancelText || 'CANCEL');
    const yesBtn = el('button', 'dye-btn ' + (o.danger ? 'dye-btn-danger' : 'dye-btn-primary'), o.confirmText || 'OK');
    noBtn.type = 'button';
    yesBtn.type = 'button';
    if (o.danger) yesBtn.style.marginRight = '0';   // .dye-btn-danger pushes left in a form footer
    actions.appendChild(noBtn);
    actions.appendChild(yesBtn);
    box.appendChild(el('h2', null, o.title || 'Are you sure?'));
    box.appendChild(msg);
    box.appendChild(actions);

    function done(v) {
      document.removeEventListener('keydown', onKey, true);
      back.remove();
      resolve(v);
    }
    function onKey(e) {
      if (e.key === 'Escape') { e.stopPropagation(); done(false); }
      else if (e.key === 'Enter') { e.stopPropagation(); done(true); }
    }
    yesBtn.addEventListener('click', () => done(true));
    noBtn.addEventListener('click', () => done(false));
    back.addEventListener('click', (e) => { if (e.target === back) done(false); });
    document.addEventListener('keydown', onKey, true);
    back.appendChild(box);
    document.body.appendChild(back);
    yesBtn.focus();
  });
}
`;
