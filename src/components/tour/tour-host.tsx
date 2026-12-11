// Draws the guided tour (specs/recorrido-guiado): goes to the screen of each step, waits for the real action
// (`data-tour`), puts the veil and the ring on it and the card beside it. Mounted only in the signed-in shell.
import { useEffect, useRef, useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { TourCard } from "@/components/tour/tour-card";
import { useIsMobile } from "@/hooks/use-mobile";
import { onPanelChange, otherPanelOpen, type Tour } from "@/hooks/use-tour-state";
import { bodyOf, neighbour, position, type TourStep, type TourVariant } from "@/lib/tour";

/** How long an action may take to appear before its step is skipped (CA2). */
const MISSING_MS = 2000;
const TRAVEL_MS = 200;
/** Keys the screens underneath answer to (↵, E, H, Z, J, K and the arrows of Sugerencias). */
const SCREEN_KEYS = ["Enter", "e", "h", "z", "j", "k", "ArrowUp", "ArrowDown"];
const FIELDS = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';

type Box = { top: number; left: number; width: number; height: number };
type Target = { key: string; el: Element; variant: TourVariant; box: Box };

const boxOf = (el: Element): Box => {
  const { top, left, width, height } = el.getBoundingClientRect();
  return { top, left, width, height };
};
const sameBox = (a: Box, b: Box) =>
  a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height;
const bottomBar = () => document.querySelector<HTMLElement>('nav[aria-label="Accesos rápidos"]');
/** Outside the window, or hidden behind the bottom bar of the phone. */
const outOfView = (el: Element, b: Box) => {
  const bar = bottomBar();
  const covered = bar && !bar.contains(el) ? bar.offsetHeight : 0;
  return b.top < 0 || b.top + b.height > window.innerHeight - covered;
};
const bring = (el: Element, behavior: ScrollBehavior) =>
  el.scrollIntoView?.({ block: "center", inline: "center", behavior });
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function findAnchor(step: TourStep) {
  for (const variant of step.variants)
    for (const el of document.querySelectorAll(`[data-tour="${variant.anchor}"]`))
      if (el.getClientRects().length > 0) return { el, variant };
  return null;
}

export function TourHost({ tour }: { tour: Tour }) {
  const navigate = useNavigate();
  const path = useRouterState({ select: (r) => r.location.pathname });
  const mobile = useIsMobile();
  const { active, steps } = tour;
  const step = active ? steps.find((s) => s.id === active.stepId) : undefined;
  const key = active && step ? `${active.run}:${step.id}` : null;
  const atStep = !!step && path === step.path;
  const running = !!active;

  // The latest actions for listeners and timers that outlive a render.
  const api = useRef(tour);
  api.current = tour;

  const [target, setTarget] = useState<Target | null>(null);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const ringOnScreen = useRef(false);
  const ring = running && atStep ? target : null;
  ringOnScreen.current = !!ring;
  const card = ring && ring.key === key && openKey === key ? ring : null;

  // Go to the screen of the step; any other change of route is the person leaving on their own (CA1b).
  const journey = useRef<{ key: string; from: string; arrived: boolean } | null>(null);
  useEffect(() => {
    if (!key || !step) {
      journey.current = null;
      setTarget(null);
      setOpenKey(null);
      return;
    }
    if (journey.current?.key !== key) {
      journey.current = { key, from: path, arrived: path === step.path };
      if (path !== step.path) {
        setTarget(null);
        void navigate({ to: step.path });
      }
      return;
    }
    const trip = journey.current;
    if (path === step.path) trip.arrived = true;
    else if (trip.arrived || path !== trip.from) api.current.skip();
    // `step` follows `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, path, navigate]);

  // Wait for the action, bring it into view and only then put the ring and the card on it.
  useEffect(() => {
    if (!key || !step || !atStep) return;
    let current: Element | null = null;
    let placed = false;
    let gone = false;
    let missing: ReturnType<typeof setTimeout> | undefined;
    let settle: ReturnType<typeof setTimeout> | undefined;
    let enter: ReturnType<typeof setTimeout> | undefined;

    // The card locks the scroll when it opens, so it waits until the action has been still for a few looks: a
    // smooth scroll may not even have started at the first one.
    const place = (el: Element, variant: TourVariant, last: Box, tries: number, still: number) => {
      settle = setTimeout(async () => {
        let box = boxOf(el);
        const quiet = sameBox(box, last) ? still + 1 : 0;
        if (quiet < 3 && tries < 25) return place(el, variant, box, tries + 1, quiet);
        if (outOfView(el, box)) {
          bring(el, "auto");
          box = boxOf(el);
        }
        placed = true;
        if (!(await api.current.reveal(() => !gone))) return;
        box = boxOf(el);
        const travelling = ringOnScreen.current && !reducedMotion();
        setTarget({ key, el, variant, box });
        enter = setTimeout(() => setOpenKey(key), travelling ? TRAVEL_MS : 0);
      }, 60);
    };

    const check = () => {
      const found = findAnchor(step);
      if (!found) {
        current = null;
        clearTimeout(settle);
        setTarget((t) => (t?.key === key ? null : t));
        missing ??= setTimeout(() => api.current.missing(), MISSING_MS);
        return;
      }
      clearTimeout(missing);
      missing = undefined;
      if (found.el === current) {
        if (!placed) return;
        // Late data pushed the action out of sight: bring it back.
        if (outOfView(found.el, boxOf(found.el))) bring(found.el, "auto");
        const box = boxOf(found.el);
        setTarget((t) =>
          t && t.key === key && t.el === found.el && !sameBox(t.box, box) ? { ...t, box } : t,
        );
        return;
      }
      current = found.el;
      placed = false;
      clearTimeout(settle);
      bring(found.el, reducedMotion() ? "auto" : "smooth");
      place(found.el, found.variant, boxOf(found.el), 0, 0);
    };

    const observer = new MutationObserver(check);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style", "hidden", "data-tour"],
    });
    window.addEventListener("resize", check);
    window.addEventListener("scroll", check, true);
    check();
    return () => {
      gone = true;
      observer.disconnect();
      window.removeEventListener("resize", check);
      window.removeEventListener("scroll", check, true);
      clearTimeout(missing);
      clearTimeout(settle);
      clearTimeout(enter);
    };
    // `step` follows `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, atStep]);

  const shownKey = card?.key;
  useEffect(() => {
    if (shownKey && step) api.current.shown(step.id);
    // Saved once per step shown.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shownKey]);

  // Opening ⌘K, the agent or any dialog over the tour is leaving it too.
  useEffect(() => {
    if (!running) return;
    const look = () => {
      if (otherPanelOpen()) api.current.skip();
    };
    look();
    return onPanelChange(look);
  }, [running]);

  // With the card on screen, the keys of the screen underneath stop here and ← → move (Esc is the card's). What is
  // typed in a field is never touched.
  const cardShown = !!card;
  useEffect(() => {
    if (!cardShown) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const from = e.target instanceof Element ? e.target : null;
      if (from?.closest(FIELDS)) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (k === "ArrowLeft" || k === "ArrowRight") {
        e.stopImmediatePropagation();
        e.preventDefault();
        api.current.move(k === "ArrowRight" ? 1 : -1);
      } else if (SCREEN_KEYS.includes(k)) {
        e.stopImmediatePropagation();
        // A button of the card still answers ↵ by itself; one underneath does not.
        if (k === "Enter" && !from?.closest("[data-tour-card]")) e.preventDefault();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [cardShown]);

  // On closing, the focus goes back to the page (unless something else was opened over it).
  const wasRunning = useRef(false);
  useEffect(() => {
    const closed = wasRunning.current && !running;
    wasRunning.current = running;
    if (!closed) return;
    setTimeout(() => {
      if (!otherPanelOpen()) document.querySelector<HTMLElement>("main")?.focus();
    }, 0);
  }, [running]);

  const at = active && step ? position(steps, active.missing, step.id) : null;

  return (
    <>
      {ring && (
        <>
          {/* Eats the clicks (D11: they do nothing). */}
          <div aria-hidden className="pointer-events-auto fixed inset-0 z-50" />
          <div
            aria-hidden
            className="pointer-events-none fixed z-50 rounded-lg transition-[top,left,width,height] duration-200 ease-out motion-reduce:transition-none"
            style={{
              top: ring.box.top - 4,
              left: ring.box.left - 4,
              width: ring.box.width + 8,
              height: ring.box.height + 8,
              boxShadow: "0 0 0 9999px var(--scrim)",
            }}
          >
            <div className="absolute inset-0 rounded-lg ring-2 ring-focus" />
          </div>
        </>
      )}
      {card && at && active && step && (
        <TourCard
          key={card.key}
          anchor={card.el}
          title={card.variant.title}
          body={bodyOf(card.variant, mobile)}
          place={(mobile && card.variant.mobilePlace) || card.variant.place}
          n={at.n}
          total={at.total}
          bottomClearance={
            mobile && step.id !== "agent" ? (bottomBar()?.offsetHeight || 60) + 8 : 16
          }
          isLast={!neighbour(steps, active.missing, step.id, 1)}
          onNext={() => api.current.move(1)}
          onBack={() => api.current.move(-1)}
          onSkip={() => api.current.skip()}
          onDismiss={() => api.current.dismiss()}
        />
      )}
    </>
  );
}
