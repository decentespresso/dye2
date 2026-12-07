// Barista / Drinker / Beverage name combo: a bordered field with a pencil and a pick-list of
// values used before. One look and one set of tablet quirks for every page that has one
// (recipe-edit, edit-shot, dashboard's Next Shot) — the style is recipe-edit's.
//
// Two tablet-specific rules are load-bearing here:
//   * the input is readonly until the user asks to type, so a tap opens the pick-list
//     instead of raising the keyboard over it (same trick as the date picker);
//   * the drop flips above the field when there is no room below, because the tablet's
//     viewport ends well before a 300px list does on the lower half of a page.
import { lucideIcon } from './lucide';

export const nameComboCss = `
  .nc-row { display: flex; align-items: center; gap: 30px; }
  .nc-label { font-size: 24px; font-weight: 700; color: var(--mimoja-blue); flex-shrink: 0; }
  .nc-combo { position: relative; flex: 1; min-width: 0; }
  .nc-box {
    display: flex; align-items: center; gap: 12px; min-width: 0;
    border: 2px solid var(--box-border); background: var(--box-color);
    height: var(--nc-h, 81px); padding: 0 15px 0 22px;
  }
  .nc-box:focus-within { border-color: var(--mimoja-blue); }
  .nc-input {
    flex: 1; min-width: 0; border: none; height: 100%;
    font-family: 'Inter', sans-serif; font-size: 24px; font-weight: 400;
    color: var(--text-primary); background: transparent; outline: none;
  }
  .nc-pencil { flex-shrink: 0; opacity: 0.55; cursor: pointer; background: none; border: none; padding: 0; }
  .nc-pencil:hover { opacity: 1; }
  .nc-drop {
    display: none; position: absolute; top: calc(100% + 4px); left: 0; right: 0;
    z-index: 60; max-height: 300px; overflow-y: auto;
    background: var(--box-color); border: 1px solid var(--profile-button-outline-color);
    border-radius: 12px; box-shadow: 0 8px 24px rgba(0,0,0,0.12);
  }
  .nc-drop.open { display: block; }
  .nc-drop.nc-up { top: auto; bottom: calc(100% + 4px); }
  .nc-opt {
    padding: 14px 18px; font-size: 22px; color: var(--text-primary); cursor: pointer;
    border-bottom: 1px solid var(--profile-button-outline-color);
  }
  .nc-opt:last-child { border-bottom: none; }
  .nc-opt:hover { background: var(--bgmain-color); }
  .nc-empty { padding: 14px 18px; font-size: 20px; color: var(--text-primary-disabled); }
`;

const pencilSvg = lucideIcon('pencil', 26, 'var(--text-primary-disabled)', 2);

/** One labelled combo row. `id` prefixes `-input` / `-drop` / `-pencil`. */
export function nameComboHtml(
  id: string,
  label: string,
  opts: { labelWidth?: string; height?: string; placeholder?: string; rowStyle?: string } = {},
): string {
  const lw = opts.labelWidth ? `width:${opts.labelWidth}` : '';
  const h = opts.height ? `--nc-h:${opts.height}` : '';
  return `<div class="nc-row" style="${opts.rowStyle || ''}">
    <span class="nc-label" style="${lw}">${label}</span>
    <div class="nc-combo">
      <div class="nc-box" style="${h}">
        <input id="${id}-input" class="nc-input" type="text" placeholder="${opts.placeholder || label}" autocomplete="off" readonly />
        <button class="nc-pencil" id="${id}-pencil">${pencilSvg}</button>
      </div>
      <div id="${id}-drop" class="nc-drop"></div>
    </div>
  </div>`;
}

