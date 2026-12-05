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
import { Loader2, Plus, Edit } from "lucide-react";
import type { RouterOutputs } from "~/trpc/react";
import { CatalogItemType } from "~/server/db";

type CatalogItem = RouterOutputs["catalogItem"]["getAll"][number];

const TYPE_BADGE: Record<CatalogItemType, { bg: string; text: string; label: string }> = {
  LOGICIEL:      { bg: "bg-blue-900",   text: "text-blue-400",   label: "Logiciel" },
  EQUIPEMENT:    { bg: "bg-amber-900",  text: "text-amber-400",  label: "Équipement" },
  TACHE_SYSTEME: { bg: "bg-purple-900", text: "text-purple-400", label: "Tâche système" },
};

export function CatalogueTab() {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingItem, setEditingItem] = useState<CatalogItem | null>(null);
  const [pendingDeactivateId, setPendingDeactivateId] = useState<string | null>(null);
  const [pendingActivateId, setPendingActivateId] = useState<string | null>(null);
  
  const { data: items, isLoading } = api.catalogItem.getAll.useQuery();
  const utils = api.useUtils();

  const createMutation = api.catalogItem.create.useMutation({
    onSuccess: () => {
      toast.success("Élément créé.");
      utils.catalogItem.getAll.invalidate();
      utils.catalogItem.getActive.invalidate();
      setShowCreateForm(false);
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const updateMutation = api.catalogItem.update.useMutation({
    onSuccess: () => {
      toast.success("Élément mis à jour.");
      utils.catalogItem.getAll.invalidate();
      utils.catalogItem.getActive.invalidate();
      setEditingItem(null);
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const deactivateMutation = api.catalogItem.deactivate.useMutation({
    onSuccess: () => {
      toast.success("Élément désactivé.");
      utils.catalogItem.getAll.invalidate();
      utils.catalogItem.getActive.invalidate();
      setPendingDeactivateId(null);
    },
    onError: (error) => {
      toast.error(error.message);
      setPendingDeactivateId(null);
    },
  });

  const activateMutation = api.catalogItem.activate.useMutation({
    onSuccess: () => {
      toast.success("Élément activé.");
      utils.catalogItem.getAll.invalidate();
      utils.catalogItem.getActive.invalidate();
      setPendingActivateId(null);
    },
    onError: (error) => {
      toast.error(error.message);
      setPendingActivateId(null);
    },
  });

  const handleCreate = (data: { name: string; type: CatalogItemType; category?: string; departments?: string[] }) => {
    createMutation.mutate(data);
  };

  const handleUpdate = (data: { name?: string; type?: CatalogItemType; category?: string | null; departments?: string[] }) => {
    if (!editingItem) return;
    updateMutation.mutate({ id: editingItem.id, ...data });
  };

  const handleDeactivate = (id: string) => {
    setPendingDeactivateId(id);
    deactivateMutation.mutate({ id });
  };

  const handleActivate = (id: string) => {
    setPendingActivateId(id);
    activateMutation.mutate({ id });
  };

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
          <h3 className="text-lg font-medium">Éléments du catalogue</h3>
          <p className="text-sm text-muted-foreground">
            {items?.length || 0} élément(s) trouvé(s)
          </p>
        </div>
        <Sheet open={showCreateForm} onOpenChange={setShowCreateForm}>
          <SheetTrigger>
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              Nouvel élément
            </Button>
          </SheetTrigger>
          <CatalogueForm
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
            <TableHead>Type</TableHead>
            <TableHead>Catégorie</TableHead>
            <TableHead>Départements</TableHead>
            <TableHead>Statut</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items?.map((item: CatalogItem) => (
            <TableRow key={item.id}>
              <TableCell className="font-medium">{item.name}</TableCell>
              <TableCell>
                <Badge className={TYPE_BADGE[item.type as CatalogItemType].bg + " " + TYPE_BADGE[item.type as CatalogItemType].text}>
                  {TYPE_BADGE[item.type as CatalogItemType].label}
                </Badge>
              </TableCell>
              <TableCell>{item.category || "—"}</TableCell>
              <TableCell>
                {item.departments.length > 0 ? item.departments.join(", ") : "Tous"}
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
                    <CatalogueForm
                      initialData={editingItem}
                      onSubmit={handleUpdate}
                      onCancel={() => setEditingItem(null)}
                      isPending={updateMutation.isPending}
                    />
                  </Sheet>
                  {item.isActive ? (
                    <InlineConfirm
                      message="Désactiver cet élément ? Il ne sera plus disponible dans les sélecteurs de blocs."
                      onConfirm={() => handleDeactivate(item.id)}
                    >
                      <Button variant="ghost" size="sm" disabled={pendingDeactivateId === item.id}>
                        {pendingDeactivateId === item.id ? <Loader2 className="w-4 h-4 animate-spin" /> : "Désactiver"}
                      </Button>
                    </InlineConfirm>
                  ) : (
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      disabled={pendingActivateId === item.id}
                      onClick={() => handleActivate(item.id)}
                    >
                      {pendingActivateId === item.id ? <Loader2 className="w-4 h-4 animate-spin" /> : "Activer"}
                    </Button>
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

interface CatalogueFormProps {
  initialData?: CatalogItem | null;
  onSubmit: (data: { name: string; type: CatalogItemType; category?: string; departments?: string[] }) => void;
  onCancel: () => void;
  isPending: boolean;
}

function CatalogueForm({ initialData, onSubmit, onCancel, isPending }: CatalogueFormProps) {
  const [formData, setFormData] = useState({
    name: initialData?.name || "",
    type: initialData?.type || "LOGICIEL" as CatalogItemType,
    category: initialData?.category || "",
    departments: initialData?.departments?.join(", ") || "",
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) return;
    const submitData = {
      name: formData.name.trim(),
      type: formData.type,
      ...(formData.category && { category: formData.category }),
      departments: formData.departments
        ? formData.departments
            .split(",")
            .map((d: string) => d.trim())
            .filter(Boolean)
        : [],
    };
    onSubmit(submitData);
  };

  return (
    <SheetContent>
      <SheetHeader>
        <SheetTitle>
          {initialData ? "Modifier un élément" : "Ajouter un élément"}
        </SheetTitle>
        <SheetDescription>
          {initialData ? "Modifiez les informations de l'élément." : "Ajoutez un nouvel élément au catalogue."}
        </SheetDescription>
      </SheetHeader>
      <form onSubmit={handleSubmit} className="space-y-4 mt-6">
        <div className="space-y-2">
          <Label htmlFor="name">Nom *</Label>
          <Input
            id="name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="Nom de l'élément"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="type">Type *</Label>
          <Select value={formData.type} onValueChange={(value) => value && setFormData({ ...formData, type: value as CatalogItemType })}>
            <SelectTrigger>
              <SelectValue placeholder="Sélectionnez un type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="LOGICIEL">Logiciel</SelectItem>
              <SelectItem value="EQUIPEMENT">Équipement</SelectItem>
              <SelectItem value="TACHE_SYSTEME">Tâche système</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="category">Catégorie</Label>
          <Input
            id="category"
            value={formData.category}
            onChange={(e) => setFormData({ ...formData, category: e.target.value })}
            placeholder="Catégorie (optionnel)"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="departments">Départements</Label>
          <Input
            id="departments"
            value={formData.departments}
            onChange={(e) => setFormData({ ...formData, departments: e.target.value })}
            placeholder="Séparez les noms par des virgules"
          />
          <p className="text-xs text-slate-400">
            Laissez vide pour "Tous les départements"
          </p>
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
