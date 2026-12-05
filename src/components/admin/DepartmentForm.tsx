"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { Loader2 } from "lucide-react";
import { api } from "~/trpc/react";

const departmentSchema = z.object({
  name: z.string().min(1, "Le nom est requis.").max(100),
  managerId: z.string().cuid().optional(),
  address: z.string().max(200).optional(),
  phone: z.string().max(50).optional(),
  email: z.union([z.string().email("Format d'email invalide."), z.literal("")]).optional().transform((v) => v === "" ? undefined : v),
});

type DepartmentFormValues = z.infer<typeof departmentSchema>;

interface DepartmentFormProps {
  initialData?: { id: string; name: string; managerId: string | null; address: string | null; phone: string | null; email: string | null } | null;
  availableManagers: Array<{ id: string; username: string }>;
  onSuccess: () => void;
}

export function DepartmentForm({
  initialData,
  availableManagers,
  onSuccess,
}: DepartmentFormProps) {
  const utils = api.useUtils();

  const form = useForm<DepartmentFormValues>({
    resolver: zodResolver(departmentSchema),
    values: initialData
      ? { 
          name: initialData.name, 
          managerId: initialData.managerId ?? undefined,
          address: initialData.address ?? undefined,
          phone: initialData.phone ?? undefined,
          email: initialData.email ?? undefined,
        }
      : { name: "", managerId: undefined, address: undefined, phone: undefined, email: undefined },
  });

  const createMutation = api.department.create.useMutation({
    onSuccess: () => {
      void utils.department.getAll.invalidate();
      void utils.department.getActive.invalidate();
      toast.success("Département créé.");
      onSuccess();
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const updateMutation = api.department.update.useMutation({
    onSuccess: () => {
      void utils.department.getAll.invalidate();
      void utils.department.getActive.invalidate();
      toast.success("Département mis à jour.");
      onSuccess();
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const mutation = initialData ? updateMutation : createMutation;

  const onSubmit = (values: DepartmentFormValues) => {
    const payload = Object.fromEntries(
      Object.entries(values).filter(([, v]) => v !== undefined),
    ) as { name: string; managerId?: string; address?: string; phone?: string; email?: string };

    if (initialData) {
      updateMutation.mutate({ id: initialData.id, ...payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 mt-6">
      <div className="space-y-2">
        <Label htmlFor="name">Nom</Label>
        <Input
          id="name"
          placeholder="Nom du département"
          {...form.register("name")}
        />
        {form.formState.errors.name && (
          <p className="text-red-400 text-xs mt-1">
            {form.formState.errors.name.message}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="managerId">Gestionnaire</Label>
        <Select
          value={form.watch("managerId") ?? ""}
          onValueChange={(val: string | null) => {
            form.setValue("managerId", val ? val : undefined);
          }}
        >
          <SelectTrigger>
            <SelectValue placeholder="Sélectionnez un gestionnaire (optionnel)" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">Aucun gestionnaire</SelectItem>
            {availableManagers.map((manager) => (
              <SelectItem key={manager.id} value={manager.id}>
                {manager.username}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {form.formState.errors.managerId && (
          <p className="text-red-400 text-xs mt-1">
            {form.formState.errors.managerId.message}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="address">Adresse</Label>
        <Input
          id="address"
          placeholder="Adresse (optionnel)"
          {...form.register("address")}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="phone">Téléphone</Label>
        <Input
          id="phone"
          placeholder="Téléphone (optionnel)"
          {...form.register("phone")}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          placeholder="Email (optionnel)"
          {...form.register("email")}
        />
        {form.formState.errors.email && (
          <p className="text-red-400 text-xs mt-1">
            {form.formState.errors.email.message}
          </p>
        )}
      </div>

      <div className="flex justify-end space-x-2 pt-4">
        <Button type="button" variant="outline" onClick={onSuccess}>
          Annuler
        </Button>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending && <Loader2 className="mr-2 h-3 w-3 animate-spin" />}
          {initialData ? "Mettre à jour" : "Créer"}
        </Button>
      </div>
    </form>
  );
}
