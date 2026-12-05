"use client";

import { useState } from "react";
import { api } from "~/trpc/react";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { TemplatePreview } from "~/components/admin/TemplatePreview";
import { toast } from "sonner";
import { Loader2, ChevronUp, ChevronDown, X } from "lucide-react";
import type { RouterOutputs } from "~/trpc/react";

type FormWithTemplates = RouterOutputs["form"]["getById"];
type TemplateOrder = FormWithTemplates["templateOrders"][number];
type Template = RouterOutputs["formTemplate"]["getAll"][number];

interface FormEditorProps {
  formId: string;
}

export function FormEditor({ formId }: FormEditorProps) {
  const [pendingRemoveTemplateId, setPendingRemoveTemplateId] = useState<string | null>(null);
  const [pendingAddTemplateId, setPendingAddTemplateId] = useState<string | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [previewAnswers, setPreviewAnswers] = useState<Record<string, string>>({});

  const { data: form, isLoading } = api.form.getById.useQuery({ id: formId });
  const { data: templates } = api.formTemplate.getAll.useQuery();
  const utils = api.useUtils();

  const addTemplateMutation = api.form.addTemplate.useMutation({
    onSuccess: () => {
      toast.success("Template ajouté.");
      void utils.form.getById.invalidate({ id: formId });
      setSelectedTemplateId("");
      setPendingAddTemplateId(null);
    },
    onError: (error) => {
      toast.error(error.message);
      setPendingAddTemplateId(null);
    },
  });

  const removeTemplateMutation = api.form.removeTemplate.useMutation({
    onSuccess: () => {
      toast.success("Template retiré.");
      void utils.form.getById.invalidate({ id: formId });
      setPendingRemoveTemplateId(null);
    },
    onError: (error) => {
      toast.error(error.message);
      setPendingRemoveTemplateId(null);
    },
  });

  const reorderTemplatesMutation = api.form.reorderTemplates.useMutation({
    onSuccess: () => {
      void utils.form.getById.invalidate({ id: formId });
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const handleAddTemplate = () => {
    if (!selectedTemplateId) return;
    setPendingAddTemplateId(selectedTemplateId);
    addTemplateMutation.mutate({ formId, templateId: selectedTemplateId });
  };

  const handleRemoveTemplate = (templateId: string) => {
    setPendingRemoveTemplateId(templateId);
    removeTemplateMutation.mutate({ formId, templateId });
  };

  const handleMoveTemplate = (templateId: string, direction: "up" | "down") => {
    if (!form?.templateOrders) return;
    
    const currentIndex = form.templateOrders.findIndex((order: TemplateOrder) => order.templateId === templateId);
    if (currentIndex === -1) return;
    
    const newIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
    if (newIndex < 0 || newIndex >= form.templateOrders.length) return;
    
    const newOrders = [...form.templateOrders];
    const [moved] = newOrders.splice(currentIndex, 1);
    newOrders.splice(newIndex, 0, moved!);
    
    const reorderedTemplates = newOrders.map((order: TemplateOrder, index: number) => ({
      templateId: order.templateId,
      order: index + 1,
    }));
    
    reorderTemplatesMutation.mutate({
      formId,
      templateOrders: reorderedTemplates,
    });
  };

  if (isLoading) {
    return (
      <div className="flex gap-6">
        <div className="w-80 space-y-4">
          <div className="bg-slate-800 animate-pulse h-6 w-24 rounded" />
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-slate-800 animate-pulse h-16 w-full rounded" />
          ))}
        </div>
        <div className="flex-1">
          <div className="bg-slate-800 animate-pulse h-6 w-32 rounded mb-4" />
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-slate-800 animate-pulse h-32 w-full rounded mb-4" />
          ))}
        </div>
      </div>
    );
  }

  if (!form) {
    return (
      <div className="text-center py-8">
        <p className="text-slate-400">Formulaire non trouvé.</p>
      </div>
    );
  }

  const availableTemplates = templates?.filter(
    (template: Template) => !form.templateOrders?.some((order: TemplateOrder) => order.templateId === template.id)
  ) ?? [];

  return (
    <div className="flex gap-6">
      {/* Left Panel - Template List */}
      <div className="w-80 space-y-4">
        <div>
          <h3 className="text-lg font-medium mb-2">Templates du formulaire</h3>
          <p className="text-sm text-muted-foreground mb-4">
            {form.templateOrders?.length ?? 0} template(s) ajouté(s)
          </p>
        </div>

        <div className="space-y-2">
          {form.templateOrders?.map((order: TemplateOrder, index: number) => (
            <div
              key={order.templateId}
              className="flex items-center gap-2 p-3 bg-slate-800 rounded-lg"
            >
              <div className="flex-1">
                <p className="font-medium">{order.template.name}</p>
                <p className="text-sm text-slate-400">
                  {order.template.blocks.length} bloc(s)
                </p>
              </div>
              
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleMoveTemplate(order.templateId, "up")}
                  disabled={index === 0}
                >
                  <ChevronUp className="h-4 w-4" />
                </Button>
                
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleMoveTemplate(order.templateId, "down")}
                  disabled={index === (form.templateOrders?.length ?? 0) - 1}
                >
                  <ChevronDown className="h-4 w-4" />
                </Button>
                
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleRemoveTemplate(order.templateId)}
                  disabled={pendingRemoveTemplateId === order.templateId}
                  className="text-red-600 hover:text-red-700"
                >
                  {pendingRemoveTemplateId === order.templateId ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <X className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
          ))}
        </div>

        {form.templateOrders?.length === 0 && (
          <div className="text-center py-8 text-slate-400">
            Aucun template ajouté.
          </div>
        )}

        {/* Add Template Section */}
        <div className="border-t border-slate-700 pt-4">
          <h4 className="font-medium mb-2">Ajouter un template</h4>
          <div className="flex gap-2">
            <Select value={selectedTemplateId} onValueChange={(value) => setSelectedTemplateId(value ?? "")}>
              <SelectTrigger className="flex-1">
                <SelectValue placeholder="Sélectionner un template" />
              </SelectTrigger>
              <SelectContent>
                {availableTemplates.map((template: Template) => (
                  <SelectItem key={template.id} value={template.id}>
                    {template.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <Button
              onClick={handleAddTemplate}
              disabled={!selectedTemplateId || pendingAddTemplateId !== null}
            >
              {pendingAddTemplateId ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Ajouter"
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Right Panel - Live Preview */}
      <div className="flex-1">
        <div>
          <h3 className="text-lg font-medium mb-2">Aperçu en direct</h3>
          <p className="text-sm text-muted-foreground mb-4">
            Prévisualisation du formulaire tel qu'il apparaîtra aux utilisateurs
          </p>
        </div>

        <div className="space-y-6">
          {form.templateOrders?.map((order: TemplateOrder) => (
            <div key={order.templateId}>
              <div className="flex items-center gap-2 mb-4">
                <h4 className="font-medium text-lg">{order.template.name}</h4>
                <Badge variant="outline">
                  Template {order.order}
                </Badge>
              </div>
              <TemplatePreview 
                blocks={order.template.blocks} 
                previewAnswers={previewAnswers}
                onAnswerChange={(blockId: string, value: string) => 
                  setPreviewAnswers(prev => ({ ...prev, [blockId]: value }))
                }
              />
            </div>
          ))}
        </div>

        {form.templateOrders?.length === 0 && (
          <div className="text-center py-16 text-slate-400 border-2 border-dashed border-slate-700 rounded-lg">
            <p className="text-lg">Aucun template ajouté.</p>
            <p className="text-sm mt-2">
              Ajoutez des templates depuis le panneau de gauche pour voir l'aperçu.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
