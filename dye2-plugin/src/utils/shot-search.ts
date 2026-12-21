/**
 * The shot search popup shared by the dashboard and Edit Shot: free text plus Bean / Roaster /
 * Grinder / Profile / Rating, all ANDed into one GET /api/v1/shots filter.
 *
 * Browser side. The page includes shotSearchPopupHtml() inside a `relative` parent, a
 * search button (default id dye-search-btn), shotSearchCss,
 * shared-components' starsToEnjoyment, and dev-api. It defines one hook:
 *   async function onShotFilter(filter)   // reload its shot list for filter (null = none)
 * and calls setupShotSearch(btnId) and setupShotFilterFields() once.
 * test/dashboard-shot-filter.test.mjs runs dsfBuildFilter from this file.
 */

// One combo field in the shot filter drawer. Reuses the Barista/Drinker combo (dye-name-*)
// styling already on this page rather than inventing a new one. Typeable: tap to browse the
// whole list, or type to narrow it (setupFilterCombo filters the drop on input).
function shotFilterFieldHtml(field: string, label: string): string {
  return `<div>
    <div class="text-[var(--low-contrast-white)] text-[18px] mb-[6px]">${label}</div>
    <div class="dye-name-combo">
      <input id="dye-filter-${field}-input" class="dye-name-input" style="width:100%;padding-right:34px" autocomplete="off" enterkeyhint="done" placeholder="Any ${label.toLowerCase()}">
      <!-- Clears just this field -- shown only once it holds a pick, see setupFilterCombo. -->
      <button id="dye-filter-${field}-x" class="hidden" style="position:absolute;right:8px;top:50%;transform:translateY(-50%);color:var(--low-contrast-white);font-size:22px;line-height:1;cursor:pointer">×</button>
      <div id="dye-filter-${field}-drop" class="dye-name-drop"></div>
    </div>
  </div>`;
}

