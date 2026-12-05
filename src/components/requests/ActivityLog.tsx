"use client";

import type { RouterOutputs } from "~/trpc/react";
import { api } from "~/trpc/react";

type ActivityLogEntry = RouterOutputs["requestActivity"]["getByRequest"][number];

const dateFormatter = new Intl.DateTimeFormat("fr-CA", {
  dateStyle: "medium",
  timeStyle: "short",
});

function roleBadgeClass(role: string): string {
  switch (role) {
    case "ADMIN":
      return "bg-purple-900 text-purple-300";
    case "SUPERVISOR":
      return "bg-blue-900 text-blue-300";
    case "TECHNICIAN":
      return "bg-slate-700 text-slate-300";
    case "HR":
      return "bg-amber-900 text-amber-300";
    case "MANAGER":
      return "bg-emerald-900 text-emerald-300";
    default:
      return "bg-slate-700 text-slate-300";
  }
}

function getActionLabel(entry: ActivityLogEntry): string {
  const role = entry.userRole;
  const name = entry.user.username;
  const prefix = `${name} — ${role}`;
  const meta = entry.metadata as Record<string, unknown> | null;

  switch (entry.action) {
    case "BLOCK_ANSWERED": {
      const answerSummary = meta?.answerSummary as string | undefined;
      return `${prefix} a répondu : ${answerSummary ?? "—"}`;
    }
    case "TASK_COMPLETED": {
      const taskName = meta?.taskName as string | undefined;
      return `${prefix} a coché '${taskName ?? "—"}'`;
    }
    case "REQUEST_CREATED":
      return `${prefix} a créé la demande`;
    case "REQUEST_CLOSED":
      return `${prefix} a clôturé la demande`;
    default:
      return `${prefix} : ${entry.action}`;
  }
}

interface ActivityLogProps {
  requestId: string;
}

export function ActivityLog({ requestId }: ActivityLogProps) {
  const { data: logs, isLoading } =
    api.requestActivity.getByRequest.useQuery({ requestId });

  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="flex items-start gap-3 py-2 border-b border-slate-700"
          >
            <div className="bg-slate-800 animate-pulse h-4 w-24 rounded" />
            <div className="bg-slate-800 animate-pulse h-4 flex-1 rounded" />
            <div className="bg-slate-800 animate-pulse h-3 w-20 rounded" />
          </div>
        ))}
      </div>
    );
  }

  if (!logs || logs.length === 0) {
    return (
      <p className="text-slate-400 text-sm py-4 text-center">
        Aucune activité enregistrée.
      </p>
    );
  }

  return (
    <div className="space-y-1">
      {logs.map((entry: ActivityLogEntry) => (
        <div
          key={entry.id}
          className="flex items-start justify-between gap-4 py-2 border-b border-slate-700 last:border-0"
        >
          <div className="flex items-start gap-2 min-w-0">
            <span
              className={`shrink-0 text-xs font-medium px-1.5 py-0.5 rounded ${roleBadgeClass(
                entry.userRole,
              )}`}
            >
              {entry.userRole}
            </span>
            <p className="text-slate-200 text-sm leading-snug">
              {getActionLabel(entry)}
            </p>
          </div>
          <time
            className="text-slate-400 text-xs shrink-0 mt-0.5"
            dateTime={entry.createdAt.toISOString()}
          >
            {dateFormatter.format(new Date(entry.createdAt))}
          </time>
        </div>
      ))}
    </div>
  );
}
