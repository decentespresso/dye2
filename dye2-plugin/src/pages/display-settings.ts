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

  /* Preview: Streamline's main page (index.html), drawn at its own 1280x800 layout and scaled
     to the panel by fitPreview(). Pixel values are the skin's, read off the real page. */
  .pv-wrap { font-family: 'Inter', sans-serif; }
  .pv-caption { font-size: 18px; color: var(--text-primary); opacity: 0.7; margin-top: 10px; }
  .pv-frame { position: relative; width: 100%; overflow: hidden; border-radius: 14px;
    border: 2px solid var(--profile-button-outline-color); box-shadow: 0 6px 24px rgba(0,0,0,0.08); }
  .pv { position: absolute; top: 0; left: 0; width: 1280px; height: 800px; transform-origin: top left;
    background: var(--box-color); color: var(--text-primary); font-size: 15px; display: flex; flex-direction: column; }
  .pv-header { height: 110px; flex-shrink: 0; display: flex; align-items: center; gap: 10px; padding: 0 12px;
    background: var(--bgmain-color); border-bottom: 1px solid var(--profile-button-outline-color); }
  .pv-pfr { display: flex; flex-direction: column; gap: 4px; margin-right: 4px; }
  .pv-pfr span { width: 28px; height: 28px; border-radius: 9999px; display: flex; align-items: center; justify-content: center;
    font-size: 14px; font-weight: 700; color: var(--mimoja-blue); background: var(--button-grey); }
  .pv-pfr span.on { background: var(--mimoja-blue); color: var(--on-accent); }
  .pv-fav { flex: 0 1 150px; min-width: 0; height: 60px; border-radius: 10px; border: 1.5px solid var(--profile-button-outline-color);
    background: var(--box-color); color: var(--mimoja-blue); font-size: 15px; font-weight: 500; line-height: 18px;
    display: flex; align-items: center; justify-content: center; text-align: center; padding: 0 8px; overflow: hidden; }
  .pv-fav.on { background: var(--mimoja-blue); color: var(--on-accent); border-color: var(--mimoja-blue); font-weight: 600; }
  .pv-sys { height: 36px; padding: 0 20px; border-radius: 9999px; border: 1.5px solid var(--mimoja-blue);
    color: var(--mimoja-blue); font-size: 15px; font-weight: 500; display: flex; align-items: center; }
  .pv-sq { width: 32px; height: 32px; border-radius: 6px; border: 1.5px solid var(--mimoja-blue); }
  .pv-body { flex: 1; display: grid; grid-template-columns: 320px 1fr; min-height: 0; }
  .pv-left { background: var(--bgmain-color); border-right: 1px solid var(--profile-button-outline-color); overflow: hidden; }
  .pv-sec { padding: 14px 18px 12px 25px; border-bottom: 1px solid var(--profile-button-outline-color); display: flex; flex-direction: column; gap: 12px; }
  .pv-tile { display: grid; grid-template-columns: 100px 1fr; align-items: center; }
  .pv-label { font-size: 17px; font-weight: 700; color: var(--mimoja-blue); align-self: center; }
  .pv-ctrl { display: grid; grid-template-columns: 48px 1fr 48px; align-items: center; justify-items: center; }
  .pv-btn { width: 48px; height: 48px; border-radius: 10px; background: var(--button-grey);
    display: flex; align-items: center; justify-content: center; font-size: 22px; color: var(--text-primary); }
  .pv-mid { display: flex; flex-direction: column; align-items: center; }
  .pv-val { font-size: 17px; font-weight: 700; }
  .pv-sub { font-size: 12px; font-weight: 600; }
  .pv-presets { display: flex; justify-content: space-between; font-size: 13px; color: var(--text-primary-disabled); padding-right: 6px; }
  .pv-right { display: flex; flex-direction: column; min-width: 0; }
  .pv-top { padding: 18px 26px 10px; border-bottom: 1px solid var(--profile-button-outline-color); }
  .pv-title { display: flex; align-items: center; gap: 12px; }
  .pv-title b { font-size: 20px; color: var(--mimoja-blue); }
  .pv-ib { width: 46px; height: 28px; border-radius: 6px; border: 1.5px solid var(--profile-button-outline-color); }
  .pv-ready { margin-left: auto; font-size: 20px; font-weight: 700; color: #0CA581; }
  .pv-info { display: flex; align-items: center; gap: 16px; margin-top: 12px; font-size: 14px; white-space: nowrap; overflow: hidden; }
  .pv-info span { color: var(--text-primary-disabled); font-weight: 600; }
  .pv-info i { font-style: normal; font-family: 'NotoSansMono', ui-monospace, monospace; font-weight: 600; color: var(--text-primary); }
  .pv-info .pv-push { margin-left: auto; }
  .pv-chart { flex: 1; padding: 12px 26px 12px 20px; min-height: 0; }
  .pv-chart svg { width: 100%; height: 100%; }

  /* The name surfaces, in the skin's own look: a line under the label (like "Time | Flow"), a pill
     under the value, a header button before the system ones, the info row's own cells. */
  .pv-name { display: none; color: var(--mimoja-blue); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .pv-line { font-size: 13px; line-height: 17px; max-width: 100%; }
  .pv-hint { font-size: 12px; line-height: 15px; margin-top: 2px; padding: 0 7px; border-radius: 9999px; border: 1px solid var(--mimoja-blue); max-width: 120px; }
  .pv-hbtn { flex-direction: column; justify-content: center; height: 46px; padding: 0 16px; border-radius: 9999px;
    border: 1.5px solid var(--mimoja-blue); flex-shrink: 0; max-width: 220px; line-height: 17px; font-size: 14px; }
  .pv-sys, .pv-sq { flex-shrink: 0; }
  .pv-hbtn { width: max-content; }
  .pv-hbtn > * { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pv-hbtn small { font-size: 12px; font-weight: 500; }
  .pv-info b { color: var(--mimoja-blue); font-weight: 600; }
  .pv[data-loc="tile-line"] .pv-line,
  .pv[data-loc="tile-hint"] .pv-hint { display: block; }
  .pv[data-loc="header"] .pv-hbtn { display: flex; }
  .pv-info.pv-strip { display: none; }
  .pv[data-loc="strip"] .pv-info.pv-strip { display: flex; }
  .pv[data-loc="strip"] .pv-info.pv-normal { display: none; }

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
`;

const options = SKIN_LOCATIONS.map(
  (o) => `
    <button class="dye-opt" data-loc="${o.id}">
      <div class="dye-opt-name">${o.label}</div>
      <div class="dye-opt-sub">${o.sub}</div>
    </button>`,
).join("");

// One left-column tile as the skin draws it: label (a tile-line goes under it), then - value +
// (a tile-hint goes under the value). `data-v` cells are filled from the live workflow.
const tile = (label: string, v: string, value: string, name?: "coffee" | "grinder", sub = "") => `
        <div class="pv-tile">
          <div><div class="pv-label">${label}</div>${name ? `<span class="pv-name pv-line" data-name="${name}" data-max="40"></span>` : ""}</div>
          <div class="pv-ctrl">
            <span class="pv-btn">&minus;</span>
            <div class="pv-mid"><span class="pv-val" data-v="${v}">${value}</span>${sub ? `<span class="pv-sub" data-v="${v}-sub">${sub}</span>` : ""}
              ${name ? `<span class="pv-name pv-hint" data-name="${name}" data-max="24"></span>` : ""}</div>
            <span class="pv-btn">+</span>
          </div>
        </div>`;

const presets = (vals: string[]) => `<div class="pv-presets">${vals.map((p) => `<span>${p}</span>`).join("")}</div>`;

const preview = `
  <div class="pv-wrap">
    <div id="dye-pv-frame" class="pv-frame">
    <div id="dye-pv" class="pv" data-loc="off">
      <div class="pv-header">
        <div class="pv-pfr"><span>P</span><span>F</span><span class="on">R</span></div>
        <div id="dye-pv-favs" style="display:flex;gap:10px;flex:1;min-width:0">
          ${[1, 2, 3, 4, 5].map(() => `<div class="pv-fav"></div>`).join("")}
        </div>
        <span class="pv-name pv-hbtn"><span data-name="coffee" data-max="24"></span><small data-name="grinder" data-max="40"></small></span>
        <span class="pv-sys">DYE</span><span class="pv-sys">Settings</span><span class="pv-sys">Sleep</span><span class="pv-sq"></span>
      </div>
      <div class="pv-body">
        <div class="pv-left">
          <div class="pv-sec">
            ${tile("Grind", "grind", "6.5", "grinder")}
            ${tile("Dose", "dose", "18.0g", "coffee")}
            ${tile("Drink", "yield", "36.0g", undefined, "(1:2.00)")}
            ${presets(["18:36", "20:40", "18:67", "18:69"])}
          </div>
          <div class="pv-sec">
            ${tile("Brew", "brew", "93°c")}
            ${presets(["75°c", "80°c", "85°c", "92°c"])}
          </div>
          <div class="pv-sec">
            ${tile("Steam", "steam", "15s")}
            ${presets(["15s", "30s", "45s", "67s"])}
          </div>
          <div class="pv-sec" style="border-bottom:none">
            ${tile("Flush", "flush", "5s")}
          </div>
        </div>
        <div class="pv-right">
          <div class="pv-top">
            <div class="pv-title"><b data-v="profile">Profile</b><span class="pv-ib"></span><span class="pv-ib"></span><span class="pv-ready">Ready</span></div>
            <div class="pv-info pv-normal"><span>Water <i>90.0°c</i></span><span>Steam <i>150°c</i></span><span>Tank <i>1453ml</i></span><span>Clock <i data-v="clock">9:41</i></span><span class="pv-push">Weight <i>0.0g</i></span></div>
            <div id="dye-pv-strip" class="pv-info pv-strip"></div>
          </div>
          <div class="pv-chart">
            <svg viewBox="0 0 900 420" preserveAspectRatio="none" fill="none">
              <g stroke="var(--profile-button-outline-color)" stroke-width="1">
                ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => `<line x1="20" x2="900" y1="${10 + i * 38}" y2="${10 + i * 38}"/>`).join("")}
              </g>
              <g stroke-width="2.5">
                <polyline stroke="#FF97A1" points="20,240 120,236 200,224 280,150 360,128 460,122 600,126 900,130"/>
                <polyline stroke="#17C29A" points="20,390 90,380 150,320 230,250 290,200 330,260 380,300 440,210 520,170 640,166 900,174"/>
                <polyline stroke="#0358CF" points="20,380 60,250 110,170 170,150 260,175 320,190 370,330 410,350 470,320 600,312 900,300"/>
                <polyline stroke="#E9D3C3" points="20,390 300,388 400,370 520,330 640,300 760,290 900,286"/>
              </g>
            </svg>
          </div>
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
const SAMPLE = { waterTemp: '90.0°c', steamTemp: '150°c', tank: '1453ml', clock: '9:41', weight: '0.0g' };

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
      : '<span' + (id === 'weight' ? ' class="pv-push"' : '') + '>' + itemLabel(id) + ' <i>' + SAMPLE[id] + '</i></span>').join('');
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

