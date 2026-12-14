// The six pieces of specs/ui-amigable/diseno.md («Las 6 piezas SVG»), drawn by hand with the grammar of DESIGN §9:
// circle · rounded rectangle (rx = a third of the short side) · semicircle or triangle resting on the base · the brace
// curve of the Isotipo (the only stroke, 1/16 of its height, round caps). 3–4 shapes plus at most one small coral
// spark; at least one shape rests on the floor; fills only through tokens, so the dark theme works by itself.
// Every piece is composed on a 240 × 160 canvas; the `banda` format places the same composition in the middle third.
import { ISOTIPO_CURVE } from "@/components/brand";
import { H } from "./catalog";

/** The base shape: white in light, the firm hairline in dark (D10, V7). */
const WHITE = "var(--illustration-base)";
const AREA_1 = "var(--area-1)";
const AREA_2 = "var(--area-2)";
const AREA_3 = "var(--area-3)";
const CORAL = "var(--coral)";

/** The Isotipo curve is 42 high (y 11 → 53) and 18 wide (x 35 → 53). */
const CURVE_H = 42;

/** The brace curve, its top-left corner at (x, y), `height` high; the stroke stays 1/16 of that height. */
function Brace({ x, y, height, color }: { x: number; y: number; height: number; color: string }) {
  const s = height / CURVE_H;
  return (
    <path
      d={ISOTIPO_CURVE}
      transform={`translate(${x - 35 * s} ${y - 11 * s}) scale(${s})`}
      fill="none"
      stroke={color}
      strokeWidth={CURVE_H / 16}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

/** A rounded rectangle whose radius is a third of its short side. */
function Block({ x, y, w, h, fill }: { x: number; y: number; w: number; h: number; fill: string }) {
  const r = Math.min(w, h) / 3;
  return <rect x={x} y={y} width={w} height={h} rx={r} ry={r} fill={fill} />;
}

/** A half circle resting on the floor, centred at `cx`. */
function Dome({ cx, r, fill }: { cx: number; r: number; fill: string }) {
  return <path d={`M${cx - r} ${H} A${r} ${r} 0 0 1 ${cx + r} ${H} Z`} fill={fill} />;
}

/** The coral spark: one small circle (≤ 12 % of the height). */
function Spark({ cx, cy }: { cx: number; cy: number }) {
  return <circle cx={cx} cy={cy} r={7} fill={CORAL} />;
}

/** 1 · `dia` — the day is contained: a big white sun, an indigo dome on the floor, the brace around it. */
export function Dia() {
  return (
    <>
      <circle cx={112} cy={70} r={52} fill={WHITE} />
      <Dome cx={84} r={46} fill={AREA_1} />
      <Brace x={168} y={52} height={84} color={AREA_3} />
      <Spark cx={210} cy={28} />
    </>
  );
}

/**
 * 2 · `al-dia` — the deck is decided: two equal cards in diagonal, the back one indigo, the front one white with an
 * indigo dot (specs/ui-amigable D15, V2: three white cards read as one grey block in dark).
 */
export function AlDia() {
  return (
    <>
      <Block x={84} y={44} w={140} h={84} fill={AREA_1} />
      <Block x={52} y={76} w={140} h={84} fill={WHITE} />
      <circle cx={158} cy={118} r={14} fill={AREA_1} />
      <Spark cx={24} cy={60} />
    </>
  );
}

/** 3 · `cuentas` — companies of different size, one in focus (heights 40 / 54 / 30). */
export function Cuentas() {
  return (
    <>
      <Block x={34} y={80} w={52} h={80} fill={WHITE} />
      <Block x={94} y={52} w={52} h={108} fill={AREA_2} />
      <Block x={154} y={100} w={52} h={60} fill={AREA_1} />
      <Spark cx={34} cy={34} />
    </>
  );
}

/** 4 · `leads` — who to aim at: a white circle with a teal centre, an indigo dome on the floor. */
export function Leads() {
  return (
    <>
      <circle cx={104} cy={84} r={58} fill={WHITE} />
      <circle cx={104} cy={84} r={22} fill={AREA_2} />
      <Dome cx={184} r={40} fill={AREA_1} />
      <Spark cx={176} cy={34} />
    </>
  );
}

/** 5 · `pipeline` — what moves forward: three circles growing on the floor, the brace over the last one. */
export function Pipeline() {
  return (
    <>
      <circle cx={40} cy={H - 18} r={18} fill={WHITE} />
      <circle cx={100} cy={H - 28} r={28} fill={WHITE} />
      <circle cx={180} cy={H - 38} r={38} fill={AREA_2} />
      <Brace x={169.2} y={22} height={50.4} color={AREA_1} />
    </>
  );
}

/** 6 · `guia` — a path with a summit, step by step: a white mountain, a plum sun on top, the brace beside it. */
export function Guia() {
  return (
    <>
      <polygon points={`32,${H} 176,${H} 104,58`} fill={WHITE} />
      <circle cx={104} cy={56} r={16} fill={AREA_3} />
      <Brace x={184} y={70} height={75.6} color={AREA_1} />
      <Spark cx={28} cy={70} />
    </>
  );
}
