import { devPageShell } from "../utils/dev-shell";
import { devApiScript } from "../utils/dev-api";
import { SKIN_LOCATIONS, STRIP_ITEMS } from "../utils/skin-names";

// Where Streamline's main page shows the loaded coffee and grinder names. The choice is the
// KV key `skinDisplay` ({ location }); plugin.ts `skin` reads it on every skin read.

const styles = `
  .dye-opt {
    width: 100%; border-radius: 15px; padding: 18px 24px; cursor: pointer; user-select: none;
    background: var(--box-color); border: 2px solid var(--profile-button-outline-color);
    color: var(--text-primary); font-family: 'Inter', sans-serif; text-align: left;
  }
  .dye-opt.dye-opt-on { border-color: var(--mimoja-blue); }
  .dye-opt-name { font-size: 22px; font-weight: 600; }
  .dye-opt.dye-opt-on .dye-opt-name { color: var(--mimoja-blue); }
  .dye-opt-sub { font-size: 18px; opacity: 0.7; margin-top: 4px; }
  .dye-opt-error { color: var(--danger-text); font-size: 18px; }

  /* Preview: a schematic of Streamline's main page, not a screenshot. Only the parts a name
     can land on are drawn; the selected location's surfaces are shown, the rest hidden. */
  .pv-wrap { font-family: 'Inter', sans-serif; color: var(--text-primary); }
  .pv-caption { font-size: 18px; opacity: 0.7; margin-top: 10px; }
  .pv {
    border: 2px solid var(--profile-button-outline-color); border-radius: 18px; overflow: hidden;
    background: var(--bgmain-color); font-size: 21px;
  }
  .pv-header {
    display: flex; align-items: center; gap: 10px; padding: 12px 18px; height: 80px;
    background: var(--box-color); border-bottom: 1px solid var(--profile-button-outline-color);
  }
  .pv-ghost { height: 40px; border-radius: 9999px; background: var(--field-bg); }
  .pv-dot { width: 40px; height: 40px; border-radius: 9999px; background: var(--field-bg); }
  .pv-body { display: grid; grid-template-columns: 4fr 8fr; }
  .pv-left { padding: 18px 16px; display: flex; flex-direction: column; gap: 22px; border-right: 1px solid var(--profile-button-outline-color); }
  .pv-tile { display: grid; grid-template-columns: 78px 1fr; align-items: start; gap: 6px; }
  .pv-label { font-weight: 700; padding-top: 6px; }
  .pv-ctrl { display: flex; flex-direction: column; align-items: center; }
  .pv-ctrl-row { display: flex; align-items: center; gap: 6px; width: 100%; justify-content: space-between; }
  .pv-btn { width: 40px; height: 40px; border-radius: 8px; background: var(--field-bg); display: flex; align-items: center; justify-content: center; font-weight: 700; opacity: 0.8; }
  .pv-val { font-weight: 700; }
  .pv-right { display: flex; flex-direction: column; min-width: 0; }
  .pv-info { display: flex; gap: 18px; padding: 12px 16px; border-bottom: 1px solid var(--profile-button-outline-color); font-weight: 600; white-space: nowrap; overflow: hidden; }
  .pv-info span { opacity: 0.55; }
  .pv-chart { flex: 1; padding: 14px; }
  .pv-chart svg { width: 100%; height: 100%; height: 200px; }

  /* The name surfaces. */
  .pv-name { display: none; color: var(--mimoja-blue); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .pv-line { font-size: 17px; max-width: 100%; grid-column: 1 / -1; }
  .pv-hint { font-size: 17px; margin-top: 4px; padding: 1px 8px; border-radius: 9999px; border: 1.5px solid var(--mimoja-blue); max-width: 100%; }
  .pv-hbtn { flex-direction: column; justify-content: center; padding: 2px 14px; height: 60px; border-radius: 14px; border: 2px solid var(--mimoja-blue); max-width: 300px; line-height: 1.2; }
  .pv-hbtn small { font-size: 16px; font-weight: 500; opacity: 0.8; overflow: hidden; text-overflow: ellipsis; }
  .pv-strip { gap: 28px; }
  .pv-info.pv-strip span { opacity: 1; }
  .pv-strip b { color: var(--mimoja-blue); }
  .pv-strip i { font-style: normal; color: var(--text-primary); }

  /* Info row item list: on/off, then move up/down within the on items. */
  .dye-hidden { display: none !important; }
  .dye-si {
    display: flex; align-items: center; gap: 14px; padding: 8px 14px; border-radius: 12px;
    background: var(--box-color); border: 1px solid var(--profile-button-outline-color);
    font-family: 'Inter', sans-serif; font-size: 20px; color: var(--text-primary);
  }
  .dye-si:not(.dye-si-on) .dye-si-name { opacity: 0.5; }
  .dye-si-name { flex: 1; font-weight: 600; }
  .dye-si-check {
    width: 36px; height: 36px; border-radius: 8px; border: 2px solid var(--profile-button-outline-color);
    background: transparent; color: var(--on-accent); font-size: 22px; font-weight: 700; cursor: pointer;
  }
  .dye-si-on .dye-si-check { background: var(--mimoja-blue); border-color: var(--mimoja-blue); }
  .dye-si-move {
    width: 48px; height: 40px; border-radius: 10px; border: none; background: var(--field-bg);
    color: var(--text-primary); font-size: 18px; cursor: pointer;
  }
  .dye-si-move:disabled { opacity: 0.25; cursor: default; }
  .pv[data-loc="tile-line"] .pv-line,
  .pv[data-loc="tile-hint"] .pv-hint { display: block; }
  .pv[data-loc="header"] .pv-hbtn { display: flex; }
  .pv-info.pv-strip { display: none; }
  .pv[data-loc="strip"] .pv-info.pv-strip { display: flex; }
  .pv[data-loc="strip"] .pv-info.pv-normal { display: none; }
`;

