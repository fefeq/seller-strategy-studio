// specs/recorrido-guiado: the state of the guided tour — what the account remembers, when it opens by itself and how
// it ends. The rules are pure in src/lib/tour.ts; components/tour/tour-host.tsx draws it.
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { errorText } from "@/lib/errors";
import {
  TOUR_TOASTS,
  afterMissing,
  exitPatch,
  menuEntry,
  neighbour,
  shouldAutoStart,
  stepsForRoles,
  type TourDirection,
  type TourEvent,
  type TourRow,
  type TourStepId,
} from "@/lib/tour";
import { readOnboardingFacts, readTourRow, writeTourRow } from "@/lib/tour-state";

const PANELS =
  '[role="dialog"][data-state="open"]:not([data-tour-card]), [role="alertdialog"][data-state="open"]';

/** The drawer, ⌘K, the agent or a dialog: the tour never sits over them. */
export const otherPanelOpen = () => !!document.querySelector(PANELS);

export function onPanelChange(look: () => void) {
  const observer = new MutationObserver(look);
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["data-state", "role"],
  });
  return () => observer.disconnect();
}

function whenNoPanel(run: () => void) {
  if (!otherPanelOpen()) {
    run();
    return () => {};
  }
  const stop = onPanelChange(() => {
    if (otherPanelOpen()) return;
    stop();
    run();
  });
  return stop;
}

type Active = {
  /** One per opening, so reopening the same step starts clean. */
  run: number;
  owner: string;
  stepId: TourStepId;
  direction: TourDirection;
  missing: TourStepId[];
};

const EMPTY: TourRow = { seen_at: null, dismissed_at: null, last_step: null };

const notify = (kind: keyof typeof TOUR_TOASTS) => {
  const { title, description } = TOUR_TOASTS[kind];
  toast(title, description ? { description } : {});
};