// Browser-side. setupNameCombo(field, { load, seed, onCommit }):
//   load()   async () => string[]  — the authoritative list
//   seed()   optional sync () => string[] — shown at once while load() is still running
//   onCommit optional (value) => void — called whenever the field settles on a value
export const nameComboScript = `
const ncCache = {};
// One committer per combo on the page; each is a no-op unless its field is mid-typing. A page
// that saves on a button press calls flushNameCombos() first: the blur commit runs on a 150ms
// delay (it has to lose the race to a pick's mousedown), and navigating away inside that
// window would drop what was typed.
const ncPending = [];
function flushNameCombos() { ncPending.forEach(f => { try { f(); } catch (e) {} }); }
function ncPlace(drop) {
  drop.classList.remove('nc-up');
  drop.style.maxHeight = '';
  const box = drop.parentElement.getBoundingClientRect();
  const vh = window.innerHeight || document.documentElement.clientHeight;
  const below = vh - box.bottom - 12, above = box.top - 12;
  const want = Math.min(300, drop.scrollHeight);
  if (below < want && above > below) { drop.classList.add('nc-up'); drop.style.maxHeight = Math.max(140, Math.min(300, above)) + 'px'; }
  else drop.style.maxHeight = Math.max(140, Math.min(300, below)) + 'px';
}
function setupNameCombo(field, cfg) {
  const input = document.getElementById(field + '-input');
  const drop  = document.getElementById(field + '-drop');
  const pencil = document.getElementById(field + '-pencil');
  if (!input || !drop) return;
  // A name settled on now belongs in this page's list, before any shot carries it.
  const commit = (v) => {
    if (v && ncCache[field] && !ncCache[field].some(n => String(n).toLowerCase() === v.toLowerCase())) ncCache[field].push(v);
    if (cfg.onCommit) cfg.onCommit(v);
  };

  // Shown straight away from seed(), then topped up when load() lands. Without the seed the
  // list waits on a full shot scan, which on the tablet is seconds of nothing happening.
  function seedList() {
    try { return (cfg.seed && cfg.seed()) || []; } catch (e) { return []; }
  }
  function seeded() { return ncCache[field] || seedList(); }
  // Union, not replacement: the seed holds names typed on this device that no shot carries yet,
  // and a scan that fails (bridge down) must not read as "there are no names".
  function merge(a, b) {
    const out = [], seen = {};
    [a, b].forEach(list => (list || []).forEach(n => {
      const k = String(n).toLowerCase();
      if (n && !seen[k]) { seen[k] = 1; out.push(n); }
    }));
    return out;
  }
  function fresh() {
    if (ncCache[field]) return null;
    return (cfg.load ? cfg.load() : Promise.resolve([]))
      // null = the scan could not reach the shots (dev-api distinctNames). Caching that would
      // freeze the field on its seed for the rest of the page; leave the cache empty so the
      // next open asks again.
      .then(l => { if (!l) return null; ncCache[field] = merge(l, seedList()); return ncCache[field]; })
      .catch(() => null);
  }
  // A tap anywhere that is not the list, the field or its pencil closes the list. Registered
  // only while it is open, in capture and on pointerdown/mousedown, so it closes on the same
  // gesture that an option pick would have used — and is torn down again on close.
  let outsideClose = null;
  function closeDrop() {
    drop.classList.remove('open');
    if (outsideClose) {
      document.removeEventListener('pointerdown', outsideClose, true);
      document.removeEventListener('mousedown', outsideClose, true);
      outsideClose = null;
    }
  }
  function watchOutside() {
    if (outsideClose) return;
    outsideClose = (ev) => {
      if (drop.contains(ev.target) || ev.target === input || (pencil && pencil.contains(ev.target))) return;
      closeDrop();
    };
    // Next task, so the tap that opened the list does not immediately close it again.
    setTimeout(() => {
      if (!outsideClose) return;
      document.addEventListener('pointerdown', outsideClose, true);
      document.addEventListener('mousedown', outsideClose, true);
    }, 0);
  }
  // Removed here, not only when it fires: the blur commit (below) left one attached per edit,
  // and each later click outside the field re-ran the commit.
  let outsideTyping = null;
  function dropOutsideTyping() {
    if (!outsideTyping) return;
    document.removeEventListener('click', outsideTyping);
    outsideTyping = null;
  }
  function commitTyping() {
    dropOutsideTyping();
    input.readOnly = true;
    closeDrop();
    commit(input.value.trim());
  }

  // A touch tap on a WebView may deliver pointerdown, mousedown or both: act on whichever comes
  // first and ignore the rest of the same tap (a second event within 600ms).
  let lastTap = 0, lastTapEl = null;
  function onTap(el, fn) {
    const handler = (ev) => {
      ev.preventDefault();
      const now = Date.now();
      // Per element, not per clock: collapsing every tap inside 600ms also swallowed the next
      // deliberate one (pick a name, then the pencil to correct it).
      if (el === lastTapEl && now - lastTap < 600) return;
      lastTap = now; lastTapEl = el;
      // The click this tap still produces would land on whatever is under the finger once the
      // drop has closed: swallow that ONE click and stop listening. Holding the listener for
      // the full 450ms ate the next tap too — pick a name, tap SAVE, nothing happened — so the
      // timeout is only the backstop for a tap that produces no click at all.
      const stop = () => { document.removeEventListener('click', swallow, true); clearTimeout(timer); };
      const swallow = (c) => { c.stopPropagation(); c.preventDefault(); stop(); };
      document.addEventListener('click', swallow, true);
      const timer = setTimeout(stop, 450);
      fn(ev);
    };
    el.addEventListener('pointerdown', handler);
    el.addEventListener('mousedown', handler);
  }
  // Hand the keyboard over: readonly off and focus inside the tap's own gesture, which is what
  // lets the WebView raise the IME at all. keep=true leaves the current value in place (the
  // pencil edits what is there; "+ New…" starts empty).
  function beginTyping(keep) {
    closeDrop();
    input.readOnly = false;   // before focus(), in this same gesture task
    if (!keep) input.value = '';
    input.focus();
    if (keep) input.select();
    setTimeout(() => {
      dropOutsideTyping();
      outsideTyping = (ev2) => {
        if (ev2.target !== input && ev2.target !== pencil && !drop.contains(ev2.target)) commitTyping();
      };
      document.addEventListener('click', outsideTyping);
    }, 0);
  }

  function render(opts, q) {
    const s = (q || '').trim().toLowerCase();
    const list = s ? opts.filter(o => String(o).toLowerCase().includes(s)) : opts;
    drop.innerHTML = '';
    const newRow = document.createElement('div');
    newRow.className = 'nc-opt';
    newRow.textContent = '＋ New…';
    onTap(newRow, () => beginTyping(false));
    drop.appendChild(newRow);
    if (!list.length) {
      const e = document.createElement('div');
      e.className = 'nc-empty';
      e.textContent = opts.length ? 'No matches' : 'No previous entries';
      drop.appendChild(e);
    } else {
      list.slice(0, 50).forEach(o => {
        const el = document.createElement('div');
        el.className = 'nc-opt';
        el.textContent = o;
        // onTap (not click) so the pick lands before the input's blur closes the drop.
        onTap(el, () => { input.value = o; input.readOnly = true; closeDrop(); commit(o); });
        drop.appendChild(el);
      });
    }
    drop.classList.add('open');
    ncPlace(drop);
    watchOutside();
  }

  // showAll on open: the field is pre-filled with the current name, so filtering by it would
  // hide every other option exactly when the user wants to see the list.
  function open(showAll) {
    const q = showAll ? '' : input.value;
    render(seeded(), q);
    const p = fresh();
    if (p) p.then(l => { if (l && drop.classList.contains('open')) render(l, input.readOnly ? '' : input.value); });
  }

  // The pencil is the direct route to the keyboard: the field itself is readonly so a tap on
  // it opens the pick-list, and reaching "+ New…" through that list was the only way to type.
  if (pencil) onTap(pencil, () => { if (input.readOnly) beginTyping(true); });
  input.addEventListener('click', () => { if (input.readOnly) open(true); });
  input.addEventListener('input', () => open(false));
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); input.blur(); } });
  input.addEventListener('blur', () => setTimeout(() => { if (!input.readOnly) commitTyping(); }, 150));
  ncPending.push(() => { if (!input.readOnly) commitTyping(); });
  // No warm-up scan here on purpose: the seed is what makes the first tap instant, and warming
  // pulled up to 1000 shot summaries (each carrying a whole profile) through the bridge while
  // the page was still loading and the machine was possibly mid-shot. The scan now starts on
  // the first open, in the background, behind the seeded list.
}
// Render a value into the field. A re-render mid-edit would eat what is being typed, so a
// field that is not readonly (i.e. has the keyboard) is left alone.
function setNameCombo(field, v) {
  const input = document.getElementById(field + '-input');
  if (input && input.readOnly) input.value = v || '';
}
`;
