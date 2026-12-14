// P-016 (specs/tanda-hallazgos): the way in for leads, one click from Leads (header and empty state), to the CSV upload
// of the existing Entrada de leads screen; in the header it is in «Más acciones» while leads wait to be qualified (P12).
import { Link } from "@tanstack/react-router";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconText } from "@/components/icon-text";

/** Anchor of the «Subir CSV» section in /leads/entrada. */
export const UPLOAD_LEADS_ANCHOR = "subir-csv";

export function UploadLeadsButton({
  variant = "outline",
  icon = true,
}: {
  variant?: "outline" | "default";
  /** The header of Leads draws its buttons without icons; the empty state keeps it. */
  icon?: boolean;
}) {
  return (
    <Button variant={variant} asChild>
      <Link to="/leads/entrada" hash={UPLOAD_LEADS_ANCHOR}>
        {icon ? <IconText icon={Upload}>Subir CSV</IconText> : "Subir CSV"}
      </Link>
    </Button>
  );
}
