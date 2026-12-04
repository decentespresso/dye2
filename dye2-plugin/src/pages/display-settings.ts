import { devPageShell } from "../utils/dev-shell";
import { devApiScript } from "../utils/dev-api";
import { SKIN_LOCATIONS } from "../utils/skin-names";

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
`;

const options = SKIN_LOCATIONS.map(
  (o) => `
    <button class="dye-opt" data-loc="${o.id}">
      <div class="dye-opt-name">${o.label}</div>
      <div class="dye-opt-sub">${o.sub}</div>
    </button>`,
).join("");

const content = `
<div class="bg-[var(--bgmain-color)] overflow-hidden flex-grow flex flex-col">
  <div class="flex justify-between items-center px-[38px] border-b border-[var(--profile-button-outline-color)] bg-[var(--box-color)] h-[134px] shrink-0">
    <h1 class="text-[36px] font-bold text-[var(--text-primary)]">Main Page Display</h1>
    <button id="dye-done-btn" class="flex items-center justify-center h-[60px] px-[30px] rounded-[9999px] font-bold text-[24px] bg-[var(--mimoja-blue)] text-[var(--on-accent)] cursor-pointer">
      DONE
    </button>
  </div>
  <div class="flex-1 overflow-y-auto pt-[28px] px-[38px] pb-[28px] flex flex-col gap-[16px] max-w-[900px]">
    <div class="text-[20px] text-[var(--text-primary)]">Show the loaded coffee and grinder names on Streamline's main page:</div>
    ${options}
    <div id="dye-opt-error" class="dye-opt-error"></div>
  </div>
</div>
`;

const pageScript = `
const SKIN_KEY_URL = API_BASE_URL + '/store/dye2.reaplugin/skinDisplay';

function markSelected(loc) {
  document.querySelectorAll('.dye-opt').forEach(b => b.classList.toggle('dye-opt-on', b.dataset.loc === loc));
}

async function initializeDisplaySettings() {
  let loc = 'off';
  try {
    const res = await fetch(SKIN_KEY_URL);
    const val = res.ok ? await res.json() : null;
    if (val && typeof val.location === 'string') loc = val.location;
  } catch (e) { console.warn('skinDisplay read failed', e); }
  markSelected(loc);

  document.querySelectorAll('.dye-opt').forEach(btn => btn.addEventListener('click', async () => {
    const err = document.getElementById('dye-opt-error');
    err.textContent = '';
    const prev = loc;
    loc = btn.dataset.loc;
    markSelected(loc);
    try {
      const res = await fetch(SKIN_KEY_URL, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ location: loc }),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
    } catch (e) {
      loc = prev;
      markSelected(loc);
      err.textContent = 'Save failed: ' + e.message;
    }
  }));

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
