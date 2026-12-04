// Coffee and grinder names on Streamline's main page, as plugin surfaces
// (streamline_project docs/plugin-surfaces.md). Read from the live workflow on every `skin`
// read, so whatever recipe/favourite/bean was applied last is what shows. The skin trims
// each text to its own limit, so nothing is cut here.

export const SKIN_LOCATIONS = [
  { id: "off", label: "Off", sub: "Nothing is added to the main page." },
  { id: "tile-line", label: "Under tile labels", sub: "Coffee under the Dose label, grinder under the Grind label." },
  { id: "tile-hint", label: "Under tile values", sub: "Small pills under the Dose and Grind values." },
  { id: "header", label: "Header button", sub: "One button in the header: coffee, with the grinder below it." },
  { id: "strip", label: "Info row", sub: "Replaces the Water / Steam / Tank / Clock / Weight row." },
] as const;

export type SkinLocation = (typeof SKIN_LOCATIONS)[number]["id"];

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

export function skinSurfaces(location: unknown, ctx: any): any[] {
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
      const cells: any[] = [];
      if (coffee) cells.push({ label: "Coffee", text: coffee, col: 1, span: 5 });
      if (grinder) cells.push({ label: "Grinder", text: grinder, col: 6, span: 4 });
      return cells.length ? [{ id: "names", kind: "shot-strip", show: "always", cells }] : [];
    }
    default:
      return [];
  }
}
