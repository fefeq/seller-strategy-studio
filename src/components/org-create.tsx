// «Nueva empresa»: one form for the switcher and the first screen. Name, web, currency and starting
// segments at once; warns before creating a company you already have; then opens Onboarding.
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { validatedUser } from "@/lib/session";
import { SESSION_CHECK_FAILED } from "@/lib/session-check";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Pick } from "@/components/fields";
import { CURRENCIES } from "@/lib/money";
import { similarOrg, twinNotice } from "@/lib/org-match";
import { errorText } from "@/lib/errors";
import { track } from "@/lib/analytics";
import type { Membership } from "@/hooks/use-me";

export type SegmentTemplate = "template" | "low_ticket" | "empty";
const SEGMENTS: Record<SegmentTemplate, string> = {
  empty: "Sin segmentos: los propone la puesta en marcha",
  template: "Por tamaño de contrato: SMB, Mid-market, Enterprise, Strategic",
  low_ticket: "Ticket bajo: Self-service y Venta asistida (menos de 5.000 al año)",
};

export function OrgCreateForm({
  orgs,
  onDone,
  location,
}: {
  orgs: Membership[];
  onDone?: () => void;
  location: string;
}) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [website, setWebsite] = useState("");
  const [currency, setCurrency] = useState("EUR");
  const [segments, setSegments] = useState<SegmentTemplate>("empty");
  const [busy, setBusy] = useState(false);
  const [forced, setForced] = useState(false);
  const twin = similarOrg({ name, website }, orgs);
  const notice = twin && !forced ? twinNotice({ name, website }, twin) : null;

  async function enter(orgId: string) {
    const user = await validatedUser();
    if (!user) return toast.error(SESSION_CHECK_FAILED);
    if (twin?.org.archived) {
      const { error } = await supabase.rpc("archive_organization", {
        _org: orgId,
        _archived: false,
      });
      if (error) return toast.error(errorText(error));
    }
    const { error } = await supabase
      .from("profiles")
      .update({ current_org_id: orgId })
      .eq("id", user.id);
    if (error) return toast.error(errorText(error));
    // H5: entering the existing company creates nothing; say so, or it looks like a creation that vanished.
    if (notice) toast.success(notice.enteredToast);
    onDone?.();
    await qc.resetQueries();
  }
  async function create(anyway = false) {
    if (twin && !forced && !anyway) return;
    if (anyway) setForced(true);
    setBusy(true);
    const { error } = await supabase.rpc("create_organization_full", {
      _name: name.trim(),
      _segments: segments,
      _website: website.trim() || undefined,
      _currency: currency,
    });
    setBusy(false);
    if (error) return toast.error(errorText(error));
    track("org_created", { location });
    onDone?.();
    await qc.resetQueries();
    navigate({ to: "/onboarding" });
  }

  return (
    <div className="space-y-3 text-sm">
      <label className="block space-y-1">
        <span className="eyebrow">Nombre</span>
        <Input
          autoFocus
          placeholder="Nombre de la empresa"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setForced(false);
          }}
        />
      </label>
      <label className="block space-y-1">
        <span className="eyebrow">Web (opcional)</span>
        <Input
          placeholder="empresa.com"
          value={website}
          onChange={(e) => {
            setWebsite(e.target.value);
            setForced(false);
          }}
        />
      </label>
      <label className="block space-y-1">
        <span className="eyebrow">Moneda</span>
        <Pick aria-label="Moneda" value={currency} options={CURRENCIES} onChange={setCurrency} />
      </label>
      <label className="block space-y-1">
        <span className="eyebrow">Segmentos para empezar</span>
        <Pick
          aria-label="Segmentos para empezar"
          value={segments}
          options={SEGMENTS}
          onChange={(v) => setSegments(v as SegmentTemplate)}
        />
      </label>
      {twin && notice ? (
        <div role="status" className="space-y-2 border-t border-signal pt-2">
          <p>{notice.text}</p>
          <div className="flex flex-col gap-2">
            <Button className="w-full" disabled={!name.trim() || busy} onClick={() => create(true)}>
              {busy ? "Creando…" : notice.createLabel}
            </Button>
            <Button
              variant="outline"
              className="w-full"
              disabled={busy}
              onClick={() => enter(twin.org.org_id)}
            >
              {notice.enterLabel}
            </Button>
          </div>
        </div>
      ) : (
        <Button className="w-full" disabled={!name.trim() || busy} onClick={() => create()}>
          {busy ? "Creando…" : "Crear y empezar la puesta en marcha"}
        </Button>
      )}
      {website.trim() && (
        <p className="text-xs text-muted-foreground">
          La puesta en marcha empezará leyendo esa web.
        </p>
      )}
    </div>
  );
}
