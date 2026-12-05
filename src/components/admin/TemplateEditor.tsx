"use client";

import { useState } from "react";
import { api } from "~/trpc/react";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { toast } from "sonner";
import { Loader2, ChevronUp, ChevronDown, Settings, Trash2, Plus } from "lucide-react";
import { BlockConfigPanel } from "~/components/admin/BlockConfigPanel";
import { TemplatePreview } from "~/components/admin/TemplatePreview";
import type { RouterOutputs } from "~/trpc/react";

type TemplateBlock = RouterOutputs["formTemplate"]["getById"]["blocks"][number];

const BLOCK_TYPE_LABELS: Record<string, string> = {
  QUESTION: "Question",
  TASK_SECTION: "Tâches",
  INFO_FIELD: "Info",
  SUB_TEMPLATE: "Sous-template",
  EQUIPMENT: "Équipement",
};

const BLOCK_TYPE_COLORS: Record<string, string> = {
  QUESTION: "bg-blue-900 text-blue-300",
  TASK_SECTION: "bg-green-900 text-green-300",
  INFO_FIELD: "bg-slate-700 text-slate-300",
  SUB_TEMPLATE: "bg-purple-900 text-purple-300",
  EQUIPMENT: "bg-orange-900 text-orange-300",
};

const ADD_BLOCK_OPTIONS: Array<{ type: string; label: string }> = [
  { type: "QUESTION", label: "Question" },
  { type: "TASK_SECTION", label: "Section de tâches" },
  { type: "INFO_FIELD", label: "Champ info" },
  { type: "SUB_TEMPLATE", label: "Sous-template" },
  { type: "EQUIPMENT", label: "Équipement" },
];

interface TemplateEditorProps {
  templateId: string;
}

