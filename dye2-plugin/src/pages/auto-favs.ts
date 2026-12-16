import { devPageShell } from "../utils/dev-shell";
import { devApiScript } from "../utils/dev-api";
import { favDateScript } from "../utils/fav-date";
import { favCardTapScript, cardLongPressScript } from "../utils/fav-card-tap";
import {
  sortSidebarCss, sortSidebarHtml, sortSidebarScript,
  pickerCardCss, pickerHeaderHtml,
} from "../utils/shared-components";
import { ratingSortScript, useSortScript } from "../utils/recipe-sort";

const TAB_KEYS = ['beans', 'recipe', 'profile', 'grinder'];
const TAB_LABELS = ['Beans', 'Recipe', 'Profile', 'Grinder'];

// The sort rail, header and card grid for this page. select-recipe.ts copies the card shape (recipeCardCss).
const gridStyles = `
  ${sortSidebarCss()}
  ${pickerCardCss()}
  /* Figma 2386:669 colours. Page-scoped values so the shared picker helpers and other pages
     are untouched: page = Background.Primary (white, the host's --box-color), header and
     cards = Background.Secondary (--bgmain-color), the rest have no host variable that
     resolves to them so they carry the Figma hex directly. */
  .afav {
    --af-page: var(--box-color, #FFFFFF);
    --af-surface: var(--bgmain-color, #F6F8FA);
    --af-border: var(--box-border);
    --af-text: var(--ink);
    --af-action: var(--mimoja-blue, #385A92);
    --af-tab-stroke: var(--chip-stroke);
    --af-tab-text: var(--chip-text);
  }
  html, body { background: var(--box-color, #FFFFFF); }
  .afav { background: var(--af-page); }
  .afav-header > div { background: var(--af-surface); border-bottom: 1px solid var(--af-border); }
  .afav-header h1, .afav-header #dye-cancel-btn { color: var(--af-text); }
  .afav-header #dye-confirm-btn { background: var(--af-action); color: var(--on-accent); }
  /* "Sort by" label and the 1px divider between the sort rail and the grid. */
  #dye-sort-sidebar { border-right: 1px solid var(--af-border); align-items: center; width: 302px; padding: 30px 0 0; }
  #dye-sort-sidebar::before {
    content: 'Sort by'; font-family: 'Inter', sans-serif; font-weight: 700; font-size: 24px;
    color: var(--af-action); text-align: center; padding-bottom: 10px;
  }
  /* Figma cards: surface fill, 1px border, centred title / sub / divider / date, no side padding
     so the divider runs edge to edge. */
  #dye-cards-grid .dye-card {
    background: var(--af-surface); border-color: var(--af-border); padding: 0; min-height: 225px;
    justify-content: flex-start; align-items: stretch; text-align: center;
    border-radius: 15px; overflow: hidden;
  }
  #dye-cards-grid .dye-card.dye-card-add { background: var(--af-page); border-color: var(--af-action); justify-content: center; align-items: center; }
  #dye-cards-grid .dye-card.dye-card-selected { background: var(--af-action); border-color: var(--af-action); }
  #dye-cards-grid .dye-card-divider { border-top-color: var(--af-border); }
  /* The native bar ran most of the column and read as a page divider, so it is hidden
     (scrollbar-width for the standard engines, ::-webkit-scrollbar for the tablet's
     Chromium WebView, which ignores the former) and replaced by #dye-cards-thumb. */
  #dye-cards-container { scrollbar-width: none; }
  #dye-cards-container::-webkit-scrollbar { display: none; }
  /* Fixed-length indicator: never taller than CARDS_THUMB_MAX of the column, so a long list
     cannot draw a long bar. Position, not length, says where you are. */
  #dye-cards-thumb {
    position: absolute; right: 4px; width: 6px; border-radius: 3px;
    background: var(--af-border); pointer-events: none;
  }
  .fav-card-head { flex: 1; display: flex; flex-direction: column; justify-content: center; padding: 8px 16px; }
  .fav-card-title { font-size: 24px; font-weight: 600; line-height: 1.2; color: var(--af-text); }
  .fav-card-sub   { font-size: 24px; font-weight: 400; line-height: 1.2; color: var(--af-text); margin-top: 12px; }
  .fav-card-date  { font-size: 24px; font-weight: 400; line-height: 1.2; color: var(--af-text); padding: 12px 16px; }
  #dye-cards-grid .dye-card-divider { margin: 0; }
  .dye-card.dye-card-selected .fav-card-title,
  .dye-card.dye-card-selected .fav-card-sub,
  .dye-card.dye-card-selected .fav-card-date { color: var(--on-accent); }
  .fav-group-header {
    grid-column: 1 / -1;
    font-family: 'Inter', sans-serif; font-weight: 700; font-size: 24px;
    color: var(--af-action); padding: 10px 2px 0;
  }
`;

