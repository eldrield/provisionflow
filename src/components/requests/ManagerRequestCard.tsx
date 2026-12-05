"use client";

import { StatusBadge } from "~/components/requests/StatusBadge";
import type { RouterOutputs } from "~/trpc/react";

interface ManagerRequestCardProps {
  request: RouterOutputs["request"]["getByDepartment"][number];
  isActive: boolean;
  onClick: () => void;
}

export function ManagerRequestCard({ request, isActive, onClick }: ManagerRequestCardProps) {
  return (
    <div
      onClick={onClick}
      className={`cursor-pointer p-4 rounded-lg border transition-colors ${
        isActive
          ? "border-blue-500 bg-slate-800"
          : "border-slate-700 bg-slate-900 hover:border-slate-600"
      }`}
    >
      {/* Row 1: Employee name + StatusBadge */}
      <div className="flex items-center justify-between mb-2">
        <span className="font-medium text-slate-100 truncate max-w-[60%]">
          {request.employeeName}
        </span>
        <StatusBadge status={request.status} />
      </div>

      {/* Row 2: Request type + expected delivery date */}
      <div className="flex items-center gap-3 text-xs text-slate-400 mb-1">
        <span>{request.type === "ONBOARDING" ? "Onboarding" : "Départ"}</span>
        {request.expectedDeliveryDate && (
          <>
            <span>•</span>
            <span>
              Livraison prévue :{" "}
              {new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium" }).format(
                new Date(request.expectedDeliveryDate),
              )}
            </span>
          </>
        )}
      </div>

      {/* Row 3: Assigned technician */}
      <div className="text-xs text-slate-500">
        {request.assignedTechnician ? (
          <span>Technicien : {request.assignedTechnician.username}</span>
        ) : (
          <span className="italic">Non assigné</span>
        )}
      </div>
    </div>
  );
}