// `position`: Tailwind placement classes for the absolute popup within its relative parent.
export function shotSearchPopupHtml(position: string): string {
  return `
        <!-- Search popup: free text plus Bean / Roaster / Grinder / Profile, all composing
             together (the bridge ANDs every GET /api/v1/shots param, search included -- see
             reaprime shot_dao.dart getShotsPaginated). Absolute so it overlays the shot review
             below rather than pushing it down; its parent just needs 'relative' for the anchor. -->
        <div id="dye-search-popup" class="hidden absolute ${position} z-[45] bg-[var(--card-bg)] border border-[var(--profile-button-outline-color)] rounded-[16px] shadow-[0_8px_24px_rgba(0,0,0,0.12)] px-[24px] py-[20px] flex flex-col gap-[18px]">
          <div class="flex items-center gap-[16px]">
            <div class="relative flex-1 min-w-0">
              <input id="dye-search-input" type="text" enterkeyhint="search" autocomplete="off" spellcheck="false"
                placeholder="Coffee, roaster, profile, grinder, notes…"
                class="w-full h-[54px] pl-[24px] pr-[44px] rounded-[23px] border-2 border-[var(--mimoja-blue)] bg-transparent text-[var(--text-primary)] text-[24px] outline-none">
              <!-- Clears just the free-text search -- shown only once something is typed. -->
              <button id="dye-search-input-x" class="hidden" style="position:absolute;right:16px;top:50%;transform:translateY(-50%);color:var(--low-contrast-white);font-size:24px;line-height:1;cursor:pointer">×</button>
            </div>
            <span id="dye-search-count" class="text-[var(--low-contrast-white)] text-[21px] whitespace-nowrap shrink-0"></span>
          </div>
          <div class="grid grid-cols-2 gap-x-[24px] gap-y-[18px]">
            ${shotFilterFieldHtml("bean", "Bean")}
            ${shotFilterFieldHtml("roaster", "Roaster")}
            ${shotFilterFieldHtml("grinder", "Grinder")}
            ${shotFilterFieldHtml("profile", "Profile")}
          </div>
          <div class="flex items-center gap-[16px]">
            <span class="text-[var(--low-contrast-white)] text-[18px]">Rating</span>
            <!-- "N stars & up". A distinct id/class from the Last Shot rating widget's
                 #dye-star-rating .dye-star -- sharing either would also wire this up to save
                 a rating onto the displayed shot, which is not what picking a filter means. -->
            <div id="dye-filter-rating" class="flex items-center gap-[4px]">
              ${[1, 2, 3, 4, 5].map(i => `<svg class="dye-filter-star cursor-pointer" data-index="${i}" xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="var(--profile-button-outline-color)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`).join('')}
            </div>
            <span id="dye-filter-rating-label" class="text-[var(--low-contrast-white)] text-[16px]"></span>
          </div>
          <div class="flex justify-end">
            <button id="dye-shot-filter-clear" class="hidden text-[var(--mimoja-blue)] text-[20px] font-semibold cursor-pointer">Clear filters</button>
          </div>
        </div>
        <!-- Invisible, under the popup and over the rest of the page while it is open: a tap
             outside closes the popup and does nothing else (setupShotSearch). -->
        <div id="dye-search-backdrop" class="fixed inset-0 z-[44]"></div>`;
}

// The filter fields' combo look (dye-name-*). Dropdown matches the auto-fav-edit combo style.
export const shotSearchCss = `
  #dye-search-popup.hidden + #dye-search-backdrop { display: none; }
  .dye-name-combo { position: relative; }
  .dye-name-input {
    font-family: 'Inter', sans-serif; font-size: 24px; font-weight: 400;
    color: var(--text-primary); background: var(--box-color);
    border: 2px solid var(--mimoja-blue); border-radius: 8px;
    padding: 0 12px; height: 44px; width: 240px; outline: none;
  }
  .dye-name-drop {
    display: none; position: absolute; top: calc(100% + 6px); left: 0; z-index: 60;
    min-width: 260px; max-height: 320px; overflow-y: auto;
    background: var(--box-color); border: 1px solid var(--profile-button-outline-color);
    border-radius: 12px; box-shadow: 0 8px 24px rgba(0,0,0,0.12);
  }
  .dye-name-drop.open { display: block; }
  .dye-name-opt {
    padding: 14px 18px; font-size: 22px; color: var(--text-primary); cursor: pointer;
    border-bottom: 1px solid var(--profile-button-outline-color);
  }
  .dye-name-opt:last-child { border-bottom: none; }
  .dye-name-opt:hover { background: var(--bgmain-color); }
  .dye-name-empty { padding: 14px 18px; font-size: 20px; color: var(--text-primary-disabled); }
`;

export const shotSearchScript = `
// Search popup: free text plus Bean / Roaster / Grinder / Profile. field -> the picked
// {id, label, param} option, or absent/null when that field is clear. Prefixed dsf*, not
// shotFilter*: shot-paging.ts's own top-level shotFilter already owns that name in this
// shared scope.
let dsfSearchText = '';
let dsfSelection = {};
let dsfBeansCache = null;   // getBeans(), shared by the bean and roaster fields
let dsfFieldHandles = {};   // field -> {clear()} from setupFilterCombo
let dsfGrindersCache = null;
let dsfProfilesCache = null;
async function dsfGrinderRecords() {
  if (!dsfGrindersCache) dsfGrindersCache = await getGrinders().catch(() => []);
  return Array.isArray(dsfGrindersCache) ? dsfGrindersCache : (dsfGrindersCache.items || []);
}

// Free text and the picker fields below all compose into one bridge query (the handler ANDs
// every GET /api/v1/shots param, search included), so typing a name and picking a grinder
// together narrows further rather than one replacing the other. Same Beans stays a separate
// one-tap shortcut outside the popup -- see setupShotNavigation -- and still resets this.
function closeShotSearchPopup() {
  const popup = document.getElementById('dye-search-popup');
  if (!popup) return;
  if (popup.contains(document.activeElement)) document.activeElement.blur();   // drops the keyboard
  popup.classList.add('hidden');
}

function setupShotSearch(btnId) {
  const btn = document.getElementById(btnId || 'dye-search-btn');
  const popup = document.getElementById('dye-search-popup');
  const input = document.getElementById('dye-search-input');
  const xBtn = document.getElementById('dye-search-input-x');
  if (!btn || !popup || !input) return;
  let timer = null;

  btn.addEventListener('click', () => {
    popup.classList.toggle('hidden');
    if (!popup.classList.contains('hidden')) input.focus();
  });

  // The filters are already live, so closing only has to get out of the way. A search still
  // inside the typing delay runs when its timer does.
  document.getElementById('dye-search-backdrop')?.addEventListener('click', closeShotSearchPopup);

  input.addEventListener('input', () => {
    if (xBtn) xBtn.classList.toggle('hidden', !input.value);
    clearTimeout(timer);
    timer = setTimeout(() => {
      dsfSearchText = input.value.trim();
      applyShotFilters().catch(e => console.warn(e));
    }, 350);
  });

  // Clears just the free text, independent of the popup's own "Clear filters" (everything).
  if (xBtn) xBtn.addEventListener('click', () => {
    clearTimeout(timer);
    input.value = '';
    xBtn.classList.add('hidden');
    dsfSearchText = '';
    applyShotFilters().catch(e => console.warn(e));
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      clearTimeout(timer);
      dsfSearchText = input.value.trim();
      applyShotFilters().catch(e => console.warn(e));
      closeShotSearchPopup();
    }
    if (e.key === 'Escape') { clearTimeout(timer); closeShotSearchPopup(); }
  });
}