const styles = gridStyles + `
  /* Figma 2386:669 (x0.75): "Group recent favourites by" label left, four 225x60 tabs right. */
  .dye-tab-strip {
    display: flex; align-items: center; justify-content: space-between; padding: 18px 20px 0 0;
  }
  .dye-tab-label {
    font-family: 'Inter', sans-serif; font-weight: 700; font-size: 24px;
    color: var(--af-action); white-space: nowrap;
  }
  .dye-tab-group { display: flex; gap: 15px; }
  .dye-tab-btn {
    width: 225px; height: 60px; border-radius: 15px;
    font-family: 'Inter', sans-serif; font-weight: 600; font-size: 21px;
    border: 2px solid var(--af-tab-stroke);
    background: var(--af-page); color: var(--af-tab-text);
    cursor: pointer; white-space: nowrap;
  }
  .dye-tab-btn.active {
    background: var(--af-action); border-color: var(--af-action); color: var(--on-accent);
  }
`;

const content = `
<div class="afav overflow-hidden flex-grow flex flex-col">
  <div class="afav-header">${pickerHeaderHtml('DYE Auto Favourites', 'CONFIRM')}</div>
  <div class="flex flex-1 overflow-hidden">
    ${sortSidebarHtml()}
    <div class="flex flex-col flex-1 overflow-hidden px-[20px] relative">
      <div class="dye-tab-strip shrink-0" id="dye-tab-strip">
        <div class="dye-tab-label">Group recent favourites by</div>
        <div class="dye-tab-group">
          ${TAB_KEYS.map((k, i) => `<button class="dye-tab-btn${i === 0 ? ' active' : ''}" data-tab="${k}">${TAB_LABELS[i]}</button>`).join('')}
        </div>
      </div>
      <div id="dye-cards-container" class="flex-1 overflow-y-auto pt-[20px] pr-[20px] pb-[20px]">
        <div id="dye-cards-grid" class="grid grid-cols-3 gap-[30px]"></div>
      </div>
      <!-- Our own scroll indicator; the native bar is hidden in CSS. See updateCardsThumb. -->
      <div id="dye-cards-thumb" hidden></div>
    </div>
  </div>
</div>
`;

