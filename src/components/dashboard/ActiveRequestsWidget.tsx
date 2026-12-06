"use client";

import Link from "next/link";
import { StatusBadge, PriorityBadge } from "~/components/requests/StatusBadge";
import type { RouterOutputs } from "~/trpc/react";

interface ActiveRequestsWidgetProps {
  requests: RouterOutputs["request"]["getAll"] | undefined;
  isLoading: boolean;
  error?: boolean;
}

export function ActiveRequestsWidget({ requests, isLoading, error }: ActiveRequestsWidgetProps) {
  // Error state
  if (error) {
    return (
      <div className="rounded-lg bg-slate-900 border border-slate-700 p-4">
        <h3 className="text-lg font-semibold text-slate-100 mb-4">Demandes actives</h3>
        <p className="text-red-400 text-sm text-center py-8">Erreur lors du chargement.</p>
      </div>
    );
  }

  // Loading skeleton — when isLoading
  if (isLoading) {
    return (
      <div className="rounded-lg bg-slate-900 border border-slate-700 p-4">
        <h3 className="text-lg font-semibold text-slate-100 mb-4">Demandes actives</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700">
                <th className="px-4 py-3 text-left text-slate-400">Employé</th>
                <th className="px-4 py-3 text-left text-slate-400">Type</th>
                <th className="px-4 py-3 text-left text-slate-400">Statut</th>
                <th className="px-4 py-3 text-left text-slate-400">Technicien</th>
                <th className="px-4 py-3 text-left text-slate-400">Priorité</th>
                <th className="px-4 py-3 text-left text-slate-400">Échéance</th>
                <th className="px-4 py-3 text-left text-slate-400">Progression</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="border-b border-slate-700">
                  {Array.from({ length: 7 }).map((_, j) => (
                    <td key={j} className="px-4 py-3">
                      <div className="bg-slate-800 animate-pulse h-4 rounded w-full" />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (!requests || requests.length === 0) {
    return (
      <div className="rounded-lg bg-slate-900 border border-slate-700 p-4">
        <h3 className="text-lg font-semibold text-slate-100 mb-4">Demandes actives</h3>
        <p className="text-slate-400 text-center py-8">Aucune demande active.</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg bg-slate-900 border border-slate-700 p-4">
      <h3 className="text-lg font-semibold text-slate-100 mb-4">Demandes actives</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700">
              <th className="px-4 py-3 text-left text-slate-400">Employé</th>
              <th className="px-4 py-3 text-left text-slate-400">Type</th>
              <th className="px-4 py-3 text-left text-slate-400">Statut</th>
              <th className="px-4 py-3 text-left text-slate-400">Technicien</th>
              <th className="px-4 py-3 text-left text-slate-400">Priorité</th>
              <th className="px-4 py-3 text-left text-slate-400">Échéance</th>
              <th className="px-4 py-3 text-left text-slate-400">Progression</th>
            </tr>
          </thead>
          <tbody>
            {requests.map((request: RouterOutputs["request"]["getAll"][number]) => {
              // Overdue row detection — compute isOverdue inline per row
              const isOverdue = 
                request.status !== "COMPLETE" && 
                request.dueDate !== null && 
                new Date(request.dueDate) < new Date();

              return (
                <tr 
                  key={request.id}
                  className={`border-b border-slate-700 hover:bg-slate-800 transition-colors ${
                    isOverdue ? "bg-[#1a0505]" : ""
                  }`}
                >
                  <td className="px-4 py-3">
                    <Link 
                      href={`/requests?id=${request.id}`} 
                      className="text-blue-400 hover:text-blue-300 transition-colors"
                    >
                      {request.employeeName}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-slate-200">
                      {request.type === "ONBOARDING" ? "Arrivée" : "Départ"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={request.status} />
                  </td>
                  <td className="px-4 py-3">
                    {request.assignedTechnician ? (
                      <span className="text-slate-200">
                        {request.assignedTechnician.username}
                      </span>
                    ) : (
                      <span className="text-slate-500">Non assigné</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <PriorityBadge priority={request.priority} />
                  </td>
                  <td className="px-4 py-3">
                    {request.dueDate ? (
                      <span className={isOverdue ? "text-red-400" : "text-slate-200"}>
                        {new Intl.DateTimeFormat("fr-CA", { 
                          dateStyle: "medium" 
                        }).format(new Date(request.dueDate))}
                      </span>
                    ) : (
                      <span className="text-slate-500">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-slate-200">
                      {request._count.tasks} tâches
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
