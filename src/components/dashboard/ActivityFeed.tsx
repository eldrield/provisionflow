"use client";

import type { RouterOutputs } from "~/trpc/react";

interface ActivityFeedProps {
  events: RouterOutputs["dashboard"]["getActivityFeed"] | undefined;
  isLoading: boolean;
  error?: boolean;
}

export function ActivityFeed({ events, isLoading, error }: ActivityFeedProps) {
  // Error state
  if (error) {
    return (
      <div className="rounded-lg bg-slate-900 border border-slate-700 p-4">
        <h3 className="text-lg font-semibold text-slate-100 mb-4">Activité récente</h3>
        <p className="text-red-400 text-sm text-center py-6">Erreur lors du chargement.</p>
      </div>
    );
  }

  // Loading skeleton — 5 skeleton rows
  if (isLoading) {
    return (
      <div className="rounded-lg bg-slate-900 border border-slate-700 p-4">
        <h3 className="text-lg font-semibold text-slate-100 mb-4">Activité récente</h3>
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 py-2 border-b border-slate-700">
              <div className="bg-slate-800 animate-pulse h-4 w-8 rounded" />
              <div className="bg-slate-800 animate-pulse h-4 flex-1 rounded" />
              <div className="bg-slate-800 animate-pulse h-3 w-20 rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Empty state — when events is defined but length === 0
  if (events && events.length === 0) {
    return (
      <div className="rounded-lg bg-slate-900 border border-slate-700 p-4">
        <h3 className="text-lg font-semibold text-slate-100 mb-4">Activité récente</h3>
        <p className="text-slate-400 text-sm text-center py-6">Aucune activité récente.</p>
      </div>
    );
  }

  if (!events || events.length === 0) {
    return (
      <div className="rounded-lg bg-slate-900 border border-slate-700 p-4">
        <h3 className="text-lg font-semibold text-slate-100 mb-4">Activité récente</h3>
        <p className="text-slate-400 text-sm text-center py-6">Chargement...</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg bg-slate-900 border border-slate-700 p-4">
      <h3 className="text-lg font-semibold text-slate-100 mb-4">Activité récente</h3>
      <div className="space-y-2">
        {events.map((event: RouterOutputs["dashboard"]["getActivityFeed"][number]) => (
          <div 
            key={event.id}
            className="flex items-center justify-between py-2 border-b border-slate-700 last:border-0"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-slate-400 text-xs font-mono shrink-0">
                {event.asset.tag}
              </span>
              <span className="text-slate-200 text-sm truncate">
                {event.action}
              </span>
            </div>
            <div className="text-right shrink-0 ml-3">
              <p className="text-slate-400 text-xs">
                {event.performedBy.username}
              </p>
              <p className="text-slate-500 text-xs">
                {new Intl.DateTimeFormat("fr-CA", { 
                  dateStyle: "short", 
                  timeStyle: "short" 
                }).format(new Date(event.createdAt))}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