export function useTour({
  userId,
  orgId,
  roles,
  demo,
  path,
}: {
  userId: string | undefined;
  orgId: string | undefined;
  roles: string[];
  demo: boolean;
  path: string;
}) {
  const qc = useQueryClient();
  const on = !demo && !!userId && !!orgId;
  const owner = `${userId}:${orgId}`;
  const key = ["tour-state", userId];

  const state = useQuery({
    queryKey: key,
    enabled: on,
    retry: false,
    staleTime: 60_000,
    // A read on focus could answer after a save and bring the old state back.
    refetchOnWindowFocus: false,
    queryFn: () => readTourRow(userId!),
  });
  // undefined = not read yet or failed: nothing is offered (spec §6c).
  const row = on && state.isSuccess ? state.data : undefined;

  const [opened, setActive] = useState<Active | null>(null);
  const active = on && opened?.owner === owner ? opened : null;
  const steps = stepsForRoles(roles);
  const runs = useRef(0);
  const shownAny = useRef(false);
  /** Set by «Saltar», «Terminar» and «No mostrar más» on the way out: nothing else writes after them. */
  const closing = useRef(false);
  /** An auto start that could not show anything is not retried until the person comes back to Inicio. */
  const gaveUp = useRef(false);
  if (path !== "/home") gaveUp.current = false;
  const pathNow = useRef(path);
  pathNow.current = path;

  // Writes go one after the other, so a late «step» can never undo «Terminar».
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  function save(event: TourEvent): Promise<unknown> {
    const patch = exitPatch(event, qc.getQueryData<TourRow | null>(key) ?? null, nowIso());
    if (!userId || !Object.keys(patch).length) return Promise.resolve(null);
    // A read already on its way must not overwrite what is being saved.
    void qc.cancelQueries({ queryKey: key });
    const write = queue.current.then(async () => {
      const error = await writeTourRow(userId, patch);
      if (!error) {
        await qc.cancelQueries({ queryKey: key });
        qc.setQueryData<TourRow | null>(key, (old) => ({ ...EMPTY, ...old, ...patch }));
      }
      return error;
    });
    queue.current = write;
    return write;
  }

  function start(stepId: TourStepId) {
    shownAny.current = false;
    closing.current = false;
    setActive({ run: ++runs.current, owner, stepId, direction: 1, missing: [] });
  }

  // Auto start (CA1): read the Puesta en marcha only while there is a chance of opening.
  const candidate =
    on &&
    path === "/home" &&
    !active &&
    !gaveUp.current &&
    row !== undefined &&
    !row?.seen_at &&
    !row?.dismissed_at;
  const facts = useQuery({
    queryKey: ["tour-start", orgId, userId],
    enabled: candidate,
    retry: false,
    staleTime: 0,
    queryFn: () => readOnboardingFacts(orgId!, userId!),
  });
  const auto =
    candidate &&
    shouldAutoStart({
      hasOrg: !!orgId,
      demo,
      path,
      state: row,
      onboarding: facts.isSuccess && !facts.isFetching ? facts.data : undefined,
    });
  useEffect(() => {
    if (!auto) return;
    return whenNoPanel(() => start(steps[0]!.id));
    // start and steps are rebuilt on each render; only the decision to start matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto]);

  function finish() {
    if (closing.current) return;
    closing.current = true;
    setActive(null);
    void save({ type: "finish" });
    notify("finish");
  }

  return {
    active,
    steps,
    /** null hides the item of the account menu: demo, no company, or the state could not be read. */
    menu: row === undefined ? null : menuEntry(row, roles),
    openFromMenu() {
      if (row === undefined) return;
      start(menuEntry(row, roles).startAt);
    },
    /**
     * Called right before a card goes on screen. The first one writes seen_at: if that fails nothing is shown, and
     * if the person is gone by then it is taken back, so «seen» always means a card was seen.
     */
    async reveal(stillThere: () => boolean): Promise<boolean> {
      if (shownAny.current || qc.getQueryData<TourRow | null>(key)?.seen_at) return stillThere();
      const error = await save({ type: "open" });
      if (error) {
        gaveUp.current = true;
        setActive(null);
        return false;
      }
      if (stillThere()) return true;
      if (!shownAny.current) void save({ type: "unseen" });
      return false;
    },
    shown(stepId: TourStepId) {
      if (closing.current) return;
      shownAny.current = true;
      void save({ type: "step", stepId });
    },
    move(direction: TourDirection) {
      if (!active || closing.current) return;
      const next = neighbour(steps, active.missing, active.stepId, direction);
      if (next) setActive({ ...active, stepId: next.id, direction });
      else if (direction === 1) finish();
    },
    missing() {
      if (!active || closing.current) return;
      const next = afterMissing(
        steps,
        active.missing,
        active.stepId,
        active.direction,
        shownAny.current,
      );
      if (next.type === "finish") return finish();
      if (next.type === "close") {
        gaveUp.current = true;
        return setActive(null);
      }
      setActive({
        ...active,
        stepId: next.stepId,
        direction: next.direction,
        missing: [...active.missing, active.stepId],
      });
    },
    /** «Saltar», Esc and leaving on your own: keep the step; nothing reopens it. */
    skip() {
      if (!active || closing.current) return;
      // Nothing was on screen yet: there is nothing to resume or to announce.
      if (!shownAny.current) return setActive(null);
      closing.current = true;
      setActive(null);
      void save({ type: "step", stepId: active.stepId });
      notify("skip");
    },
    /** «No mostrar más»: only closes once the account has it. */
    async dismiss() {
      if (closing.current) return;
      closing.current = true;
      const error = await save({ type: "dismiss" });
      if (error) {
        closing.current = false;
        toast.error(errorText(error));
        // If the person left while it was saving, the card does not stay behind.
        const step = steps.find((s) => s.id === active?.stepId);
        if (step && (pathNow.current !== step.path || otherPanelOpen())) setActive(null);
        return;
      }
      setActive(null);
      notify("dismiss");
    },
  };
}

const nowIso = () => new Date().toISOString();

export type Tour = ReturnType<typeof useTour>;
