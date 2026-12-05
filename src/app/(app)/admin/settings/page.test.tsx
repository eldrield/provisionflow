import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import SettingsPage from "./page";
import { api } from "~/trpc/react";

const mockMutate = vi.fn();
const mockInvalidate = vi.fn();

vi.mock("~/trpc/react", () => ({
  api: {
    settings: {
      get: {
        useQuery: vi.fn(() => ({
          data: {
            id: "singleton",
            sessionTimeoutMinutes: 45,
            reminderFrequencyDays: 3,
            emailFrom: "admin@example.com",
            createdAt: new Date(),
            updatedAt: new Date(),
          },
          isLoading: false,
        })),
      },
      update: {
        useMutation: vi.fn(() => ({
          mutate: mockMutate,
          isPending: false,
        })),
      },
    },
    useUtils: vi.fn(() => ({
      settings: {
        get: { invalidate: mockInvalidate },
      },
    })),
  },
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe("SettingsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockInvalidate.mockResolvedValue(undefined);

    (api.settings.get.useQuery as ReturnType<typeof vi.fn>).mockReturnValue({
      data: {
        id: "singleton",
        sessionTimeoutMinutes: 45,
        reminderFrequencyDays: 3,
        emailFrom: "admin@example.com",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      isLoading: false,
    });

    (api.settings.update.useMutation as ReturnType<typeof vi.fn>).mockReturnValue({
      mutate: mockMutate,
      isPending: false,
    });
  });

  it("shows skeleton while settings.get is loading", () => {
    (api.settings.get.useQuery as ReturnType<typeof vi.fn>).mockReturnValue({
      data: null,
      isLoading: true,
    });

    render(<SettingsPage />);

    const pulseElements = document.querySelectorAll(".animate-pulse");
    expect(pulseElements.length).toBeGreaterThan(0);
    expect(screen.queryByLabelText(/Délai de session/i)).toBeNull();
  });

  it("renders all 3 fields pre-filled with mock settings data", async () => {
    render(<SettingsPage />);

    const sessionInput = screen.getByLabelText(
      /Délai de session \(minutes\)/i,
    ) as HTMLInputElement;
    const reminderInput = screen.getByLabelText(
      /Fréquence des rappels \(jours\)/i,
    ) as HTMLInputElement;
    const emailInput = screen.getByLabelText(
      /Adresse email d'expédition/i,
    ) as HTMLInputElement;

    await waitFor(() => {
      expect(sessionInput.value).toBe("45");
      expect(reminderInput.value).toBe("3");
      expect(emailInput.value).toBe("admin@example.com");
    });
  });

  it("calls settings.update mutation on valid submit", async () => {
    render(<SettingsPage />);

    await waitFor(() => {
      const sessionInput = screen.getByLabelText(
        /Délai de session \(minutes\)/i,
      ) as HTMLInputElement;
      expect(sessionInput.value).toBe("45");
    });

    const submitButton = screen.getByRole("button", { name: /Enregistrer/i });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(mockMutate).toHaveBeenCalledWith(
        expect.objectContaining({
          sessionTimeoutMinutes: 45,
          reminderFrequencyDays: 3,
          emailFrom: "admin@example.com",
        }),
      );
    });
  });

  it("disables submit button while mutation is pending", () => {
    (api.settings.update.useMutation as ReturnType<typeof vi.fn>).mockReturnValue({
      mutate: mockMutate,
      isPending: true,
    });

    render(<SettingsPage />);

    const submitButton = screen.getByRole("button", { name: /Enregistrement/i });
    expect(submitButton).toBeDisabled();
  });
});
