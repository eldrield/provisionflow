"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "~/components/ui/sheet";
import { api, type RouterOutputs } from "~/trpc/react";
import { toast } from "sonner";

type EquipmentType = RouterOutputs["equipmentType"]["getAll"][number];

const assetFormSchema = z.object({
  tag: z.string().min(1, "Le tag est requis"),
  type: z.string().min(1, "Le type est requis"),
  make: z.string().min(1, "La marque est requise"),
  model: z.string().min(1, "Le modèle est requis"),
  serialNumber: z.string().optional(),
  site: z.string().min(1, "Le site est requis"),
  notes: z.string().optional(),
});

type AssetFormData = z.infer<typeof assetFormSchema>;

interface AssetFormProps {
  asset?: RouterOutputs["inventory"]["getAll"][0];
  initialTag?: string;
  onSuccess: () => void;
  onCancel: () => void;
  isOpen: boolean;
}

export function AssetForm({ asset, initialTag, onSuccess, onCancel, isOpen }: AssetFormProps) {
  const isEditMode = !!asset;

  const { data: equipmentTypes } = api.equipmentType.getAll.useQuery();

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
    watch,
  } = useForm<AssetFormData>({
    resolver: zodResolver(assetFormSchema),
    defaultValues: asset ? {
      tag: asset.tag,
      type: asset.type,
      make: asset.make,
      model: asset.model,
      serialNumber: asset.serialNumber ?? "",
      site: asset.site,
      notes: asset.notes ?? "",
    } : {
      tag: initialTag ?? "",
      type: "",
      make: "",
      model: "",
      serialNumber: "",
      site: "",
      notes: "",
    },
  });

  const queryClient = api.useContext();

  const createMutation = api.inventory.create.useMutation({
    onSuccess: async () => {
      await queryClient.inventory.getAll.invalidate();
      toast.success("Actif créé.");
      reset();
      onSuccess();
    },
    onError: (error) => {
      toast.error("Une erreur est survenue.");
      console.error("Create asset error:", error);
    },
  });

  const updateMutation = api.inventory.update.useMutation({
    onSuccess: async () => {
      await queryClient.inventory.getAll.invalidate();
      toast.success("Actif mis à jour.");
      onSuccess();
    },
    onError: (error) => {
      toast.error("Une erreur est survenue.");
      console.error("Update asset error:", error);
    },
  });

  const onSubmit = async (data: AssetFormData) => {
    if (isEditMode && asset) {
      await updateMutation.mutateAsync({
        id: asset.id,
        ...data,
        serialNumber: data.serialNumber || null,
        notes: data.notes || null,
      });
    } else {
      await createMutation.mutateAsync(data);
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onCancel()}>
      <SheetContent className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>
            {isEditMode ? "Modifier l'actif" : "Nouvel actif"}
          </SheetTitle>
        </SheetHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 mt-6">
          <div>
            <label htmlFor="tag" className="block text-sm font-medium text-slate-300 mb-1">
              Tag *
            </label>
            <Input
              id="tag"
              {...register("tag")}
              placeholder="ex: LAP-001"
              disabled={isPending}
            />
            {errors.tag && (
              <p className="text-red-400 text-xs mt-1">{errors.tag.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="type" className="block text-sm font-medium text-slate-300 mb-1">
              Type *
            </label>
            {equipmentTypes && equipmentTypes.length > 0 ? (
              <Select
                value={watch("type")}
                onValueChange={(value) => value && setValue("type", value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionnez un type" />
                </SelectTrigger>
                <SelectContent>
                  {equipmentTypes.filter((et: EquipmentType) => et.isActive).map((et: EquipmentType) => (
                    <SelectItem key={et.id} value={et.name}>
                      {et.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input
                id="type"
                {...register("type")}
                placeholder="ex: Ordinateur portable"
                disabled={isPending}
              />
            )}
            {errors.type && (
              <p className="text-red-400 text-xs mt-1">{errors.type.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="make" className="block text-sm font-medium text-slate-300 mb-1">
              Marque *
            </label>
            <Input
              id="make"
              {...register("make")}
              placeholder="ex: Dell"
              disabled={isPending}
            />
            {errors.make && (
              <p className="text-red-400 text-xs mt-1">{errors.make.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="model" className="block text-sm font-medium text-slate-300 mb-1">
              Modèle *
            </label>
            <Input
              id="model"
              {...register("model")}
              placeholder="ex: Latitude 7420"
              disabled={isPending}
            />
            {errors.model && (
              <p className="text-red-400 text-xs mt-1">{errors.model.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="serialNumber" className="block text-sm font-medium text-slate-300 mb-1">
              Numéro de série
            </label>
            <Input
              id="serialNumber"
              {...register("serialNumber")}
              placeholder="ex: 123ABC456"
              disabled={isPending}
            />
            {errors.serialNumber && (
              <p className="text-red-400 text-xs mt-1">{errors.serialNumber.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="site" className="block text-sm font-medium text-slate-300 mb-1">
              Site *
            </label>
            <Input
              id="site"
              {...register("site")}
              placeholder="ex: Montréal"
              disabled={isPending}
            />
            {errors.site && (
              <p className="text-red-400 text-xs mt-1">{errors.site.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="notes" className="block text-sm font-medium text-slate-300 mb-1">
              Notes
            </label>
            <textarea
              id="notes"
              {...register("notes")}
              rows={3}
              className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-md text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50"
              placeholder="Notes optionnelles..."
              disabled={isPending}
            />
            {errors.notes && (
              <p className="text-red-400 text-xs mt-1">{errors.notes.message}</p>
            )}
          </div>

          <div className="flex gap-3 pt-4">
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
              className="flex-1 bg-blue-500 hover:bg-blue-600"
            >
              {isPending ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin mr-2" />
                  {isEditMode ? "Mise à jour..." : "Création..."}
                </>
              ) : (
                isEditMode ? "Mettre à jour" : "Créer"
              )}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
