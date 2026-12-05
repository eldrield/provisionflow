"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { StatCard } from "~/components/dashboard/StatCard";
import { ActiveRequestsWidget } from "~/components/dashboard/ActiveRequestsWidget";
import { ActivityFeed } from "~/components/dashboard/ActivityFeed";
import { HRRequestList } from "~/components/dashboard/HRRequestList";
import { api } from "~/trpc/react";

export default function DashboardPage() {
  // Add getCurrentUser query to detect role
  const { data: currentUser } = api.request.getCurrentUser.useQuery();

  const isHR = currentUser?.role === "HR";
  const isManager = currentUser?.role === "MANAGER";

  // Les gestionnaires n'ont pas de tableau de bord : leur espace est la liste de leurs demandes
  const router = useRouter();
  useEffect(() => {
    if (isManager) router.replace("/requests");
  }, [isManager, router]);

  // Add HR data query — only fetches when role is HR
  const { data: hrRequests, isLoading: hrLoading } =
    api.request.list.useQuery(undefined, {
      enabled: isHR === true,
    });

  // Summary and activity queries — gate for Supervisor/Admin only
  const { data: summary, isLoading: summaryLoading, isError: summaryError } =
    api.dashboard.getSummary.useQuery(undefined, {
      enabled: !isHR && !isManager && !!currentUser,
    });
  const { data: requests, isLoading: requestsLoading, isError: requestsError } =
    api.request.getAll.useQuery(undefined, {
      enabled: !!currentUser && currentUser.role !== "HR" && currentUser.role !== "MANAGER",
    });
  const { data: activityFeed, isLoading: feedLoading, isError: feedError } =
    api.dashboard.getActivityFeed.useQuery(undefined, {
      enabled: !isHR && !isManager && !!currentUser,
    });

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-100">
          {isHR ? "Mes demandes" : "Tableau de bord"}
        </h1>
        {!isHR && (
          <Link href="/inventory" className="text-sm text-blue-400 hover:text-blue-300 transition-colors">
            Voir l'inventaire →
          </Link>
        )}
      </div>

      {/* HR view */}
      {isHR && (
        <HRRequestList requests={hrRequests} isLoading={hrLoading || !currentUser} />
      )}

      {/* Supervisor/Admin view */}
      {!isHR && !isManager && currentUser && (
        <>
          <div className="grid grid-cols-4 gap-4">
            <StatCard label="Demandes actives" value={summaryLoading ? undefined : summary?.activeCount} error={summaryError} />
            <StatCard label="En retard" value={summaryLoading ? undefined : summary?.overdueCount} isOverdue error={summaryError} />
            <StatCard label="Complétées ce mois" value={summaryLoading ? undefined : summary?.completedThisMonth} error={summaryError} />
            <StatCard label="Actifs disponibles" value={summaryLoading ? undefined : summary?.availableAssets} error={summaryError} />
          </div>
          <div className="grid grid-cols-3 gap-6">
            <div className="col-span-2">
              <ActiveRequestsWidget requests={requests} isLoading={requestsLoading} error={requestsError} />
            </div>
            <div className="col-span-1">
              <ActivityFeed events={activityFeed} isLoading={feedLoading} error={feedError} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
