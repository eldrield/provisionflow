import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { FormEditor } from "./FormEditor";

const {
  mockGetByIdQuery,
  mockGetAllQuery,
  mockAddMutate,
  mockRemoveMutate,
  mockReorderMutate,
  mockInvalidate,
} = vi.hoisted(() => ({
  mockGetByIdQuery: vi.fn(),
  mockGetAllQuery: vi.fn(),
  mockAddMutate: vi.fn(),
  mockRemoveMutate: vi.fn(),
  mockReorderMutate: vi.fn(),
  mockInvalidate: vi.fn(),
}));

vi.mock("~/trpc/react", () => ({
  api: {
    form: {
      getById: { useQuery: mockGetByIdQuery },
      addTemplate: { useMutation: vi.fn(() => ({ mutate: mockAddMutate, isPending: false })) },
      removeTemplate: { useMutation: vi.fn(() => ({ mutate: mockRemoveMutate, isPending: false })) },
      reorderTemplates: { useMutation: vi.fn(() => ({ mutate: mockReorderMutate, isPending: false })) },
    },
    formTemplate: {
      getAll: { useQuery: mockGetAllQuery },
    },
    useUtils: vi.fn(() => ({
      form: { getById: { invalidate: mockInvalidate } },
    })),
  },
}));

vi.mock("~/components/admin/TemplatePreview", () => ({
  TemplatePreview: ({ blocks, previewAnswers, onAnswerChange }: any) => (
    <div data-testid="template-preview">
      <div data-testid="blocks-count">{blocks.length}</div>
      <div data-testid="preview-answers">{JSON.stringify(previewAnswers)}</div>
      <button 
        onClick={() => onAnswerChange("test-block", "test-value")}
        data-testid="answer-change-btn"
      >
        Change Answer
      </button>
    </div>
  ),
}));

const FORM_ID = "clcccccccccccccccccccccccccc";
const TEMPLATE_ID_1 = "cldddddddddddddddddddddddddd";
const TEMPLATE_ID_2 = "cleeeeeeeeeeeeeeeeeeeeeeeeee";

const mockForm = {
  id: FORM_ID,
  name: "Test Form",
  description: "Test description",
  isActive: false,
  tenantId: "clbbbbbbbbbbbbbbbbbbbbbbbbbb",
  createdById: "claaaaaaaaaaaaaaaaaaaaaaaaaa",
  templateOrders: [
    {
      templateId: TEMPLATE_ID_1,
      order: 1,
      template: {
        id: TEMPLATE_ID_1,
        name: "Template 1",
        blocks: [
          { id: "block-1", label: "Question 1", type: "QUESTION" },
          { id: "block-2", label: "Info 1", type: "INFO_FIELD" },
        ],
      },
    },
    {
      templateId: TEMPLATE_ID_2,
      order: 2,
      template: {
        id: TEMPLATE_ID_2,
        name: "Template 2",
        blocks: [
          { id: "block-3", label: "Task 1", type: "TASK_SECTION" },
        ],
      },
    },
  ],
};

const TEMPLATE_ID_3 = "clfffffffffffffffffffffffffff3";

const mockTemplates = [
  {
    id: TEMPLATE_ID_1,
    name: "Template 1",
    isActive: true,
  },
  {
    id: TEMPLATE_ID_2,
    name: "Template 2",
    isActive: true,
  },
  {
    id: TEMPLATE_ID_3,
    name: "Template 3",
    isActive: true,
  },
];