const options = SKIN_LOCATIONS.map(
  (o) => `
    <button class="dye-opt" data-loc="${o.id}">
      <div class="dye-opt-name">${o.label}</div>
      <div class="dye-opt-sub">${o.sub}</div>
    </button>`,
).join("");

// One left-column row: label (a tile-line goes under it), then - value + (a tile-hint under the value).
const tile = (label: string, value: string, name?: "coffee" | "grinder") => `
      <div class="pv-tile">
        <div class="pv-label">${label}</div>
        <div class="pv-ctrl">
          <div class="pv-ctrl-row"><span class="pv-btn">-</span><span class="pv-val">${value}</span><span class="pv-btn">+</span></div>
          ${name ? `<span class="pv-name pv-hint" data-name="${name}" data-max="24"></span>` : ""}
        </div>
        ${name ? `<span class="pv-name pv-line" data-name="${name}" data-max="40"></span>` : ""}
      </div>`;

const preview = `
  <div class="pv-wrap">
    <div id="dye-pv" class="pv" data-loc="off">
      <div class="pv-header">
        <span class="pv-ghost" style="width:110px"></span>
        <span class="pv-ghost" style="width:110px"></span>
        <span class="pv-ghost" style="width:110px"></span>
        <span style="flex:1"></span>
        <span class="pv-name pv-hbtn"><span class="pv-name" style="display:block;color:inherit" data-name="coffee" data-max="24"></span><small data-name="grinder" data-max="40"></small></span>
        <span class="pv-dot"></span><span class="pv-dot"></span>
      </div>
      <div class="pv-body">
        <div class="pv-left">
          ${tile("Grind", "6.5", "grinder")}
          ${tile("Dose", "18g", "coffee")}
          ${tile("Drink", "36g")}
          ${tile("Brew", "93°")}
        </div>
        <div class="pv-right">
          <div class="pv-info pv-normal"><span>Water 92°</span><span>Steam 140°</span><span>Tank 1.2 l</span><span>9:41</span><span>0.0 g</span></div>
          <div id="dye-pv-strip" class="pv-info pv-strip"></div>
          <div class="pv-chart">
            <svg viewBox="0 0 300 120" preserveAspectRatio="none" fill="none" stroke-width="2">
              <polyline points="0,115 40,110 70,40 140,35 220,45 300,50" stroke="var(--dye-chart-green)"/>
              <polyline points="0,118 40,100 70,70 140,72 220,78 300,82" stroke="var(--dye-chart-blue)"/>
            </svg>
          </div>
        </div>
      </div>
    </div>
    <div id="dye-pv-caption" class="pv-caption"></div>
  </div>`;

