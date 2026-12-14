// The catalogue of the six pieces (DESIGN §9, specs/ui-amigable/diseno.md): names, formats and container pastel.
// Kept apart from the drawings so the component files only export components.

/** Every piece is composed on a 240 × 160 canvas. */
export const W = 240;
export const H = 160;

export const ILLUSTRATIONS = ["dia", "al-dia", "cuentas", "leads", "pipeline", "guia"] as const;
export type IllustrationName = (typeof ILLUSTRATIONS)[number];

/**
 * `vacio` 240 × 160, centred over the text of a main empty state. `banda` 640 × 120 with the essentials inside the
 * middle third (x 220–420), cropped with `xMidYMid slice` to the height of its container (Inicio card 88 px, P20
 * header 120 px or 96 on the phone, sidebar card 64 px). `cuadro` 88 × 88: the Inicio card on the phone, the piece
 * at the left of the text (D10, V9).
 */
export type IllustrationFormat = "vacio" | "banda" | "cuadro";

/** The container pastel of each piece: the area of the place it leads to, or the guide's. */
export const ILLUSTRATION_BG: Record<IllustrationName, string> = {
  dia: "bg-area-1-soft",
  "al-dia": "bg-area-1-soft",
  cuentas: "bg-area-2-soft",
  leads: "bg-area-2-soft",
  pipeline: "bg-area-2-soft",
  guia: "bg-guide-soft",
};
