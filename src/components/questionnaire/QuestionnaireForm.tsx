"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { api } from "~/trpc/react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { RequestType } from "~/server/db";

const formSchema = z.object({
  notes: z.string().min(1, "Ce champ est requis"),
  expectedDeliveryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide"),
});

type FormData = z.infer<typeof formSchema>;

interface QuestionnaireFormProps {
  token: string;
  request: {
    id: string;
    employeeName: string;
    employeeDepartment: string;
    employeeSite: string;
    type: string;
    dueDate: string | null;
  };
}

export function QuestionnaireForm({ token, request }: QuestionnaireFormProps) {
  const [isSubmitted, setIsSubmitted] = useState(false);

  const submitQuestionnaire = api.questionnaire.submit.useMutation({
    onSuccess: () => {
      setIsSubmitted(true);
    },
    onError: () => {
      toast.error("Impossible d'envoyer le questionnaire. Veuillez réessayer.", {
        duration: 4000,
      });
    },
  });

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      notes: "",
      expectedDeliveryDate: "",
    },
  });

  const onSubmit = (data: FormData) => {
    submitQuestionnaire.mutate({
      token,
      notes: data.notes,
      expectedDeliveryDate: data.expectedDeliveryDate,
    });
  };

  if (isSubmitted) {
    return (
      <div className="max-w-lg mx-auto px-4 py-8">
        <div className="text-center">
          <h1 className="text-2xl font-semibold text-slate-100 mb-4">
            Merci !
          </h1>
          <p className="text-slate-400">
            Votre questionnaire a été envoyé. L'équipe IT a été notifiée.
          </p>
        </div>
      </div>
    );
  }

  const requestTypeLabel = 
    request.type === RequestType.ONBOARDING ? "Intégration" : "Départ";

  return (
    <div className="max-w-lg mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-slate-100 mb-6">
          Questionnaire de besoins
        </h1>
        
        {/* Request Context */}
        <div className="bg-slate-900 rounded-lg p-4 space-y-3">
          <div className="flex justify-between">
            <span className="text-slate-400 text-sm">Employé</span>
            <span className="text-slate-100 font-medium">{request.employeeName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400 text-sm">Département</span>
            <span className="text-slate-100 font-medium">{request.employeeDepartment}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400 text-sm">Site</span>
            <span className="text-slate-100 font-medium">{request.employeeSite}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400 text-sm">Type</span>
            <span className="text-slate-100 font-medium">{requestTypeLabel}</span>
          </div>
          {request.dueDate && (
            <div className="flex justify-between">
              <span className="text-slate-400 text-sm">Date souhaitée</span>
              <span className="text-slate-100 font-medium">
                {new Date(request.dueDate).toLocaleDateString('fr-FR')}
              </span>
            </div>
          )}
        </div>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
        <div className="space-y-2">
          <Label htmlFor="notes">Notes et besoins spécifiques</Label>
          <textarea
            id="notes"
            {...form.register("notes")}
            placeholder="Décrivez les besoins spécifiques pour cette demande..."
            className="min-h-[44px] w-full px-3 py-2 text-base bg-slate-900 border border-slate-700 rounded-md text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
            rows={4}
          />
          {form.formState.errors.notes && (
            <p className="text-red-400 text-sm mt-1">
              {form.formState.errors.notes.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="expectedDeliveryDate">Date de livraison souhaitée</Label>
          <Input
            id="expectedDeliveryDate"
            type="date"
            {...form.register("expectedDeliveryDate")}
            className="min-h-[44px] text-base"
          />
          {form.formState.errors.expectedDeliveryDate && (
            <p className="text-red-400 text-sm mt-1">
              {form.formState.errors.expectedDeliveryDate.message}
            </p>
          )}
        </div>

        <Button
          type="submit"
          disabled={submitQuestionnaire.isPending}
          className="min-h-[44px] w-full"
        >
          {submitQuestionnaire.isPending ? (
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Envoi en cours...
            </div>
          ) : (
            "Envoyer le questionnaire"
          )}
        </Button>
      </form>
    </div>
  );
}
