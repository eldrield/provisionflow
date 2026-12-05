"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { createRequestInput } from "~/server/api/schemas/request";
import { toast } from "sonner";
import { CalendarIcon } from "lucide-react";
import { RequestType, Priority } from "~/server/db";
import { api, type RouterOutputs } from "~/trpc/react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select";
import { Calendar } from "~/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "~/components/ui/popover";
import { cn } from "~/lib/utils";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

type Department = RouterOutputs["department"]["getActive"][number];

// Re-use shared schema, but allow a Date object for dueDate on the client side
const formSchema = createRequestInput.extend({
  dueDate: z.date().optional().nullable(),
  priority: z.nativeEnum(Priority), // make priority required for RHF types
});

type FormData = z.infer<typeof formSchema>;

interface NewRequestFormProps {
  onSuccess?: () => void;
  onCancel?: () => void;
}

export function NewRequestForm({ onSuccess, onCancel }: NewRequestFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: departments } = api.department.getActive.useQuery();

  const createRequest = api.request.create.useMutation({
    onSuccess: () => {
      toast.success("Demande créée.");
      form.reset();
      onSuccess?.();
    },
    onError: () => {
      toast.error("La demande n'a pas pu être créée.", { duration: 4000 });
    },
    onSettled: () => {
      setIsSubmitting(false);
    },
  });

  const form = useForm<FormData, Record<string, unknown>, FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      priority: Priority.STANDARD,
      dueDate: null,
      assignedTechnicianId: null,
    },
  });

  const onSubmit = (data: FormData) => {
    setIsSubmitting(true);
    
    // Convert date to ISO string if present
    const submitData = {
      ...data,
      dueDate: data.dueDate ? data.dueDate.toISOString() : null,
    };
    
    createRequest.mutate(submitData);
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid grid-cols-1 gap-4">
        <div className="space-y-2">
          <Label htmlFor="employeeName">Nom de l'employé</Label>
          <Input
            id="employeeName"
            {...form.register("employeeName")}
            placeholder="Nom complet"
          />
          {form.formState.errors.employeeName && (
            <p className="text-red-400 text-xs mt-1">
              {form.formState.errors.employeeName.message}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="employeeDepartment">Département</Label>
            <Select
              value={form.watch("employeeDepartment")}
              onValueChange={(value) => value && form.setValue("employeeDepartment", value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Sélectionnez un département" />
              </SelectTrigger>
              <SelectContent>
                {departments?.map((dept: Department) => (
                  <SelectItem key={dept.id} value={dept.name}>
                    {dept.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {form.formState.errors.employeeDepartment && (
              <p className="text-red-400 text-xs mt-1">
                {form.formState.errors.employeeDepartment.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="employeeSite">Site</Label>
            <Input
              id="employeeSite"
              {...form.register("employeeSite")}
              placeholder="Site"
            />
            {form.formState.errors.employeeSite && (
              <p className="text-red-400 text-xs mt-1">
                {form.formState.errors.employeeSite.message}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Type de demande</Label>
            <Select
              value={form.watch("type")}
              onValueChange={(value) => form.setValue("type", value as RequestType)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Sélectionner le type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={RequestType.ONBOARDING}>Intégration</SelectItem>
                <SelectItem value={RequestType.DEPARTURE}>Départ</SelectItem>
              </SelectContent>
            </Select>
            {form.formState.errors.type && (
              <p className="text-red-400 text-xs mt-1">
                {form.formState.errors.type.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Priorité</Label>
            <Select
              value={form.watch("priority")}
              onValueChange={(value) => form.setValue("priority", value as Priority)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Sélectionner la priorité" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={Priority.URGENT}>Urgent</SelectItem>
                <SelectItem value={Priority.STANDARD}>Standard</SelectItem>
                <SelectItem value={Priority.LOW}>Faible</SelectItem>
              </SelectContent>
            </Select>
            {form.formState.errors.priority && (
              <p className="text-red-400 text-xs mt-1">
                {form.formState.errors.priority.message}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <Label>Date d'échéance (optionnelle)</Label>
          <Popover>
            <PopoverTrigger>
              <Button
                variant="outline"
                className={cn(
                  "w-full justify-start text-left font-normal",
                  !form.watch("dueDate") && "text-muted-foreground"
                )}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {form.watch("dueDate") ? (
                  format(form.watch("dueDate")!, "PPP", { locale: fr })
                ) : (
                  <span>Sélectionner une date</span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0">
              <Calendar
                mode="single"
                selected={form.watch("dueDate") ?? undefined}
                onSelect={(date) => form.setValue("dueDate", date)}
                initialFocus
              />
            </PopoverContent>
          </Popover>
          {form.formState.errors.dueDate && (
            <p className="text-red-400 text-xs mt-1">
              {form.formState.errors.dueDate.message}
            </p>
          )}
        </div>

        {/* Note: Technician assignment will be added in a future story */}
      </div>

      <div className="flex justify-end gap-2 pt-4">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={isSubmitting}
          >
            Annuler
          </Button>
        )}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && (
            <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
          )}
          Créer la demande
        </Button>
      </div>
    </form>
  );
}