// Type-to-filter combobox for the shot filter drawer: tap to browse the full list, or type
// to narrow it. Mousedown-select so the pick lands before blur closes the drop (see
// AI_UI_NOTES.md's combo pattern). Returns a handle to reset the field from outside.
function setupFilterCombo(inputId, dropId, loadOptions, onPick, onClear) {
  const input = document.getElementById(inputId);
  const drop = document.getElementById(dropId);
  const xBtn = document.getElementById(inputId.replace(/-input$/, '-x'));
  if (!input || !drop) return { clear() {} };
  let cache = null;
  // The label of the pick that landed. The box doubles as the query field, so typing and
  // then tapping away has to put the pick's own text back -- the filter state never changed.
  let picked = '';

  function setValue(value) {
    picked = value;
    input.value = value;
    if (xBtn) xBtn.classList.toggle('hidden', !value);
  }

  // Substring, case-insensitive, on the same label the row shows -- the bean labels are
  // "<roaster> <name>", so typing either half narrows to it.
  let matches = [];
  function pick(opt) {
    setValue(opt.label);
    drop.classList.remove('open');
    onPick(opt);
  }
  function paintDrop(query) {
    const q = (query || '').trim().toLowerCase();
    matches = q ? cache.filter(o => o.label.toLowerCase().includes(q)) : cache;
    drop.innerHTML = '';
    if (!matches.length) {
      drop.insertAdjacentHTML('beforeend', '<div class="dye-name-empty">No matches</div>');
    } else {
      matches.slice(0, 50).forEach(opt => {
        const row = document.createElement('div');
        row.className = 'dye-name-opt';
        row.textContent = opt.label;
        row.addEventListener('mousedown', (ev) => {
          ev.preventDefault();
          pick(opt);
        });
        drop.appendChild(row);
      });
    }
    drop.classList.add('open');
  }

  async function openDrop(query) {
    if (!cache) { try { cache = await loadOptions(); } catch (e) { console.warn('filter options failed for', inputId, e); cache = []; } }
    paintDrop(query);
  }

  // click as well as focus: once a pick lands, mousedown's preventDefault (needed so the
  // pick registers before blur tears the drop down) keeps the input focused, so a second tap
  // on an already-focused field fires no new focus event and would otherwise never reopen
  // the drop -- the same reason dashboard.ts's own Barista/Drinker field and auto-fav-edit's
  // combo both wire their open trigger to click rather than relying on focus alone.
  // select() on open so the first keystroke replaces a landed pick instead of appending to
  // it (which would filter on "<pick><char>" and match nothing).
  input.addEventListener('focus', () => { input.select(); openDrop(''); });
  input.addEventListener('click', () => { input.select(); openDrop(''); });
  // Each keystroke re-filters the already-loaded list -- no refetch, cache is in hand.
  input.addEventListener('input', () => openDrop(input.value));
  // Enter closes the popup. Text typed but not picked yet takes its one match first; with
  // several (or none) the list stays up, since closing would silently drop what was typed.
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    if (input.value.trim() && input.value !== picked) {
      if (matches.length !== 1) return;
      pick(matches[0]);
    }
    closeShotSearchPopup();
  });
  input.addEventListener('blur', () => setTimeout(() => {
    drop.classList.remove('open');
    if (input.value !== picked) input.value = picked;   // typed-but-never-picked: undo it
  }, 150));
  // Clears just this field, independent of the popup's own "Clear filters" (everything).
  if (xBtn) xBtn.addEventListener('click', () => {
    setValue('');
    drop.classList.remove('open');
    if (onClear) onClear();
  });

  return {
    clear() { setValue(''); drop.classList.remove('open'); },
    invalidate() { cache = null; },
  };
}

async function dsfBeanRecords() {
  if (!dsfBeansCache) dsfBeansCache = await getBeans().catch(() => []);
  return Array.isArray(dsfBeansCache) ? dsfBeansCache : (dsfBeansCache.items || []);
}

