import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { QuestionnaireForm } from "./QuestionnaireForm";
import { RequestType } from "~/server/db";

// Mutable state captured by the mock closure so tests can override it
const mockMutationState = {
  mutate: vi.fn(),
  isPending: false,
};

vi.mock("~/trpc/react", () => ({
  api: {
    questionnaire: {
      submit: {
        useMutation: vi.fn((opts?: { onSuccess?: () => void; onError?: () => void }) => ({
          mutate: (data: unknown) => {
            mockMutationState.mutate(data);
            if ((mockMutationState as { _shouldError?: boolean })._shouldError) {
              opts?.onError?.();
            } else {
              opts?.onSuccess?.();
            }
          },
          isPending: mockMutationState.isPending,
        })),
      },
    },
  },
}));

vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
  },
}));

beforeEach(() => {
  mockMutationState.mutate = vi.fn();
  mockMutationState.isPending = false;
  delete (mockMutationState as { _shouldError?: boolean })._shouldError;
});

describe("QuestionnaireForm", () => {
  const mockRequest = {
    id: "req1",
    employeeName: "John Doe",
    employeeDepartment: "IT",
    employeeSite: "Paris",
    type: RequestType.ONBOARDING,
    dueDate: "2024-01-15",
  };

  it("renders employee name and form fields", () => {
    render(<QuestionnaireForm token="test-token" request={mockRequest} />);

    // Check request context
    expect(screen.getByText("John Doe")).toBeInTheDocument();
    expect(screen.getByText("IT")).toBeInTheDocument();
    expect(screen.getByText("Paris")).toBeInTheDocument();
    expect(screen.getByText("Intégration")).toBeInTheDocument();

    // Check form fields
    expect(screen.getByLabelText("Notes et besoins spécifiques")).toBeInTheDocument();
    expect(screen.getByLabelText("Date de livraison souhaitée")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Envoyer le questionnaire" })).toBeInTheDocument();
  });

  it("shows inline validation errors on empty submit", async () => {
    const { mockSubmit } = createMockSubmitMutation();
    
    render(<QuestionnaireForm token="test-token" request={mockRequest} />);

    // Submit without filling fields
    const submitButton = screen.getByRole("button", { name: "Envoyer le questionnaire" });
    fireEvent.click(submitButton);

    // Wait for validation errors
    await waitFor(() => {
      expect(screen.getByText("Ce champ est requis")).toBeInTheDocument();
      expect(screen.getByText("Date invalide")).toBeInTheDocument();
    });

    // Submit should not have been called due to validation errors
    expect(mockSubmit).not.toHaveBeenCalled();
  });

  it("shows success message after successful submit", async () => {
    const { mockSubmit } = createMockSubmitMutation();
    
    render(<QuestionnaireForm token="test-token" request={mockRequest} />);

    // Fill form
    const notesTextarea = screen.getByLabelText("Notes et besoins spécifiques");
    const dateInput = screen.getByLabelText("Date de livraison souhaitée");
    
    fireEvent.change(notesTextarea, { target: { value: "Some notes" } });
    fireEvent.change(dateInput, { target: { value: "2024-01-20" } });

    // Submit form
    const submitButton = screen.getByRole("button", { name: "Envoyer le questionnaire" });
    fireEvent.click(submitButton);

    // Wait for success message
    await waitFor(() => {
      expect(screen.getByText("Merci !")).toBeInTheDocument();
      expect(screen.getByText("Votre questionnaire a été envoyé. L'équipe IT a été notifiée.")).toBeInTheDocument();
    });

    expect(mockSubmit).toHaveBeenCalledWith({
      token: "test-token",
      notes: "Some notes",
      expectedDeliveryDate: "2024-01-20",
    });
  });

  it("submit button has min-h-[44px] class (touch target)", () => {
    render(<QuestionnaireForm token="test-token" request={mockRequest} />);

    const submitButton = screen.getByRole("button", { name: "Envoyer le questionnaire" });
    expect(submitButton).toHaveClass("min-h-[44px]");
  });

  it("shows loading state during submission", async () => {
    createMockSubmitMutation({ isPending: true });
    
    render(<QuestionnaireForm token="test-token" request={mockRequest} />);

    // Fill and submit form
    const notesTextarea = screen.getByLabelText("Notes et besoins spécifiques");
    const dateInput = screen.getByLabelText("Date de livraison souhaitée");
    
    fireEvent.change(notesTextarea, { target: { value: "Some notes" } });
    fireEvent.change(dateInput, { target: { value: "2024-01-20" } });

    // When isPending=true the button already shows "Envoi en cours..." on first render
    expect(screen.getByText("Envoi en cours...")).toBeInTheDocument();
    const submitButton = screen.getByRole("button", { name: /envoi/i });
    expect(submitButton.querySelector(".animate-spin")).toBeInTheDocument();
  });

  it("shows error toast on submission error", async () => {
    const { toast } = await import("sonner");
    createMockSubmitMutation({ shouldError: true });
    
    render(<QuestionnaireForm token="test-token" request={mockRequest} />);

    // Fill and submit form
    const notesTextarea = screen.getByLabelText("Notes et besoins spécifiques");
    const dateInput = screen.getByLabelText("Date de livraison souhaitée");
    
    fireEvent.change(notesTextarea, { target: { value: "Some notes" } });
    fireEvent.change(dateInput, { target: { value: "2024-01-20" } });

    const submitButton = screen.getByRole("button", { name: "Envoyer le questionnaire" });
    fireEvent.click(submitButton);

    // Wait for error toast
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(
        "Impossible d'envoyer le questionnaire. Veuillez réessayer.",
        { duration: 4000 }
      );
    });
  });
});

function createMockSubmitMutation(options: { isPending?: boolean; shouldError?: boolean } = {}) {
  const { isPending = false, shouldError = false } = options;
  mockMutationState.mutate = vi.fn();
  mockMutationState.isPending = isPending;
  (mockMutationState as { _shouldError?: boolean })._shouldError = shouldError || undefined;
  return { mockSubmit: mockMutationState.mutate };
}
