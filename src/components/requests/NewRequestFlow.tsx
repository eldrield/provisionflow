"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "~/components/ui/button";
import { Label } from "~/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select";
import { InlineConfirm } from "~/components/requests/InlineConfirm";
import { DynamicForm } from "~/components/forms/DynamicForm";
import { api, type RouterOutputs } from "~/trpc/react";
import { RequestType, Priority } from "~/server/db";
import { toast } from "sonner";

interface ActiveDepartment { id: string; name: string | null; managerId: string | null; address: string | null; phone: string | null; email: string | null; manager: { username: string } | null }
interface ActiveForm { id: string; name: string | null }
type ActiveFormWithTemplates = RouterOutputs["form"]["getActiveWithTemplates"];
type TemplateOrder = ActiveFormWithTemplates["templateOrders"][number];

type FlowStep = "SELECT_DEPT" | "SELECT_FORM" | "FILL_FORM";

interface FlowState {
  step: FlowStep;
  departmentId: string | null;
  departmentName: string | null;
  formId: string | null;
  formName: string | null;
  draftRequestId: string | null;
}

const requestMetadataSchema = z.object({
  employeeName: z.string().min(1, "Le nom est requis"),
  employeeSite: z.string().min(1, "Le site est requis"),
  type: z.nativeEnum(RequestType),
  priority: z.nativeEnum(Priority),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  assignedTechnicianId: z.string().cuid().optional().nullable(),
});

type RequestMetadataFormData = z.infer<typeof requestMetadataSchema>;

interface NewRequestFlowProps {
  onSuccess: () => void;
  onCancel: () => void;
}

