"use client";

import { api, type RouterOutputs } from "~/trpc/react";
import { AssetTag } from "./AssetTag";
import { AssetStatusBadge } from "./AssetStatusBadge";

interface AssetDetailProps {
  assetId: string;
  onClose: () => void;
}

export function AssetDetail({ assetId, onClose }: AssetDetailProps) {
  const { data: asset, isLoading, error } = api.inventory.getById.useQuery({ id: assetId });

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        {/* Header skeleton */}
        <div className="space-y-4">
          <div className="flex justify-between items-start">
            <div className="space-y-2">
              <div className="h-6 w-32 bg-slate-700 rounded animate-pulse" />
              <div className="h-4 w-48 bg-slate-700 rounded animate-pulse" />
            </div>
            <div className="h-6 w-20 bg-slate-700 rounded animate-pulse" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="h-4 w-24 bg-slate-700 rounded animate-pulse" />
            <div className="h-4 w-24 bg-slate-700 rounded animate-pulse" />
          </div>
        </div>

        {/* History skeleton */}
        <div className="space-y-3">
          <div className="h-4 w-32 bg-slate-700 rounded animate-pulse" />
          {[...Array(3)].map((_, index) => (
            <div key={index} className="flex justify-between items-center p-3 bg-slate-800 rounded">
              <div className="space-y-1">
                <div className="h-4 w-24 bg-slate-700 rounded animate-pulse" />
                <div className="h-3 w-32 bg-slate-700 rounded animate-pulse" />
              </div>
              <div className="h-3 w-20 bg-slate-700 rounded animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error || !asset) {
    return (
      <div className="p-6 text-center">
        <p className="text-red-400">Erreur lors du chargement de l'actif.</p>
        <button
          onClick={onClose}
          className="mt-4 px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded text-sm"
        >
          Fermer
        </button>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="space-y-4">
        <div className="flex justify-between items-start">
          <div className="space-y-2">
            <AssetTag tag={asset.tag} />
            <h3 className="text-xl font-semibold text-slate-100">
              {asset.make} {asset.model}
            </h3>
            <p className="text-slate-400">{asset.type}</p>
          </div>
          <AssetStatusBadge status={asset.status} />
        </div>

        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-slate-400">Site:</span>
            <span className="ml-2 text-slate-200">{asset.site}</span>
          </div>
          <div>
            <span className="text-slate-400">Assigné à:</span>
            <span className="ml-2 text-slate-200">
              {asset.assignedTo?.username || (
                <span className="text-slate-400">Non assigné</span>
              )}
            </span>
          </div>
          {asset.serialNumber && (
            <div>
              <span className="text-slate-400">Numéro de série:</span>
              <span className="ml-2 text-slate-200">{asset.serialNumber}</span>
            </div>
          )}
          {asset.notes && (
            <div className="col-span-2">
              <span className="text-slate-400">Notes:</span>
              <p className="mt-1 text-slate-200">{asset.notes}</p>
            </div>
          )}
        </div>
      </div>

      {/* History */}
      <div className="space-y-3">
        <h4 className="text-sm font-medium text-slate-300">Historique</h4>
        
        {asset.history.length === 0 ? (
          <p className="text-slate-500 text-sm">Aucun historique disponible.</p>
        ) : (
          <div className="space-y-2">
            {asset.history.map((entry: RouterOutputs["inventory"]["getById"]["history"][0]) => (
              <div
                key={entry.id}
                className="flex justify-between items-center p-3 bg-slate-800 rounded"
              >
                <div className="space-y-1">
                  <div className="text-sm font-medium text-slate-200">
                    {getActionLabel(entry.action)}
                  </div>
                  {entry.note && (
                    <div className="text-xs text-slate-400">{entry.note}</div>
                  )}
                  <div className="text-xs text-slate-500">
                    Par {entry.performedBy.username}
                  </div>
                </div>
                <div className="text-xs text-slate-400">
                  {Intl.DateTimeFormat("fr-CA", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  }).format(new Date(entry.createdAt))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function getActionLabel(action: string): string {
  switch (action) {
    case "CREATED":
      return "Actif créé";
    case "UPDATED":
      return "Actif mis à jour";
    case "RETIRED":
      return "Actif retiré";
    default:
      return action;
  }
}
