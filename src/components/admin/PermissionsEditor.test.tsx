import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PermissionsEditor } from "~/components/admin/PermissionsEditor";
import { api } from "~/trpc/react";

const mockSetPermissionMutate = vi.fn();

vi.mock("~/trpc/react", () => ({
  api: {
    user: {
      setPermission: {
        useMutation: vi.fn(() => ({
          mutate: mockSetPermissionMutate,
          isPending: false,
        })),
      },
    },
    useUtils: vi.fn(() => ({
      user: {
        getPermissions: { invalidate: vi.fn() },
      },
    })),
  },
}));

const USER_ID = "cldddddddddddddddddddddddddd";

describe("PermissionsEditor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders all 5 section rows", () => {
    render(
      <PermissionsEditor
        userId={USER_ID}
        userRole="TECHNICIAN"
        overrides={[]}
      />,
    );

    expect(screen.getByText("Demandes")).toBeInTheDocument();
    expect(screen.getByText("Inventaire")).toBeInTheDocument();
    expect(screen.getByText("Tableau de bord")).toBeInTheDocument();
    expect(screen.getByText("Administration")).toBeInTheDocument();
    expect(screen.getByText("Conformité")).toBeInTheDocument();
  });

  it("toggle matching role default renders label in text-slate-400", () => {
    render(
      <PermissionsEditor
        userId={USER_ID}
        userRole="TECHNICIAN"
        overrides={[]}
      />,
    );

    const requestsLabel = screen.getByText("Demandes");
    expect(requestsLabel).toHaveClass("text-slate-400");
  });

  it("active override (value !== role default) renders label in text-blue-400", () => {
    render(
      <PermissionsEditor
        userId={USER_ID}
        userRole="TECHNICIAN"
        overrides={[{ section: "REQUESTS", canAccess: false }]}
      />,
    );

    const requestsLabel = screen.getByText("Demandes");
    expect(requestsLabel).toHaveClass("text-blue-400");
  });

  it("override matching role default does NOT render label in text-blue-400", () => {
    render(
      <PermissionsEditor
        userId={USER_ID}
        userRole="TECHNICIAN"
        overrides={[{ section: "REQUESTS", canAccess: true }]}
      />,
    );

    const requestsLabel = screen.getByText("Demandes");
    expect(requestsLabel).toHaveClass("text-slate-400");
  });

  it("calls setPermission mutation on toggle change", () => {
    if (!global.PointerEvent) {
      global.PointerEvent = class PointerEvent extends MouseEvent {
        constructor(type: string, params?: PointerEventInit) {
          super(type, params);
        }
      } as typeof PointerEvent;
    }

    render(
      <PermissionsEditor
        userId={USER_ID}
        userRole="TECHNICIAN"
        overrides={[]}
      />,
    );

    const switches = document.querySelectorAll("[data-slot='switch']");
    expect(switches.length).toBe(5);

    const adminSwitch = switches[3] as HTMLElement;
    fireEvent.click(adminSwitch);

    expect(mockSetPermissionMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: USER_ID,
        section: "ADMIN",
      }),
    );
  });

  it("all toggles disabled when setPermission mutation is pending", () => {
    vi.mocked(api.user.setPermission.useMutation).mockReturnValue({
      mutate: mockSetPermissionMutate,
      isPending: true,
    } as never);

    render(
      <PermissionsEditor
        userId={USER_ID}
        userRole="TECHNICIAN"
        overrides={[]}
      />,
    );

    const switches = document.querySelectorAll("[data-slot='switch']");
    switches.forEach((sw) => {
      expect(sw).toHaveAttribute("data-disabled");
    });
  });

  it("badge shows 'Par défaut' for sections enabled by role default", () => {
    render(
      <PermissionsEditor
        userId={USER_ID}
        userRole="TECHNICIAN"
        overrides={[]}
      />,
    );

    const badges = screen.getAllByText("Par défaut");
    expect(badges.length).toBeGreaterThanOrEqual(3);
  });

  it("badge shows 'Refusé' for sections disabled by role default", () => {
    render(
      <PermissionsEditor
        userId={USER_ID}
        userRole="TECHNICIAN"
        overrides={[]}
      />,
    );

    const refuseBadges = screen.getAllByText("Refusé");
    expect(refuseBadges.length).toBeGreaterThanOrEqual(2);
  });
});
