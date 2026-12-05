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

type Form = RouterOutputs["form"]["getAll"][number];

export function FormulaireTab() {
  const router = useRouter();
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [pendingDuplicateId, setPendingDuplicateId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [pendingActivateId, setPendingActivateId] = useState<string | null>(null);

  const { data: forms, isLoading } = api.form.getAll.useQuery();
  const utils = api.useUtils();

  const createMutation = api.form.create.useMutation({
    onSuccess: (result) => {
      void utils.form.getAll.invalidate();
      setShowCreateForm(false);
      router.push(`/admin/formulaires/${result.id}`);
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const duplicateMutation = api.form.duplicate.useMutation({
    onSuccess: () => {
      toast.success("Formulaire dupliqué.");
      void utils.form.getAll.invalidate();
      setPendingDuplicateId(null);
    },
    onError: (error) => {
      toast.error(error.message);
      setPendingDuplicateId(null);
    },
  });

  const deleteMutation = api.form.delete.useMutation({
    onSuccess: () => {
      toast.success("Formulaire supprimé.");
      void utils.form.getAll.invalidate();
      setPendingDeleteId(null);
    },
    onError: (error) => {
      toast.error(error.message);
      setPendingDeleteId(null);
    },
  });

  const activateMutation = api.form.activate.useMutation({
    onSuccess: () => {
      toast.success("Formulaire activé.");
      void utils.form.getAll.invalidate();
      setPendingActivateId(null);
    },
    onError: (error) => {
      toast.error(error.message);
      setPendingActivateId(null);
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

  const handleActivate = (id: string) => {
    setPendingActivateId(id);
    activateMutation.mutate({ id });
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
          <h3 className="text-lg font-medium">Formulaires</h3>
          <p className="text-sm text-muted-foreground">
            {forms?.length ?? 0} formulaire(s) trouvé(s)
          </p>
        </div>
        <Sheet open={showCreateForm} onOpenChange={setShowCreateForm}>
          <SheetTrigger>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Nouveau formulaire
            </Button>
          </SheetTrigger>
          <SheetContent>
            <SheetHeader>
              <SheetTitle>Nouveau formulaire</SheetTitle>
              <SheetDescription>
                Créez un nouveau formulaire pour les demandes.
              </SheetDescription>
            </SheetHeader>
            <FormulaireCreateForm
              onSubmit={(data) => createMutation.mutate(data)}
              isPending={createMutation.isPending}
            />
          </SheetContent>
        </Sheet>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Nom</TableHead>
            <TableHead>Description</TableHead>
            <TableHead>Templates</TableHead>
            <TableHead>Statut</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {forms?.map((form: Form) => (
            <TableRow key={form.id}>
              <TableCell className="font-medium">{form.name}</TableCell>
              <TableCell>{form.description || "—"}</TableCell>
              <TableCell>{form._count.templateOrders}</TableCell>
              <TableCell>
                <Badge variant={form.isActive ? "default" : "secondary"}>
                  {form.isActive ? "Actif" : "Brouillon"}
                </Badge>
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => router.push(`/admin/formulaires/${form.id}`)}
                  >
                    <Edit className="mr-2 h-4 w-4" />
                    Éditer
                  </Button>
                  
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDuplicate(form.id)}
                    disabled={pendingDuplicateId === form.id}
                  >
                    {pendingDuplicateId === form.id ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : null}
                    Dupliquer
                  </Button>

                  {!form.isActive ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleActivate(form.id)}
                      disabled={pendingActivateId === form.id}
                    >
                      {pendingActivateId === form.id ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : null}
                      Activer
                    </Button>
                  ) : null}

                  <InlineConfirm
                    onConfirm={() => handleDelete(form.id)}
                    message="Supprimer le formulaire ? Cette action est irréversible."
                  >
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-red-600 hover:text-red-700"
                      disabled={pendingDeleteId === form.id}
                    >
                      {pendingDeleteId === form.id ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : null}
                      Supprimer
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

function FormulaireCreateForm({
  onSubmit,
  isPending,
}: {
  onSubmit: (data: { name: string; description?: string }) => void;
  isPending: boolean;
}) {
  const [formData, setFormData] = useState({
    name: "",
    description: "",
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) return;
    onSubmit(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="name">Nom *</Label>
        <Input
          id="name"
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          placeholder="Nom du formulaire"
          required
        />
      </div>
      
      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <Input
          id="description"
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          placeholder="Description du formulaire (optionnel)"
        />
      </div>

      <Button type="submit" disabled={isPending || !formData.name.trim()}>
        {isPending ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : null}
        Créer le formulaire
      </Button>
    </form>
  );
}
