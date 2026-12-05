import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { EquipmentBlock } from "./EquipmentBlock";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { RouterOutputs } from "~/trpc/react";

// Use vi.hoisted() so mock variables are available before module imports are evaluated
const { mockGetActiveQuery, mockSaveEquipmentMutation, mockUpdateEquipmentMutation } = vi.hoisted(() => ({
  mockGetActiveQuery: vi.fn(),
  mockSaveEquipmentMutation: vi.fn(),
  mockUpdateEquipmentMutation: vi.fn(),
}));

vi.mock("~/trpc/react", () => ({
  api: {
    catalogItem: {
      getActive: {
        useQuery: mockGetActiveQuery,
      },
    },
    formResponse: {
      saveEquipment: {
        useMutation: mockSaveEquipmentMutation,
      },
      updateEquipment: {
        useMutation: mockUpdateEquipmentMutation,
      },
    },
  },
}));

// Mock AssetTag component
vi.mock("~/components/inventory/AssetTag", () => ({
  AssetTag: ({ tag }: { tag: string }) => <div data-testid="asset-tag">{tag}</div>,
}));

// Mock InlineConfirm component
vi.mock("~/components/requests/InlineConfirm", () => ({
  InlineConfirm: ({ children, onConfirm }: { children: React.ReactNode; onConfirm: () => void; message?: string }) => (
    <div>
      <button onClick={onConfirm} data-testid="confirm-button">{children}</button>
    </div>
  ),
}));

// Mock Next.js Link
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href} data-testid="inventory-link">{children}</a>
  ),
}));

// Mock sonner
vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

function createTestClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

function renderWithClient(ui: React.ReactElement) {
  const client = createTestClient();
  return render(
    <QueryClientProvider client={client}>
      {ui}
    </QueryClientProvider>
  );
}

const mockBlock: RouterOutputs["formTemplate"]["getById"]["blocks"][number] = {
  id: "block1",
  type: "EQUIPMENT",
  label: "Test Equipment",
  isRequired: false,
  equipmentBlock: {
    requiresSerialNumber: true,
    requiresPurchasePrice: false,
    defaultType: "Laptop",
  },
} as any;

const mockExistingResponse: RouterOutputs["formResponse"]["getByRequest"][number] = {
  id: "response1",
  blockId: "block1",
  value: {
    assetId: "asset1",
    tag: "EQP-ABC123",
    type: "Laptop",
    brand: "Dell",
    model: "XPS 13",
    serialNumber: "SN123456",
    purchasePrice: 999.99,
    notes: "Test notes",
  },
} as any;

