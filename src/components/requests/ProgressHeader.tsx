"use client";

import { Progress } from "~/components/ui/progress";

interface ProgressHeaderProps {
  completed: number;
  total: number;
}

export function ProgressHeader({ completed, total }: ProgressHeaderProps) {
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <div className="mb-4">
      <div
        aria-live="polite"
        className="flex items-center justify-between mb-2"
      >
        <span className="text-sm font-medium text-slate-400 uppercase tracking-wide">
          Tâches
        </span>
        <span className="text-sm text-slate-400">
          {completed} / {total}
        </span>
      </div>
      <Progress
        value={percentage}
        className="h-1.5 bg-slate-700 [&>div]:bg-emerald-500"
      />
    </div>
  );
}
