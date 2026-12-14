import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useMe } from "@/hooks/use-me";
import { useSetup } from "@/hooks/use-setup";
import { ScreenState } from "@/components/page";
import { NativeSelect } from "@/components/native-select";
import { ReviewBlock } from "@/components/onboarding/review-block";
import type { FrameOptions } from "@/components/onboarding/frame";
import { STEP_TITLES } from "@/components/onboarding/step-labels";
import { askText } from "@/components/confirm-dialog";
import { applySetupItems, undoSetupItems } from "@/lib/agent.functions";
import { redoOnboardingBlock } from "@/lib/onboarding.functions";
import { proposalItems, type SetupProposal } from "@/lib/setup-extraction";
import {
  BLOCK_LABEL,
  REDO_HINT_MAX,
  blockBasis,
  blockOf,
  blockOrder,
  proposalFindings,
  protectManual,
  type BlockId,
  type BlockState,
  type Finding,
  type Opinion,
} from "@/lib/onboarding";
import { fillItem, reviewItems, type ReviewItem, type Typed } from "@/lib/review-items";
import { hasAmount, reviewHeadline } from "@/lib/review-facts";
import { sourceStates, sourcesLine } from "@/lib/onboarding-source-states";
import type { SourceStatus } from "@/lib/onboarding-source-refs";
import type { Archetype } from "@/lib/gtm-diagnosis";
import { quarterOf } from "@/lib/metrics";
import { errorText } from "@/lib/errors";
import { segmentLineLabel, withSegmentLines } from "@/lib/proposed-lines";
import { useUnsavedGuard } from "@/hooks/use-unsaved-guard";
import { segmentActuals } from "@/lib/pipeline-real";
import type { DealLike, SegLike } from "@/lib/segment-coverage";
import { benchmarkById, type WinRateBenchmark } from "@/lib/win-rate-benchmark";
import { referenceMarks, typedMarks } from "@/lib/win-rate-mark";
import { confirmed } from "@/lib/save";

type Status = Partial<Record<BlockId, BlockState>>;

export const NO_PRICE_ROLE = "Sólo Owner, Sales Leader o Deal Desk cargan productos con precio";

/** What the company had when the review opened: approving a block must not hide its own points. */
type Snapshot = {
  segments: {
    id: string;
    name: string;
    win_rate_target: number | null;
    acv_min?: number | null;
    acv_max?: number | null;
  }[];
  productNames: string[];
  myQuota: number | null;
};

const unwrap = <T,>(r: { data: T | null; error: { message: string } | null }): T => {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
};

/**
 * The one review of the onboarding (specs/onboarding-v2 D1): one block open at a time, with what Nokko read beside its
 * points. Nothing is saved until its block is approved, only the marked points are, and what the person wrote is never
 * overwritten.
 */
