"use client";

import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { api } from "~/trpc/react";
import { Input } from "~/components/ui/input";
import { Button } from "~/components/ui/button";
import { Label } from "~/components/ui/label";
import { Loader2 } from "lucide-react";

const settingsSchema = z.object({
  sessionTimeoutMinutes: z.coerce
    .number()
    .int()
    .min(5, "La valeur minimale est 5 minutes."),
  reminderFrequencyDays: z.coerce.number().int().min(1, "La valeur minimale est 1 jour."),
  emailFrom: z
    .string()
    .email("Adresse email invalide.")
    .or(z.literal(""))
    .optional(),
});

type SettingsFormValues = z.infer<typeof settingsSchema>;

export default function SettingsPage() {
  const utils = api.useUtils();

  const { data: settings, isLoading } = api.settings.get.useQuery();
  const updateMutation = api.settings.update.useMutation({
    onSuccess: () => {
      toast.success("Paramètres sauvegardés.");
      void utils.settings.get.invalidate();
    },
    onError: (error) => {
      toast.error(error.message ?? "Les paramètres n'ont pas pu être sauvegardés.");
    },
  });

  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      sessionTimeoutMinutes: 30,
      reminderFrequencyDays: 1,
      emailFrom: "",
    },
    values: settings
      ? {
          sessionTimeoutMinutes: settings.sessionTimeoutMinutes,
          reminderFrequencyDays: settings.reminderFrequencyDays,
          emailFrom: settings.emailFrom ?? "",
        }
      : undefined,
  });

  const onSubmit = (values: SettingsFormValues) => {
    updateMutation.mutate(values);
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="max-w-2xl mx-auto">
          <div className="mb-6">
            <div className="h-7 w-32 bg-slate-800 rounded animate-pulse"></div>
            <div className="h-4 w-64 bg-slate-800 rounded animate-pulse mt-2"></div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-6">
            <div className="mb-6">
              <div className="h-6 w-48 bg-slate-800 rounded animate-pulse"></div>
              <div className="h-4 w-96 bg-slate-800 rounded animate-pulse mt-2"></div>
            </div>
            <div className="space-y-6">
              <div className="space-y-2">
                <div className="h-4 w-40 bg-slate-800 rounded animate-pulse"></div>
                <div className="h-10 w-full bg-slate-800 rounded animate-pulse"></div>
              </div>
              <div className="space-y-2">
                <div className="h-4 w-40 bg-slate-800 rounded animate-pulse"></div>
                <div className="h-10 w-full bg-slate-800 rounded animate-pulse"></div>
              </div>
              <div className="space-y-2">
                <div className="h-4 w-40 bg-slate-800 rounded animate-pulse"></div>
                <div className="h-10 w-full bg-slate-800 rounded animate-pulse"></div>
              </div>
              <div className="h-10 w-24 bg-slate-800 rounded animate-pulse"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="max-w-2xl mx-auto">
        <div className="mb-6">
          <h1 className="text-xl font-semibold text-slate-100">
            Paramètres système
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Configurez le comportement de l'application.
          </p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-lg p-6">
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="sessionTimeoutMinutes">
                Délai de session (minutes)
              </Label>
              <Input
                id="sessionTimeoutMinutes"
                type="number"
                placeholder="30"
                {...form.register("sessionTimeoutMinutes")}
              />
              {form.formState.errors.sessionTimeoutMinutes && (
                <p className="text-red-400 text-xs mt-1">
                  {form.formState.errors.sessionTimeoutMinutes.message}
                </p>
              )}
              <p className="text-xs text-slate-400 mt-1">
                Appliqué au prochain redémarrage du serveur.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="reminderFrequencyDays">
                Fréquence des rappels (jours)
              </Label>
              <Input
                id="reminderFrequencyDays"
                type="number"
                placeholder="1"
                {...form.register("reminderFrequencyDays")}
              />
              {form.formState.errors.reminderFrequencyDays && (
                <p className="text-red-400 text-xs mt-1">
                  {form.formState.errors.reminderFrequencyDays.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="emailFrom">
                Adresse email d'expédition (optionnel)
              </Label>
              <Input
                id="emailFrom"
                type="email"
                placeholder="noreply@exemple.com"
                {...form.register("emailFrom")}
              />
              {form.formState.errors.emailFrom && (
                <p className="text-red-400 text-xs mt-1">
                  {form.formState.errors.emailFrom.message}
                </p>
              )}
            </div>

            <Button
              type="submit"
              disabled={updateMutation.isPending}
              className="min-w-[120px]"
            >
              {updateMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                  Enregistrement...
                </>
              ) : (
                "Enregistrer"
              )}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
