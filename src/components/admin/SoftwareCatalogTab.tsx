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

type SoftwareCatalog = RouterOutputs["softwareCatalog"]["getAll"][number];

export function SoftwareCatalogTab() {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingItem, setEditingItem] = useState<SoftwareCatalog | null>(null);
  
  const { data: software, isLoading } = api.softwareCatalog.getAll.useQuery();
  const utils = api.useUtils();

  const createMutation = api.softwareCatalog.create.useMutation({
    onSuccess: () => {
      toast.success("Logiciel créé.");
      utils.softwareCatalog.getAll.invalidate();
      setShowCreateForm(false);
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const updateMutation = api.softwareCatalog.update.useMutation({
    onSuccess: () => {
      toast.success("Logiciel mis à jour.");
      utils.softwareCatalog.getAll.invalidate();
      setEditingItem(null);
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const handleCreate = (data: { name: string; category: string; licenseType?: string }) => {
    createMutation.mutate(data);
  };

  const handleUpdate = (data: { name: string; category: string; licenseType?: string; isActive?: boolean }) => {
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
          <h3 className="text-lg font-medium">Logiciels disponibles</h3>
          <p className="text-sm text-muted-foreground">
            {software?.length || 0} logiciel(s) trouvé(s)
          </p>
        </div>
        <Sheet open={showCreateForm} onOpenChange={setShowCreateForm}>
          <SheetTrigger>
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              Nouveau logiciel
            </Button>
          </SheetTrigger>
          <SoftwareCatalogForm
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
            <TableHead>Catégorie</TableHead>
            <TableHead>Type de licence</TableHead>
            <TableHead>Statut</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {software?.map((item: SoftwareCatalog) => (
            <TableRow key={item.id}>
              <TableCell className="font-medium">{item.name}</TableCell>
              <TableCell>{item.category}</TableCell>
              <TableCell>{item.licenseType || "—"}</TableCell>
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
                  <SoftwareCatalogForm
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

interface SoftwareCatalogFormProps {
  initialData?: SoftwareCatalog | null;
  onSubmit: (data: { name: string; category: string; licenseType?: string; isActive?: boolean }) => void;
  onCancel: () => void;
  isPending: boolean;
}

function SoftwareCatalogForm({ initialData, onSubmit, onCancel, isPending }: SoftwareCatalogFormProps) {
  const [formData, setFormData] = useState({
    name: initialData?.name || "",
    category: initialData?.category || "",
    licenseType: initialData?.licenseType || "",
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
          {initialData ? "Modifier un logiciel" : "Ajouter un logiciel"}
        </SheetTitle>
        <SheetDescription>
          {initialData ? "Modifiez les informations du logiciel." : "Ajoutez un nouveau logiciel au catalogue."}
        </SheetDescription>
      </SheetHeader>
      <form onSubmit={handleSubmit} className="space-y-4 mt-6">
        <div className="space-y-2">
          <Label htmlFor="name">Nom *</Label>
          <Input
            id="name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="Nom du logiciel"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="category">Catégorie *</Label>
          <Input
            id="category"
            value={formData.category}
            onChange={(e) => setFormData({ ...formData, category: e.target.value })}
            placeholder="Catégorie"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="licenseType">Type de licence</Label>
          <Input
            id="licenseType"
            value={formData.licenseType}
            onChange={(e) => setFormData({ ...formData, licenseType: e.target.value })}
            placeholder="Type de licence (optionnel)"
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
