// specs/onboarding-v3 D5, CA6: without a usable company AI key the reading is blocked and the step explains how to get
// the key; the rest of the onboarding goes on («Seguir sin lectura»). Only the Owner sees the key field. Fictitious data.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const s = vi.hoisted(() => ({
  roles: ["owner"] as string[],
  status: [] as { status: string; checked_at: string }[],
  saved: [] as unknown[],
}));

vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({
    data: { user: { id: "u1" }, roles: s.roles, currentOrg: { org_id: "org-1", website: "" } },
  }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: async () => ({ data: s.status, error: null }),
    storage: { from: () => ({ upload: async () => ({ error: null }) }) },
  },
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (f: unknown) => f }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="/">{children}</a>,
}));
vi.mock("@/components/drive", () => ({ DriveSetupButton: () => null, DriveRefButton: () => null }));
vi.mock("@/lib/background.functions", () => ({ startBackgroundJob: vi.fn() }));
vi.mock("@/lib/ai-key.functions", () => ({
  saveAiKeyFn: async (a: unknown) => (s.saved.push(a), { status: "ok" }),
  deleteAiKeyFn: async () => ({ ok: true }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

import { AI_KEY_MESSAGES, AI_KEY_STEP, OPENROUTER_KEYS_URL } from "@/lib/ai-key";
import { SourcesStep } from "./sources";
import { AiKeyCard } from "@/components/ai-key-card";

function renderStep(ai: { ok: boolean; reason: string | null }) {
  const onSkip = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SourcesStep
        depth="standard"
        notes="Qué vendo: algo"
        ai={ai}
        aiKeyStep={<AiKeyCard variant="onboarding" />}
        onStarted={vi.fn()}
        onSkip={onSkip}
      />
    </QueryClientProvider>,
  );
  return onSkip;
}

beforeEach(() => {
  s.roles = ["owner"];
  s.status = [];
  s.saved.length = 0;
});
afterEach(cleanup);

describe("AI key step before the reading (CA6)", () => {
  it("without a key: explains what, where, cost and safety; the reading is blocked; skipping still works", async () => {
    const onSkip = renderStep({ ok: false, reason: AI_KEY_MESSAGES.missing });
    const card = screen.getByRole("region", { name: AI_KEY_STEP.title });
    expect(card.textContent).toContain(AI_KEY_STEP.where);
    expect(card.textContent).toContain(AI_KEY_STEP.cost);
    expect(card.textContent).toContain(AI_KEY_STEP.safe);
    expect(
      screen.getByRole("link", { name: "Crear clave en OpenRouter" }).getAttribute("href"),
    ).toBe(OPENROUTER_KEYS_URL);
    expect(screen.getByRole("button", { name: "Que Nokko lo lea" })).toHaveProperty(
      "disabled",
      true,
    );
    fireEvent.click(screen.getByRole("button", { name: "Seguir sin lectura" }));
    expect(onSkip).toHaveBeenCalledOnce();
  });

  it("the Owner pastes the key once; the field is a password and is emptied after saving", async () => {
    renderStep({ ok: false, reason: AI_KEY_MESSAGES.missing });
    const field = screen.getByLabelText("Clave de OpenRouter") as HTMLInputElement;
    expect(field.type).toBe("password");
    fireEvent.change(field, { target: { value: "sk-or-v1-" + "x".repeat(40) } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar clave" }));
    await waitFor(() => expect(s.saved).toHaveLength(1));
    await waitFor(() => expect(field.value).toBe(""));
  });

  it("a member who is not the Owner sees no key field, only who can load it", () => {
    s.roles = ["ae"];
    renderStep({ ok: false, reason: AI_KEY_MESSAGES.missing });
    expect(screen.queryByLabelText("Clave de OpenRouter")).toBeNull();
    expect(screen.getByText(/Pídele al Owner/)).toBeTruthy();
  });

  it("with a usable key the step does not appear and the reading is offered", () => {
    renderStep({ ok: true, reason: null });
    expect(screen.queryByRole("region", { name: AI_KEY_STEP.title })).toBeNull();
  });
});
