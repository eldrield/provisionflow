import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { InlineConfirm } from "./InlineConfirm";

describe("InlineConfirm", () => {
  it("should render children as trigger", () => {
    const onConfirm = vi.fn();
    render(
      <InlineConfirm onConfirm={onConfirm}>
        <button>Trigger Button</button>
      </InlineConfirm>
    );

    expect(screen.getByText("Trigger Button")).toBeInTheDocument();
  });

  it("should show confirmation popover when trigger is clicked", () => {
    const onConfirm = vi.fn();
    render(
      <InlineConfirm onConfirm={onConfirm}>
        <button>Trigger Button</button>
      </InlineConfirm>
    );

    const trigger = screen.getByText("Trigger Button");
    fireEvent.click(trigger);

    expect(screen.getByText("Clôturer cette demande ? Cette action est irréversible.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirmer" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Annuler" })).toBeInTheDocument();
  });

  it("should call onConfirm when confirm button is clicked", () => {
    const onConfirm = vi.fn();
    render(
      <InlineConfirm onConfirm={onConfirm}>
        <button>Trigger Button</button>
      </InlineConfirm>
    );

    const trigger = screen.getByText("Trigger Button");
    fireEvent.click(trigger);

    const confirmButton = screen.getByRole("button", { name: "Confirmer" });
    fireEvent.click(confirmButton);

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("should not call onConfirm when cancel button is clicked", () => {
    const onConfirm = vi.fn();
    render(
      <InlineConfirm onConfirm={onConfirm}>
        <button>Trigger Button</button>
      </InlineConfirm>
    );

    const trigger = screen.getByText("Trigger Button");
    fireEvent.click(trigger);

    const cancelButton = screen.getByRole("button", { name: "Annuler" });
    fireEvent.click(cancelButton);

    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("should close popover when cancel button is clicked", () => {
    const onConfirm = vi.fn();
    render(
      <InlineConfirm onConfirm={onConfirm}>
        <button>Trigger Button</button>
      </InlineConfirm>
    );

    const trigger = screen.getByText("Trigger Button");
    fireEvent.click(trigger);

    const cancelButton = screen.getByRole("button", { name: "Annuler" });
    fireEvent.click(cancelButton);

    expect(screen.queryByText("Clôturer cette demande ? Cette action est irréversible.")).not.toBeInTheDocument();
  });

  it("should close popover when confirm button is clicked", () => {
    const onConfirm = vi.fn();
    render(
      <InlineConfirm onConfirm={onConfirm}>
        <button>Trigger Button</button>
      </InlineConfirm>
    );

    const trigger = screen.getByText("Trigger Button");
    fireEvent.click(trigger);

    const confirmButton = screen.getByRole("button", { name: "Confirmer" });
    fireEvent.click(confirmButton);

    expect(screen.queryByText("Clôturer cette demande ? Cette action est irréversible.")).not.toBeInTheDocument();
  });

  it("should render spinner instead of confirm text when isPending is true", () => {
    const onConfirm = vi.fn();
    render(
      <InlineConfirm onConfirm={onConfirm} isPending={true}>
        <button>Trigger Button</button>
      </InlineConfirm>
    );

    const trigger = screen.getByText("Trigger Button");
    fireEvent.click(trigger);

    expect(screen.queryByText("Confirmer")).not.toBeInTheDocument();
    const annulerButton = screen.getByRole("button", { name: "Annuler" });
    expect(annulerButton).toBeInTheDocument();
    const popoverContent = annulerButton.closest("[data-slot='popover-content']") ?? annulerButton.parentElement?.parentElement;
    const disabledButtons = popoverContent?.querySelectorAll("button[disabled]");
    expect(disabledButtons?.length).toBeGreaterThan(0);
  });

  it("should use custom message and button texts", () => {
    const onConfirm = vi.fn();
    render(
      <InlineConfirm
        onConfirm={onConfirm}
        message="Custom confirmation message?"
        confirmText="Yes"
        cancelText="No"
      >
        <button>Trigger Button</button>
      </InlineConfirm>
    );

    const trigger = screen.getByText("Trigger Button");
    fireEvent.click(trigger);

    expect(screen.getByText("Custom confirmation message?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Yes" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "No" })).toBeInTheDocument();
  });
});
