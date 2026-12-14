import { useState } from "react";
import { Button } from "@/components/ui/button";

/**
 * The state after «Crear cuenta» when the project asks to confirm the address: says where the mail went and
 * gives the two ways out (send it again, use another address). onResend resolves true when it was sent.
 */
export function CheckEmail({
  email,
  onResend,
  onOther,
}: {
  email: string;
  onResend: () => Promise<boolean>;
  onOther: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  async function resend() {
    setBusy(true);
    setSent(false);
    try {
      setSent(await onResend());
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="w-full max-w-sm space-y-4" role="status">
      <h1 className="page-title">Revisa tu email</h1>
      <p className="text-sm text-ink-mid">
        Te hemos escrito a <strong className="break-all text-ink">{email}</strong>. Abre el enlace
        del mail para confirmar la cuenta; si no lo ves, mira en spam.
      </p>
      {sent && (
        <p className="text-xs text-ink-mid">Te lo hemos reenviado. Puede tardar un minuto.</p>
      )}
      <Button className="w-full" disabled={busy} onClick={resend}>
        Reenviar el mail
      </Button>
      <Button type="button" variant="outline" className="w-full" onClick={onOther}>
        Usar otro email
      </Button>
    </div>
  );
}