export function NewRequestFlow({ onSuccess, onCancel }: NewRequestFlowProps) {
  const [flowState, setFlowState] = useState<FlowState>({
    step: "SELECT_DEPT",
    departmentId: null,
    departmentName: null,
    formId: null,
    formName: null,
    draftRequestId: null,
  });

  const metadataForm = useForm<RequestMetadataFormData>({
    resolver: zodResolver(requestMetadataSchema),
    defaultValues: {
      employeeName: "",
      employeeSite: "",
      type: RequestType.ONBOARDING,
      priority: Priority.STANDARD,
      dueDate: null,
      assignedTechnicianId: null,
    },
  });

  // Queries
  const { data: departments, isLoading: departmentsLoading } = api.department.getActive.useQuery();
  const { data: forms, isLoading: formsLoading } = api.form.getActive.useQuery(
    undefined,
    { enabled: !!flowState.departmentId }
  );
  const { data: formData } = api.form.getActiveWithTemplates.useQuery(
    { id: flowState.formId! },
    { enabled: !!flowState.formId }
  );

  const doReset = () => {
    setFlowState({
      step: "SELECT_DEPT",
      departmentId: null,
      departmentName: null,
      formId: null,
      formName: null,
      draftRequestId: null,
    });
    metadataForm.reset();
  };

  // Mutations
  const clearResponsesMutation = api.formResponse.clearByRequest.useMutation({
    onSettled: doReset,
  });

  const createDraftMutation = api.request.createDraft.useMutation({
    onSuccess: (result, variables) => {
      setFlowState(prev => ({
        ...prev,
        step: "FILL_FORM",
        formId: variables.formId,
        draftRequestId: result.id,
      }));
    },
    onError: () => {
      toast.error("Impossible de créer le brouillon de demande");
    },
  });

  const finalizeDraftMutation = api.request.finalizeDraft.useMutation({
    onSuccess: () => {
      toast.success("Demande créée avec succès");
      onSuccess();
    },
    onError: () => {
      toast.error("Impossible de finaliser la demande");
    },
  });

  const handleDepartmentSelect = (departmentId: string | null, departmentName: string | null) => {
    setFlowState(prev => ({
      ...prev,
      step: "SELECT_FORM",
      departmentId,
      departmentName,
    }));
  };

  const handleFormSelect = (formId: string | null, formName: string | null) => {
    if (!flowState.departmentId || !formId) return;
    setFlowState(prev => ({ ...prev, formName: formName ?? "" }));
    createDraftMutation.mutate({
      departmentId: flowState.departmentId,
      formId,
    });
  };

  const handleReset = () => {
    if (flowState.draftRequestId) {
      clearResponsesMutation.mutate({ requestId: flowState.draftRequestId });
    } else {
      doReset();
    }
  };

  const handleSubmit = (data: RequestMetadataFormData) => {
    if (!flowState.draftRequestId) return;
    finalizeDraftMutation.mutate({
      draftId: flowState.draftRequestId,
      ...data,
      dueDate: data.dueDate ? `${data.dueDate}T00:00:00.000Z` : null,
    });
  };

  const selectedDepartment = departments?.find((d: ActiveDepartment) => d.id === flowState.departmentId);

  // Step 1: Department Selection
  if (flowState.step === "SELECT_DEPT") {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-white mb-2">Nouvelle demande</h2>
          <p className="text-slate-400">Sélectionnez d'abord un département</p>
        </div>

        <div className="space-y-4">
          <Label>Département</Label>
          <Select
            value={flowState.departmentId ?? ""}
            onValueChange={(value) => {
              const dept = departments?.find((d: ActiveDepartment) => d.id === value);
              if (dept) {
                handleDepartmentSelect(value, dept.name ?? "");
              }
            }}
            disabled={departmentsLoading}
          >
            <SelectTrigger>
              <SelectValue placeholder="Sélectionnez un département" />
            </SelectTrigger>
            <SelectContent>
              {departments?.map((dept: ActiveDepartment) => (
                <SelectItem key={dept.id} value={dept.id}>
                  {dept.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex justify-end space-x-2">
          <Button variant="outline" onClick={onCancel}>
            Annuler
          </Button>
        </div>
      </div>
    );
  }

  // Step 2: Form Selection
  if (flowState.step === "SELECT_FORM") {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-white mb-2">Nouvelle demande</h2>
          <p className="text-slate-400">Sélectionnez maintenant un formulaire</p>
        </div>

        {selectedDepartment && (
          <DepartmentInfoCard department={selectedDepartment} />
        )}

        <div className="space-y-2">
          <Label>Formulaire</Label>
          <Select
            value={flowState.formId ?? ""}
            onValueChange={(value) => {
              const form = forms?.find((f: ActiveForm) => f.id === value);
              if (form) {
                handleFormSelect(value, form.name ?? "");
              }
            }}
            disabled={formsLoading || createDraftMutation.isPending}
          >
            <SelectTrigger>
              <SelectValue placeholder="Sélectionnez un formulaire" />
            </SelectTrigger>
            <SelectContent>
              {forms?.map((form: ActiveForm) => (
                <SelectItem key={form.id} value={form.id}>
                  {form.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex justify-end space-x-2">
          <Button
            variant="outline"
            onClick={() => setFlowState(prev => ({ ...prev, step: "SELECT_DEPT" }))}
            disabled={createDraftMutation.isPending}
          >
            Retour
          </Button>
          <Button variant="outline" onClick={onCancel}>
            Annuler
          </Button>
        </div>
      </div>
    );
  }

  // Step 3: Fill Form
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white mb-2">Nouvelle demande</h2>
        <p className="text-slate-400">Remplissez le formulaire et les informations de la demande</p>
      </div>

      {/* Collapsible header */}
      <div className="flex items-center justify-between bg-slate-800 rounded p-3 mb-4">
        <div>
          <span className="text-white font-medium">{flowState.departmentName}</span>
          <span className="text-slate-400 mx-2">·</span>
          <span className="text-slate-300">{flowState.formName}</span>
        </div>
        <InlineConfirm
          message="Changer le formulaire effacera vos réponses. Continuer ?"
          onConfirm={handleReset}
        >
          <Button variant="ghost" size="sm">Modifier</Button>
        </InlineConfirm>
      </div>

      {/* DynamicForm per template in the selected form */}
      {formData?.templateOrders.map((order: TemplateOrder) => (
        <div key={order.templateId} className="mb-6">
          <p className="text-slate-400 text-xs mb-2">{order.template.name}</p>
          <DynamicForm
            requestId={flowState.draftRequestId!}
            templateId={order.templateId}
          />
        </div>
      ))}

      {/* Request metadata fields */}
      <form onSubmit={metadataForm.handleSubmit(handleSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="employeeName">Nom de l'employé</Label>
            <input
              id="employeeName"
              {...metadataForm.register("employeeName")}
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-md text-white placeholder-slate-400"
              placeholder="Nom complet"
            />
            {metadataForm.formState.errors.employeeName && (
              <p className="text-red-400 text-xs mt-1">
                {metadataForm.formState.errors.employeeName.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="employeeSite">Site</Label>
            <input
              id="employeeSite"
              {...metadataForm.register("employeeSite")}
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-md text-white placeholder-slate-400"
              placeholder="Site de travail"
            />
            {metadataForm.formState.errors.employeeSite && (
              <p className="text-red-400 text-xs mt-1">
                {metadataForm.formState.errors.employeeSite.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Type de demande</Label>
            <Select
              value={metadataForm.watch("type")}
              onValueChange={(value) => metadataForm.setValue("type", value as RequestType)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={RequestType.ONBOARDING}>Intégration</SelectItem>
                <SelectItem value={RequestType.DEPARTURE}>Départ</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Priorité</Label>
            <Select
              value={metadataForm.watch("priority")}
              onValueChange={(value) => metadataForm.setValue("priority", value as Priority)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={Priority.URGENT}>Urgent</SelectItem>
                <SelectItem value={Priority.STANDARD}>Standard</SelectItem>
                <SelectItem value={Priority.LOW}>Faible</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="dueDate">Date de livraison souhaitée</Label>
            <input
              id="dueDate"
              type="date"
              {...metadataForm.register("dueDate")}
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-md text-white"
            />
          </div>
        </div>

        <div className="flex justify-end space-x-2">
          <Button variant="outline" onClick={onCancel}>
            Annuler
          </Button>
          <Button
            type="submit"
            disabled={finalizeDraftMutation.isPending}
          >
            {finalizeDraftMutation.isPending && (
              <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
            )}
            Créer la demande
          </Button>
        </div>
      </form>
    </div>
  );
}

function DepartmentInfoCard({ department }: { 
  department: ActiveDepartment 
}) {
  return (
    <div className="bg-slate-800 rounded-lg p-4 space-y-2 text-sm">
      <p className="font-medium text-white">{department.name}</p>
      <div className="grid grid-cols-2 gap-2 text-slate-400">
        <span>Adresse</span><span>{department.address ?? <span className="text-slate-400">—</span>}</span>
        <span>Téléphone</span><span>{department.phone ?? <span className="text-slate-400">—</span>}</span>
        <span>Email</span><span>
          {department.email
            ? <a href={`mailto:${department.email}`} className="text-blue-400">{department.email}</a>
            : <span className="text-slate-400">—</span>
          }
        </span>
        <span>Responsable</span>
        <span>{department.manager?.username ?? <span className="text-slate-400">Aucun</span>}</span>
      </div>
    </div>
  );
}
