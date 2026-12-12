// specs/tanda-flujos CA2 (P-044): «Eliminar» a document asks first, naming it. Fictional data.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({ answer: true, asked: [] as string[] }));
vi.mock("@/components/confirm-dialog", () => ({
  askConfirm: async (title: string) => {
    h.asked.push(title);
    return h.answer;
  },
}));
vi.mock("@/components/drive", () => ({ SaveToDriveButton: () => null }));

import { Editor } from "@/components/hub/doc-editor";

const DOC = {
  id: "d1",
  section: "playbooks",
  title: "Guion de prueba",
  body: "Texto",
  scope: "team",
  mandatory: false,
} as unknown as Parameters<typeof Editor>[0]["doc"];

function setup() {
  const onDelete = vi.fn();
  render(
    <Editor
      doc={DOC}
      roles={["owner"]}
      isOwner
      saving={false}
      onSave={() => undefined}
      onDelete={onDelete}
    />,
  );
  return onDelete;
}
afterEach(() => {
  cleanup();
  h.asked = [];
});

describe("CA2 Eliminar documento", () => {
  it("asks with the title and deletes only when confirmed", async () => {
    h.answer = true;
    const onDelete = setup();
    fireEvent.click(screen.getByText("Eliminar"));
    await waitFor(() => expect(onDelete).toHaveBeenCalledTimes(1));
    expect(h.asked[0]).toContain("Guion de prueba");
  });
  it("does nothing when the question is dismissed", async () => {
    h.answer = false;
    const onDelete = setup();
    fireEvent.click(screen.getByText("Eliminar"));
    await waitFor(() => expect(h.asked.length).toBe(1));
    expect(onDelete).not.toHaveBeenCalled();
  });
});
