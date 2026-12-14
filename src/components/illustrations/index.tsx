// Illustration (DESIGN §9, specs/ui-amigable D5): the six hand-made SVG pieces, one component with `format`.
// Decorative only: aria-hidden and not focusable; the text beside it carries the meaning. The background is the
// container (the destination's area pastel or the guide's), never inside the SVG.
import { cn } from "@/lib/utils";
import type { ComponentType } from "react";
import { H, ILLUSTRATION_BG, W, type IllustrationFormat, type IllustrationName } from "./catalog";
import { AlDia, Cuentas, Dia, Guia, Leads, Pipeline } from "./pieces";

export type { IllustrationFormat, IllustrationName } from "./catalog";

const PIECES: Record<IllustrationName, ComponentType> = {
  dia: Dia,
  "al-dia": AlDia,
  cuentas: Cuentas,
  leads: Leads,
  pipeline: Pipeline,
  guia: Guia,
};

const BAND = { w: 640, h: 120 };
/** The 240 × 160 composition scaled to the band height and centred: x 230–410, inside the middle third. */
const BAND_SCALE = BAND.h / H;
const BAND_X = (BAND.w - W * BAND_SCALE) / 2;
/** 88 × 88: the composition at 0.4 (96 × 64), centred and resting on the floor; only 4 px of air are cut each side. */
const SQUARE = 88;
const SQUARE_SCALE = 0.4;
const SQUARE_X = (SQUARE - W * SQUARE_SCALE) / 2;

export function Illustration({
  name,
  format,
  className,
}: {
  name: IllustrationName;
  format: IllustrationFormat;
  className?: string;
}) {
  const Piece = PIECES[name];
  if (format === "banda") {
    return (
      <svg
        viewBox={`0 0 ${BAND.w} ${BAND.h}`}
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        focusable="false"
        className={cn("block h-full w-full", className)}
      >
        <g transform={`translate(${BAND_X} 0) scale(${BAND_SCALE})`}>
          <Piece />
        </g>
      </svg>
    );
  }
  if (format === "cuadro") {
    return (
      <svg
        viewBox={`0 0 ${SQUARE} ${SQUARE}`}
        aria-hidden="true"
        focusable="false"
        className={cn("block h-full w-full", className)}
      >
        <g transform={`translate(${SQUARE_X} ${SQUARE - H * SQUARE_SCALE}) scale(${SQUARE_SCALE})`}>
          <Piece />
        </g>
      </svg>
    );
  }
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      aria-hidden="true"
      focusable="false"
      className={cn("block h-40 w-60", className)}
    >
      <Piece />
    </svg>
  );
}

/** The piece inside its pastel container, radius 20 (DESIGN §6). Pass the size with `className`. */
export function IllustrationBox({
  name,
  format,
  className,
}: {
  name: IllustrationName;
  format: IllustrationFormat;
  className?: string;
}) {
  return (
    <div
      data-illustration={name}
      className={cn("overflow-hidden rounded-2xl", ILLUSTRATION_BG[name], className)}
    >
      <Illustration
        name={name}
        format={format}
        className={format === "banda" ? undefined : "h-full w-full"}
      />
    </div>
  );
}
