import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { UserDetailPanel } from "~/components/admin/UserDetailPanel";
import { api } from "~/trpc/react";

const mockSetRoleMutate = vi.fn();
const mockSetBackupAdminMutate = vi.fn();

vi.mock("~/trpc/react", () => ({
  api: {
    user: {
      getPermissions: {
        useQuery: vi.fn(() => ({
          data: { role: "TECHNICIAN", overrides: [] },
          isLoading: false,
        })),
      },
      setRole: {
        useMutation: vi.fn(() => ({
          mutate: mockSetRoleMutate,
          isPending: false,
        })),
      },
      setBackupAdmin: {
        useMutation: vi.fn(() => ({
          mutate: mockSetBackupAdminMutate,
          isPending: false,
        })),
      },
    },
    useUtils: vi.fn(() => ({
      user: {
        getAll: { invalidate: vi.fn() },
        getPermissions: { invalidate: vi.fn() },
      },
    })),
  },
}));

vi.mock("~/components/admin/PermissionsEditor", () => ({
  PermissionsEditor: ({ userId, userRole }: { userId: string; userRole: string }) => (
    <div data-testid="permissions-editor" data-userid={userId} data-userrole={userRole} />
  ),
}));

const baseUser = {
  id: "cldddddddddddddddddddddddddd",
  username: "alice",
  email: "alice@example.com",
  role: "TECHNICIAN" as const,
  isActive: true,
  isBackupAdmin: false,
  lastLoginAt: null,
  createdAt: new Date("2026-01-01"),
};

describe("UserDetailPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders username and email", () => {
    render(<UserDetailPanel user={baseUser} />);

    expect(screen.getByText("alice")).toBeInTheDocument();
    expect(screen.getByText("alice@example.com")).toBeInTheDocument();
  });

  it("renders role badge with user's current role", () => {
    render(<UserDetailPanel user={baseUser} />);

    const badges = document.querySelectorAll("[data-slot='badge']");
    const roleBadge = Array.from(badges).find((b) => b.textContent?.includes("TECHNICIAN"));
    expect(roleBadge).toBeTruthy();
  });

  it("role Select is pre-selected to the user's current role", () => {
    render(<UserDetailPanel user={baseUser} />);

    const selectValue = document.querySelector("[data-slot='select-value']");
    expect(selectValue).toBeTruthy();
    expect(selectValue?.textContent?.trim()).toBe("TECHNICIAN");
  });

  it("Admin de secours Switch reflects user.isBackupAdmin = false", () => {
    render(<UserDetailPanel user={baseUser} />);

    const switchEl = document.querySelector("[data-slot='switch']");
    expect(switchEl).toBeTruthy();
    expect(switchEl?.getAttribute("data-checked")).toBeNull();
  });

  it("Admin de secours Switch reflects user.isBackupAdmin = true", () => {
    render(<UserDetailPanel user={{ ...baseUser, isBackupAdmin: true }} />);

    const switchEl = document.querySelector("[data-slot='switch']");
    expect(switchEl?.getAttribute("data-checked")).not.toBeNull();
  });

  it("renders PermissionsEditor with correct userId", () => {
    render(<UserDetailPanel user={baseUser} />);

    const editor = screen.getByTestId("permissions-editor");
    expect(editor).toBeInTheDocument();
    expect(editor.getAttribute("data-userid")).toBe(baseUser.id);
  });

  it("shows — for email when email is null", () => {
    render(<UserDetailPanel user={{ ...baseUser, email: null }} />);

    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("shows inline skeleton while getPermissions is loading", () => {
    vi.mocked(api.user.getPermissions.useQuery).mockReturnValue({
      data: undefined,
      isLoading: true,
    } as never);

    render(<UserDetailPanel user={baseUser} />);

    const skeletonElements = document.querySelectorAll(".animate-pulse");
    expect(skeletonElements.length).toBeGreaterThan(0);
  });
});
