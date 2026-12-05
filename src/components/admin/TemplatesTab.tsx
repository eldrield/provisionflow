"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "~/trpc/react";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "~/components/ui/sheet";
import { InlineConfirm } from "~/components/requests/InlineConfirm";
import { toast } from "sonner";
import { Loader2, Plus, Edit } from "lucide-react";
import type { RouterOutputs } from "~/trpc/react";

type FormTemplate = RouterOutputs["formTemplate"]["getAll"][number];

export function TemplatesTab() {
  const router = useRouter();
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [pendingDuplicateId, setPendingDuplicateId] = useState<string | null>(null);

  const { data: templates, isLoading } = api.formTemplate.getAll.useQuery();
  const utils = api.useUtils();

  const createMutation = api.formTemplate.create.useMutation({
    onSuccess: (result) => {
      void utils.formTemplate.getAll.invalidate();
      setShowCreateForm(false);
      router.push(`/admin/formulaires/templates/${result.id}`);
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const duplicateMutation = api.formTemplate.duplicate.useMutation({
    onSuccess: () => {
      toast.success("Template dupliqué.");
      void utils.formTemplate.getAll.invalidate();
      setPendingDuplicateId(null);
    },
    onError: (error) => {
      toast.error(error.message);
      setPendingDuplicateId(null);
    },
  });

  const deleteMutation = api.formTemplate.delete.useMutation({
    onSuccess: () => {
      toast.success("Template supprimé.");
      void utils.formTemplate.getAll.invalidate();
      setPendingDeleteId(null);
    },
    onError: (error) => {
      toast.error(error.message);
      setPendingDeleteId(null);
    },
  });

  const handleDuplicate = (id: string) => {
    setPendingDuplicateId(id);
    duplicateMutation.mutate({ id });
  };

  const handleDelete = (id: string) => {
    setPendingDeleteId(id);
    deleteMutation.mutate({ id });
  };

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-slate-800 animate-pulse h-10 w-full rounded" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-medium">Templates de formulaires</h3>
          <p className="text-sm text-muted-foreground">
            {templates?.length ?? 0} template(s) trouvé(s)
          </p>
        </div>
        <Sheet open={showCreateForm} onOpenChange={setShowCreateForm}>
          <SheetTrigger>
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              Nouveau template
            </Button>
          </SheetTrigger>
          <TemplateCreateForm
            onSubmit={(data) => createMutation.mutate(data)}
            onCancel={() => setShowCreateForm(false)}
            isPending={createMutation.isPending}
          />
        </Sheet>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Nom</TableHead>
            <TableHead>Description</TableHead>
            <TableHead>Blocs</TableHead>
            <TableHead>Statut</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {templates?.map((template: FormTemplate) => (
            <TableRow key={template.id}>
              <TableCell className="font-medium">{template.name}</TableCell>
              <TableCell>{template.description ?? "—"}</TableCell>
              <TableCell>{template._count.blocks}</TableCell>
              <TableCell>
                <Badge variant={template.isActive ? "default" : "secondary"}>
                  {template.isActive ? "Actif" : "Brouillon"}
                </Badge>
              </TableCell>
              <TableCell>
                <div className="flex items-center space-x-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => router.push(`/admin/formulaires/templates/${template.id}`)}
                  >
                    <Edit className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={pendingDuplicateId === template.id}
                    onClick={() => handleDuplicate(template.id)}
                  >
                    {pendingDuplicateId === template.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      "Dupliquer"
                    )}
                  </Button>
                  <InlineConfirm
                    message="Supprimer ce template ? Toutes les réponses associées seront inaccessibles."
                    onConfirm={() => handleDelete(template.id)}
                    isPending={pendingDeleteId === template.id}
                  >
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={pendingDeleteId === template.id}
                    >
                      {pendingDeleteId === template.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        "Supprimer"
                      )}
                    </Button>
                  </InlineConfirm>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

interface TemplateCreateFormProps {
  onSubmit: (data: { name: string; description?: string }) => void;
  onCancel: () => void;
  isPending: boolean;
}

function TemplateCreateForm({ onSubmit, onCancel, isPending }: TemplateCreateFormProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSubmit({
      name: name.trim(),
      ...(description.trim() && { description: description.trim() }),
    });
  };

  return (
    <SheetContent>
      <SheetHeader>
        <SheetTitle>Nouveau template</SheetTitle>
        <SheetDescription>
          Créez un nouveau template de formulaire. Vous pourrez y ajouter des blocs ensuite.
        </SheetDescription>
      </SheetHeader>
      <form onSubmit={handleSubmit} className="space-y-4 mt-6">
        <div className="space-y-2">
          <Label htmlFor="template-name">Nom *</Label>
          <Input
            id="template-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nom du template"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="template-description">Description</Label>
          <Input
            id="template-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description (optionnel)"
          />
        </div>
        <div className="flex justify-end space-x-2 pt-4">
          <Button type="button" variant="outline" onClick={onCancel}>
            Annuler
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Créer
          </Button>
        </div>
      </form>
    </SheetContent>
  );
}
