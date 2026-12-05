/* @vitest-environment jsdom */
import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { NewRequestFlow } from "./NewRequestFlow";

vi.mock("~/trpc/react", () => ({
  api: {
    department: {
      getActive: {
        useQuery: () => ({
          data: [
            { id: "cldeptaaaaaaaaaaaaaaaaaaaaaaaa", name: "Informatique", managerId: null, manager: null },
            { id: "cldeptbbbbbbbbbbbbbbbbbbbbbbbb", name: "RH", managerId: null, manager: null },
          ],
          isLoading: false,
        }),
      },
    },
    form: {
      getActive: {
        useQuery: () => ({
          data: [
            { id: "clformaaaaaaaaaaaaaaaaaaaaaaaa", name: "Formulaire Onboarding" },
            { id: "clformbbbbbbbbbbbbbbbbbbbbbbbb", name: "Formulaire Départ" },
          ],
          isLoading: false,
        }),
      },
      getActiveWithTemplates: {
        useQuery: () => ({
          data: { id: "clformaaaaaaaaaaaaaaaaaaaaaaaa", name: "Formulaire Onboarding", templateOrders: [] },
        }),
      },
    },
    request: {
      createDraft: {
        useMutation: ({ onSuccess }: { onSuccess?: (result: { id: string }, vars: unknown) => void } = {}) => ({
          mutate: vi.fn((vars: unknown) => {
            onSuccess?.({ id: "cldrftreqqqqqqqqqqqqqqqqqqqq" }, vars);
          }),
          isPending: false,
        }),
      },
      finalizeDraft: {
        useMutation: ({ onSuccess }: { onSuccess?: () => void } = {}) => ({
          mutate: vi.fn(() => { onSuccess?.(); }),
          isPending: false,
        }),
      },
    },
    formResponse: {
      clearByRequest: {
        useMutation: ({ onSettled }: { onSettled?: () => void } = {}) => ({
          mutate: vi.fn(() => { onSettled?.(); }),
          isPending: false,
        }),
      },
    },
  },
}));

vi.mock("~/components/forms/DynamicForm", () => ({
  DynamicForm: ({ templateId }: { templateId: string }) => (
    <div data-testid={`dynamic-form-${templateId}`} />
  ),
}));

vi.mock("~/components/requests/InlineConfirm", () => ({
  InlineConfirm: ({
    children,
    onConfirm,
  }: {
    children: React.ReactNode;
    onConfirm: () => void;
    message?: string;
  }) => (
    <div>
      {children}
      <button data-testid="inline-confirm-confirm" onClick={onConfirm}>
        Confirmer
      </button>
    </div>
  ),
}));

const mockOnSuccess = vi.fn();
const mockOnCancel = vi.fn();

function renderFlow() {
  return render(
    <NewRequestFlow onSuccess={mockOnSuccess} onCancel={mockOnCancel} />,
  );
}

describe("NewRequestFlow", () => {
  it("(a) only department dropdown shown initially — no form selector or submit button", () => {
    renderFlow();

    expect(screen.getByText(/sélectionnez d'abord un département/i)).toBeTruthy();
    expect(screen.queryByText(/sélectionnez maintenant un formulaire/i)).toBeNull();
    expect(screen.queryByRole("button", { name: /créer la demande/i })).toBeNull();
  });

  it("(b) after department select: step 2 renders with form selector", () => {
    renderFlow();

    fireEvent.click(screen.getByText(/sélectionnez un département/i));
    fireEvent.click(screen.getByText("Informatique"));

    expect(screen.getByText(/sélectionnez maintenant un formulaire/i)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /créer la demande/i })).toBeNull();
  });

  it("(c) after form select: step 3 renders with submit button", () => {
    renderFlow();

    fireEvent.click(screen.getByText(/sélectionnez un département/i));
    fireEvent.click(screen.getByText("Informatique"));

    fireEvent.click(screen.getByText(/sélectionnez un formulaire/i));
    fireEvent.click(screen.getByText("Formulaire Onboarding"));

    expect(screen.getByRole("button", { name: /créer la demande/i })).toBeTruthy();
    expect(screen.getByText("Informatique")).toBeTruthy();
    expect(screen.getByText("Formulaire Onboarding")).toBeTruthy();
  });

  it("(d) 'Modifier' button is rendered in step 3 header", () => {
    renderFlow();

    fireEvent.click(screen.getByText(/sélectionnez un département/i));
    fireEvent.click(screen.getByText("Informatique"));

    fireEvent.click(screen.getByText(/sélectionnez un formulaire/i));
    fireEvent.click(screen.getByText("Formulaire Onboarding"));

    expect(screen.getByRole("button", { name: /modifier/i })).toBeTruthy();
  });

  it("(e) confirming 'Modifier' resets to step 1", () => {
    renderFlow();

    fireEvent.click(screen.getByText(/sélectionnez un département/i));
    fireEvent.click(screen.getByText("Informatique"));

    fireEvent.click(screen.getByText(/sélectionnez un formulaire/i));
    fireEvent.click(screen.getByText("Formulaire Onboarding"));

    fireEvent.click(screen.getByTestId("inline-confirm-confirm"));

    expect(screen.getByText(/sélectionnez d'abord un département/i)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /créer la demande/i })).toBeNull();
  });
});
