"use client";

import { StatusBadge } from "~/components/requests/StatusBadge";
import type { RouterOutputs } from "~/trpc/react";

interface HRRequestCardProps {
  request: RouterOutputs["request"]["list"][number];
  completedTaskCount: number;
  totalTaskCount: number;
}

export function HRRequestCard({ request, completedTaskCount, totalTaskCount }: HRRequestCardProps) {
  return (
    <div data-testid={`request-card-${request.id}`} className="p-4 rounded-lg border border-slate-700 bg-slate-900 space-y-2">
      {/* Row 1: Employee name + StatusBadge */}
      <div className="flex items-center justify-between">
        <span className="font-medium text-slate-100">{request.employeeName}</span>
        <StatusBadge status={request.status} />
      </div>

      {/* Row 2: Request type + creation date */}
      <div className="flex items-center gap-3 text-xs text-slate-400">
        <span>
          {request.type === "ONBOARDING" ? "Onboarding" : "Départ"}
        </span>
        <span>•</span>
        <span>
          Créée le{" "}
          {new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium" }).format(
            new Date(request.createdAt),
          )}
        </span>
      </div>

      {/* Row 3: Completion progress + completion date if COMPLETE */}
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>
          {completedTaskCount} / {totalTaskCount} tâche
          {totalTaskCount > 1 ? "s" : ""}
        </span>
        {request.status === "COMPLETE" && (
          <span className="text-slate-500">
            Clôturée le{" "}
            {new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium" }).format(
              new Date(request.updatedAt),
            )}
          </span>
        )}
      </div>
    </div>
  );
}
