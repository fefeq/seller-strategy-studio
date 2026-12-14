import { Link } from "@tanstack/react-router";

/** B1: two views of one place — the guided onboarding and «Completar» (the former Configuración, /setup). */
export function OnboardingViews({ completar = false }: { completar?: boolean }) {
  const cls = (on: boolean) =>
    // DESIGN §7 (B): pills; the current view is indigo soft with an indigo border, like ToggleGroup.
    `inline-flex min-h-11 items-center rounded-full border px-3 py-1.5 text-sm md:min-h-0 ${on ? "border-accent-brand bg-accent-brand-soft font-medium text-ink" : "border-hairline text-ink-mid hover:bg-paper-edge hover:text-ink"}`;
  return (
    <nav aria-label="Vistas de la puesta en marcha" className="mb-6 flex flex-wrap gap-2">
      <Link to="/onboarding" className={cls(!completar)}>
        Recorrido guiado
      </Link>
      <Link to="/onboarding/completar" className={cls(completar)}>
        Completar con IA, entrevista o formulario
      </Link>
    </nav>
  );
}
