"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { X, Plus, Trash2 } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "~/components/ui/sheet";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Textarea } from "~/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select";
import { api } from "~/trpc/react";
import { EmployeeAssetType } from "~/server/db";
import type { RouterOutputs } from "~/trpc/react";
import { toast } from "sonner";

const employeeSchema = z.object({
  firstName: z.string().min(1, "Prénom requis"),
  lastName: z.string().min(1, "Nom requis"),
  title: z.string().optional(),
  email: z.union([z.string().email("Email invalide"), z.literal("")]).optional().transform(v => v === "" ? undefined : v),
  site: z.string().optional(),
  departmentId: z.string().cuid().optional().nullable(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  notes: z.string().optional(),
});

type EmployeeFormValues = z.infer<typeof employeeSchema>;

interface PendingAsset {
  assetId: string;
  assetType: EmployeeAssetType;
  asset: {
    id: string;
    tag: string;
    make: string;
    model: string;
    status: string;
  };
}

interface EmployeeFormProps {
  isOpen: boolean;
  employee?: RouterOutputs["employee"]["getAll"][number] | null;
  onSuccess: () => void;
  onCancel: () => void;
}

export function EmployeeForm({
  isOpen,
  employee,
  onSuccess,
  onCancel,
}: EmployeeFormProps) {
  const isCreateMode = !employee;

  const [assetSearchQuery, setAssetSearchQuery] = useState("");
  const [selectedAssetType, setSelectedAssetType] = useState<EmployeeAssetType>("LAPTOP");
  const [pendingAssets, setPendingAssets] = useState<PendingAsset[]>([]);

  // Get departments for dropdown
  const { data: departments } = api.department.listActiveNames.useQuery();

  // Asset search for adding assets (create mode only)
  const { data: searchResults } = api.inventory.search.useQuery(
    { query: assetSearchQuery },
    { enabled: isCreateMode && assetSearchQuery.length > 0 }
  );

  const createMutation = api.employee.create.useMutation({
    onSuccess: () => {
      toast.success("Employé créé.");
      onSuccess();
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const updateMutation = api.employee.update.useMutation({
    onSuccess: () => {
      toast.success("Employé mis à jour.");
      onSuccess();
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const form = useForm<EmployeeFormValues>({
    resolver: zodResolver(employeeSchema),
    values: employee ? {
      firstName: employee.firstName,
      lastName: employee.lastName,
      title: employee.title || "",
      email: employee.email || "",
      site: employee.site || "",
      departmentId: employee.department?.id || null,
      startDate: employee.startDate ? new Date(employee.startDate).toISOString().split('T')[0] : null,
      notes: employee.notes || "",
    } : {
      firstName: "",
      lastName: "",
      title: "",
      email: "",
      site: "",
      departmentId: null,
      startDate: null,
      notes: "",
    },
  });

  const onSubmit = (values: EmployeeFormValues) => {
    if (isCreateMode) {
      createMutation.mutate({
        ...values,
        assets: pendingAssets.map(pa => ({
          assetId: pa.assetId,
          assetType: pa.assetType,
        })),
      });
    } else {
      updateMutation.mutate({
        id: employee!.id,
        ...values,
      });
    }
  };

  const handleAddAsset = (asset: PendingAsset["asset"]) => {
    // Check if asset already added
    if (pendingAssets.some(pa => pa.assetId === asset.id)) {
      toast.error("Cet actif est déjà dans la liste.");
      return;
    }

    setPendingAssets(prev => [...prev, {
      assetId: asset.id,
      assetType: selectedAssetType,
      asset,
    }]);
    setAssetSearchQuery("");
  };

  const handleRemoveAsset = (assetId: string) => {
    setPendingAssets(prev => prev.filter(pa => pa.assetId !== assetId));
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <Sheet open={isOpen} onOpenChange={onCancel}>
      <SheetContent className="w-full sm:max-w-lg">
        <SheetHeader>
          <SheetTitle className="flex items-center justify-between">
            <span>{isCreateMode ? "Nouvel employé" : "Modifier employé"}</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={onCancel}
              className="text-slate-400 hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </Button>
          </SheetTitle>
        </SheetHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 mt-6">
          {/* Basic Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-slate-100">Informations de base</h3>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">
                  Prénom *
                </label>
                <Input
                  {...form.register("firstName")}
                  placeholder="Prénom"
                  disabled={isPending}
                />
                {form.formState.errors.firstName && (
                  <p className="text-red-400 text-xs mt-1">
                    {form.formState.errors.firstName.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">
                  Nom *
                </label>
                <Input
                  {...form.register("lastName")}
                  placeholder="Nom"
                  disabled={isPending}
                />
                {form.formState.errors.lastName && (
                  <p className="text-red-400 text-xs mt-1">
                    {form.formState.errors.lastName.message}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Titre
              </label>
              <Input
                {...form.register("title")}
                placeholder="Titre du poste"
                disabled={isPending}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Email
              </label>
              <Input
                {...form.register("email")}
                type="email"
                placeholder="email@exemple.com"
                disabled={isPending}
              />
              {form.formState.errors.email && (
                <p className="text-red-400 text-xs mt-1">
                  {form.formState.errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Site
              </label>
              <Input
                {...form.register("site")}
                placeholder="Bureau, Distant, etc."
                disabled={isPending}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Département
              </label>
              <Select
                value={form.watch("departmentId") || ""}
                onValueChange={(value) => form.setValue("departmentId", value || null)}
                disabled={isPending}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionner un département" />
                </SelectTrigger>
                <SelectContent>
                  {departments?.map((dept: { id: string; name: string }) => (
                    <SelectItem key={dept.id} value={dept.id}>
                      {dept.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Date d'entrée
              </label>
              <Input
                {...form.register("startDate")}
                type="date"
                disabled={isPending}
              />
              {form.formState.errors.startDate && (
                <p className="text-red-400 text-xs mt-1">
                  {form.formState.errors.startDate.message}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Notes
              </label>
              <Textarea
                {...form.register("notes")}
                placeholder="Notes supplémentaires..."
                rows={3}
                disabled={isPending}
              />
            </div>
          </div>

          {/* Asset Assignment (Create mode only) */}
          {isCreateMode && (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-slate-100">Assignation d'équipements</h3>
              
              <div className="space-y-2">
                <div className="flex gap-2">
                  <Input
                    placeholder="Rechercher un actif..."
                    value={assetSearchQuery}
                    onChange={(e) => setAssetSearchQuery(e.target.value)}
                    className="flex-1"
                    disabled={isPending}
                  />
                  <Select
                    value={selectedAssetType}
                    onValueChange={(value) => setSelectedAssetType(value as EmployeeAssetType)}
                    disabled={isPending}
                  >
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="LAPTOP">Laptop</SelectItem>
                      <SelectItem value="PHONE">Téléphone</SelectItem>
                      <SelectItem value="TABLET">Tablette</SelectItem>
                      <SelectItem value="OTHER">Autre</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Search results */}
                {searchResults && searchResults.length > 0 && (
                  <div className="border border-slate-600 rounded bg-slate-800 max-h-32 overflow-y-auto">
                    {searchResults.map((asset: { id: string; tag: string; make: string; model: string; status: string }) => (
                      <div
                        key={asset.id}
                        className="flex items-center justify-between p-2 hover:bg-slate-700"
                      >
                        <span className="text-sm text-slate-200">
                          {asset.tag} - {asset.make} {asset.model}
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => handleAddAsset(asset)}
                          disabled={isPending}
                        >
                          <Plus className="w-3 h-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Pending assets list */}
                {pendingAssets.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-slate-300">Équipements à assigner:</h4>
                    {pendingAssets.map((pa) => (
                      <div key={pa.assetId} className="flex items-center justify-between p-2 bg-slate-800 rounded">
                        <span className="text-sm text-slate-200">
                          {pa.asset.tag} - {pa.asset.make} {pa.asset.model} ({pa.assetType})
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemoveAsset(pa.assetId)}
                          disabled={isPending}
                          className="text-red-400 hover:text-red-300"
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Form Actions */}
          <div className="flex gap-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={isPending}
              className="flex-1"
            >
              Annuler
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className="flex-1"
            >
              {isPending && (
                <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
              )}
              {isCreateMode ? "Créer" : "Mettre à jour"}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