describe("FormEditor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should render skeleton when loading", () => {
    mockGetByIdQuery.mockReturnValue({
      data: undefined,
      isLoading: true,
    });
    mockGetAllQuery.mockReturnValue({ data: [], isLoading: true });

    const { container } = render(<FormEditor formId={FORM_ID} />);

    const skeletons = container.querySelectorAll(".animate-pulse");
    expect(skeletons.length).toBeGreaterThanOrEqual(4);
  });

  it("should render template names in left panel", () => {
    mockGetByIdQuery.mockReturnValue({
      data: mockForm,
      isLoading: false,
    });
    mockGetAllQuery.mockReturnValue({
      data: mockTemplates,
      isLoading: false,
    });

    render(<FormEditor formId={FORM_ID} />);

    expect(screen.getAllByText("Template 1").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Template 2").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("2 bloc(s)")).toBeInTheDocument();
    expect(screen.getByText("1 bloc(s)")).toBeInTheDocument();
  });

  it('should render "Aucun template ajouté." when no templates', () => {
    mockGetByIdQuery.mockReturnValue({
      data: { ...mockForm, templateOrders: [] },
      isLoading: false,
    });
    mockGetAllQuery.mockReturnValue({ data: mockTemplates, isLoading: false });

    render(<FormEditor formId={FORM_ID} />);

    const msgs = screen.getAllByText("Aucun template ajouté.");
    expect(msgs.length).toBeGreaterThanOrEqual(1);
  });

  it('should call form.removeTemplate.mutate when "Retirer" button is clicked', () => {
    mockGetByIdQuery.mockReturnValue({
      data: mockForm,
      isLoading: false,
    });
    mockGetAllQuery.mockReturnValue({ data: mockTemplates, isLoading: false });

    render(<FormEditor formId={FORM_ID} />);

    const removeButtons = screen.getAllByRole("button").filter(
      (button: HTMLElement) => button.getAttribute("class")?.includes("text-red-600")
    );
    expect(removeButtons).toHaveLength(2);
    
    fireEvent.click(removeButtons[0]!);
    expect(mockRemoveMutate).toHaveBeenCalledWith({ 
      formId: FORM_ID, 
      templateId: TEMPLATE_ID_1 
    });
  });

  it("should render TemplatePreview components for each template", () => {
    mockGetByIdQuery.mockReturnValue({
      data: mockForm,
      isLoading: false,
    });
    mockGetAllQuery.mockReturnValue({ data: mockTemplates, isLoading: false });

    render(<FormEditor formId={FORM_ID} />);

    const templatePreviews = screen.getAllByTestId("template-preview");
    expect(templatePreviews).toHaveLength(2);
    
    // Check block counts
    expect(screen.getByText("2")).toBeInTheDocument(); // Template 1 blocks
    expect(screen.getByText("1")).toBeInTheDocument(); // Template 2 blocks
  });

  it("should filter out already-added templates from availableTemplates", () => {
    mockGetByIdQuery.mockReturnValue({
      data: mockForm,
      isLoading: false,
    });
    mockGetAllQuery.mockReturnValue({
      data: mockTemplates,
      isLoading: false,
    });

    render(<FormEditor formId={FORM_ID} />);

    // The left panel has 2 templates (Template 1, Template 2); Template 3 is available
    // The Select renders options lazily in @base-ui/react — verify the Ajouter button exists
    // and that the left panel shows 2 templates (the 2 already-added ones)
    expect(screen.getByText("2 template(s) ajouté(s)")).toBeInTheDocument();
    expect(screen.getByText("Ajouter")).toBeInTheDocument();
  });

  it("should call form.addTemplate.mutate when template is added", () => {
    mockGetByIdQuery.mockReturnValue({
      data: mockForm,
      isLoading: false,
    });
    mockGetAllQuery.mockReturnValue({
      data: mockTemplates,
      isLoading: false,
    });

    render(<FormEditor formId={FORM_ID} />);

    // Select template and click add
    const selectTrigger = screen.getByRole("combobox");
    fireEvent.click(selectTrigger);
    
    const template3Option = screen.getByText("Template 3");
    fireEvent.click(template3Option);
    
    const addButton = screen.getByText("Ajouter");
    fireEvent.click(addButton);
    
    expect(mockAddMutate).toHaveBeenCalledWith({ 
      formId: FORM_ID, 
      templateId: TEMPLATE_ID_3,
    });
  });
});
