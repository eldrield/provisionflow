import { describe, it, expect, vi } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { UserTable } from "~/components/admin/UserTable";
import { api } from "~/trpc/react";

// Mock dependencies
const mockDeactivateMutate = vi.fn();

vi.mock("~/trpc/react", () => ({
  api: {
    user: {
      getAll: {
        useQuery: vi.fn(),
      },
      deactivate: {
        useMutation: vi.fn(() => ({
          mutate: mockDeactivateMutate,
          isPending: false,
        })),
      },
    },
    useUtils: vi.fn(() => ({
      user: {
        getAll: {
          invalidate: vi.fn(),
        },
      },
    })),
  },
}));

vi.mock("~/components/requests/InlineConfirm", () => ({
  InlineConfirm: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("~/components/admin/UserForm", () => ({
  UserForm: ({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) => (
    <div data-testid="user-form">
      <button onClick={onClose}>Close</button>
      <button onClick={onSuccess}>Success</button>
    </div>
  ),
}));

describe("UserTable", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows loading skeleton when loading", () => {
    vi.mocked(api.user.getAll.useQuery).mockReturnValue({
      data: undefined,
      isLoading: true,
      error: null,
      refetch: vi.fn(),
    } as never);

    render(<UserTable onSelectUser={vi.fn()} selectedUserId={null} />);

    // Check for skeleton loading elements
    const skeletonElements = document.querySelectorAll(".animate-pulse");
    expect(skeletonElements.length).toBeGreaterThan(0);
  });

  it("displays users when data is loaded", () => {
    const mockUsers = [
      {
        id: "claaaaaaaaaaaaaaaaaaaaaaaaaa",
        username: "admin1",
        email: "admin1@test.com",
        role: "ADMIN",
        isActive: true,
        isBackupAdmin: false,
        lastLoginAt: new Date("2023-01-01"),
        createdAt: new Date("2023-01-01"),
      },
      {
        id: "clbbbbbbbbbbbbbbbbbbbbbbbbbb",
        username: "tech1",
        email: "tech1@test.com",
        role: "TECHNICIAN",
        isActive: true,
        isBackupAdmin: false,
        lastLoginAt: null,
        createdAt: new Date("2023-01-01"),
      },
    ];

    vi.mocked(api.user.getAll.useQuery).mockReturnValue({
      data: mockUsers,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as never);

    render(<UserTable onSelectUser={vi.fn()} selectedUserId={null} />);

    expect(screen.getByText("admin1")).toBeInTheDocument();
    expect(screen.getByText("admin1@test.com")).toBeInTheDocument();
    expect(screen.getByText("tech1")).toBeInTheDocument();
    expect(screen.getByText("tech1@test.com")).toBeInTheDocument();
  });

  it("shows role badge for each user", () => {
    const mockUsers = [
      {
        id: "claaaaaaaaaaaaaaaaaaaaaaaaaa",
        username: "admin1",
        email: "admin1@test.com",
        role: "ADMIN",
        isActive: true,
        isBackupAdmin: false,
        lastLoginAt: null,
        createdAt: new Date("2023-01-01"),
      },
      {
        id: "clbbbbbbbbbbbbbbbbbbbbbbbbbb",
        username: "tech1",
        email: null,
        role: "TECHNICIAN",
        isActive: true,
        isBackupAdmin: false,
        lastLoginAt: null,
        createdAt: new Date("2023-01-01"),
      },
    ];

    vi.mocked(api.user.getAll.useQuery).mockReturnValue({
      data: mockUsers,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as never);

    render(<UserTable onSelectUser={vi.fn()} selectedUserId={null} />);

    expect(screen.getByText("ADMIN")).toBeInTheDocument();
    expect(screen.getByText("TECHNICIAN")).toBeInTheDocument();
  });

  it("shows — when lastLoginAt is null", () => {
    const mockUsers = [
      {
        id: "claaaaaaaaaaaaaaaaaaaaaaaaaa",
        username: "nologin",
        email: null,
        role: "TECHNICIAN",
        isActive: true,
        isBackupAdmin: false,
        lastLoginAt: null,
        createdAt: new Date("2023-01-01"),
      },
    ];

    vi.mocked(api.user.getAll.useQuery).mockReturnValue({
      data: mockUsers,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as never);

    render(<UserTable onSelectUser={vi.fn()} selectedUserId={null} />);

    expect(screen.getAllByText("—").length).toBeGreaterThanOrEqual(1);
  });

  it("only shows Désactiver button for active users", () => {
    const mockUsers = [
      {
        id: "claaaaaaaaaaaaaaaaaaaaaaaaaa",
        username: "activeuser",
        email: null,
        role: "TECHNICIAN",
        isActive: true,
        isBackupAdmin: false,
        lastLoginAt: null,
        createdAt: new Date("2023-01-01"),
      },
      {
        id: "clbbbbbbbbbbbbbbbbbbbbbbbbbb",
        username: "inactiveuser",
        email: null,
        role: "TECHNICIAN",
        isActive: false,
        isBackupAdmin: false,
        lastLoginAt: null,
        createdAt: new Date("2023-01-01"),
      },
    ];

    vi.mocked(api.user.getAll.useQuery).mockReturnValue({
      data: mockUsers,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as never);

    render(<UserTable onSelectUser={vi.fn()} selectedUserId={null} />);

    const deactivateButtons = screen.getAllByText("Désactiver");
    expect(deactivateButtons).toHaveLength(1);
  });

  it("shows create form when button is clicked", async () => {
    vi.mocked(api.user.getAll.useQuery).mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as never);

    render(<UserTable onSelectUser={vi.fn()} selectedUserId={null} />);

    const createButton = screen.getByText("+ Nouvel utilisateur");
    expect(createButton).toBeInTheDocument();

    await act(async () => {
      createButton.click();
    });

    // Check that the user form is rendered
    expect(screen.getByTestId("user-form")).toBeInTheDocument();
  });

  it("highlights selected user", () => {
    const mockUsers = [
      {
        id: "claaaaaaaaaaaaaaaaaaaaaaaaaa",
        username: "admin1",
        email: "admin1@test.com",
        role: "ADMIN",
        isActive: true,
        isBackupAdmin: false,
        lastLoginAt: new Date("2023-01-01"),
        createdAt: new Date("2023-01-01"),
      },
    ];

    vi.mocked(api.user.getAll.useQuery).mockReturnValue({
      data: mockUsers,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as never);

    const onSelectUser = vi.fn();
    render(<UserTable onSelectUser={onSelectUser} selectedUserId="claaaaaaaaaaaaaaaaaaaaaaaaaa" />);

    const userRow = screen.getByText("admin1").closest("tr");
    expect(userRow).toHaveClass("bg-slate-800");
  });

  it("calls onSelectUser when user row is clicked", () => {
    const mockUsers = [
      {
        id: "claaaaaaaaaaaaaaaaaaaaaaaaaa",
        username: "admin1",
        email: "admin1@test.com",
        role: "ADMIN",
        isActive: true,
        isBackupAdmin: false,
        lastLoginAt: new Date("2023-01-01"),
        createdAt: new Date("2023-01-01"),
      },
    ];

    vi.mocked(api.user.getAll.useQuery).mockReturnValue({
      data: mockUsers,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as never);

    const onSelectUser = vi.fn();
    render(<UserTable onSelectUser={onSelectUser} selectedUserId={null} />);

    const userRow = screen.getByText("admin1").closest("tr");
    userRow?.click();

    expect(onSelectUser).toHaveBeenCalledWith(
      "claaaaaaaaaaaaaaaaaaaaaaaaaa",
      expect.objectContaining({ id: "claaaaaaaaaaaaaaaaaaaaaaaaaa", username: "admin1" }),
    );
  });
});
