import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useTransform,
  useReducedMotion,
  type PanInfo,
} from "motion/react";
import { keyDirection, swipeDirection, type SwipeDir } from "@/lib/swipe";

export type DeckLabels = Partial<Record<SwipeDir, string>>;

/**
 * Tinder-style stack: the top card is dragged right / left / up (or ← → ↑). It only reports the gesture; what it
 * means, the undo window and the buttons belong to the caller (specs/cola-unica CA7, CA8).
 */
export function SwipeDeck<T extends { id: string }>({
  items,
  labels,
  render,
  onSwipe,
  swipeable,
  keyboard = true,
}: {
  items: T[];
  /** What each direction does on a card; a direction without a label does nothing. */
  labels: (item: T) => DeckLabels;
  render: (item: T) => ReactNode;
  onSwipe: (item: T, dir: SwipeDir) => void;
  /** A card with its own controls (the pilot's steps) is decided with buttons only. */
  swipeable?: (item: T) => boolean;
  keyboard?: boolean;
}) {
  const [exit, setExit] = useState<SwipeDir>("right");
  // The stack takes the height of its top card (plus the peek of the cards behind), so a short card leaves no gap.
  const [topH, setTopH] = useState(0);
  const current = items[0];
  const canSwipe = (item: T) => swipeable?.(item) ?? true;

  function decide(dir: SwipeDir) {
    if (!current || !canSwipe(current) || !labels(current)[dir]) return;
    setExit(dir);
    onSwipe(current, dir);
  }

  useEffect(() => {
    if (!keyboard) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target instanceof HTMLElement ? e.target : null;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
      if (document.querySelector('[role="dialog"],[role="alertdialog"]')) return;
      const d = keyDirection(e.key);
      if (d) {
        e.preventDefault();
        decide(d);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!current) return null;
  return (
    <div
      className="relative"
      style={{ minHeight: topH ? topH + Math.min(items.length - 1, 2) * 12 : 220 }}
    >
      <AnimatePresence initial={false} custom={exit}>
        {items
          .slice(0, 3)
          .reverse()
          .map((item, i, arr) => {
            const depth = arr.length - 1 - i;
            return (
              <DeckCard
                key={item.id}
                depth={depth}
                height={topH}
                draggable={depth === 0 && canSwipe(item)}
                labels={labels(item)}
                onDecide={decide}
                exitDir={exit}
                onHeight={depth === 0 ? setTopH : undefined}
              >
                {/* Cards behind are blank shells: a taller one never covers what is below the stack (CA8). */}
                {depth === 0 ? render(item) : null}
              </DeckCard>
            );
          })}
      </AnimatePresence>
    </div>
  );
}

function DeckCard({
  children,
  depth,
  height,
  draggable,
  labels,
  onDecide,
  exitDir,
  onHeight,
}: {
  onHeight?: (h: number) => void;
  children: ReactNode;
  depth: number;
  height: number;
  draggable: boolean;
  labels: DeckLabels;
  onDecide: (d: SwipeDir) => void;
  exitDir: SwipeDir;
}) {
  const reduce = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useTransform(x, [-240, 240], [-12, 12]);
  const doOpacity = useTransform(x, [20, 110], [0, 1]);
  const noOpacity = useTransform(x, [-110, -20], [1, 0]);
  const laterOpacity = useTransform(y, [-110, -20], [1, 0]);
  const top = depth === 0;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el || !onHeight) return;
    onHeight(el.offsetHeight);
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => onHeight(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [onHeight]);
  function onDragEnd(_: unknown, info: PanInfo) {
    const d = swipeDirection(info.offset.x, info.offset.y, info.velocity.x, info.velocity.y);
    if (d) onDecide(d);
  }
  const fly = {
    right: { x: 600, y: 0, rotate: 18 },
    left: { x: -600, y: 0, rotate: -18 },
    up: { x: 0, y: -600, rotate: 0 },
  }[exitDir];
  const stamp =
    "pointer-events-none absolute z-10 rounded-lg border-2 px-3 py-1 text-xl font-semibold";
  return (
    <motion.div
      ref={box}
      aria-hidden={top ? undefined : true}
      className={`absolute inset-x-0 top-0 ${draggable ? "touch-none select-none" : ""}`}
      style={top ? { x, y, rotate, zIndex: 10 } : { zIndex: 10 - depth }}
      initial={{ scale: 0.92, y: 24, opacity: 0 }}
      animate={{ scale: 1 - depth * 0.04, y: depth * 12, opacity: depth > 1 ? 0.6 : 1 }}
      // Reduced motion: a 150 ms fade, no travel.
      exit={
        reduce
          ? { opacity: 0, transition: { duration: 0.15 } }
          : { ...fly, opacity: 0, transition: { duration: 0.28 } }
      }
      transition={{ type: "spring", stiffness: 380, damping: 32 }}
      drag={draggable}
      dragSnapToOrigin
      dragElastic={0.7}
      onDragEnd={draggable ? onDragEnd : undefined}
      whileDrag={{ cursor: "grabbing" }}
    >
      <div
        className={`relative overflow-hidden rounded-2xl border bg-card shadow-md ${draggable ? "cursor-grab" : ""}`}
        style={top ? undefined : { height: height || 220 }}
      >
        {draggable && (
          <>
            {labels.right && (
              <motion.span
                aria-hidden
                style={{ opacity: doOpacity }}
                className={`${stamp} left-6 top-1/2 -translate-y-1/2 -rotate-6 border-lime bg-lime text-lime-foreground`}
              >
                {labels.right}
              </motion.span>
            )}
            {labels.left && (
              <motion.span
                aria-hidden
                style={{ opacity: noOpacity }}
                className={`${stamp} right-6 top-1/2 -translate-y-1/2 rotate-6 border-state-alarm bg-card text-state-alarm`}
              >
                {labels.left}
              </motion.span>
            )}
            {labels.up && (
              <motion.span
                aria-hidden
                style={{ opacity: laterOpacity }}
                className={`${stamp} bottom-4 left-1/2 -translate-x-1/2 border-foreground bg-card`}
              >
                {labels.up}
              </motion.span>
            )}
          </>
        )}
        {children}
      </div>
    </motion.div>
  );
}