const pageScript = `
${sortSidebarScript}
${favDateScript}
${favCardTapScript}
${cardLongPressScript}
${ratingSortScript}

let favsCache = [];    // saved favourites
let recentsCache = []; // auto: true entries computed from shot history; shown in the same grid
let selectedFavId = null;
let currentSort = 'recent';
let currentTab  = 'beans';
// shotIndex.tail for the Rating sort; not an array -> null and Rating keeps list order.
let shotTail = null;

function sortFavs(favs, sortKey) {
  const s = [...favs];
  switch (sortKey) {
    case 'recent':    s.sort((a, b) => new Date(b.capturedAt || 0) - new Date(a.capturedAt || 0)); break;
    case 'oldest':    s.sort((a, b) => new Date(a.capturedAt || 0) - new Date(b.capturedAt || 0)); break;
    case 'az':        s.sort((a, b) => (a.title || '').localeCompare(b.title || '')); break;
    case 'za':        s.sort((a, b) => (b.title || '').localeCompare(a.title || '')); break;
    // Shots in the favourite's own coffee + profile + grinder group (the key Rating matches by).
    case 'most-used':
    case 'least-used':
      return sortByUse(s, shotTail, f => [favouriteGroupKey(f, shotTail || [])], k => k, sortKey === 'least-used' ? 'asc' : 'desc');
    case 'rating':    return shotTail ? sortByMeanRating(s, shotTail, f => favouriteGroupKey(f, shotTail), t => t.key) : s;
  }
  return s;
}


// Bean batches, fetched once per page load by loadRoastDates(); cards render first with
// the plain date and are redrawn once it lands.
let allBatches = [];
function favRoastDate(fav) {
  return resolveRoastDate(fav && fav.snapshot && fav.snapshot.beanBatchId, allBatches);
}
function favDateLine(fav) { return formatFavDate(fav.capturedAt, favRoastDate(fav)); }

async function loadRoastDates() {
  const batches = await fetch(API_BASE_URL + '/bean-batches').then(r => r.ok ? r.json() : []);
  allBatches = Array.isArray(batches) ? batches : [];
}

function selectCard(card, fav) {
  document.querySelectorAll('.dye-card').forEach(c => c.classList.remove('dye-card-selected'));
  card.classList.add('dye-card-selected');
  selectedFavId = fav.id;
  const confirmBtn = document.getElementById('dye-confirm-btn');
  if (confirmBtn) confirmBtn.classList.remove('opacity-50');
}

function openEditPage(favId) {
  sessionStorage.setItem('dye_editAutoFavId', favId);
  window.location.href = 'auto-fav-edit';
}

function syncConfirmButton() {
  const confirmBtn = document.getElementById('dye-confirm-btn');
  if (confirmBtn) confirmBtn.classList.toggle('opacity-50', !selectedFavId);
}

function renderCards(favs) {
  const grid = document.getElementById('dye-cards-grid');
  if (!grid) return;
  grid.innerHTML = '';

  // Group by the active tab dimension; one full-width header per group.
  const groups = new Map();
  favs.forEach(fav => {
    const k = groupKeyOf(fav);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(fav);
  });

  groups.forEach((items, key) => {
    const header = document.createElement('div');
    header.className = 'fav-group-header';
    header.textContent = key;
    grid.appendChild(header);

    items.forEach(fav => {
      const card = document.createElement('div');
      const isSelected = fav.id === selectedFavId;
      card.className = 'dye-card' + (isSelected ? ' dye-card-selected' : '');
      const title = fav.title || fav.snapshot?.coffeeName || 'Untitled Favourite';
      const sub = fav.auto ? (fav.subtitle || '') : (fav.snapshot?.coffeeRoaster || '');
      const dateStr = favDateLine(fav);
      card.innerHTML =
        '<div class="fav-card-head"><div class="fav-card-title">' + esc(title) + '</div>' +
        (sub ? '<div class="fav-card-sub">' + esc(sub) + '</div>' : '') + '</div>' +
        (dateStr ? '<hr class="dye-card-divider"><div class="fav-card-date">' + esc(dateStr) + '</div>' : '');
      // First tap selects; tapping the selected card again, or a 500ms long-press, opens
      // auto-fav-edit. For a recent (auto) that page opens pre-filled and SAVE creates a
      // new saved favourite. Press handling is attachCardLongPress.
      card.addEventListener('click', () => {
        if (decideCardTap(selectedFavId, fav.id) === 'edit') openEditPage(fav.id);
        else selectCard(card, fav);
      });
      attachCardLongPress(card, () => openEditPage(fav.id));
      grid.appendChild(card);
    });
  });

  // ADD NEW auto-fav card — not in Figma; kept, but last so it never displaces a favourite.
  const addCard = document.createElement('div');
  addCard.className = 'dye-card dye-card-add';
  addCard.innerHTML = '<span>ADD NEW FAVOURITE</span><svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="var(--mimoja-blue)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>';
  addCard.addEventListener('click', () => {
    sessionStorage.removeItem('dye_editAutoFavId');
    window.location.href = '/api/v1/plugins/dye2.reaplugin/auto-fav-edit';
  });
  grid.appendChild(addCard);
  updateCardsThumb();
}

// Scroll indicator for the card column. Length is the usual proportional thumb CLAMPED to
// CARDS_THUMB_MAX of the column (and a floor so it never vanishes), because a native bar on a
// long list drew a strip down the whole page. Measured in the container's own pixels, which the
// dev-shell transform scales along with everything else, so no scale maths is needed here.
const CARDS_THUMB_MAX = 0.15;
const CARDS_THUMB_MIN_PX = 40;
function updateCardsThumb() {
  const box = document.getElementById('dye-cards-container');
  const thumb = document.getElementById('dye-cards-thumb');
  if (!box || !thumb) return;
  const track = box.clientHeight;
  const hidden = box.scrollHeight - track;
  if (hidden <= 1) { thumb.hidden = true; return; }
  const len = Math.max(CARDS_THUMB_MIN_PX, Math.min(track * CARDS_THUMB_MAX, track * (track / box.scrollHeight)));
  const frac = Math.min(1, Math.max(0, box.scrollTop / hidden));
  thumb.hidden = false;
  thumb.style.height = len + 'px';
  thumb.style.top = (box.offsetTop + frac * (track - len)) + 'px';
}

// Which snapshot field the tab strip groups by.
function groupKeyOf(fav) {
  const snp = fav.snapshot || {};
  switch (currentTab) {
    case 'beans':   return snp.coffeeName   || 'Other';
    case 'recipe':  return fav.beverage     || fav.title || 'Other';
    case 'profile': return snp.profileTitle || snp.profileId || 'Other';
    case 'grinder': return snp.grinderModel || snp.grinderId || 'Other';
    default:        return 'Other';
  }
}

function render() {
  const all = [...recentsCache, ...favsCache];
  // A recent's id embeds its newest shot, so a refresh can retire the selected one.
  if (selectedFavId && !all.some(f => f.id === selectedFavId)) selectedFavId = null;
  renderCards(sortFavs(all, currentSort));
  syncConfirmButton();
}

function setupTabs() {
  document.getElementById('dye-tab-strip')?.querySelectorAll('.dye-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.dye-tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentTab = btn.dataset.tab;
      render();
    });
  });
}

async function initAutoFavs() {
  setupTabs();
  setupSortButtons(sort => { currentSort = sort; render(); });

  document.getElementById('dye-cards-container')?.addEventListener('scroll', updateCardsThumb);
  window.addEventListener('resize', updateCardsThumb);

  // ?return= means Streamline opened this page: it is on another origin, so nothing there or
  // here would pick up a stored id -- apply now and go back by URL. Without it a DYE2 page
  // (dashboard, recipe-edit) is behind us and takes the pick on return.
  const returnTo = new URLSearchParams(location.search).get('return');
  let applying = false;
  document.getElementById('dye-cancel-btn')?.addEventListener('click', () => {
    if (returnTo) window.location.href = returnTo; else window.history.back();
  });
  document.getElementById('dye-confirm-btn')?.addEventListener('click', async () => {
    if (!selectedFavId) return;
    if (!returnTo) {
      sessionStorage.setItem('dye_selectedAutoFavId', selectedFavId);
      window.history.back();
      return;
    }
    const fav = [...recentsCache, ...favsCache].find(f => f.id === selectedFavId);
    if (!fav || applying) return;
    applying = true;
    try {
      sessionStorage.removeItem('dye_selectedAutoFavId');
      await applyFavouriteWorkflow(fav);
    } catch (e) {
      console.error('apply favourite failed:', e);
      applying = false;
      document.getElementById('dye-confirm-btn').innerHTML = '<span>FAILED — TAP TO RETRY</span>';
      return;
    }
    const url = new URL(returnTo, window.location.href);
    url.searchParams.set('dyeApplied', fav.auto ? 'other' : 'favourite:' + fav.id);
    window.location.href = url.toString();
  });

  try {
    const result = await getAutoFavourites().catch(() => []);
    const all = Array.isArray(result) ? result : (result && result.items ? result.items : []);
    recentsCache = all.filter(f => f && f.auto).sort((a, b) => (a.recentRank || 0) - (b.recentRank || 0));
    favsCache = all.filter(f => !(f && f.auto));
  } catch (e) {
    console.warn('Auto favourites endpoint not available yet:', e);
    recentsCache = [];
    favsCache = [];
  }

  try {
    const res = await fetch(API_BASE_URL + '/store/' + DYE_KV_NS + '/shotIndex');
    if (res.ok) { const idx = await res.json(); if (idx && Array.isArray(idx.tail)) shotTail = idx.tail; }
  } catch (e) { shotTail = null; }

  render();

  // Roast dates come from the bean batches the favourites point at; fetched once, and
  // the cards are redrawn only if any came back. A failure just keeps the plain date.
  loadRoastDates().then(() => render()).catch(e => console.warn('Could not load roast dates:', e));

  // Recompute recents from the latest shot history in the background — same round
  // trip the dashboard and auto-fav-edit take — then re-render the grid
  // once it lands. Never blocks the first paint on this round trip; worst case the
  // page briefly shows whatever recents the last refresh already wrote.
  fetch('/api/v1/plugins/dye2.reaplugin/recent-favs', { method: 'POST' })
    .then(() => getAutoFavourites())
    .then(result => {
      const all = Array.isArray(result) ? result : (result && result.items ? result.items : []);
      recentsCache = all.filter(f => f && f.auto).sort((a, b) => (a.recentRank || 0) - (b.recentRank || 0));
      render();
    })
    .catch(e => console.warn('Could not refresh recent auto-favourites:', e));
}

initAutoFavs().catch(e => console.error('initAutoFavs failed:', e));

// Returning via history.back() after saving a favourite can restore this list frozen
// from bfcache, so init never re-runs and a newly saved favourite is missing — reload
// to re-fetch. Mirrors the dashboard and recipe-edit pages.
window.addEventListener('pageshow', function(e) { if (e.persisted) window.location.reload(); });
`;

export function renderAutoFavsPage(request: HttpRequest): HttpResponse {
  return {
    requestId: request.requestId,
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
    body: devPageShell("Auto Favourites", content, styles, [devApiScript, useSortScript, pageScript]),
  };
}
