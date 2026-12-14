// Under a margin or payback without data: what to load and where (specs/tanda-feedback-fede CA7). Silent when the
// figure has a value or nothing the person can load would fix it.
import { Link } from "@tanstack/react-router";

export function MissingData({
  f,
}: {
  f: { value?: number | null; state: string; reason: string | null };
}) {
  if (f.state !== "sin_dato") return null;
  const reason = f.reason ?? "";
  if (reason === "falta CAC real" || reason.startsWith("sin costes en"))
    return (
      <span className="block text-xs text-muted-foreground">
        Falta el CAC real: carga los costes de captación en{" "}
        <Link to="/metrics" search={{ seccion: "economia" }} className="underline">
          Métricas
        </Link>
        .
      </span>
    );
  if (reason === "falta margen")
    return (
      <span className="block text-xs text-muted-foreground">
        Carga el costo de tus productos en{" "}
        <Link to="/products" className="underline">
          Productos
        </Link>
        .
      </span>
    );
  return null;
}
