// specs/tanda-feedback-fede CA6 (F-018): the battlecard dialog shows the G2 options and reads the one picked.
// Fictional names, the server function is mocked.
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ sent: [] as string[] }));
vi.mock("@tanstack/react-start", async (original) => ({
  ...(await original<typeof import("@tanstack/react-start")>()),
  useServerFn: (f: unknown) => f,
}));
vi.mock("@/lib/apify.functions", () => ({
  battlecardFromReviews: async ({ data }: { data: { competitor: string } }) => {
    h.sent.push(data.competitor);
    return data.competitor.startsWith("https")
      ? {
          title: "Battlecard: Demo Suite",
          markdown: "Texto de prueba",
          product: { name: "Demo Suite", url: data.competitor },
          count: 3,
          average: 4,
        }
      : {
          options: [{ name: "Demo Suite", url: "https://www.g2.com/products/demo-suite/reviews" }],
        };
  },
  accountJobs: vi.fn(),
  stakeholderRole: vi.fn(),
}));
vi.mock("@/lib/confirm-spend", () => ({ confirmSpend: async () => true }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/components/background", () => ({ BackgroundButton: () => null }));
vi.mock("@/hooks/use-linkedin-legal", () => ({ useLinkedinLegalPause: () => false }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { BattlecardFromReviews } from "./linkedin";

describe("Battlecard desde G2 sin coincidencia", () => {
  it("lists the options and reads the chosen one by its link", async () => {
    render(<BattlecardFromReviews onSaved={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Battlecard desde reseñas de G2" }));
    fireEvent.change(screen.getByPlaceholderText(/Competidor/), { target: { value: "Zeta" } });
    fireEvent.click(screen.getByRole("button", { name: "Leer y redactar" }));
    fireEvent.click(await screen.findByRole("button", { name: "Elegir Demo Suite" }));
    expect(await screen.findByText("Texto de prueba")).toBeTruthy();
    expect(h.sent).toEqual(["Zeta", "https://www.g2.com/products/demo-suite/reviews"]);
  });
});
