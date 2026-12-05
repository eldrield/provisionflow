"use client";

import { useMemo } from "react";
import { RequestCardSkeleton } from "~/components/requests/RequestCard";
import { HRRequestCard } from "./HRRequestCard";
import type { RouterOutputs } from "~/trpc/react";

type HRRequest = RouterOutputs["request"]["list"][number];

interface HRRequestListProps {
  requests: RouterOutputs["request"]["list"] | undefined;
  isLoading: boolean;
}

export function HRRequestList({ requests, isLoading }: HRRequestListProps) {
  // Sorting logic — compute sorted list before rendering
  const sortedRequests = useMemo(() => {
    if (!requests) return [] as HRRequest[];
    const active = requests
      .filter((r: HRRequest) => r.status !== "COMPLETE")
      .sort((a: HRRequest, b: HRRequest) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const completed = requests
      .filter((r: HRRequest) => r.status === "COMPLETE")
      .sort((a: HRRequest, b: HRRequest) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return [...active, ...completed];
  }, [requests]);

  // Loading skeleton
  if (isLoading) {
    return (
      <div className="space-y-3">
        <RequestCardSkeleton />
        <RequestCardSkeleton />
        <RequestCardSkeleton />
      </div>
    );
  }

  // Empty state
  if (sortedRequests.length === 0) {
    return (
      <p className="text-slate-400 text-sm text-center py-8">
        Aucune demande initiée pour le moment.
      </p>
    );
  }

  // Render each request card
  return (
    <div className="space-y-3">
      {sortedRequests.map((request) => {
        const isCompleted = request.status === "COMPLETE";
        const completedTaskCount = request.tasks.filter(
          (t: { status: string }) => t.status === "COMPLETE"
        ).length;
        const totalTaskCount = request._count.tasks;

        return (
          <div
            key={request.id}
            data-testid={`request-wrapper-${request.id}`}
            className={isCompleted ? "opacity-[0.55]" : ""}
          >
            <HRRequestCard
              request={request}
              completedTaskCount={completedTaskCount}
              totalTaskCount={totalTaskCount}
            />
          </div>
        );
      })}
    </div>
  );
}