const content = `
<div class="bg-[var(--bgmain-color)] overflow-hidden flex-grow flex flex-col">
  <div class="flex justify-between items-center px-[38px] border-b border-[var(--profile-button-outline-color)] bg-[var(--box-color)] h-[134px] shrink-0">
    <h1 class="text-[36px] font-bold text-[var(--text-primary)]">Main Page Display</h1>
    <button id="dye-done-btn" class="flex items-center justify-center h-[60px] px-[30px] rounded-[9999px] font-bold text-[24px] bg-[var(--mimoja-blue)] text-[var(--on-accent)] cursor-pointer">
      DONE
    </button>
  </div>
  <div class="flex-1 overflow-y-auto pt-[28px] px-[38px] pb-[28px] flex gap-[38px] items-start">
    <div class="flex flex-col gap-[16px] w-[520px] shrink-0">
      <div class="text-[20px] text-[var(--text-primary)]">Show the loaded coffee and grinder names on Streamline's main page:</div>
      ${options}
      <div id="dye-strip-items" class="dye-hidden">
        <div class="text-[20px] font-semibold text-[var(--text-primary)] mb-[8px]">Info row items</div>
        <div id="dye-strip-list" class="flex flex-col gap-[8px]"></div>
      </div>
      <div id="dye-opt-error" class="dye-opt-error"></div>
    </div>
    <div class="flex-1 min-w-0">${preview}</div>
  </div>
</div>
`;

