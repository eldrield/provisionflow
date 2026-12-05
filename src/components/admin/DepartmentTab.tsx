"use client";

import { useState } from "react";
import { api } from "~/trpc/react";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select";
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
import { Loader2, Plus, Edit, Users } from "lucide-react";
import type { RouterOutputs } from "~/trpc/react";

type Department = RouterOutputs["department"]["getAll"][number];
type User = RouterOutputs["user"]["getAll"][number];

export function DepartmentTab() {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingItem, setEditingItem] = useState<Department | null>(null);
  
  const { data: departments, isLoading } = api.department.getAll.useQuery();
  const { data: users } = api.user.getAll.useQuery();
  const utils = api.useUtils();

  const createMutation = api.department.create.useMutation({
    onSuccess: () => {
      toast.success("Département créé.");
      utils.department.getAll.invalidate();
      setShowCreateForm(false);
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const updateMutation = api.department.update.useMutation({
    onSuccess: () => {
      toast.success("Département mis à jour.");
      utils.department.getAll.invalidate();
      setEditingItem(null);
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const deactivateMutation = api.department.deactivate.useMutation({
    onSuccess: () => {
      toast.success("Département désactivé.");
      utils.department.getAll.invalidate();
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const handleCreate = (data: { name: string; managerId?: string }) => {
    createMutation.mutate(data);
  };

  const handleUpdate = (data: { name: string; managerId?: string; isActive?: boolean }) => {
    if (!editingItem) return;
    updateMutation.mutate({ id: editingItem.id, ...data });
  };

  const handleDeactivate = (id: string) => {
    deactivateMutation.mutate({ id });
  };

  const availableManagers = users?.filter((user: User) => user.role === "MANAGER" && user.isActive) || [];

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-slate-800 animate-pulse h-4 w-full rounded" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-medium">Départements disponibles</h3>
          <p className="text-sm text-muted-foreground">
            {departments?.length || 0} département(s) trouvé(s)
          </p>
        </div>
        <Sheet open={showCreateForm} onOpenChange={setShowCreateForm}>
          <SheetTrigger>
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              Nouveau département
            </Button>
          </SheetTrigger>
          <DepartmentForm
            availableManagers={availableManagers}
            onSubmit={handleCreate}
            onCancel={() => setShowCreateForm(false)}
            isPending={createMutation.isPending}
          />
        </Sheet>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Nom</TableHead>
            <TableHead>Gestionnaire</TableHead>
            <TableHead>Statut</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {departments?.map((item: Department) => (
            <TableRow key={item.id}>
              <TableCell className="font-medium">{item.name}</TableCell>
              <TableCell>
                {item.manager ? (
                  <div className="flex items-center space-x-2">
                    <Users className="w-4 h-4" />
                    <span>{item.manager.username}</span>
                    <Badge variant="outline">{item.manager.role}</Badge>
                  </div>
                ) : (
                  <span className="text-slate-400">Aucun</span>
                )}
              </TableCell>
              <TableCell>
                <Badge variant={item.isActive ? "default" : "secondary"}>
                  {item.isActive ? "Actif" : "Inactif"}
                </Badge>
              </TableCell>
              <TableCell>
                <div className="flex items-center space-x-2">
                  <Sheet
                    open={editingItem?.id === item.id}
                    onOpenChange={(open) => !open && setEditingItem(null)}
                  >
                    <SheetTrigger>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditingItem(item)}
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                    </SheetTrigger>
                    <DepartmentForm
                      initialData={editingItem}
                      availableManagers={availableManagers}
                      onSubmit={handleUpdate}
                      onCancel={() => setEditingItem(null)}
                      isPending={updateMutation.isPending}
                    />
                  </Sheet>
                  {item.isActive && (
                    <InlineConfirm
                      message="Désactiver ce département ? Cette action est irréversible."
                      confirmText="Désactiver"
                      onConfirm={() => handleDeactivate(item.id)}
                    >
                      <Button variant="ghost" size="sm">
                        Désactiver
                      </Button>
                    </InlineConfirm>
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

interface DepartmentFormProps {
  initialData?: Department | null;
  availableManagers: User[];
  onSubmit: (data: { name: string; managerId?: string; isActive?: boolean }) => void;
  onCancel: () => void;
  isPending: boolean;
}

function DepartmentForm({ initialData, availableManagers, onSubmit, onCancel, isPending }: DepartmentFormProps) {
  const [formData, setFormData] = useState({
    name: initialData?.name || "",
    managerId: initialData?.managerId || "",
    isActive: initialData?.isActive ?? true,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const submitData = {
      name: formData.name,
      ...(formData.managerId && { managerId: formData.managerId }),
      ...(initialData && { isActive: formData.isActive }),
    };
    onSubmit(submitData);
  };

  return (
    <SheetContent>
      <SheetHeader>
        <SheetTitle>
          {initialData ? "Modifier un département" : "Ajouter un département"}
        </SheetTitle>
        <SheetDescription>
          {initialData ? "Modifiez les informations du département." : "Ajoutez un nouveau département."}
        </SheetDescription>
      </SheetHeader>
      <form onSubmit={handleSubmit} className="space-y-4 mt-6">
        <div className="space-y-2">
          <Label htmlFor="name">Nom *</Label>
          <Input
            id="name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="Nom du département"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="managerId">Gestionnaire</Label>
          <Select value={formData.managerId} onValueChange={(value) => value && setFormData({ ...formData, managerId: value })}>
            <SelectTrigger>
              <SelectValue placeholder="Sélectionnez un gestionnaire (optionnel)" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">Aucun gestionnaire</SelectItem>
              {availableManagers.map((manager: User) => (
                <SelectItem key={manager.id} value={manager.id}>
                  {manager.username}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {initialData && (
          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id="isActive"
              checked={formData.isActive}
              onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
            />
            <Label htmlFor="isActive">Actif</Label>
          </div>
        )}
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
