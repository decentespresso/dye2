// Coffee and grinder names on Streamline's main page, as plugin surfaces
// (streamline_project docs/plugin-surfaces.md). Read from the live workflow on every `skin`
// read, so whatever recipe/favourite/bean was applied last is what shows. The skin trims
// each text to its own limit, so nothing is cut here.

export const SKIN_LOCATIONS = [
  { id: "off", label: "Off", sub: "Nothing is added to the main page." },
  { id: "tile-line", label: "Under tile labels", sub: "Coffee under the Dose label, grinder under the Grind label." },
  { id: "tile-hint", label: "Under tile values", sub: "Small pills under the Dose and Grind values." },
  { id: "header", label: "Header button", sub: "One button in the header: coffee, with the grinder under it." },
  { id: "strip", label: "Info row", sub: "Your own info row: pick and order what it shows." },
] as const;

// The info row's items: the names, plus Streamline's built-in cells for what the stock row shows
// (steamTemp/tank/clock need a Streamline that knows them; an older one drops just those).
export const STRIP_ITEMS = [
  { id: "coffee", label: "Coffee" },
  { id: "grinder", label: "Grinder" },
  { id: "waterTemp", label: "Water" },
  { id: "steamTemp", label: "Steam" },
  { id: "tank", label: "Tank" },
  { id: "clock", label: "Clock" },
  { id: "weight", label: "Weight" },
] as const;
export const DEFAULT_STRIP = STRIP_ITEMS.map((i) => i.id) as string[];

// Known ids, in the stored order, no repeats; missing/garbage -> everything, default order.
export function stripItems(stored: unknown): string[] {
  if (!Array.isArray(stored)) return DEFAULT_STRIP;
  const known = new Set(DEFAULT_STRIP);
  return stored.filter((id, i) => typeof id === "string" && known.has(id) && stored.indexOf(id) === i);
}

export type SkinLocation = (typeof SKIN_LOCATIONS)[number]["id"];

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

// Tapping a name opens the page that changes it. Both route through the plugin's `ui`
// endpoint, the only one the skin's `open` action can reach (it builds the URL itself from
// the plugin id; `view` is all we get to choose). `presentation` is left at the default
// `page`, so the picker gets the whole screen the way it does from DYE2's own dashboard --
// an overlay would need the embed/ready/close protocol these pages do not speak.
const OPEN_BEANS = { type: "open", view: "beans" } as const;
const OPEN_GRINDER = { type: "open", view: "grinder" } as const;

export function skinSurfaces(location: unknown, ctx: any, strip?: unknown): any[] {
  const coffee = str(ctx && ctx.coffeeName);
  const grinder = str(ctx && ctx.grinderModel);
  switch (location) {
    case "tile-line":
    case "tile-hint": {
      const out: any[] = [];
      if (coffee) out.push({ id: "coffee", kind: location, tile: "dose", text: coffee, action: OPEN_BEANS });
      if (grinder) out.push({ id: "grinder", kind: location, tile: "grind", text: grinder, action: OPEN_GRINDER });
      return out;
    }
    case "header":
      if (!coffee && !grinder) return [];
      // Coffee on top, grinder under it (the skin draws `text` as a smaller second line), so the
      // button grows taller in its own height instead of wider.
      // One button for both names, so one destination: whichever name is on the label line.
      // (The skin draws no second tap target for `text`.)
      return [{ id: "names", kind: "header-button", label: coffee || grinder, ...(coffee && grinder && { text: grinder }),
                action: coffee ? OPEN_BEANS : OPEN_GRINDER }];
    case "strip": {
      const names: Record<string, string> = { coffee, grinder };
      // A name with nothing loaded is left out, like the tile surfaces. `row` lays the cells out
      // like the stock row (its flow, gap and grey labels); Water and Weight drop the "/ goal"
      // the stock row never shows, and Weight sits at the right edge as it does there.
      // An older Streamline ignores layout/goal/end and lays the same cells on its grid.
      // Our own two cells are tap targets like the names in every other location; the stock
      // cells beside them (Water, Steam, Tank, Clock, Weight) are Streamline's readings, not
      // ours, so they stay inert. A cell action is open/call only -- an older Streamline that
      // does not know about cell actions drops the field and still draws the reading
      // (plugin-surfaces.js parseStripCell), so this needs no version check.
      const cells: any[] = stripItems(strip)
        .filter((id) => !(id in names) || names[id])
        .map((id) =>
          id in names
            ? { label: id === "coffee" ? "Coffee" : "Grinder", text: names[id],
                action: id === "coffee" ? OPEN_BEANS : OPEN_GRINDER }
            : { cell: id, ...((id === "waterTemp" || id === "weight") && { goal: false }), ...(id === "weight" && { end: true }) },
        );
      return cells.length ? [{ id: "names", kind: "shot-strip", show: "always", layout: "row", cells }] : [];
    }
    default:
      return [];
  }
}
