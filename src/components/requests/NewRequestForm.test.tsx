/* @vitest-environment jsdom */
import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { NewRequestForm } from "./NewRequestForm";

// Mock trpc mutation hook
vi.mock("~/trpc/react", () => ({
  api: {
    request: {
      create: {
        useMutation: () => ({ mutate: vi.fn() }),
      },
    },
    department: {
      getActive: {
        useQuery: () => ({ data: [] }),
      },
    },
    user: {
      getTechnicians: {
        useQuery: () => ({ data: [] }),
      },
    },
  },
}));

describe("NewRequestForm", () => {
  it("shows validation errors when required fields empty", async () => {
    render(<NewRequestForm />);

    fireEvent.click(screen.getByRole("button", { name: /créer la demande/i }));

    expect(await screen.findAllByText(/requis/i)).toBeTruthy();
  });
});
