import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DepartmentForm } from "./DepartmentForm";

const DEPT_ID = "cldddddddddddddddddddddddddd";
const MANAGER_ID_1 = "clgggggggggggggggggggggggggg";
const MANAGER_ID_2 = "clhhhhhhhhhhhhhhhhhhhhhhhhhh";

const mockCreateMutate = vi.fn();
const mockUpdateMutate = vi.fn();
let mockCreateIsPending = false;

type MutationOpts = { onSuccess?: () => void; onError?: (e: Error) => void };

vi.mock("~/trpc/react", () => ({
  api: {
    department: {
      create: {
        useMutation: vi.fn((opts: MutationOpts) => ({
          mutate: (data: unknown) => {
            mockCreateMutate(data);
            opts?.onSuccess?.();
          },
          isPending: mockCreateIsPending,
        })),
      },
      update: {
        useMutation: vi.fn((opts: MutationOpts) => ({
          mutate: (data: unknown) => {
            mockUpdateMutate(data);
            opts?.onSuccess?.();
          },
          isPending: false,
        })),
      },
    },
    useUtils: vi.fn(() => ({
      department: {
        getAll: { invalidate: vi.fn().mockResolvedValue(undefined) },
        getActive: { invalidate: vi.fn().mockResolvedValue(undefined) },
      },
    })),
  },
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock("~/components/ui/input", () => ({
  Input: vi.fn(({ ...props }) => <input data-testid="input" {...props} />),
}));

vi.mock("~/components/ui/label", () => ({
  Label: vi.fn(({ children, ...props }) => (
    <label data-testid="label" {...props}>
      {children}
    </label>
  )),
}));

vi.mock("~/components/ui/select", () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <select
      data-testid="select"
      value={value}
      onChange={(e) => onValueChange(e.target.value)}
    >
      {children}
    </select>
  ),
  SelectTrigger: vi.fn(() => null),
  SelectValue: vi.fn(() => null),
  SelectContent: vi.fn(({ children }) => <>{children}</>),
  SelectItem: ({ children, value }: any) => (
    <option value={value}>{children}</option>
  ),
}));

vi.mock("~/components/ui/button", () => ({
  Button: vi.fn(({ children, disabled, onClick, type, ...props }) => (
    <button
      data-testid="button"
      disabled={disabled}
      onClick={onClick}
      type={type}
      {...props}
    >
      {children}
    </button>
  )),
}));

