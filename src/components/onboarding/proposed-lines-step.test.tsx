// specs/onboarding-v3 CA13 (P2, P7): the lines the reading proposes arrive in step 4 to confirm, edit or discard, each
// with its source; without proposals the step starts empty and the ticket field brings no number. Fictitious data.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const edits = vi.hoisted(() => ({ calls: [] as unknown[] }));
vi.mock("@/hooks/use-business-lines", () => ({
  useBusinessLines: () => ({
    data: [],
    isLoading: false,
    error: null,
    ports: {},
    refresh: vi.fn(),
  }),
}));
vi.mock("@/lib/business-lines-editor", () => ({
  editBusinessLine: async (_p: unknown, _r: unknown, action: unknown) => {
    edits.calls.push(action);
    return { committed: true, diagnosisSynced: true };
  },
  syncPrimaryDiagnosis: vi.fn(),
}));
vi.mock("@/hooks/use-me", () => ({
  useCurrency: () => ({ money: (n: number) => `${n} €`, symbol: "€" }),
}));
vi.mock("@/components/confirm-dialog", () => ({ askConfirm: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { BusinessLinesStep } from "./business-lines-step";
import type { ProposedLine } from "@/lib/setup-extraction";

const initial = {
  model: "b2b" as const,
  acv: 0,
  friction: "self_serve" as const,
  stage: "early" as const,
};
const individual: ProposedLine = {
  name: "Planes individuales",
  model: "b2b",
  acv: 468,
  friction: "self_serve",
  stage: "early",
  source: "Web · precios",
};
const agency: ProposedLine = {
  ...individual,
  name: "Agencia y empresa",
  acv: null,
  friction: "committee",
};

afterEach(() => {
  cleanup();
  edits.calls = [];
});

describe("BusinessLinesStep with proposed lines (CA13)", () => {
  it("shows the two Postin lines with their source, ready to confirm without typing them", async () => {
    const discard = vi.fn();
    render(
      <BusinessLinesStep
        orgId="org-f"
        roles={["owner"]}
        initial={initial}
        proposed={[individual, agency]}
        onDiscardProposed={discard}
        saveDiagnosis={vi.fn()}
        onNext={vi.fn()}
      />,
    );
    expect(screen.getByText("Planes individuales")).toBeInTheDocument();
    expect(screen.getByText("Agencia y empresa")).toBeInTheDocument();
    expect(screen.getAllByText("Fuente: Web · precios")).toHaveLength(2);
    fireEvent.click(screen.getAllByRole("button", { name: "Descartar" })[1]!);
    expect(discard).toHaveBeenCalledWith("Agencia y empresa");
    fireEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    await vi.waitFor(() =>
      expect(edits.calls[0]).toMatchObject({ kind: "save", name: "Planes individuales" }),
    );
  });

  it("P7: a line without a ticket from the source opens the form with the ticket empty", () => {
    render(
      <BusinessLinesStep
        orgId="org-f"
        roles={["owner"]}
        initial={initial}
        proposed={[agency]}
        saveDiagnosis={vi.fn()}
        onNext={vi.fn()}
      />,
    );
    expect(screen.getByText(/ticket sin dato/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Completar ticket" }));
    expect(screen.getByLabelText(/Ticket anual por cliente/)).toHaveValue("");
    expect(screen.getByLabelText("Nombre (opcional)")).toHaveValue("Agencia y empresa");
  });

  it("without sources the step starts empty and the first line's ticket brings no number", () => {
    render(
      <BusinessLinesStep
        orgId="org-f"
        roles={["owner"]}
        initial={initial}
        suggestedName="Software de agenda"
        saveDiagnosis={vi.fn()}
        onNext={vi.fn()}
      />,
    );
    expect(screen.queryByRole("region", { name: "Líneas propuestas" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Crear tu primera línea" }));
    expect(screen.getByLabelText(/Ticket anual por cliente/)).toHaveValue("");
    expect(screen.getByLabelText("Nombre (opcional)")).toHaveValue("Software de agenda");
  });
});