// The preview is drawn at the skin's 1280x800 and scaled to whatever width the panel has.
function fitPreview() {
  const frame = document.getElementById('dye-pv-frame');
  const k = frame.clientWidth / 1280;
  document.getElementById('dye-pv').style.transform = 'scale(' + k + ')';
  frame.style.height = Math.round(800 * k) + 'px';
}

function setV(key, text) {
  document.querySelectorAll('#dye-pv [data-v="' + key + '"]').forEach(el => { el.textContent = text; });
}

// The preview's names and numbers: what is loaded now (names cut to each surface's limit as
// the skin cuts them), and the R strip's recipes in the header.
async function loadPreviewNames() {
  let wf = {};
  try {
    const res = await fetch(API_BASE_URL + '/workflow');
    if (res.ok) wf = (await res.json()) || {};
  } catch (e) { console.warn('workflow read failed', e); }
  const ctx = wf.context || {};
  const num = v => (v === null || v === undefined || v === '' || isNaN(Number(v)) ? null : Number(v));
  const dose = num(ctx.targetDoseWeight), out = num(ctx.targetYield), grind = num(ctx.grinderSetting);
  if (grind !== null) setV('grind', String(Math.round(grind * 10) / 10));
  if (dose !== null) setV('dose', dose.toFixed(1) + 'g');
  if (out !== null) setV('yield', out.toFixed(1) + 'g');
  if (dose && out !== null) setV('yield-sub', '(1:' + (out / dose).toFixed(2) + ')');
  if (wf.profile && wf.profile.title) setV('profile', wf.profile.title);
  const now = new Date();
  SAMPLE.clock = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
  setV('clock', SAMPLE.clock);
  renderStripItems();
  try {
    const recipes = await kvGetArray('recipes');
    const rid = ctx.extras && ctx.extras.dye && ctx.extras.dye.recipeId;
    const slots = document.querySelectorAll('#dye-pv-favs .pv-fav');
    for (let n = 1; n <= 5; n++) {
      const r = recipes.find(x => x && x.stripSlot === n);
      slots[n - 1].textContent = r ? (r.name || r.title || '') : '';
      slots[n - 1].classList.toggle('on', !!(r && rid && String(r.id) === String(rid)));
    }
  } catch (e) { console.warn('recipes read failed', e); }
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
  fitPreview();
  window.addEventListener('resize', fitPreview);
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
