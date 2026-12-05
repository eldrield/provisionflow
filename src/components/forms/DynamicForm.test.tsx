import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { DynamicForm } from "./DynamicForm";
import { api } from "~/trpc/react";

// Mock the API hooks
vi.mock("~/trpc/react", () => ({
  api: {
    formTemplate: {
      getById: {
        useQuery: vi.fn(),
      },
    },
    formResponse: {
      getByRequest: {
        useQuery: vi.fn(),
      },
    },
  },
}));

// Mock the child components to isolate DynamicForm logic
vi.mock("./QuestionBlock", () => ({
  QuestionBlock: ({ block, initialValue, onAnswerChange }: any) => (
    <div data-testid={`question-block-${block.id}`}>
      <button onClick={() => onAnswerChange("test-value")}>
        Update {block.label}
      </button>
      <div data-testid="initial-value">{initialValue}</div>
    </div>
  ),
}));

vi.mock("./TaskSectionBlock", () => ({
  TaskSectionBlock: ({ block }: any) => (
    <div data-testid={`task-section-${block.id}`}>
      Task Section: {block.label}
    </div>
  ),
}));

const TEMPLATE_ID_1 = "claaaaaaaaaaaaaaaaaaaaaaaaa1"; // 28 chars ✓
const REQUEST_ID_1  = "claaaaaaaaaaaaaaaaaaaaaaaaa2"; // 28 chars ✓
const BLOCK_ID_1    = "claaaaaaaaaaaaaaaaaaaaaaaaa3"; // 28 chars ✓
const BLOCK_ID_2    = "claaaaaaaaaaaaaaaaaaaaaaaaa4"; // 28 chars ✓

describe("DynamicForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function makeMockBlocks() {
    return [
      {
        id: BLOCK_ID_1,
        order: 1,
        type: "QUESTION",
        label: "Type de poste",
        isRequired: true,
        conditionBlockId: null,
        conditionValue: null,
        subTemplateId: null,
        question: {
          answerType: "RADIO",
          options: ["Comptabilité", "IT"],
          placeholder: null,
        },
        taskSection: null,
      },
      {
        id: BLOCK_ID_2,
        order: 2,
        type: "INFO_FIELD",
        label: "Pensez à préparer le badge.",
        isRequired: false,
        conditionBlockId: BLOCK_ID_1,
        conditionValue: "IT",
        conditionBlock: null,
        subTemplateId: null,
        question: null,
        taskSection: null,
      },
    ];
  }

  it("shows skeleton when template or responses are loading", () => {
    const mockApi = vi.mocked(api) as any;
    mockApi.formTemplate.getById.useQuery.mockReturnValue({
      data: null,
      isLoading: true,
    });
    mockApi.formResponse.getByRequest.useQuery.mockReturnValue({
      data: null,
      isLoading: false,
    });

    render(<DynamicForm requestId={REQUEST_ID_1} templateId={TEMPLATE_ID_1} />);
    
    const skeletons = screen.getAllByRole("generic");
    expect(skeletons.length).toBeGreaterThan(0);
    // Check for skeleton loading elements
    expect(document.querySelector(".animate-pulse")).toBeInTheDocument();
  });

  it("renders blocks in order ascending when data loaded", () => {
    const mockApi = vi.mocked(api) as any;
    const mockBlocks = makeMockBlocks();
    mockApi.formTemplate.getById.useQuery.mockReturnValue({
      data: { blocks: mockBlocks },
      isLoading: false,
    });
    mockApi.formResponse.getByRequest.useQuery.mockReturnValue({
      data: [{ blockId: BLOCK_ID_1, value: "IT" }],
      isLoading: false,
    });

    render(<DynamicForm requestId={REQUEST_ID_1} templateId={TEMPLATE_ID_1} />);

    expect(screen.getByTestId(`question-block-${BLOCK_ID_1}`)).toBeInTheDocument();
    expect(screen.getByText("Pensez à préparer le badge.")).toBeInTheDocument();
  });

  it("does NOT render conditional block when condition is unmet", () => {
    const mockApi = vi.mocked(api) as any;
    const mockBlocks = makeMockBlocks();
    mockBlocks[1]!.conditionBlockId = BLOCK_ID_1;
    mockBlocks[1]!.conditionValue = "IT";
    mockApi.formTemplate.getById.useQuery.mockReturnValue({
      data: { blocks: mockBlocks },
      isLoading: false,
    });
    mockApi.formResponse.getByRequest.useQuery.mockReturnValue({
      data: [],
      isLoading: false,
    });

    render(<DynamicForm requestId={REQUEST_ID_1} templateId={TEMPLATE_ID_1} />);
    
    expect(screen.getByTestId(`question-block-${BLOCK_ID_1}`)).toBeInTheDocument();
    expect(screen.queryByText("Pensez à préparer le badge.")).not.toBeInTheDocument();
  });

  it("renders conditional block when condition IS met (answer matches conditionValue)", () => {
    const mockApi = vi.mocked(api) as any;
    const mockBlocks = makeMockBlocks();
    mockBlocks[1]!.conditionBlockId = BLOCK_ID_1;
    mockBlocks[1]!.conditionValue = "IT";
    mockApi.formTemplate.getById.useQuery.mockReturnValue({
      data: { blocks: mockBlocks },
      isLoading: false,
    });
    mockApi.formResponse.getByRequest.useQuery.mockReturnValue({
      data: [{ blockId: BLOCK_ID_1, value: "IT" }],
      isLoading: false,
    });

    render(<DynamicForm requestId={REQUEST_ID_1} templateId={TEMPLATE_ID_1} />);
    
    expect(screen.getByText("Pensez à préparer le badge.")).toBeInTheDocument();
  });

  it("renders INFO_FIELD as grey box with block label", () => {
    const mockApi = vi.mocked(api) as any;
    const mockBlocks = makeMockBlocks();
    mockBlocks[1]!.type = "INFO_FIELD";
    mockBlocks[1]!.label = "Information importante";
    mockApi.formTemplate.getById.useQuery.mockReturnValue({
      data: { blocks: mockBlocks },
      isLoading: false,
    });
    mockApi.formResponse.getByRequest.useQuery.mockReturnValue({
      data: [{ blockId: BLOCK_ID_1, value: "IT" }],
      isLoading: false,
    });

    render(<DynamicForm requestId={REQUEST_ID_1} templateId={TEMPLATE_ID_1} />);
    
    const infoField = screen.getByText("Information importante");
    expect(infoField).toBeInTheDocument();
    expect(infoField).toHaveClass("bg-slate-700");
  });

  it("pre-populates existing FormResponse values on mount", () => {
    const mockApi = vi.mocked(api) as any;
    const mockBlocks = makeMockBlocks();
    mockApi.formTemplate.getById.useQuery.mockReturnValue({
      data: { blocks: mockBlocks },
      isLoading: false,
    });
    mockApi.formResponse.getByRequest.useQuery.mockReturnValue({
      data: [{ blockId: BLOCK_ID_1, value: "Comptabilité" }],
      isLoading: false,
    });

    render(<DynamicForm requestId={REQUEST_ID_1} templateId={TEMPLATE_ID_1} />);
    
    // Verify the QuestionBlock receives the initial value via the mocked component
    const initialValueDiv = screen.getByTestId("initial-value");
    expect(initialValueDiv).toHaveTextContent("Comptabilité");
  });
});
