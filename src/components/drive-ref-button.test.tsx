// specs/ui-amigable D19 (V5): the Drive button of «Tus fuentes» is as big as «Elegir archivos».
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: {} } }));

import { DriveRefButton } from "./drive";
import { Button } from "@/components/ui/button";

afterEach(cleanup);

describe("DriveRefButton", () => {
  it("is an outline button of the default size and takes the classes of its place", () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <DriveRefButton onPick={() => {}} className="max-md:w-full" />
        <Button variant="outline">Referencia</Button>
      </QueryClientProvider>,
    );
    const drive = screen.getByRole("button", { name: "Añadir desde Google Drive" });
    const reference = screen.getByRole("button", { name: "Referencia" }).className.split(" ");
    for (const c of reference) expect(drive.className.split(" ")).toContain(c);
    expect(drive.className).toContain("max-md:w-full");
  });
});