export function BlocksStep({
  proposal,
  opinions,
  archetype,
  status,
  onStatus,
  onDone,
  findings = [],
  sources = [],
  statuses = [],
  frame = (_title, children) => children,
}: {
  proposal: SetupProposal;
  opinions: Opinion[];
  archetype: Archetype | null;
  status: Status;
  /** Resolves to false when the decision could not be saved. */
  onStatus: (s: Status) => Promise<unknown>;
  onDone: () => void;
  findings?: Finding[];
  sources?: string[];
  statuses?: SourceStatus[];
  /** The page around the step: the h1 names it and the conclusion of what is left is the lede (P1). */
  frame?: (title: string, children: ReactNode, opts?: FrameOptions) => ReactNode;
}) {
  const qc = useQueryClient();
  const { data: me } = useMe();
  const orgId = me?.currentOrg?.org_id;
  const userId = me?.user.id;
  const roles = me?.roles ?? [];
  const isOwner = roles.includes("owner");
  const canPrice = roles.some((r) => r === "owner" || r === "sales_leader" || r === "deal_desk");
  const orgCurrency = me?.currentOrg?.currency ?? "EUR";
  const quarter = quarterOf(new Date());
  const setupQ = useSetup();
  const apply = useServerFn(applySetupItems);
  const undo = useServerFn(undoSetupItems);
  const redo = useServerFn(redoOnboardingBlock);

  const segsQ = useQuery({
    queryKey: ["segments-review", orgId],
    queryFn: async () =>
      unwrap(await supabase.from("segments").select("id,name,win_rate_target,acv_min,acv_max")) ??
      [],
  });
  // F-012: a segment with closed deals of its own is not offered the market reference. Not part of the snapshot: if this
  // read fails the review still opens, without the reference.
  const dealsQ = useQuery({
    queryKey: ["deals-real", "review", orgId],
    queryFn: async () =>
      unwrap(
        await supabase
          .from("deals")
          .select("segment_id,amount,stage,close_date,closed_at,updated_at,created_at"),
      ) ?? [],
  });
  // onboarding-v3 D13: each proposed segment goes to the line whose ticket its ACV range holds, or stays «sin línea».
  const linesQ = useQuery({
    queryKey: ["business-lines-min", orgId],
    queryFn: async () =>
      (await supabase.from("business_lines").select("id,name,acv,model,friction,position")).data ??
      [],
  });
  const productsQ = useQuery({
    queryKey: ["product-names", orgId],
    queryFn: async () => unwrap(await supabase.from("products").select("name")) ?? [],
  });
  const quotaQ = useQuery({
    queryKey: ["my-quota", orgId, userId, quarter],
    enabled: !!userId,
    queryFn: async () =>
      unwrap(
        await supabase.from("quotas").select("amount").eq("user_id", userId!).eq("period", quarter),
      ) ?? [],
  });
  const lines = useMemo(() => linesQ.data ?? [], [linesQ.data]);

  const [snapshot, setSnapshot] = useState<(Snapshot & { setup: typeof setupQ.data }) | null>(null);
  const fetching =
    setupQ.isFetching || segsQ.isFetching || productsQ.isFetching || quotaQ.isFetching;
  useEffect(() => {
    if (snapshot || fetching || !setupQ.data || !segsQ.data || !productsQ.data || !quotaQ.data)
      return;
    const amount = quotaQ.data.map((q) => Number(q.amount)).find((n) => n > 0) ?? null;
    setSnapshot({
      setup: setupQ.data,
      segments: segsQ.data,
      productNames: productsQ.data.map((p) => p.name),
      myQuota: amount,
    });
  }, [snapshot, fetching, setupQ.data, segsQ.data, productsQ.data, quotaQ.data]);

  const [edits, setEdits] = useState<Record<string, Record<string, unknown>>>({});
  const [typed, setTyped] = useState<Record<string, Typed>>({});
  const [off, setOff] = useState<Set<string>>(new Set());
  const [picked, setPicked] = useState<BlockId | null>(null);
  const [currencyChoice, setCurrencyChoice] = useState("");
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  const { items, kept } = useMemo(() => {
    if (!snapshot?.setup) return { items: [] as ReviewItem[], kept: [] as string[] };
    const all = proposalItems(proposal, snapshot.segments, orgCurrency);
    const mine = snapshot.myQuota ? [{ period: quarter, amount: snapshot.myQuota }] : [];
    // set_quota is the person's own quota: only theirs counts as already written.
    const r = protectManual(all, { ...snapshot.setup.data, quarter, quotas: mine });
    const edited = withSegmentLines(r.items, lines).map((i) => ({
      ...i,
      args: edits[i.key] ?? i.args,
    }));
    return {
      items: reviewItems(edited, {
        segments: snapshot.segments,
        hasMyQuota: !!snapshot.myQuota,
        productNames: snapshot.productNames,
      }).map((i) => ({ ...i, args: edits[i.key] ?? i.args })),
      kept: r.kept,
    };
  }, [snapshot, proposal, orgCurrency, quarter, lines, edits]);

  const order = blockOrder(archetype);
  const byBlock = (b: BlockId) => items.filter((i) => blockOf(i) === b);
  const present = order.filter((b) => byBlock(b).length || status[b]);
  const blocked = (b: BlockId) => b === "products" && !canPrice;
  const pending = present.filter((b) => !status[b] && !blocked(b));
  const open = picked && pending.includes(picked) ? picked : (pending[0] ?? null);

  // CA-3: edits live in this screen until their block is approved; leaving with edits asks first.
  useUnsavedGuard(
    items.some((i) => (edits[i.key] || typed[i.key]?.value) && !status[blockOf(i)]),
    undefined,
  );

  // The accordion moves the focus to the block that opens (not on the first render).
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef<BlockId | null>(null);
  useEffect(() => {
    if (!open) return;
    if (previous.current && previous.current !== open) heading.current?.focus();
    previous.current = open;
  }, [open]);

  // S7: figures read in another currency are not approved until the person says which one they are in.
  const proposed =
    proposal.currency && /^[A-Z]{3}$/.test(proposal.currency) ? proposal.currency : null;
  const mismatch = !!proposed && proposed !== orgCurrency;
  const foreign = (b: BlockId) => mismatch && byBlock(b).some(hasAmount);
  const currencyOf = (b: BlockId) => (foreign(b) ? currencyChoice || proposed! : orgCurrency);

  const read = useMemo(() => {
    const fromProposal = proposalFindings(proposal, orgCurrency);
    const market = findings.filter(
      (f) => f.block && !f.discardedAt && f.text.startsWith("Fuente de mercado"),
    );
    return [...fromProposal, ...market];
  }, [proposal, orgCurrency, findings]);

  const bySegment = useMemo(
    () =>
      snapshot && Array.isArray(dealsQ.data)
        ? segmentActuals(snapshot.segments as unknown as SegLike[], dealsQ.data as DealLike[])
            .bySegment
        : undefined,
    [snapshot, dealsQ.data],
  );
  /** A segment not created yet has no deals of its own. */
  const realWinRate = (it: ReviewItem) =>
    bySegment &&
    (bySegment[String(it.args.segment_id ?? "")] ?? { winRate: null, closedSample: 0 });

  /**
   * F-012 CA4: a win rate is saved with where it came from: the reference, or the person. The point is already saved (the
   * tool has no way to say it, and the agent must not), so the mark is written after it, under RLS.
   */
  async function markWinRate(id: string, ref: WinRateBenchmark | undefined) {
    const row = await supabase.from("segments").select("field_sources").eq("id", id).single();
    if (row.error) throw row.error;
    await confirmed(
      supabase
        .from("segments")
        .update({
          field_sources: ref
            ? referenceMarks(row.data?.field_sources, ref, userId!)
            : typedMarks(row.data?.field_sources, userId!),
        })
        .eq("id", id)
        .select("id"),
    );
  }

  const setArg = (it: ReviewItem, path: string[], value: string) =>
    setEdits((e) => {
      const args = structuredClone(e[it.key] ?? it.args);
      let o: Record<string, unknown> = args;
      for (const p of path.slice(0, -1)) o = o[p] as Record<string, unknown>;
      const last = path[path.length - 1]!;
      o[last] = typeof o[last] === "number" ? (value === "" ? undefined : Number(value)) : value;
      return { ...e, [it.key]: args };
    });

  async function run(task: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      await task();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  const lastPending = (b: BlockId) => pending.length === 1 && pending[0] === b;

  const approve = (b: BlockId) =>
    run(async () => {
      const chosen = byBlock(b)
        .filter((i) => !off.has(i.key))
        .flatMap((i) => fillItem(i, typed[i.key] ?? {}) ?? []);
      if (!chosen.length) return;
      const r = await apply({ data: { items: chosen.map(({ tool, args }) => ({ tool, args })) } });
      const bad = r.filter((x) => !x.ok);
      const count = r.length - bad.length;
      // Nothing was saved: the block stays pending.
      if (!count) throw new Error(bad[0]?.error ?? "No se guardó nada.");
      if (bad.length)
        toast.warning(`${count} guardados, ${bad.length} con error: ${bad[0]?.error ?? ""}`);
      for (const [i, x] of r.entries()) {
        const it = chosen[i]!;
        const id = String(it.args.segment_id ?? x.undo?.id ?? "");
        if (!x.ok || it.needs !== "win_rate" || !id) continue;
        const ref = benchmarkById(typed[it.key]?.reference);
        // A figure typed for an existing segment is already stamped by the database; an inserted one has no mark yet.
        if (!ref && it.args.segment_id) continue;
        await markWinRate(id, ref).catch((e) =>
          toast.warning(`Guardé el win rate, pero no su origen: ${errorText(e)}`),
        );
      }
      // The company currency changes only once something was saved with those figures.
      if (foreign(b) && currencyChoice === proposed) {
        const [c] = await apply({
          data: { items: [{ tool: "set_currency", args: { currency: proposed } }] },
        }).catch((e) => [{ ok: false, error: errorText(e) }]);
        if (!c?.ok)
          toast.error(
            `Guardé los puntos, pero no pude cambiar la moneda a ${proposed}: ${c?.error ?? "sin detalle"}. Cámbiala en Empresa antes de usar esos importes.`,
          );
      }
      const refs = r.flatMap((x) => (x.undo ? [x.undo] : []));
      const done = await onStatus({
        ...status,
        [b]: { status: "approved", at: new Date().toISOString(), undo: refs, count },
      });
      void qc.invalidateQueries();
      setPicked(null);
      if (done !== false && lastPending(b)) onDone();
    });

  const skip = (b: BlockId) =>
    run(async () => {
      const done = await onStatus({
        ...status,
        [b]: { status: "skipped", at: new Date().toISOString() },
      });
      setPicked(null);
      if (done !== false && lastPending(b)) onDone();
    });

  const reopen = (b: BlockId) => {
    const next = { ...status };
    delete next[b];
    setPicked(b);
    return onStatus(next);
  };

  const undoBlock = (b: BlockId) =>
    run(async () => {
      const refs = status[b]?.undo ?? [];
      const r = refs.length ? await undo({ data: { refs } }) : null;
      if (r?.failed) {
        await qc.invalidateQueries();
        toast.error(
          `No pude deshacer todo: quedan ${r.failed} sin borrar. El bloque sigue aprobado.`,
        );
        return;
      }
      await reopen(b);
      await qc.invalidateQueries();
      setSnapshot(null);
    });

  const redoBlock = async (b: BlockId) => {
    const hint = await askText(`Rehacer «${BLOCK_LABEL[b]}» con IA`, {
      body: "¿Qué quieres que cambie? Puedes escribir una indicación corta o pegar un documento entero (posicionamiento, notas, una transcripción).",
      placeholder: "Por ejemplo: céntrate en agencias de más de 50 personas",
      confirmLabel: "Rehacer",
      multiline: true,
      maxLength: REDO_HINT_MAX,
    });
    if (!hint) return;
    await run(async () => {
      await redo({ data: { block: b, hint } });
      setEdits({});
      setTyped({});
      await qc.invalidateQueries({ queryKey: ["onboarding"] });
      toast.success("Bloque rehecho: revísalo.");
    });
  };

  const failed = setupQ.error ?? segsQ.error ?? productsQ.error ?? quotaQ.error;
  if (failed && !snapshot)
    return frame(
      STEP_TITLES.blocks,
      <ScreenState isPending={false} error={failed} refetch={() => qc.invalidateQueries()}>
        {null}
      </ScreenState>,
    );
  // E4: a skeleton while loading, never «0 €» nor a loose sentence.
  if (!me || !snapshot || !linesQ.data)
    return frame(
      STEP_TITLES.blocks,
      <div role="status" aria-busy="true" className="space-y-3">
        <span className="sr-only">Cargando tu propuesta…</span>
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <div className="space-y-3 rounded-2xl border bg-card p-5 shadow-soft">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </div>,
    );

  const readLine = sourcesLine(sourceStates(sources, findings, statuses, true));
  return frame(
    STEP_TITLES.blocks,
    <div className="space-y-2">
      {readLine && <p className="text-sm text-ink-mid">{readLine}</p>}
      {kept.length > 0 && (
        <p className="text-sm text-ink-mid">
          Mantengo lo que ya habías escrito ({kept.length} {kept.length === 1 ? "dato" : "datos"}):
          no lo propongo de nuevo.
        </p>
      )}
      <ol className="pt-2">
        {present.map((b, n) => {
          const st = status[b];
          if (b === open)
            return (
              <li key={b} className="py-3 motion-safe:animate-in motion-safe:fade-in">
                <ReviewBlock
                  headingRef={heading}
                  position={n + 1}
                  total={present.length}
                  title={BLOCK_LABEL[b]}
                  items={byBlock(b)}
                  off={off}
                  typed={typed}
                  currency={currencyOf(b)}
                  findings={read.filter((f) => f.block === b)}
                  level={blockBasis(proposal, b).level}
                  opinion={opinions.find((o) => o.block === b)}
                  realWinRate={realWinRate}
                  lineLabel={(it) =>
                    it.tool === "upsert_segment" && lines.length > 0 && !it.key.startsWith("wr-")
                      ? segmentLineLabel(it.args.business_line_id, lines)
                      : null
                  }
                  notice={
                    foreign(b) && (
                      <div className="mt-4 rounded-md border border-hairline-firm p-3 text-sm">
                        <label className="block">
                          Esta propuesta viene en {proposed} y tu empresa usa {orgCurrency}.
                          Confirma la moneda
                          <NativeSelect
                            className="mt-2 block"
                            aria-label="Moneda de los importes"
                            value={currencyChoice}
                            onChange={(e) => setCurrencyChoice(e.target.value)}
                          >
                            <option value="">Elige la moneda</option>
                            <option value={orgCurrency}>{orgCurrency} (la de tu empresa)</option>
                            <option value={proposed!} disabled={!isOwner}>
                              {proposed} (cambia la de tu empresa)
                            </option>
                          </NativeSelect>
                        </label>
                        <p className="mt-2 text-xs text-ink-mid">
                          No convierto: los importes se guardan tal como los ves.
                          {isOwner ? "" : " Cambiar la moneda de la empresa lo hace el Owner."}
                        </p>
                      </div>
                    )
                  }
                  blockedReason={
                    foreign(b) && !currencyChoice ? "Confirma la moneda para aprobar" : null
                  }
                  busy={busy}
                  last={lastPending(b)}
                  onToggle={(key) =>
                    setOff((s) => {
                      const x = new Set(s);
                      if (!x.delete(key)) x.add(key);
                      return x;
                    })
                  }
                  onType={(key, t) => setTyped((x) => ({ ...x, [key]: t }))}
                  onEdit={setArg}
                  onApprove={() => void approve(b)}
                  onSkip={() => void skip(b)}
                  onRedo={() => void redoBlock(b)}
                />
              </li>
            );
          const approved = st?.status === "approved";
          const count = st?.count;
          return (
            <li
              key={b}
              className="flex min-h-[52px] flex-wrap items-center gap-3 border-b border-hairline py-2"
            >
              <span
                aria-hidden
                className={`grid size-6 shrink-0 place-content-center rounded-full text-xs ${approved ? "bg-state-ok text-ink-reverse" : "bg-paper-sunk text-ink-mid"}`}
              >
                {n + 1}
              </span>
              {!st && !blocked(b) ? (
                <button
                  type="button"
                  className="section-title min-h-11 min-w-0 flex-1 cursor-pointer text-left"
                  onClick={() => setPicked(b)}
                >
                  {BLOCK_LABEL[b]}
                </button>
              ) : (
                <span className="section-title min-w-0 flex-1">{BLOCK_LABEL[b]}</span>
              )}
              <span className="text-sm text-ink-mid">
                {approved
                  ? `Aprobado${count ? ` · ${count} ${count === 1 ? "punto" : "puntos"}` : ""}`
                  : st
                    ? "Saltado"
                    : blocked(b)
                      ? NO_PRICE_ROLE
                      : "Pendiente"}
              </span>
              {approved &&
                (isOwner || !st.undo?.length ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => void undoBlock(b)}
                  >
                    Deshacer
                  </Button>
                ) : (
                  <span className="text-xs text-ink-mid">Deshacer lo puede hacer el Owner.</span>
                ))}
              {st?.status === "skipped" && (
                <Button size="sm" variant="ghost" disabled={busy} onClick={() => void reopen(b)}>
                  Revisarlo ahora
                </Button>
              )}
            </li>
          );
        })}
      </ol>
      {present.some((b) => status[b]?.status === "approved") && (
        <p className="text-xs text-ink-mid">
          Deshacer borra lo que ese bloque creó; lo que actualizó en su sitio se edita en
          Estrategia.
        </p>
      )}
      {!pending.length && (
        <div className="pt-4">
          <Button onClick={onDone}>Ver tu pipeline</Button>
        </div>
      )}
    </div>,
    { lede: reviewHeadline(present.length, pending.length) },
  );
}
