// SDD-20261106-ux-core-screens-pattern, U-1 · CA-1, CA-2 (component): ScreenState shows a loading skeleton (never the content, never a number),
// the errorText() message with «Reintentar», and the content only when the query has data. Fictional data; no network.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ScreenState } from "@/components/page";
import { errorText } from "@/lib/errors";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const body = <p>contenido de prueba</p>;

describe("ScreenState", () => {
  it("while pending: busy region with accessible «Cargando…», no content", () => {
    render(
      <ScreenState isPending error={null} refetch={vi.fn()}>
        {body}
      </ScreenState>,
    );
    expect(screen.queryByText("contenido de prueba")).not.toBeInTheDocument();
    const region = screen.getByRole("status");
    expect(region).toHaveAttribute("aria-busy", "true");
    expect(region).toHaveTextContent("Cargando…");
    expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
  });

  it("draws a skeleton per kind of block", () => {
    for (const kind of ["list", "cards", "table", "line"] as const) {
      const { container, unmount } = render(
        <ScreenState isPending error={null} refetch={vi.fn()} skeleton={kind}>
          {body}
        </ScreenState>,
      );
      expect(container.querySelector(`[data-skeleton="${kind}"]`)).not.toBeNull();
      unmount();
    }
  });

  it("with an error: errorText() and «Reintentar», never the content; the button calls refetch", () => {
    const err = new Error("Failed to fetch");
    const refetch = vi.fn();
    render(
      <ScreenState isPending={false} error={err} refetch={refetch}>
        {body}
      </ScreenState>,
    );
    expect(screen.getByText(errorText(err))).toBeInTheDocument();
    expect(screen.queryByText("contenido de prueba")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("with data: only the content", () => {
    render(
      <ScreenState isPending={false} error={null} refetch={vi.fn()}>
        {body}
      </ScreenState>,
    );
    expect(screen.getByText("contenido de prueba")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
  });
});

// specs/ui-amigable D9 (F-020): a load that takes more than 8 s says so and offers «Reintentar», keeping the skeleton.
describe("ScreenState: slow load", () => {
  const SLOW = "Está tardando más de lo normal";

  it("before 8 s only the skeleton; at 8 s the notice and an outline «Reintentar» that refetches", () => {
    vi.useFakeTimers();
    const refetch = vi.fn();
    render(
      <ScreenState isPending error={null} refetch={refetch}>
        {body}
      </ScreenState>,
    );
    act(() => void vi.advanceTimersByTime(7999));
    expect(screen.queryByText(SLOW)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(1));
    const notice = screen.getByText(SLOW);
    // D10: announced politely and outside the busy region, so assistive tech reads it.
    expect(notice.closest("[aria-live=polite]")).not.toBeNull();
    expect(notice.closest("[aria-busy=true]")).toBeNull();
    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-busy", "true");
    expect(status.querySelector("[data-skeleton-row]")).not.toBeNull();
    const retry = screen.getByRole("button", { name: "Reintentar" });
    expect(retry.className).toContain("border");
    fireEvent.click(retry);
    expect(refetch).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("contenido de prueba")).not.toBeInTheDocument();
  });

  it("the timer starts again when a new load begins, and stops when data arrives", () => {
    vi.useFakeTimers();
    const { rerender } = render(
      <ScreenState isPending error={null} refetch={vi.fn()}>
        {body}
      </ScreenState>,
    );
    act(() => void vi.advanceTimersByTime(5000));
    rerender(
      <ScreenState isPending={false} error={null} refetch={vi.fn()}>
        {body}
      </ScreenState>,
    );
    expect(screen.getByText("contenido de prueba")).toBeInTheDocument();
    rerender(
      <ScreenState isPending error={null} refetch={vi.fn()}>
        {body}
      </ScreenState>,
    );
    act(() => void vi.advanceTimersByTime(5000));
    expect(screen.queryByText(SLOW)).not.toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(3000));
    expect(screen.getByText(SLOW)).toBeInTheDocument();
  });

  it("an error wins over the slow notice", () => {
    vi.useFakeTimers();
    const { rerender } = render(
      <ScreenState isPending error={null} refetch={vi.fn()}>
        {body}
      </ScreenState>,
    );
    act(() => void vi.advanceTimersByTime(9000));
    rerender(
      <ScreenState isPending={false} error={new Error("Failed to fetch")} refetch={vi.fn()}>
        {body}
      </ScreenState>,
    );
    expect(screen.queryByText(SLOW)).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("skeleton rows follow the radii of DESIGN §6 (20 cards, 16 rows)", () => {
    const { container, unmount } = render(
      <ScreenState isPending error={null} refetch={vi.fn()} skeleton="cards">
        {body}
      </ScreenState>,
    );
    expect(container.querySelector("[data-skeleton-row]")?.className).toContain("rounded-2xl");
    unmount();
    const list = render(
      <ScreenState isPending error={null} refetch={vi.fn()} skeleton="list">
        {body}
      </ScreenState>,
    );
    expect(list.container.querySelector("[data-skeleton-row]")?.className).toContain("rounded-xl");
  });
});
