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
    queryFn: () => readTourRow(userId!),
  });
  // undefined = not read yet or failed: nothing is offered (spec §6c).
  const row = on && state.isSuccess ? state.data : undefined;

  const [opened, setActive] = useState<Active | null>(null);
  const active = on && opened?.owner === owner ? opened : null;
  const steps = stepsForRoles(roles);
  const runs = useRef(0);
  const shownAny = useRef(false);
  const pathNow = useRef(path);
  pathNow.current = path;

  // Writes go one after the other, so a late «step» can never undo «Terminar».
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  function save(event: TourEvent): Promise<unknown> {
    const patch = exitPatch(event, qc.getQueryData<TourRow | null>(key) ?? null, nowIso());
    if (!userId || !Object.keys(patch).length) return Promise.resolve(null);
    const write = queue.current.then(async () => {
      const error = await writeTourRow(userId, patch);
      if (!error) qc.setQueryData<TourRow | null>(key, (old) => ({ ...EMPTY, ...old, ...patch }));
      return error;
    });
    queue.current = write;
    return write;
  }

  function start(stepId: TourStepId) {
    shownAny.current = false;
    setActive({ run: ++runs.current, owner, stepId, direction: 1, missing: [] });
  }

  // Auto start (CA1): read the Puesta en marcha only while there is a chance of opening.
  const candidate =
    on && path === "/home" && !active && row !== undefined && !row?.seen_at && !row?.dismissed_at;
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
  const starting = useRef(false);
  useEffect(() => {
    if (!auto) return;
    return whenNoPanel(() => {
      if (starting.current) return;
      starting.current = true;
      // seen_at goes first: if it cannot be saved, the tour does not open (it would open every time).
      void save({ type: "open" }).then((error) => {
        starting.current = false;
        if (!error && pathNow.current === "/home") start(steps[0]!.id);
      });
    });
    // save, start and steps are rebuilt on each render; only the decision to start matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto]);

  function finish() {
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
      void save({ type: "open" });
      start(menuEntry(row, roles).startAt);
    },
    shown(stepId: TourStepId) {
      shownAny.current = true;
      void save({ type: "step", stepId });
    },
    move(direction: TourDirection) {
      if (!active) return;
      const next = neighbour(steps, active.missing, active.stepId, direction);
      if (next) setActive({ ...active, stepId: next.id, direction });
      else if (direction === 1) finish();
    },
    missing() {
      if (!active) return;
      const next = afterMissing(
        steps,
        active.missing,
        active.stepId,
        active.direction,
        shownAny.current,
      );
      if (next.type === "finish") return finish();
      if (next.type === "close") return setActive(null);
      setActive({
        ...active,
        stepId: next.stepId,
        direction: next.direction,
        missing: [...active.missing, active.stepId],
      });
    },
    /** «Saltar», Esc and leaving on your own: keep the step; nothing reopens it. */
    skip() {
      if (!active) return;
      setActive(null);
      void save({ type: "step", stepId: active.stepId });
      notify("skip");
    },
    /** «No mostrar más»: only closes once the account has it. */
    async dismiss() {
      const error = await save({ type: "dismiss" });
      if (error) {
        toast.error(errorText(error));
        return;
      }
      setActive(null);
      notify("dismiss");
    },
  };
}

const nowIso = () => new Date().toISOString();

export type Tour = ReturnType<typeof useTour>;
