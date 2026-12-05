"use client";

import { api, type RouterOutputs } from "~/trpc/react";

type License = RouterOutputs["license"]["getAll"][number];

function getExpiryDisplay(expiresAt: Date | string | null) {
  if (!expiresAt) return { label: "-", className: "text-slate-400" };
  const date = expiresAt instanceof Date ? expiresAt : new Date(expiresAt);
  const nowMs = new Date().getTime();
  const days = Math.ceil((date.getTime() - nowMs) / (1000 * 60 * 60 * 24));
  const formatted = new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium" }).format(date);
  if (days <= 30) {
    return { label: `${formatted} (dans ${days}j)`, className: "text-amber-400" };
  }
  return { label: formatted, className: "text-slate-300" };
}

export function LicenseTable() {
  const { data: licenses, isLoading } = api.license.getAll.useQuery();

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="animate-pulse bg-slate-700 h-8 rounded" />
        ))}
      </div>
    );
  }

  if (!licenses || licenses.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-slate-400">Aucune licence trouvée.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b border-slate-700">
            <th className="text-left py-3 px-4 text-sm font-medium text-slate-400">Nom</th>
            <th className="text-left py-3 px-4 text-sm font-medium text-slate-400">Clé masquée</th>
            <th className="text-left py-3 px-4 text-sm font-medium text-slate-400">Assignée à</th>
            <th className="text-left py-3 px-4 text-sm font-medium text-slate-400">Actif assigné</th>
            <th className="text-left py-3 px-4 text-sm font-medium text-slate-400">Expiration</th>
          </tr>
        </thead>
        <tbody>
          {licenses.map((license: License) => {
            const expiryDisplay = getExpiryDisplay(license.expiresAt);
            return (
              <tr key={license.id} className="border-b border-slate-700 hover:bg-slate-800/50">
                <td className="py-3 px-4 text-sm text-slate-200 font-medium">
                  {license.name}
                </td>
                <td className="py-3 px-4 text-sm text-slate-400 font-mono">
                  {"••••••••"}
                </td>
                <td className="py-3 px-4 text-sm">
                  {license.assignedTo ? (
                    <span className="text-slate-200">{license.assignedTo.username}</span>
                  ) : (
                    <span className="text-slate-400">Non assignée</span>
                  )}
                </td>
                <td className="py-3 px-4 text-sm text-slate-200">
                  {license.assignedAsset?.tag ?? "-"}
                </td>
                <td className={`py-3 px-4 text-sm ${expiryDisplay.className}`}>
                  {expiryDisplay.label}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