// Same shape as dsfBuildFilter, minus one field -- so that field's own dropdown (and the
// facet lookup below) sees what the *other* active picks allow, not its own current value.
function dsfBuildFilterExcluding(excludeField) {
  const f = {};
  if (dsfSearchText) f.search = dsfSearchText;
  DSF_FIELDS.forEach(([field]) => {
    if (field === excludeField || !dsfSelection[field]) return;
    Object.assign(f, dsfSelection[field].param);
  });
  return f;
}

// null while no other filter is active -- the four option lists below then stay the full
// library, same as before this existed. Once something else is picked, this is what makes
// them shrink to combinations shots actually have. Capped at the bridge's own limit clamp
// (shots_handler.dart: limit.clamp(1, 100)) rather than paged to the real total -- a dropdown
// doesn't need to be exact past a hundred matches.
async function dsfMatchingFacets(excludeField) {
  const filter = dsfBuildFilterExcluding(excludeField);
  if (!Object.keys(filter).length) return null;
  const opts = Object.assign({ limit: 100, order: 'desc' }, filter);
  const res = await getShots(opts).catch(() => null);
  const items = (res && res.items) ? res.items : (Array.isArray(res) ? res : []);
  return items.map(s => {
    const ctx = (s && s.workflow && s.workflow.context) || {};
    const profile = (s && s.workflow && s.workflow.profile) || {};
    return { coffeeName: ctx.coffeeName, coffeeRoaster: ctx.coffeeRoaster, grinderId: ctx.grinderId, profileTitle: profile.title };
  });
}

// Filtering by beanId (not coffeeName) matches every batch ever linked to the bean, archived
// included, so a later bean rename doesn't quietly break the filter -- same reasoning the
// bridge docs give for beanId over coffeeName (rea_restapi.yml /api/v1/shots).
async function dsfBeanOptions() {
  const beans = await dsfBeanRecords();
  const facets = await dsfMatchingFacets('bean');
  const seen = facets && new Set(facets.map(f => (f.coffeeRoaster || '') + '\u0000' + (f.coffeeName || '')));
  return beans.filter(b => b && (b.name || b.roaster))
    .filter(b => !seen || seen.has((b.roaster || '') + '\u0000' + (b.name || '')))
    .map(b => ({
      label: [b.roaster, b.name].filter(Boolean).join(' ') || b.name || b.roaster,
      param: { beanId: b.id },
    }));
}

// No roaster entity exists (it's a plain string on Bean -- see pages/roasters.ts, which
// derives its own list the same way), so this can only filter by the coffeeRoaster string.
async function dsfRoasterOptions() {
  const beans = await dsfBeanRecords();
  const facets = await dsfMatchingFacets('roaster');
  const seen = facets && new Set(facets.map(f => f.coffeeRoaster).filter(Boolean));
  const roasters = new Set();
  beans.forEach(b => { if (b && b.roaster && (!seen || seen.has(b.roaster))) roasters.add(b.roaster); });
  return [...roasters].map(r => ({ label: r, param: { coffeeRoaster: r } }));
}

async function dsfGrinderOptions() {
  const facets = await dsfMatchingFacets('grinder');
  const seen = facets && new Set(facets.map(f => f.grinderId).filter(Boolean));
  return (await dsfGrinderRecords()).filter(g => g && (g.model || g.name))
    .filter(g => !seen || seen.has(g.id))
    .map(g => ({ label: g.model || g.name, param: { grinderId: g.id } }));
}

// GET /api/v1/shots only filters profiles by title (no id), so that's what ships.
async function dsfProfileOptions() {
  if (!dsfProfilesCache) {
    try {
      const fresh = await getProfiles({ includeHidden: true });
      dsfProfilesCache = Array.isArray(fresh) ? fresh : (fresh && fresh.items ? fresh.items : []);
    } catch (e) { console.warn('Failed to load profiles for the shot filter:', e); dsfProfilesCache = []; }
  }
  const facets = await dsfMatchingFacets('profile');
  const seen = facets && new Set(facets.map(f => f.profileTitle).filter(Boolean));
  return dsfProfilesCache.map(p => {
    const title = p && ((p.profile && p.profile.title) || p.title || p.name);
    return title && (!seen || seen.has(title)) ? { label: title, param: { profileTitle: title } } : null;
  }).filter(Boolean);
}

// 'rating' has no loadOptions -- it's wired by setupShotRatingFilter below, not
// setupFilterCombo, but still rides the same dsfSelection/dsfFieldHandles slots so
// dsfBuildFilter/updateShotFilterBadge/clearShotFilters pick it up for free.
const DSF_FIELDS = [
  ['bean', dsfBeanOptions],
  ['roaster', dsfRoasterOptions],
  ['grinder', dsfGrinderOptions],
  ['profile', dsfProfileOptions],
  ['rating', null],
];

