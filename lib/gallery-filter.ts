// Gallery filters. Pure so the page, the chips and the tests agree.

export type GalleryItem = { slug: string; title: string; mode: string; tags: string[]; summary?: string };

/** Motion types people search for, each matched by the analysis tags the engine writes. */
export const TYPES: { id: string; label: string; tags: string[] }[] = [
  { id: "entrance", label: "Entrance", tags: ["entrance", "reveal", "fade", "rise", "slide", "wipe", "assembly", "pop-in", "scale"] },
  { id: "stagger", label: "Stagger", tags: ["stagger", "choreography", "synchronized", "fan", "cascade"] },
  { id: "loop", label: "Ambient & loops", tags: ["ambient", "loop", "continuous", "drift", "pulse", "gradient", "ambient-drift", "parallax"] },
  { id: "text", label: "Text", tags: ["typography", "typing", "word-swap", "counter", "code"] },
  { id: "spring", label: "Spring", tags: ["spring", "overshoot", "bottom-sheet", "collapse", "expansion", "radial-explosion"] },
];

/** "annotated" is the old name for standard mode. */
export const modeOf = (mode: string) => (mode === "precision" ? "precision" : "standard");
export const MODES = [
  { id: "standard", label: "Standard" },
  { id: "precision", label: "Precision" },
];

export const hasType = (item: GalleryItem, type: string) => {
  const t = TYPES.find((x) => x.id === type);
  return !!t && item.tags.some((tag) => t.tags.includes(tag.toLowerCase()));
};

export type Filter = { type?: string; mode?: string };

export function readFilter(params: { get(name: string): string | null }): Filter {
  const type = params.get("type") ?? undefined;
  const mode = params.get("mode") ?? undefined;
  return {
    type: TYPES.some((t) => t.id === type) ? type : undefined,
    mode: MODES.some((m) => m.id === mode) ? mode : undefined,
  };
}

export const matches = (item: GalleryItem, f: Filter) =>
  (!f.type || hasType(item, f.type)) && (!f.mode || modeOf(item.mode) === f.mode);

/** Query string for a filter, "" when nothing is set. */
export function href(f: Filter): string {
  const q = new URLSearchParams();
  if (f.type) q.set("type", f.type);
  if (f.mode) q.set("mode", f.mode);
  const s = q.toString();
  return s ? `?${s}` : "";
}

/** How many items a chip would show, given the other filter stays as it is. */
export const countWith = (items: GalleryItem[], f: Filter) => items.filter((i) => matches(i, f)).length;