describe("DepartmentForm", () => {
  const mockOnSuccess = vi.fn();
  const availableManagers = [
    { id: MANAGER_ID_1, username: "manager1" },
    { id: MANAGER_ID_2, username: "manager2" },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders empty form for create mode", () => {
    render(
      <DepartmentForm
        initialData={null}
        availableManagers={availableManagers}
        onSuccess={mockOnSuccess}
      />,
    );

    expect(screen.getByText("Nom")).toBeInTheDocument();
    expect(screen.getByText("Gestionnaire")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Adresse (optionnel)")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Téléphone (optionnel)")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Email (optionnel)")).toBeInTheDocument();
    expect(screen.getByText("Créer")).toBeInTheDocument();
    expect(screen.getByText("Annuler")).toBeInTheDocument();

    const nameInput = screen.getByPlaceholderText("Nom du département");
    expect(nameInput).toHaveValue("");
  });

  it("pre-fills form for edit mode", async () => {
    const initialData = {
      id: DEPT_ID,
      name: "IT Department",
      managerId: MANAGER_ID_1,
      address: "123 Rue Example",
      phone: "514-555-0001",
      email: "it@example.com",
    };

    render(
      <DepartmentForm
        initialData={initialData}
        availableManagers={availableManagers}
        onSuccess={mockOnSuccess}
      />,
    );

    await waitFor(() => {
      const nameInput = screen.getByPlaceholderText("Nom du département");
      expect(nameInput).toHaveValue("IT Department");
    });

    expect(screen.getByPlaceholderText("Adresse (optionnel)")).toHaveValue("123 Rue Example");
    expect(screen.getByPlaceholderText("Téléphone (optionnel)")).toHaveValue("514-555-0001");
    expect(screen.getByPlaceholderText("Email (optionnel)")).toHaveValue("it@example.com");
    expect(screen.getByText("Mettre à jour")).toBeInTheDocument();
  });

  it("calls create mutation on valid submit for new department", async () => {
    const user = userEvent.setup();

    render(
      <DepartmentForm
        initialData={null}
        availableManagers={availableManagers}
        onSuccess={mockOnSuccess}
      />,
    );

    const nameInput = screen.getByPlaceholderText("Nom du département");
    await user.clear(nameInput);
    await user.type(nameInput, "New Department");

    const submitButton = screen.getByText("Créer");
    await user.click(submitButton);

    expect(mockCreateMutate).toHaveBeenCalledWith({ name: "New Department" });
    expect(mockOnSuccess).toHaveBeenCalled();
  });

  it("disables button when mutation is pending", () => {
    mockCreateIsPending = true;

    render(
      <DepartmentForm
        initialData={null}
        availableManagers={availableManagers}
        onSuccess={mockOnSuccess}
      />,
    );

    const submitButton = screen.getByText("Créer");
    expect(submitButton).toBeDisabled();

    mockCreateIsPending = false;
  });

  it("calls update mutation on valid submit for existing department", async () => {
    const user = userEvent.setup();
    const initialData = {
      id: DEPT_ID,
      name: "IT Department",
      managerId: null,
      address: null,
      phone: null,
      email: null,
    };

    render(
      <DepartmentForm
        initialData={initialData}
        availableManagers={availableManagers}
        onSuccess={mockOnSuccess}
      />,
    );

    const nameInput = screen.getByPlaceholderText("Nom du département");
    await user.clear(nameInput);
    await user.type(nameInput, "Updated Department");

    const submitButton = screen.getByText("Mettre à jour");
    await user.click(submitButton);

    expect(mockUpdateMutate).toHaveBeenCalledWith({
      id: DEPT_ID,
      name: "Updated Department",
    });
    expect(mockOnSuccess).toHaveBeenCalled();
  });

  it("shows validation error when name is empty", async () => {
    const user = userEvent.setup();

    render(
      <DepartmentForm
        initialData={null}
        availableManagers={availableManagers}
        onSuccess={mockOnSuccess}
      />,
    );

    const submitButton = screen.getByText("Créer");
    await user.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText("Le nom est requis.")).toBeInTheDocument();
    });

    expect(mockCreateMutate).not.toHaveBeenCalled();
  });

  it("includes managerId in payload when manager is selected", async () => {
    const user = userEvent.setup();

    render(
      <DepartmentForm
        initialData={null}
        availableManagers={availableManagers}
        onSuccess={mockOnSuccess}
      />,
    );

    const nameInput = screen.getByPlaceholderText("Nom du département");
    await user.clear(nameInput);
    await user.type(nameInput, "Department with Manager");

    const select = screen.getByTestId("select");
    fireEvent.change(select, { target: { value: MANAGER_ID_1 } });

    const submitButton = screen.getByText("Créer");
    await user.click(submitButton);

    expect(mockCreateMutate).toHaveBeenCalledWith({
      name: "Department with Manager",
      managerId: MANAGER_ID_1,
    });
  });

  it("calls onSuccess when cancel button is clicked", async () => {
    const user = userEvent.setup();

    render(
      <DepartmentForm
        initialData={null}
        availableManagers={availableManagers}
        onSuccess={mockOnSuccess}
      />,
    );

    const cancelButton = screen.getByText("Annuler");
    await user.click(cancelButton);

    expect(mockOnSuccess).toHaveBeenCalled();
    expect(mockCreateMutate).not.toHaveBeenCalled();
  });
});
