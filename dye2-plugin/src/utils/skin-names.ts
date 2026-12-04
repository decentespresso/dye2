// Coffee and grinder names on Streamline's main page, as plugin surfaces
// (streamline_project docs/plugin-surfaces.md). Read from the live workflow on every `skin`
// read, so whatever recipe/favourite/bean was applied last is what shows. The skin trims
// each text to its own limit, so nothing is cut here.

export const SKIN_LOCATIONS = [
  { id: "off", label: "Off", sub: "Nothing is added to the main page." },
  { id: "tile-line", label: "Under tile labels", sub: "Coffee under the Dose label, grinder under the Grind label." },
  { id: "tile-hint", label: "Under tile values", sub: "Small pills under the Dose and Grind values." },
  { id: "header", label: "Header button", sub: "One button in the header: coffee, with the grinder below it." },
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
const STRIP_COLUMNS = 9;

// Known ids, in the stored order, no repeats; missing/garbage -> everything, default order.
export function stripItems(stored: unknown): string[] {
  if (!Array.isArray(stored)) return DEFAULT_STRIP;
  const known = new Set(DEFAULT_STRIP);
  return stored.filter((id, i) => typeof id === "string" && known.has(id) && stored.indexOf(id) === i);
}

export type SkinLocation = (typeof SKIN_LOCATIONS)[number]["id"];

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

export function skinSurfaces(location: unknown, ctx: any, strip?: unknown): any[] {
  const coffee = str(ctx && ctx.coffeeName);
  const grinder = str(ctx && ctx.grinderModel);
  switch (location) {
    case "tile-line":
    case "tile-hint": {
      const out: any[] = [];
      if (coffee) out.push({ id: "coffee", kind: location, tile: "dose", text: coffee });
      if (grinder) out.push({ id: "grinder", kind: location, tile: "grind", text: grinder });
      return out;
    }
    case "header":
      if (!coffee && !grinder) return [];
      return [{ id: "names", kind: "header-button", label: coffee || grinder, ...(coffee && grinder && { text: grinder }) }];
    case "strip": {
      const names: Record<string, string> = { coffee, grinder };
      // A name with nothing loaded is left out, like the tile surfaces.
      const cells: any[] = stripItems(strip)
        .filter((id) => !(id in names) || names[id])
        .map((id) => (id in names ? { label: id === "coffee" ? "Coffee" : "Grinder", text: names[id] } : { cell: id }));
      if (!cells.length) return [];
      // One column each; the spare columns go to the names first (up to 3 wide), then one more
      // to the others in order. Explicit, so the skin's own fill never shrinks a name.
      const spans = cells.map(() => 1);
      let spare = STRIP_COLUMNS - cells.length;
      for (let pass = 0; pass < 2; pass++) cells.forEach((c, i) => { if (c.text && spare > 0) { spans[i]++; spare--; } });
      cells.forEach((c, i) => { if (!c.text && spare > 0) { spans[i]++; spare--; } });
      let col = 1;
      cells.forEach((c, i) => { c.col = col; c.span = spans[i]; col += spans[i]; });
      return [{ id: "names", kind: "shot-strip", show: "always", cells }];
    }
    default:
      return [];
  }
}
