// NK-0009 CA-4: the /onboarding route reaches «Diagnóstico» without a proposal and never starts a reading to do it.
// useMe and useOnboarding are replaced; the real route component and steps are rendered. The name starts with «-» so the router ignores it.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  save: vi.fn(async (_p: Record<string, unknown>) => true),
  start: vi.fn(),
  confirm: vi.fn(async () => false),
  session: null as Record<string, unknown> | null,
  loading: false,
}));

vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({
    data: { roles: ["owner"], user: { id: "user-ana" }, currentOrg: { website: "" } },
  }),
  useCurrency: () => ({ money: (n: number) => String(n), symbol: "EUR" }),
}));
vi.mock("@/components/confirm-dialog", () => ({
  askConfirm: () => state.confirm(),
}));
vi.mock("@/hooks/use-onboarding", () => ({
  useOnboarding: () => ({
    data: state.session,
    isLoading: state.loading,
    save: state.save,
    basics: state.session?.basics ?? null,
  }),
  asJson: (v: unknown) => v,
}));
// Authorized by Fede (2026-11-14, NK-0167 SDD 2 U-2): the step is now «Líneas de negocio»; one fictitious primary line.
vi.mock("@/hooks/use-business-lines", () => ({
  useBusinessLines: () => ({
    data: [
      {
        id: "l1",
        model: "b2b",
        acv: 12000,
        friction: "committee",
        stage: "early",
        name: null,
        is_primary: true,
        position: 0,
      },
    ],
    isLoading: false,
    error: null,
    ports: {},
    refresh: vi.fn(),
  }),
}));
vi.mock("@tanstack/react-start", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-start")>()),
  useServerFn: (f: unknown) => f,
}));
vi.mock("@/components/onboarding/blocks", () => ({ BlocksStep: () => null }));
// The finished job the reading step polls (T21).
vi.mock("@tanstack/react-query", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-query")>()),
  useQuery: () => ({
    data: { status: "done", step: null, error: null, input: { depth: "express" } },
  }),
}));
vi.mock("@/lib/background.functions", () => ({
  startBackgroundJob: (...a: unknown[]) => state.start(...a),
}));
vi.mock("@/components/drive", () => ({ DriveSetupButton: () => null, DriveRefButton: () => null }));
vi.mock("@/components/page", () => ({
  Page: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-router")>()),
  Link: ({ children }: { children: React.ReactNode }) => <a href="/">{children}</a>,
}));

import { Route } from "./onboarding";

// onboarding-v3: the three core answers come first (CA1); these sessions already answered them.
const basics = { maturity: "sensing", sells: "Software de agenda", buyer: "Clínicas", how: "Demo" };

const Onboarding = Route.options.component as () => React.JSX.Element;

beforeEach(() => {
  state.save.mockClear();
  state.start.mockClear();
  state.confirm.mockClear();
});
afterEach(cleanup);

// specs/tanda-flujos-menores CA10 (P-061): while the saved step is being read there is a skeleton, never step 1.
describe("the /onboarding route while the session loads (P-061)", () => {
  it("draws a skeleton and no stepper, then the saved step once it answers", () => {
    state.loading = true;
    state.session = null;
    const { unmount } = render(<Onboarding />);
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^1\. / })).toBeNull();
    unmount();
    state.loading = false;
    state.session = {
      step: "sources",
      depth: "express",
      proposal: null,
      read_job_id: null,
      diagnosis: null,
      basics,
    };
    render(<Onboarding />);
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByRole("button", { name: "5. Líneas de negocio" })).toBeInTheDocument();
  });
});