describe("EquipmentBlock", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Default mutation mocks so components don't crash on mount
    mockSaveEquipmentMutation.mockReturnValue({ mutate: vi.fn(), isPending: false } as any);
    mockUpdateEquipmentMutation.mockReturnValue({ mutate: vi.fn(), isPending: false } as any);
  });

  it("renders input form when no existing response", () => {
    mockGetActiveQuery.mockReturnValue({
      data: [
        { id: "claaaaaaaaaaaaaaaaaaaaaaaaaa", name: "Laptop", type: "EQUIPEMENT" },
        { id: "clbbbbbbbbbbbbbbbbbbbbbbbbbb", name: "Monitor", type: "EQUIPEMENT" },
      ],
      isLoading: false,
    } as any);

    renderWithClient(
      <EquipmentBlock
        block={mockBlock}
        requestId="request1"
      />
    );

    expect(screen.getByText("Test Equipment")).toBeInTheDocument();
    expect(screen.getByText("Type *")).toBeInTheDocument();
    expect(screen.getByText("Marque *")).toBeInTheDocument();
    expect(screen.getByText("Modèle *")).toBeInTheDocument();
    expect(screen.getByText("Numéro de série *")).toBeInTheDocument();
    expect(screen.getByText("Notes")).toBeInTheDocument();
    expect(screen.getByText("Ajouter l'équipement")).toBeInTheDocument();
  });

  it("shows serial number field when requiresSerialNumber is true", () => {
    mockGetActiveQuery.mockReturnValue({
      data: [],
      isLoading: false,
    } as any);

    renderWithClient(
      <EquipmentBlock
        block={mockBlock}
        requestId="request1"
      />
    );

    expect(screen.getByText("Numéro de série *")).toBeInTheDocument();
  });

  it("hides serial number field when requiresSerialNumber is false", () => {
    mockGetActiveQuery.mockReturnValue({
      data: [],
      isLoading: false,
    } as any);

    const blockWithoutSerial = {
      ...mockBlock,
      equipmentBlock: {
        ...mockBlock.equipmentBlock,
        requiresSerialNumber: false,
      },
    };

    renderWithClient(
      <EquipmentBlock
        block={blockWithoutSerial}
        requestId="request1"
      />
    );

    expect(screen.queryByText("Numéro de série *")).not.toBeInTheDocument();
  });

  it("shows purchase price when requiresPurchasePrice is true", () => {
    mockGetActiveQuery.mockReturnValue({
      data: [],
      isLoading: false,
    } as any);

    const blockWithPrice = {
      ...mockBlock,
      equipmentBlock: {
        ...mockBlock.equipmentBlock,
        requiresPurchasePrice: true,
      },
    };

    renderWithClient(
      <EquipmentBlock
        block={blockWithPrice}
        requestId="request1"
      />
    );

    expect(screen.getByText("Prix d'achat")).toBeInTheDocument();
  });

  it("submit button disabled when serial required but empty", () => {
    mockGetActiveQuery.mockReturnValue({
      data: [],
      isLoading: false,
    } as any);

    // Block with defaultType so type state is pre-filled
    const blockWithDefault = {
      ...mockBlock,
      equipmentBlock: { ...mockBlock.equipmentBlock, defaultType: "Laptop" },
    };

    renderWithClient(
      <EquipmentBlock
        block={blockWithDefault}
        requestId="request1"
      />
    );

    // Fill brand and model but leave serial empty
    fireEvent.change(screen.getByPlaceholderText("Marque de l'équipement"), {
      target: { value: "Dell" },
    });
    fireEvent.change(screen.getByPlaceholderText("Modèle de l'équipement"), {
      target: { value: "XPS 13" },
    });

    // Button must be disabled because serial is empty and requiresSerialNumber is true
    const submitBtn = screen.getByText("Ajouter l'équipement").closest("button");
    expect(submitBtn).toBeDisabled();
  });

  it("renders read-only summary when assetId present in response", () => {
    mockGetActiveQuery.mockReturnValue({
      data: [],
      isLoading: false,
    } as any);

    renderWithClient(
      <EquipmentBlock
        block={mockBlock}
        requestId="request1"
        existingResponse={mockExistingResponse}
      />
    );

    expect(screen.getByText("Test Equipment")).toBeInTheDocument();
    expect(screen.getByTestId("asset-tag")).toHaveTextContent("EQP-ABC123");
    // Text is split across <span> elements: use getAllByText or container query
    expect(screen.getByText("Laptop")).toBeInTheDocument();
    expect(screen.getByText("Dell")).toBeInTheDocument();
    expect(screen.getByText("XPS 13")).toBeInTheDocument();
    expect(screen.getByText("SN123456")).toBeInTheDocument();
    expect(screen.getByTestId("inventory-link")).toHaveTextContent("Voir dans l'inventaire");
    expect(screen.getByText("Modifier")).toBeInTheDocument();
  });

  it("Modifier button triggers InlineConfirm and switches to edit mode", () => {
    mockGetActiveQuery.mockReturnValue({
      data: [],
      isLoading: false,
    } as any);

    renderWithClient(
      <EquipmentBlock
        block={mockBlock}
        requestId="request1"
        existingResponse={mockExistingResponse}
      />
    );

    // In read-only mode, the InlineConfirm wraps the Modifier button
    expect(screen.getByText("Modifier")).toBeInTheDocument();
    
    // The mock InlineConfirm renders children inside a button with data-testid="confirm-button"
    // which calls onConfirm directly when clicked — this triggers handleEdit → isEditing=true
    const confirmTrigger = screen.getByText("Modifier").closest("button");
    expect(confirmTrigger).toBeInTheDocument();
    fireEvent.click(confirmTrigger!);
    
    // After onConfirm, isEditing becomes true — form should be visible
    expect(screen.getByText("Mettre à jour")).toBeInTheDocument();
  });
});