// Pure on purpose (searchText passed in, not read off dsfSearchText) -- see
// test/dashboard-shot-filter.test.mjs, which extracts and runs this function on its own.
function dsfBuildFilter(searchText) {
  const f = {};
  if (searchText) f.search = searchText;
  DSF_FIELDS.forEach(([field]) => { if (dsfSelection[field]) Object.assign(f, dsfSelection[field].param); });
  return Object.keys(f).length ? f : null;
}

function updateShotFilterBadge() {
  const active = !!dsfSearchText || DSF_FIELDS.some(([field]) => dsfSelection[field]);
  const dot = document.getElementById('dye-search-badge-dot');
  const clearBtn = document.getElementById('dye-shot-filter-clear');
  if (dot) dot.classList.toggle('hidden', !active);
  if (clearBtn) clearBtn.classList.toggle('hidden', !active);
}


// reapply=false: just reset the UI/state because another filter mechanism (Same Beans) is
// about to replace the whole picture and will call loadShots itself.
function clearShotFilters(reapply) {
  dsfSearchText = '';
  const input = document.getElementById('dye-search-input');
  if (input) input.value = '';
  const xBtn = document.getElementById('dye-search-input-x');
  if (xBtn) xBtn.classList.add('hidden');
  const countEl = document.getElementById('dye-search-count');
  if (countEl) countEl.textContent = '';
  DSF_FIELDS.forEach(([field]) => {
    dsfSelection[field] = null;
    const h = dsfFieldHandles[field];
    if (h) { h.clear(); if (h.invalidate) h.invalidate(); }
  });
  updateShotFilterBadge();
  if (reapply) applyShotFilters().catch(e => console.warn(e));
}

// "N stars & up": clicking the already-active star count clears back to "any rating",
// same toggle-off feel as Same Beans. minEnjoyment is inclusive on the bridge
// (enjoyment >= value), so starsToEnjoyment(n) is exactly the threshold "n stars & up" means.
function setupShotRatingFilter() {
  const container = document.getElementById('dye-filter-rating');
  const label = document.getElementById('dye-filter-rating-label');
  if (!container) return { clear() {} };
  let active = 0;

  function paint() {
    container.querySelectorAll('.dye-filter-star').forEach(star => {
      const idx = parseInt(star.getAttribute('data-index'));
      if (idx <= active) { star.setAttribute('fill', 'var(--mimoja-blue)'); star.setAttribute('stroke', 'var(--mimoja-blue)'); }
      else { star.setAttribute('fill', 'none'); star.setAttribute('stroke', 'var(--profile-button-outline-color)'); }
    });
    if (label) label.textContent = active ? (active + '★ & up') : '';
  }

  container.querySelectorAll('.dye-filter-star').forEach(star => {
    star.addEventListener('click', () => {
      const idx = parseInt(star.getAttribute('data-index'));
      active = active === idx ? 0 : idx;
      paint();
      dsfSelection.rating = active ? { label: active + '★ & up', param: { minEnjoyment: starsToEnjoyment(active) } } : null;
      applyShotFilters().catch(e => console.warn(e));
    });
  });

  return { clear() { active = 0; paint(); } };
}

function setupShotFilterFields() {
  const clearBtn = document.getElementById('dye-shot-filter-clear');
  dsfFieldHandles.rating = setupShotRatingFilter();

  DSF_FIELDS.forEach(([field, loadOptions]) => {
    if (!loadOptions) return;
    dsfFieldHandles[field] = setupFilterCombo(
      'dye-filter-' + field + '-input', 'dye-filter-' + field + '-drop', loadOptions,
      (opt) => { dsfSelection[field] = opt; applyShotFilters().catch(e => console.warn(e)); },
      () => { dsfSelection[field] = null; applyShotFilters().catch(e => console.warn(e)); },
    );
  });

  if (clearBtn) clearBtn.addEventListener('click', () => clearShotFilters(true));
}

// The page defines onShotFilter(filter): reload its shot list for filter (null = no filter)
// and redraw. Everything else about the popup lives here.
async function applyShotFilters() {
  // The pick that just landed changes what every OTHER dropdown's facet query returns, so
  // their cached option lists (set in setupFilterCombo) are stale the moment this runs.
  DSF_FIELDS.forEach(([field]) => { const h = dsfFieldHandles[field]; if (h && h.invalidate) h.invalidate(); });
  await onShotFilter(dsfBuildFilter(dsfSearchText));
  updateShotFilterBadge();
}
`;
