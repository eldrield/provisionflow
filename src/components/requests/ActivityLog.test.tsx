import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ActivityLog } from "./ActivityLog";

// Import the mocked api
import { api } from "~/trpc/react";

// Mock constants (28-char CUIDs)
const REQUEST_ID_1 = "claaaaaaaaaaaaaaaaaaaaaaaaa1"; // 28 ✓
const ACTIVITY_ID_1 = "claaaaaaaaaaaaaaaaaaaaaaaaa2"; // 28 ✓
const ACTIVITY_ID_2 = "claaaaaaaaaaaaaaaaaaaaaaaaa4"; // 28 ✓
const USER_ID_1 = "claaaaaaaaaaaaaaaaaaaaaaaaa3"; // 28 ✓
const USER_ID_2 = "claaaaaaaaaaaaaaaaaaaaaaaaa5"; // 28 ✓

// Mock setup
vi.mock("~/trpc/react", () => ({
  api: {
    requestActivity: {
      getByRequest: {
        useQuery: vi.fn(),
      },
    },
  },
}));

const mockBlockAnsweredEntry = {
  id: ACTIVITY_ID_1,
  requestId: REQUEST_ID_1,
  userId: USER_ID_1,
  userRole: "TECHNICIAN",
  action: "BLOCK_ANSWERED",
  blockId: "cldddddddddddddddddddddddddd",
  metadata: { answerSummary: "Option A" },
  createdAt: new Date("2026-03-22T10:30:00Z"),
  user: { id: USER_ID_1, username: "jsmith" },
};

const mockTaskCompletedEntry = {
  id: ACTIVITY_ID_2,
  requestId: REQUEST_ID_1,
  userId: USER_ID_1,
  userRole: "TECHNICIAN",
  action: "TASK_COMPLETED",
  blockId: null,
  metadata: { taskName: "Installation des logiciels" },
  createdAt: new Date("2026-03-22T10:30:00Z"),
  user: { id: USER_ID_1, username: "jsmith" },
};

const mockRequestCreatedEntry = {
  id: ACTIVITY_ID_1,
  requestId: REQUEST_ID_1,
  userId: USER_ID_2,
  userRole: "HR",
  action: "REQUEST_CREATED",
  blockId: null,
  metadata: null,
  createdAt: new Date("2026-03-22T10:00:00Z"),
  user: { id: USER_ID_2, username: "jdoe" },
};

const mockRequestClosedEntry = {
  id: ACTIVITY_ID_2,
  requestId: REQUEST_ID_1,
  userId: USER_ID_1,
  userRole: "TECHNICIAN",
  action: "REQUEST_CLOSED",
  blockId: null,
  metadata: null,
  createdAt: new Date("2026-03-22T10:30:00Z"),
  user: { id: USER_ID_1, username: "jsmith" },
};

describe("ActivityLog", () => {
  it("shows 5 skeleton rows when loading", () => {
    (api.requestActivity.getByRequest.useQuery as ReturnType<typeof vi.fn>)
      .mockReturnValue({ data: undefined, isLoading: true });

    render(<ActivityLog requestId={REQUEST_ID_1} />);

    const pulseElements = document.querySelectorAll(".animate-pulse");
    expect(pulseElements.length).toBeGreaterThanOrEqual(5);
  });

  it("shows empty state message when no logs", () => {
    (api.requestActivity.getByRequest.useQuery as ReturnType<typeof vi.fn>)
      .mockReturnValue({ data: [], isLoading: false });

    render(<ActivityLog requestId={REQUEST_ID_1} />);

    expect(
      screen.getByText("Aucune activité enregistrée."),
    ).toBeInTheDocument();
  });

  it("renders BLOCK_ANSWERED entry with username and answerSummary", () => {
    (api.requestActivity.getByRequest.useQuery as ReturnType<typeof vi.fn>)
      .mockReturnValue({ data: [mockBlockAnsweredEntry], isLoading: false });

    render(<ActivityLog requestId={REQUEST_ID_1} />);

    expect(screen.getByText("TECHNICIAN")).toBeInTheDocument();
    expect(screen.getByText("jsmith — TECHNICIAN a répondu : Option A")).toBeInTheDocument();
  });

  it("renders TASK_COMPLETED entry with task name", () => {
    (api.requestActivity.getByRequest.useQuery as ReturnType<typeof vi.fn>)
      .mockReturnValue({ data: [mockTaskCompletedEntry], isLoading: false });

    render(<ActivityLog requestId={REQUEST_ID_1} />);

    expect(screen.getByText("TECHNICIAN")).toBeInTheDocument();
    expect(screen.getByText("jsmith — TECHNICIAN a coché 'Installation des logiciels'")).toBeInTheDocument();
  });

  it("renders REQUEST_CREATED and REQUEST_CLOSED as system events", () => {
    (api.requestActivity.getByRequest.useQuery as ReturnType<typeof vi.fn>)
      .mockReturnValue({ 
        data: [mockRequestCreatedEntry, mockRequestClosedEntry], 
        isLoading: false 
      });

    render(<ActivityLog requestId={REQUEST_ID_1} />);

    expect(screen.getByText("HR")).toBeInTheDocument();
    expect(screen.getByText("jdoe — HR a créé la demande")).toBeInTheDocument();
    expect(screen.getByText("TECHNICIAN")).toBeInTheDocument();
    expect(screen.getByText("jsmith — TECHNICIAN a clôturé la demande")).toBeInTheDocument();
  });

  it("no delete or edit controls are present in the DOM", () => {
    (api.requestActivity.getByRequest.useQuery as ReturnType<typeof vi.fn>)
      .mockReturnValue({ data: [mockBlockAnsweredEntry], isLoading: false });

    render(<ActivityLog requestId={REQUEST_ID_1} />);

    expect(screen.queryByRole("button", { name: /supprimer|effacer|delete|edit|modifier/i })).not.toBeInTheDocument();
  });
});
