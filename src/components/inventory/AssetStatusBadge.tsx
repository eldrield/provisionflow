"use client";

import type { AssetStatus } from "~/server/db";

interface AssetStatusBadgeProps {
  status: AssetStatus;
}

const statusConfig = {
  AVAILABLE: {
    className: "bg-emerald-900 text-emerald-300",
    label: "Disponible",
  },
  ASSIGNED: {
    className: "bg-blue-900 text-blue-300",
    label: "Assigné",
  },
  IN_REPAIR: {
    className: "bg-amber-900 text-amber-300",
    label: "En réparation",
  },
  RETIRED: {
    className: "bg-slate-700 text-slate-500",
    label: "Retraité",
  },
  UNRESOLVED: {
    className: "bg-red-900 text-red-300",
    label: "Non résolu",
  },
} as const;

export function AssetStatusBadge({ status }: AssetStatusBadgeProps) {
  const config = statusConfig[status];

  return (
    <span className={`px-2 py-0.5 rounded text-xs ${config.className}`}>
      {config.label}
    </span>
  );
}