describe("the /onboarding route without a proposal (NK-0009 CA-4)", () => {
  it("«5. Líneas de negocio» is enabled, saves the step and starts no reading", () => {
    state.session = {
      step: "sources",
      depth: "express",
      proposal: null,
      read_job_id: null,
      diagnosis: null,
      basics,
    };
    render(<Onboarding />);
    const bar = screen.getByRole("button", { name: "5. Líneas de negocio" }) as HTMLButtonElement;
    expect(bar.disabled).toBe(false);
    fireEvent.click(bar);
    expect(state.save).toHaveBeenCalledWith({ step: "diagnosis" });
    expect(state.start).not.toHaveBeenCalled();
  });

  it("«6. Revisión» stays disabled without a proposal", () => {
    state.session = {
      step: "sources",
      depth: "express",
      proposal: null,
      read_job_id: null,
      diagnosis: null,
      basics,
    };
    render(<Onboarding />);
    expect(
      (screen.getByRole("button", { name: "6. Revisión" }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it("«Seguir sin lectura» in «Tus fuentes» saves step diagnosis, a proposal from the answers and starts no reading", () => {
    state.session = {
      step: "sources",
      depth: "express",
      proposal: null,
      read_job_id: null,
      diagnosis: null,
      basics,
    };
    render(<Onboarding />);
    fireEvent.click(screen.getByRole("button", { name: "Seguir sin lectura" }));
    const patch = state.save.mock.calls[0]![0] as {
      step: string;
      proposal: { icps: { name: string }[] };
    };
    expect(patch.step).toBe("diagnosis");
    expect(patch.proposal.icps[0]!.name).toBe("Clínicas");
    expect(state.start).not.toHaveBeenCalled();
  });

  it("CA1: without the three answers a session on «Tus fuentes» opens «Lo básico» on its first question, the maturity", () => {
    state.session = {
      step: "sources",
      depth: "express",
      proposal: null,
      read_job_id: null,
      diagnosis: null,
    };
    render(<Onboarding />);
    // specs/ui-amigable capa 5 (P20): «Lo básico» opens one question at a time, starting with the maturity.
    expect(
      screen.getByRole("heading", { level: 1, name: "¿Dónde estás hoy?" }),
    ).toBeInTheDocument();
    expect(
      (screen.getByRole("button", { name: "3. Tus fuentes" }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it("using the diagnosis without a proposal saves {input, result} and step roadmap (CA-5)", () => {
    state.session = {
      step: "diagnosis",
      depth: "express",
      proposal: null,
      read_job_id: null,
      diagnosis: null,
    };
    render(<Onboarding />);
    fireEvent.click(screen.getByRole("button", { name: "Continuar con estas líneas" }));
    expect(state.save).toHaveBeenCalledTimes(1);
    const patch = state.save.mock.calls[0]![0] as {
      step: string;
      diagnosis: { input: unknown; result: unknown };
    };
    expect(patch.step).toBe("roadmap");
    expect(patch.diagnosis.input).toBeTruthy();
    expect(patch.diagnosis.result).toBeTruthy();
  });
});

describe("a saved session is taken up where it was (specs/onboarding-v2 D16, T21)", () => {
  it("on «Lectura» with the reading already done it moves on to the business lines", () => {
    state.session = {
      step: "reading",
      depth: "express",
      proposal: null,
      read_job_id: "job-1",
      diagnosis: null,
      basics,
    };
    render(<Onboarding />);
    expect(state.save).toHaveBeenCalledWith({ step: "diagnosis" });
    expect(state.start).not.toHaveBeenCalled();
  });
});

describe("F-007 (specs/uat-fede-1): after the lines the walkthrough never jumps back", () => {
  const read = {
    depth: "express",
    proposal: { summary: "s", positioning: {}, segments: [], icps: [], pillars: [] },
    read_job_id: "job-1",
    diagnosis: {
      input: { model: "b2b", acv: 12000, friction: "committee", stage: "early" },
      result: { archetype: "B" },
    },
    basics,
  };

  it("«Continuar con estas líneas» saves «Revisión», never «Tus fuentes»", () => {
    state.session = { ...read, step: "diagnosis" };
    render(<Onboarding />);
    fireEvent.click(screen.getByRole("button", { name: "Continuar con estas líneas" }));
    expect(state.save).toHaveBeenCalledTimes(1);
    expect(state.save.mock.calls[0]![0]).toMatchObject({ step: "blocks" });
  });

  it("a saved step that cannot open falls back to the last one that can, not to the start", () => {
    state.session = { ...read, proposal: null, step: "blocks" };
    render(<Onboarding />);
    expect(screen.getByRole("button", { name: "5. Líneas de negocio" }).className).toContain(
      "font-semibold",
    );
    expect(screen.getByRole("button", { name: "Continuar con estas líneas" })).toBeTruthy();
  });

  it("«3. Tus fuentes» with a finished reading asks first and stays if the person says no", async () => {
    state.session = { ...read, step: "diagnosis" };
    state.confirm.mockResolvedValueOnce(false);
    render(<Onboarding />);
    fireEvent.click(screen.getByRole("button", { name: "3. Tus fuentes" }));
    await new Promise((r) => setTimeout(r, 0));
    expect(state.confirm).toHaveBeenCalledTimes(1);
    expect(state.save).not.toHaveBeenCalled();
    state.confirm.mockResolvedValueOnce(true);
    fireEvent.click(screen.getByRole("button", { name: "3. Tus fuentes" }));
    await new Promise((r) => setTimeout(r, 0));
    expect(state.save).toHaveBeenCalledWith({ step: "sources" });
  });
});