const pageScript = `
const SKIN_KEY_URL = API_BASE_URL + '/store/dye2.reaplugin/skinDisplay';
const STRIP_ITEMS = ${JSON.stringify(STRIP_ITEMS)};
const DEFAULT_STRIP = STRIP_ITEMS.map(i => i.id);
// Sample values for the stock readings in the preview; the names are the live ones.
const SAMPLE = { waterTemp: '92°', steamTemp: '140°', tank: '1.2 l', clock: '9:41', weight: '0.0 g' };

let loc = 'off';
let strip = DEFAULT_STRIP.slice(); // the info row's items that are on, in order
let names = { coffee: 'Kieni AA', grinder: 'Niche Zero' };

const itemLabel = id => (STRIP_ITEMS.find(i => i.id === id) || {}).label || id;

function markSelected() {
  document.querySelectorAll('.dye-opt').forEach(b => b.classList.toggle('dye-opt-on', b.dataset.loc === loc));
  const pv = document.getElementById('dye-pv');
  if (pv) pv.dataset.loc = loc;
  document.getElementById('dye-strip-items').classList.toggle('dye-hidden', loc !== 'strip');
}

function paintNames() {
  document.querySelectorAll('#dye-pv [data-name]').forEach(el => {
    el.textContent = names[el.dataset.name].slice(0, Number(el.dataset.max) || 40);
  });
}

// The on items first (their order), then the off ones (stock order).
function renderStripItems() {
  const list = document.getElementById('dye-strip-list');
  const rows = strip.concat(DEFAULT_STRIP.filter(id => !strip.includes(id)));
  list.innerHTML = rows.map(id => {
    const on = strip.includes(id), i = strip.indexOf(id);
    return '<div class="dye-si' + (on ? ' dye-si-on' : '') + '">' +
      '<button class="dye-si-check" data-act="toggle" data-id="' + id + '">' + (on ? '✓' : '') + '</button>' +
      '<span class="dye-si-name">' + esc(itemLabel(id)) + '</span>' +
      '<button class="dye-si-move" data-act="up" data-id="' + id + '"' + (on && i > 0 ? '' : ' disabled') + '>▲</button>' +
      '<button class="dye-si-move" data-act="down" data-id="' + id + '"' + (on && i < strip.length - 1 ? '' : ' disabled') + '>▼</button>' +
    '</div>';
  }).join('');
  document.getElementById('dye-pv-strip').innerHTML = strip.map(id =>
    id === 'coffee' || id === 'grinder'
      ? '<span>' + itemLabel(id) + ' <b data-name="' + id + '" data-max="16"></b></span>'
      : '<span>' + itemLabel(id) + ' <i>' + SAMPLE[id] + '</i></span>').join('');
  paintNames();
}

async function save(next) {
  const err = document.getElementById('dye-opt-error');
  err.textContent = '';
  const prev = { loc, strip };
  loc = next.loc; strip = next.strip;
  markSelected(); renderStripItems();
  try {
    const res = await fetch(SKIN_KEY_URL, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ location: loc, strip }),
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
  } catch (e) {
    loc = prev.loc; strip = prev.strip;
    markSelected(); renderStripItems();
    err.textContent = 'Save failed: ' + e.message;
  }
}

// The preview's names: what is loaded now, cut to each surface's limit as the skin cuts them.
async function loadPreviewNames() {
  let ctx = {};
  try {
    const res = await fetch(API_BASE_URL + '/workflow');
    if (res.ok) ctx = ((await res.json()) || {}).context || {};
  } catch (e) { console.warn('workflow read failed', e); }
  const live = { coffee: (ctx.coffeeName || '').trim(), grinder: (ctx.grinderModel || '').trim() };
  names = { coffee: live.coffee || 'Kieni AA', grinder: live.grinder || 'Niche Zero' };
  paintNames();
  document.getElementById('dye-pv-caption').textContent = live.coffee || live.grinder
    ? 'Preview with what is loaded now. A missing name is left off the main page.'
    : 'Preview with sample names: no coffee or grinder is loaded right now.';
}

async function initializeDisplaySettings() {
  try {
    const res = await fetch(SKIN_KEY_URL);
    const val = res.ok ? await res.json() : null;
    if (val && typeof val.location === 'string') loc = val.location;
    if (val && Array.isArray(val.strip)) strip = val.strip.filter((id, i) => DEFAULT_STRIP.includes(id) && val.strip.indexOf(id) === i);
  } catch (e) { console.warn('skinDisplay read failed', e); }
  markSelected();
  renderStripItems();
  loadPreviewNames();

  document.querySelectorAll('.dye-opt').forEach(btn =>
    btn.addEventListener('click', () => save({ loc: btn.dataset.loc, strip })));

  document.getElementById('dye-strip-list').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const id = b.dataset.id, i = strip.indexOf(id), next = strip.slice();
    if (b.dataset.act === 'toggle') { if (i >= 0) next.splice(i, 1); else next.push(id); }
    else { const j = b.dataset.act === 'up' ? i - 1 : i + 1; [next[i], next[j]] = [next[j], next[i]]; }
    save({ loc, strip: next });
  });

  document.getElementById('dye-done-btn')?.addEventListener('click', () => window.history.back());
}

initializeDisplaySettings().catch(e => console.error('initializeDisplaySettings failed:', e));
`;

export function renderDisplaySettingsPage(request: HttpRequest): HttpResponse {
  return {
    requestId: request.requestId,
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
    body: devPageShell("Main Page Display", content, styles, [devApiScript, pageScript]),
  };
}
