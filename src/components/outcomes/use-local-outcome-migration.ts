// specs/sugerencia-resultado (F-024, D3, D10, D11, O4, O7, O10, O11): the outcomes kept only in this browser
// (src/lib/daily-queue.ts) go up once, when /inbox opens, in any tab and at any width. One mark per company and person
// with the date of the last complete run and the still undecided suggestions; both go next time. The local log is never deleted.
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { OUTCOMES_KEY } from "@/components/outcomes/outcome-chips";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-me";
import { readOutcomes } from "@/lib/daily-queue";
import { storageGet, storageSet } from "@/lib/safe-storage";
import {
  migrationMarkKey,
  migrationNotice,
  parseMark,
  planLocalMigration,
  serializeMark,
} from "@/lib/suggestion-outcomes";
import { migrateLocalOutcomes } from "@/lib/suggestion-outcomes-data";

/** Two tabs opening at once: the second waits for the first (the database never duplicates, but the notice would). */
const LOCK_MS = 60_000;
const lockKey = (orgId: string, userId: string) => `nokko-outcomes-migrating:${orgId}:${userId}`;

/** Once per page load and company+person. */
const ran = new Set<string>();

export function useLocalOutcomeMigration() {
  const { data: me } = useMe();
  const orgId = me?.currentOrg?.org_id;
  const userId = me?.user?.id;
  const qc = useQueryClient();
  useEffect(() => {
    if (!orgId || !userId) return;
    const who = `${orgId}:${userId}`;
    if (ran.has(who)) return;
    ran.add(who);
    const entries = planLocalMigration(
      readOutcomes(orgId),
      parseMark(storageGet("local", migrationMarkKey(orgId, userId))),
    );
    if (!entries.length) return;
    const lock = Number(storageGet("local", lockKey(orgId, userId)) ?? 0);
    if (Date.now() - lock < LOCK_MS) return;
    storageSet("local", lockKey(orgId, userId), String(Date.now()));
    const started = new Date().toISOString();
    void migrateLocalOutcomes(supabase, entries)
      .then((r) => {
        // The undecided ones stay in the mark and are tried again next time (review C1).
        if (!r.failed)
          storageSet(
            "local",
            migrationMarkKey(orgId, userId),
            serializeMark({ at: started, pending: r.waitingIds }),
          );
        if (r.uploaded) void qc.invalidateQueries({ queryKey: OUTCOMES_KEY });
        const notice = migrationNotice(r);
        if (notice)
          toast(notice.title, {
            id: `outcomes-migration:${who}`,
            duration: 8_000,
            ...(notice.lines.length ? { description: notice.lines.join(" ") } : {}),
          });
      })
      .finally(() => storageSet("local", lockKey(orgId, userId), "0"));
  }, [orgId, userId, qc]);
}
