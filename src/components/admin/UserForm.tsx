"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { api } from "~/trpc/react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "~/components/ui/sheet";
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
import { toast } from "sonner";

const schema = z.object({
  username: z.string().min(2, "Minimum 2 caractères").max(50, "Maximum 50 caractères"),
  email: z.string().email("Email invalide").optional().or(z.literal("")),
  role: z.enum(["ADMIN", "SUPERVISOR", "TECHNICIAN", "HR", "MANAGER"]),
  password: z.string().min(8, "Minimum 8 caractères"),
  department: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

interface UserFormProps {
  onClose: () => void;
  onSuccess: () => void;
}

export function UserForm({ onClose, onSuccess }: UserFormProps) {
  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      role: "TECHNICIAN",
    },
  });

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = form;

  const selectedRole = watch("role");

  const createMutation = api.user.create.useMutation({
    onSuccess: () => {
      toast.success("Utilisateur créé.");
      onSuccess();
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  async function onSubmit(data: FormData) {
    createMutation.mutate({
      ...data,
      email: data.email || undefined,
      department: data.department || undefined,
    });
  }

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Nouvel utilisateur</SheetTitle>
        </SheetHeader>
        
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 mt-6">
          <div className="space-y-1">
            <Label htmlFor="username">Nom d'utilisateur</Label>
            <Input
              id="username"
              {...register("username")}
              placeholder="jdupont"
            />
            {errors.username && (
              <p className="text-red-400 text-xs mt-1">{errors.username.message}</p>
            )}
          </div>

          <div className="space-y-1">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              {...register("email")}
              placeholder="jean.dupont@exemple.com"
            />
            {errors.email && (
              <p className="text-red-400 text-xs mt-1">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1">
            <Label htmlFor="role">Rôle</Label>
            <Select
              onValueChange={(value) => setValue("role", value as "ADMIN" | "SUPERVISOR" | "TECHNICIAN" | "HR" | "MANAGER")}
              value={selectedRole}
            >
              <SelectTrigger>
                <SelectValue placeholder="Sélectionner un rôle" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ADMIN">Admin</SelectItem>
                <SelectItem value="SUPERVISOR">Superviseur</SelectItem>
                <SelectItem value="TECHNICIAN">Technicien</SelectItem>
                <SelectItem value="HR">RH</SelectItem>
                <SelectItem value="MANAGER">Manager</SelectItem>
              </SelectContent>
            </Select>
            {errors.role && (
              <p className="text-red-400 text-xs mt-1">{errors.role.message}</p>
            )}
          </div>

          <div className="space-y-1">
            <Label htmlFor="password">Mot de passe</Label>
            <Input
              id="password"
              type="password"
              {...register("password")}
              placeholder="Minimum 8 caractères"
            />
            {errors.password && (
              <p className="text-red-400 text-xs mt-1">{errors.password.message}</p>
            )}
          </div>

          {selectedRole === "MANAGER" && (
            <div className="space-y-1">
              <Label htmlFor="department">Département</Label>
              <Input
                id="department"
                {...register("department")}
                placeholder="Direction générale"
              />
              {errors.department && (
                <p className="text-red-400 text-xs mt-1">{errors.department.message}</p>
              )}
            </div>
          )}

          <div className="flex gap-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="flex-1"
            >
              Annuler
            </Button>
            <Button type="submit" disabled={createMutation.isPending} className="flex-1">
            {createMutation.isPending ? (
                <>
                  <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                  Création...
                </>
              ) : (
                "Créer"
              )}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