export function TemplateEditor({ templateId }: TemplateEditorProps) {
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [showBlockTypeSelector, setShowBlockTypeSelector] = useState(false);
  const [previewAnswers, setPreviewAnswers] = useState<Record<string, string>>({});
  const [pendingReorderId, setPendingReorderId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const { data: template, isLoading, refetch } = api.formTemplate.getById.useQuery({ id: templateId });
  const utils = api.useUtils();

  const activateMutation = api.formTemplate.activate.useMutation({
    onSuccess: () => {
      toast.success("Template activé.");
      void utils.formTemplate.getAll.invalidate();
      void refetch();
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const addBlockMutation = api.formTemplate.addBlock.useMutation({
    onSuccess: () => {
      toast.success("Bloc ajouté.");
      setShowBlockTypeSelector(false);
      void refetch();
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const deleteBlockMutation = api.formTemplate.deleteBlock.useMutation({
    onSuccess: () => {
      toast.success("Bloc supprimé.");
      setPendingDeleteId(null);
      if (selectedBlockId) setSelectedBlockId(null);
      void refetch();
    },
    onError: (error) => {
      toast.error(error.message);
      setPendingDeleteId(null);
    },
  });

  const reorderMutation = api.formTemplate.reorderBlocks.useMutation({
    onSuccess: () => {
      setPendingReorderId(null);
      void refetch();
    },
    onError: (error) => {
      toast.error(error.message);
      setPendingReorderId(null);
    },
  });

  const handleMoveUp = (block: TemplateBlock) => {
    if (!template) return;
    const blocks = [...template.blocks].sort((a, b) => a.order - b.order);
    const idx = blocks.findIndex((b) => b.id === block.id);
    if (idx <= 0) return;
    const newOrder = blocks.map((b) => b.id);
    [newOrder[idx - 1], newOrder[idx]] = [newOrder[idx]!, newOrder[idx - 1]!];
    setPendingReorderId(block.id);
    reorderMutation.mutate({ templateId, blockIds: newOrder });
  };

  const handleMoveDown = (block: TemplateBlock) => {
    if (!template) return;
    const blocks = [...template.blocks].sort((a, b) => a.order - b.order);
    const idx = blocks.findIndex((b) => b.id === block.id);
    if (idx < 0 || idx >= blocks.length - 1) return;
    const newOrder = blocks.map((b) => b.id);
    [newOrder[idx], newOrder[idx + 1]] = [newOrder[idx + 1]!, newOrder[idx]!];
    setPendingReorderId(block.id);
    reorderMutation.mutate({ templateId, blockIds: newOrder });
  };

  const handleAddBlock = (type: string) => {
    addBlockMutation.mutate({
      templateId,
      type: type as "QUESTION" | "TASK_SECTION" | "INFO_FIELD" | "SUB_TEMPLATE" | "EQUIPMENT",
      label: `Nouveau bloc (${BLOCK_TYPE_LABELS[type] ?? type})`,
      isRequired: false,
    });
  };

  const handleDeleteBlock = (blockId: string) => {
    setPendingDeleteId(blockId);
    deleteBlockMutation.mutate({ blockId });
  };

  const handleAnswerChange = (blockId: string, value: string) => {
    setPreviewAnswers((prev) => ({ ...prev, [blockId]: value }));
  };

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="bg-slate-800 animate-pulse h-10 w-full rounded" />
        ))}
      </div>
    );
  }

  if (!template) {
    return (
      <div className="text-center py-12 text-slate-400 text-sm">
        Template non trouvé.
      </div>
    );
  }

  const sortedBlocks = [...template.blocks].sort((a, b) => a.order - b.order);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-semibold text-slate-100">{template.name}</h2>
          <Badge variant={template.isActive ? "default" : "secondary"}>
            {template.isActive ? "Actif" : "Brouillon"}
          </Badge>
        </div>
        {!template.isActive && (
          <Button
            size="sm"
            onClick={() => activateMutation.mutate({ id: templateId })}
            disabled={activateMutation.isPending}
            className="bg-emerald-600 hover:bg-emerald-700"
          >
            {activateMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Activer
          </Button>
        )}
      </div>

      {/* Two-panel layout */}
      <div className="flex gap-4 min-h-[500px]">
        {/* LEFT PANEL — block list */}
        <div className="w-2/5 space-y-3">
          <h3 className="text-sm font-medium text-slate-300">
            Blocs ({sortedBlocks.length})
          </h3>

          {sortedBlocks.length === 0 && (
            <div className="text-sm text-slate-500 py-4 text-center border border-dashed border-slate-700 rounded">
              Aucun bloc — ajoutez un bloc ci-dessous.
            </div>
          )}

          {sortedBlocks.map((block, idx) => (
            <div
              key={block.id}
              className={`bg-slate-800 border rounded-lg p-3 space-y-2 ${
                selectedBlockId === block.id ? "border-blue-500" : "border-slate-700"
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs text-slate-500 shrink-0">{block.order}.</span>
                  <Badge className={`text-xs shrink-0 ${BLOCK_TYPE_COLORS[block.type] ?? ""}`}>
                    {BLOCK_TYPE_LABELS[block.type] ?? block.type}
                  </Badge>
                  <span className="text-sm text-slate-200 truncate">{block.label}</span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0"
                    disabled={idx === 0 || pendingReorderId === block.id}
                    onClick={() => handleMoveUp(block)}
                    title="Monter"
                  >
                    {pendingReorderId === block.id ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <ChevronUp className="w-3 h-3" />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0"
                    disabled={idx === sortedBlocks.length - 1 || pendingReorderId === block.id}
                    onClick={() => handleMoveDown(block)}
                    title="Descendre"
                  >
                    <ChevronDown className="w-3 h-3" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0"
                    onClick={() => setSelectedBlockId(selectedBlockId === block.id ? null : block.id)}
                    title="Configurer"
                  >
                    <Settings className="w-3 h-3" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0 text-red-400 hover:text-red-300"
                    disabled={pendingDeleteId === block.id}
                    onClick={() => handleDeleteBlock(block.id)}
                    title="Supprimer"
                  >
                    {pendingDeleteId === block.id ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Trash2 className="w-3 h-3" />
                    )}
                  </Button>
                </div>
              </div>

              {selectedBlockId === block.id && (
                <BlockConfigPanel
                  block={block}
                  templateId={templateId}
                  onClose={() => setSelectedBlockId(null)}
                  onSaved={() => {
                    void refetch();
                  }}
                />
              )}
            </div>
          ))}

          {/* Add block */}
          <div className="relative">
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => setShowBlockTypeSelector(!showBlockTypeSelector)}
              disabled={addBlockMutation.isPending}
            >
              {addBlockMutation.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Plus className="w-4 h-4 mr-2" />
              )}
              Ajouter un bloc
            </Button>

            {showBlockTypeSelector && (
              <div className="absolute bottom-full mb-1 left-0 right-0 bg-slate-800 border border-slate-600 rounded-lg shadow-lg z-10">
                {ADD_BLOCK_OPTIONS.map((opt) => (
                  <button
                    key={opt.type}
                    className="w-full text-left px-3 py-2 text-sm text-slate-200 hover:bg-slate-700 first:rounded-t-lg last:rounded-b-lg"
                    onClick={() => handleAddBlock(opt.type)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT PANEL — live preview */}
        <div className="flex-1 bg-slate-800 border border-slate-700 rounded-lg p-4 overflow-y-auto">
          <h3 className="text-sm font-medium text-slate-300 mb-4">Prévisualisation</h3>
          <TemplatePreview
            blocks={sortedBlocks}
            previewAnswers={previewAnswers}
            onAnswerChange={handleAnswerChange}
          />
        </div>
      </div>
    </div>
  );
}
