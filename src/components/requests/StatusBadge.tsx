"use client";

import type { RequestStatus, Priority } from "~/server/db";

interface StatusBadgeProps {
  status: RequestStatus;
}

interface PriorityBadgeProps {
  priority: Priority;
}

const statusConfig: Record<
  RequestStatus,
  { label: string; className: string }
> = {
  PENDING: { label: "En attente", className: "bg-slate-700 text-slate-300" },
  IN_PROGRESS: { label: "En cours", className: "bg-blue-900 text-blue-300" },
  COMPLETE: { label: "Terminée", className: "bg-emerald-900 text-emerald-300" },
  OVERDUE: { label: "En retard", className: "bg-red-600 text-white" }, // solid red per UX spec
  BLOCKED: { label: "Bloquée", className: "bg-amber-900 text-amber-300" },
};

const priorityConfig: Record<
  Priority,
  { label: string; className: string }
> = {
  URGENT: { label: "Urgent", className: "bg-red-900 text-red-300" },
  STANDARD: { label: "Standard", className: "bg-slate-700 text-slate-300" },
  LOW: { label: "Faible", className: "bg-slate-700 text-slate-500" },
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const config = statusConfig[status];
  return (
    <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${config.className}`}>
      {config.label}
    </span>
  );
}

export function PriorityBadge({ priority }: PriorityBadgeProps) {
  const config = priorityConfig[priority];
  return (
    <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${config.className}`}>
      {config.label}
    </span>
  );
}
