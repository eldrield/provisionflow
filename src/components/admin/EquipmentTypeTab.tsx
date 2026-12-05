"use client";

import { useState } from "react";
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
import { toast } from "sonner";
import { Loader2, Plus, Edit } from "lucide-react";
import type { RouterOutputs } from "~/trpc/react";

type EquipmentType = RouterOutputs["equipmentType"]["getAll"][number];

export function EquipmentTypeTab() {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingItem, setEditingItem] = useState<EquipmentType | null>(null);
  
  const { data: equipment, isLoading } = api.equipmentType.getAll.useQuery();
  const utils = api.useUtils();

  const createMutation = api.equipmentType.create.useMutation({
    onSuccess: () => {
      toast.success("Type d'équipement créé.");
      utils.equipmentType.getAll.invalidate();
      setShowCreateForm(false);
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const updateMutation = api.equipmentType.update.useMutation({
    onSuccess: () => {
      toast.success("Type d'équipement mis à jour.");
      utils.equipmentType.getAll.invalidate();
      setEditingItem(null);
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const handleCreate = (data: { name: string; make?: string; model?: string; serialNumber?: string }) => {
    createMutation.mutate(data);
  };

  const handleUpdate = (data: { name: string; make?: string; model?: string; serialNumber?: string; isActive?: boolean }) => {
    if (!editingItem) return;
    updateMutation.mutate({ id: editingItem.id, ...data });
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
          <h3 className="text-lg font-medium">Types d'équipements disponibles</h3>
          <p className="text-sm text-muted-foreground">
            {equipment?.length || 0} type(s) d'équipement trouvé(s)
          </p>
        </div>
        <Sheet open={showCreateForm} onOpenChange={setShowCreateForm}>
          <SheetTrigger>
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              Nouveau type d'équipement
            </Button>
          </SheetTrigger>
          <EquipmentTypeForm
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
            <TableHead>Marque</TableHead>
            <TableHead>Modèle</TableHead>
            <TableHead>Numéro de série</TableHead>
            <TableHead>Statut</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {equipment?.map((item: EquipmentType) => (
            <TableRow key={item.id}>
              <TableCell className="font-medium">{item.name}</TableCell>
              <TableCell>{item.make || "—"}</TableCell>
              <TableCell>{item.model || "—"}</TableCell>
              <TableCell>{item.serialNumber || "—"}</TableCell>
              <TableCell>
                <Badge variant={item.isActive ? "default" : "secondary"}>
                  {item.isActive ? "Actif" : "Inactif"}
                </Badge>
              </TableCell>
              <TableCell>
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
                  <EquipmentTypeForm
                    initialData={editingItem}
                    onSubmit={handleUpdate}
                    onCancel={() => setEditingItem(null)}
                    isPending={updateMutation.isPending}
                  />
                </Sheet>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

interface EquipmentTypeFormProps {
  initialData?: EquipmentType | null;
  onSubmit: (data: { name: string; make?: string; model?: string; serialNumber?: string; isActive?: boolean }) => void;
  onCancel: () => void;
  isPending: boolean;
}

function EquipmentTypeForm({ initialData, onSubmit, onCancel, isPending }: EquipmentTypeFormProps) {
  const [formData, setFormData] = useState({
    name: initialData?.name || "",
    make: initialData?.make || "",
    model: initialData?.model || "",
    serialNumber: initialData?.serialNumber || "",
    isActive: initialData?.isActive ?? true,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <SheetContent>
      <SheetHeader>
        <SheetTitle>
          {initialData ? "Modifier un type d'équipement" : "Ajouter un type d'équipement"}
        </SheetTitle>
        <SheetDescription>
          {initialData ? "Modifiez les informations du type d'équipement." : "Ajoutez un nouveau type d'équipement au catalogue."}
        </SheetDescription>
      </SheetHeader>
      <form onSubmit={handleSubmit} className="space-y-4 mt-6">
        <div className="space-y-2">
          <Label htmlFor="name">Nom *</Label>
          <Input
            id="name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="Nom du type d'équipement"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="make">Marque</Label>
          <Input
            id="make"
            value={formData.make}
            onChange={(e) => setFormData({ ...formData, make: e.target.value })}
            placeholder="Marque (optionnel)"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="model">Modèle</Label>
          <Input
            id="model"
            value={formData.model}
            onChange={(e) => setFormData({ ...formData, model: e.target.value })}
            placeholder="Modèle (optionnel)"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="serialNumber">Numéro de série</Label>
          <Input
            id="serialNumber"
            value={formData.serialNumber}
            onChange={(e) => setFormData({ ...formData, serialNumber: e.target.value })}
            placeholder="Numéro de série (optionnel)"
          />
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
