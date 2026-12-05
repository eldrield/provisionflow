"use client";

import { api } from "~/trpc/react";
import { ProgressHeader } from "~/components/requests/ProgressHeader";
import { StatusBadge } from "~/components/requests/StatusBadge";

interface ManagerRequestDetailProps {
  requestId: string;
}

export function ManagerRequestDetail({ requestId }: ManagerRequestDetailProps) {
  const { data: request, isLoading } = api.request.getByIdReadOnly.useQuery(
    { id: requestId },
  );

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <div className="bg-slate-800 animate-pulse h-6 w-48 rounded" />
        <div className="bg-slate-800 animate-pulse h-4 w-32 rounded" />
        <div className="bg-slate-800 animate-pulse h-2 w-full rounded" />
      </div>
    );
  }

  if (!request) return null;

  const completedCount = (request.tasks ?? []).filter(
    (t: { status: string }) => t.status === "COMPLETE",
  ).length;
  const totalCount = request._count.tasks;

  const latestToken = request.questionnaireTokens[0];
  const questionnaireStatus = latestToken
    ? latestToken.usedAt
      ? "Rempli"
      : "En attente"
    : "Non envoyé";

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">
            {request.employeeName}
          </h2>
          <p className="text-sm text-slate-400">
            {request.type === "ONBOARDING" ? "Onboarding" : "Départ"} ·{" "}
            {request.employeeDepartment}
          </p>
        </div>
        <StatusBadge status={request.status} />
      </div>

      {/* Progress */}
      <ProgressHeader completed={completedCount} total={totalCount} />

      {/* Key dates */}
      <div className="space-y-2 text-sm">
        <div className="flex justify-between text-slate-400">
          <span>Date de création</span>
          <span>
            {new Intl.DateTimeFormat("fr-CA", {
              dateStyle: "medium",
            }).format(new Date(request.createdAt))}
          </span>
        </div>
        {request.expectedDeliveryDate && (
          <div className="flex justify-between text-slate-400">
            <span>Livraison prévue</span>
            <span>
              {new Intl.DateTimeFormat("fr-CA", {
                dateStyle: "medium",
              }).format(new Date(request.expectedDeliveryDate))}
            </span>
          </div>
        )}
        {request.dueDate && (
          <div className="flex justify-between text-slate-400">
            <span>Échéance</span>
            <span>
              {new Intl.DateTimeFormat("fr-CA", {
                dateStyle: "medium",
              }).format(new Date(request.dueDate))}
            </span>
          </div>
        )}
      </div>

      {/* Questionnaire status */}
      <div className="flex justify-between text-sm">
        <span className="text-slate-400">Questionnaire manager</span>
        <span
          className={
            questionnaireStatus === "Rempli"
              ? "text-emerald-400"
              : questionnaireStatus === "En attente"
                ? "text-amber-400"
                : "text-slate-500"
          }
        >
          {questionnaireStatus}
        </span>
      </div>

      {/* Assigned technician */}
      <div className="flex justify-between text-sm">
        <span className="text-slate-400">Technicien assigné</span>
        <span className="text-slate-300">
          {request.assignedTechnician?.username ?? (
            <span className="italic text-slate-500">Non assigné</span>
          )}
        </span>
      </div>
    </div>
  );
}
