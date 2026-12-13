// specs/tanda-flujos CA4 (P-046): the state after «Crear cuenta». Fictional address.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CheckEmail } from "@/components/auth/check-email";

afterEach(cleanup);

describe("CA4 Revisa tu email", () => {
  it("names the address and offers resend and another email", async () => {
    const onResend = vi.fn(async () => true);
    const onOther = vi.fn();
    render(<CheckEmail email="ana@ejemplo.test" onResend={onResend} onOther={onOther} />);
    expect(screen.getByText("Revisa tu email")).toBeTruthy();
    expect(screen.getByText(/ana@ejemplo\.test/)).toBeTruthy();
    fireEvent.click(screen.getByText("Reenviar el mail"));
    await waitFor(() => expect(onResend).toHaveBeenCalledTimes(1));
    await screen.findByText(/Te lo hemos reenviado/);
    fireEvent.click(screen.getByText("Usar otro email"));
    expect(onOther).toHaveBeenCalledTimes(1);
  });
  it("does not claim it was resent when the resend failed", async () => {
    const onResend = vi.fn(async () => false);
    render(<CheckEmail email="ana@ejemplo.test" onResend={onResend} onOther={() => undefined} />);
    fireEvent.click(screen.getByText("Reenviar el mail"));
    await waitFor(() => expect(onResend).toHaveBeenCalled());
    expect(screen.queryByText(/Te lo hemos reenviado/)).toBeNull();
  });
});
