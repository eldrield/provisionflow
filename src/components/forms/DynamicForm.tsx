"use client";

import { useState, useEffect, forwardRef, useImperativeHandle, useCallback } from "react";
import { api } from "~/trpc/react";
import { QuestionBlock } from "./QuestionBlock";
import { TaskSectionBlock } from "./TaskSectionBlock";
import { EquipmentBlock } from "./EquipmentBlock";
import type { RouterOutputs } from "~/trpc/react";

type TemplateBlock = RouterOutputs["formTemplate"]["getById"]["blocks"][number];

interface DynamicFormProps {
  requestId: string;
  templateId: string;
}

// Conditional visibility logic (pure function — module scope to avoid React Compiler warnings)
function isBlockVisible(
  block: { conditionBlockId: string | null; conditionValue: string | null },
  answers: Record<string, unknown>,
): boolean {
  if (!block.conditionBlockId || !block.conditionValue) return true;
  return answers[block.conditionBlockId] === block.conditionValue;
}

export const DynamicForm = forwardRef<{ validateRequired: () => boolean }, DynamicFormProps>(({ requestId, templateId }, ref) => {
  const { data: template, isLoading: templateLoading } = api.formTemplate.getById.useQuery({ id: templateId });
  const { data: existingResponses, isLoading: responsesLoading } = api.formResponse.getByRequest.useQuery({ requestId });

  // Answer state
  const [answers, setAnswers] = useState<Record<string, unknown>>({});

  // Initialize answers from existing responses
  useEffect(() => {
    if (existingResponses) {
      const initial: Record<string, unknown> = {};
      for (const r of existingResponses) {
        initial[r.blockId] = r.value;
      }
      setAnswers(initial);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existingResponses]); // Only depends on existingResponses

  // Client-side required field validation
  const validateRequired = useCallback(() => {
    if (!template) return true;
    for (const block of template.blocks) {
      if (!isBlockVisible(block, answers)) continue;
      if (
        block.isRequired &&
        (answers[block.id] === undefined ||
          answers[block.id] === null ||
          answers[block.id] === "")
      ) {
        return false; // caller displays inline error below block
      }
    }
    return true;
  }, [template, answers]);

  // Expose validation method to parent if needed
  useImperativeHandle(ref, () => ({ validateRequired }), [ref, validateRequired]);

  // Loading state
  if (templateLoading || responsesLoading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="bg-slate-800 animate-pulse h-10 w-full rounded" />
        ))}
      </div>
    );
  }

  if (!template) {
    return <div className="text-slate-400">Modèle introuvable.</div>;
  }

  return (
    <div className="space-y-6">
      {template.blocks
        .filter((block: TemplateBlock) => isBlockVisible(block, answers))
        .map((block: TemplateBlock) => {
          switch (block.type) {
            case "QUESTION":
              return (
                <QuestionBlock
                  key={block.id}
                  block={block}
                  requestId={requestId}
                  initialValue={answers[block.id] as string | number | boolean | string[] | null}
                  onAnswerChange={(value: unknown) => setAnswers((prev) => ({ ...prev, [block.id]: value }))}
                />
              );
            case "TASK_SECTION":
              return (
                <TaskSectionBlock
                  key={block.id}
                  block={block}
                  requestId={requestId}
                  initialValue={answers[block.id] as Record<string, Record<string, boolean>> | undefined}
                />
              );
            case "INFO_FIELD":
              return (
                <div key={block.id} className="bg-slate-700 rounded p-3 text-slate-300 text-sm">
                  {block.label}
                </div>
              );
            case "EQUIPMENT":
              return (
                <EquipmentBlock
                  key={block.id}
                  block={block}
                  requestId={requestId}
                  existingResponse={existingResponses?.find((r: { blockId: string }) => r.blockId === block.id)}
                />
              );
            case "SUB_TEMPLATE":
              if (!block.subTemplateId) return null;
              return (
                <div key={block.id} className="ml-4 border-l-2 border-slate-600 pl-4">
                  <p className="text-slate-400 text-xs mb-2">Sous-formulaire : {block.label}</p>
                  <DynamicForm requestId={requestId} templateId={block.subTemplateId!} />
                </div>
              );
            default:
              return null;
          }
        })}
    </div>
  );
});

DynamicForm.displayName = "DynamicForm";
