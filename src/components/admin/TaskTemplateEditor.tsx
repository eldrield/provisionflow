"use client";

import { useState } from "react";
import { api } from "~/trpc/react";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "~/components/ui/sheet";
import { toast } from "sonner";
import { Loader2, Plus, Edit, Trash2, GripVertical } from "lucide-react";
import type { RouterOutputs } from "~/trpc/react";

type TaskTemplate = RouterOutputs["taskTemplate"]["getByDepartment"][number];
type Department = RouterOutputs["department"]["getActive"][number];

export function TaskTemplateEditor() {
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>("");
  const [editingTemplate, setEditingTemplate] = useState<TaskTemplate | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [requestType, setRequestType] = useState<"ONBOARDING" | "DEPARTURE">("ONBOARDING");
  
  const { data: departments } = api.department.getActive.useQuery();
  const { data: templates, isLoading } = api.taskTemplate.getByDepartment.useQuery(
    { departmentId: selectedDepartmentId, requestType },
    { enabled: !!selectedDepartmentId }
  );
  const utils = api.useUtils();

  const upsertMutation = api.taskTemplate.upsert.useMutation({
    onSuccess: () => {
      toast.success("Modèle de tâche mis à jour.");
      utils.taskTemplate.getByDepartment.invalidate({ departmentId: selectedDepartmentId, requestType });
      setEditingTemplate(null);
      setShowCreateForm(false);
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const deleteMutation = api.taskTemplate.delete.useMutation({
    onSuccess: () => {
      toast.success("Modèle de tâche supprimé.");
      utils.taskTemplate.getByDepartment.invalidate({ departmentId: selectedDepartmentId, requestType });
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const handleCreate = (data: { title: string; description?: string; order: number }) => {
    upsertMutation.mutate({
      departmentId: selectedDepartmentId,
      requestType,
      ...data,
    });
  };

  const handleUpdate = (data: { title: string; description?: string; order: number }) => {
    if (!editingTemplate) return;
    upsertMutation.mutate({
      id: editingTemplate.id,
      ...data,
    });
  };

  const handleDelete = (id: string) => {
    deleteMutation.mutate({ id });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label htmlFor="department">Département</Label>
          <Select value={selectedDepartmentId} onValueChange={(value) => value && setSelectedDepartmentId(value)}>
            <SelectTrigger>
              <SelectValue placeholder="Sélectionnez un département" />
            </SelectTrigger>
            <SelectContent>
              {departments?.map((dept: Department) => (
                <SelectItem key={dept.id} value={dept.id}>
                  {dept.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Type de demande</Label>
          <Select value={requestType} onValueChange={(value) => value && setRequestType(value as "ONBOARDING" | "DEPARTURE")}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ONBOARDING">Intégration</SelectItem>
              <SelectItem value="DEPARTURE">Départ</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-end">
          <Sheet open={showCreateForm} onOpenChange={setShowCreateForm}>
            <SheetTrigger>
              <Button disabled={!selectedDepartmentId}>
                <Plus className="w-4 h-4 mr-2" />
                Ajouter une tâche
              </Button>
            </SheetTrigger>
            <TaskTemplateForm
              onSubmit={handleCreate}
              onCancel={() => setShowCreateForm(false)}
              isPending={upsertMutation.isPending}
            />
          </Sheet>
        </div>
      </div>

      {selectedDepartmentId && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Tâches d'intégration</CardTitle>
              <CardDescription>
                Modèles de tâches pour les demandes d'intégration
              </CardDescription>
            </CardHeader>
            <CardContent>
              <TaskTemplateList
                templates={requestType === "ONBOARDING" ? templates : []}
                onEdit={setEditingTemplate}
                onDelete={handleDelete}
                isLoading={isLoading}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Tâches de départ</CardTitle>
              <CardDescription>
                Modèles de tâches pour les demandes de départ
              </CardDescription>
            </CardHeader>
            <CardContent>
              <TaskTemplateList
                templates={requestType === "DEPARTURE" ? templates : []}
                onEdit={setEditingTemplate}
                onDelete={handleDelete}
                isLoading={isLoading}
              />
            </CardContent>
          </Card>
        </div>
      )}

      {editingTemplate && (
        <Sheet open={!!editingTemplate} onOpenChange={(open) => !open && setEditingTemplate(null)}>
          <TaskTemplateForm
            initialData={editingTemplate}
            onSubmit={handleUpdate}
            onCancel={() => setEditingTemplate(null)}
            isPending={upsertMutation.isPending}
          />
        </Sheet>
      )}
    </div>
  );
}

interface TaskTemplateListProps {
  templates: TaskTemplate[] | undefined;
  onEdit: (template: TaskTemplate) => void;
  onDelete: (id: string) => void;
  isLoading: boolean;
}

function TaskTemplateList({ templates, onEdit, onDelete, isLoading }: TaskTemplateListProps) {
  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-slate-800 animate-pulse h-4 w-full rounded" />
        ))}
      </div>
    );
  }

  if (!templates || templates.length === 0) {
    return (
      <p className="text-muted-foreground text-center py-8">
        Aucun modèle de tâche trouvé pour ce département.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {templates.map((template: TaskTemplate) => (
        <div
          key={template.id}
          className="flex items-center justify-between p-3 border rounded-lg"
        >
          <div className="flex items-center space-x-3">
            <GripVertical className="w-4 h-4 text-muted-foreground" />
            <div>
              <p className="font-medium">{template.title}</p>
              {template.description && (
                <p className="text-sm text-muted-foreground">{template.description}</p>
              )}
              <Badge variant="outline" className="mt-1">
                Ordre: {template.order}
              </Badge>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onEdit(template)}
            >
              <Edit className="w-4 h-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onDelete(template.id)}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}

interface TaskTemplateFormProps {
  initialData?: TaskTemplate | null;
  onSubmit: (data: { title: string; description?: string; order: number }) => void;
  onCancel: () => void;
  isPending: boolean;
}

function TaskTemplateForm({ initialData, onSubmit, onCancel, isPending }: TaskTemplateFormProps) {
  const [formData, setFormData] = useState({
    title: initialData?.title || "",
    description: initialData?.description || "",
    order: initialData?.order || 1,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <SheetContent>
      <SheetHeader>
        <SheetTitle>
          {initialData ? "Modifier un modèle de tâche" : "Ajouter un modèle de tâche"}
        </SheetTitle>
        <SheetDescription>
          {initialData ? "Modifiez les informations du modèle de tâche." : "Ajoutez un nouveau modèle de tâche."}
        </SheetDescription>
      </SheetHeader>
      <form onSubmit={handleSubmit} className="space-y-4 mt-6">
        <div className="space-y-2">
          <Label htmlFor="title">Titre *</Label>
          <Input
            id="title"
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            placeholder="Titre de la tâche"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="description">Description</Label>
          <Input
            id="description"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Description de la tâche (optionnel)"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="order">Ordre *</Label>
          <Input
            id="order"
            type="number"
            min="1"
            value={formData.order}
            onChange={(e) => setFormData({ ...formData, order: parseInt(e.target.value) || 1 })}
            placeholder="Ordre d'exécution"
            required
          />
        </div>
        <div className="flex justify-end space-x-2 pt-4">
          <Button type="button" variant="outline" onClick={onCancel}>
            Annuler
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            {initialData ? "Mettre à jour" : "Créer"}
          </Button>
        </div>
      </form>
    </SheetContent>
  );
}
