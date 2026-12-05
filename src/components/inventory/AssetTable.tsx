"use client";

import { useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { Pencil, Trash2 } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select";
import { AssetTag } from "./AssetTag";
import { AssetStatusBadge } from "./AssetStatusBadge";
import { InlineConfirm } from "~/components/requests/InlineConfirm";
import { AssetStatus } from "~/server/db";
import type { RouterOutputs } from "~/trpc/react";

type AssetRow = RouterOutputs["inventory"]["getAll"][number];

/** Nom affiché : employé de l'annuaire en priorité, sinon compte utilisateur. */
function assigneeName(asset: AssetRow): string | undefined {
  const employee = asset.employeeAssets?.[0]?.employee;
  if (employee) return `${employee.firstName} ${employee.lastName}`;
  return asset.assignedTo?.username;
}

interface AssetTableProps {
  assets: RouterOutputs["inventory"]["getAll"];
  isLoading?: boolean;
  onAssetSelect: (assetId: string) => void;
  onAssetEdit: (asset: RouterOutputs["inventory"]["getAll"][0]) => void;
  onAssetDelete: (assetId: string) => void;
  isDeletePending?: boolean;
}

export function AssetTable({ 
  assets, 
  isLoading, 
  onAssetSelect, 
  onAssetEdit, 
  onAssetDelete,
  isDeletePending = false 
}: AssetTableProps) {
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "ADMIN";

  // Filter state
  const [statusFilter, setStatusFilter] = useState<AssetStatus | "">("");
  const [siteFilter, setSiteFilter] = useState("");
  const [userFilter, setUserFilter] = useState("");

  // Client-side filtering
  const filteredAssets = useMemo(() => {
    let result = assets ?? [];
    
    if (statusFilter) {
      result = result.filter((asset: RouterOutputs["inventory"]["getAll"][0]) => asset.status === statusFilter);
    }
    
    if (siteFilter) {
      result = result.filter((asset: RouterOutputs["inventory"]["getAll"][0]) => 
        asset.site.toLowerCase().includes(siteFilter.toLowerCase())
      );
    }
    
    if (userFilter) {
      result = result.filter((asset: RouterOutputs["inventory"]["getAll"][0]) => 
        assigneeName(asset)?.toLowerCase().includes(userFilter.toLowerCase())
      );
    }
    
    return result;
  }, [assets, statusFilter, siteFilter, userFilter]);

  // Extract unique sites for filter options
  const uniqueSites = useMemo(() => {
    const sites = new Set(assets?.map((asset: RouterOutputs["inventory"]["getAll"][0]) => asset.site) ?? []);
    return Array.from(sites).sort() as string[];
  }, [assets]);

  if (isLoading) {
    return <AssetTableSkeleton showActions={isAdmin} />;
  }

  return (
    <div className="space-y-4">
      {/* Filter controls */}
      <div className="flex flex-wrap gap-4 p-4 bg-slate-800 rounded-lg">
        <div className="flex-1 min-w-[200px]">
          <Select value={statusFilter} onValueChange={(value: string | null) => setStatusFilter(value as AssetStatus | "")}>
            <SelectTrigger>
              <SelectValue placeholder="Filtrer par statut" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">Tous les statuts</SelectItem>
              <SelectItem value={AssetStatus.AVAILABLE}>Disponible</SelectItem>
              <SelectItem value={AssetStatus.ASSIGNED}>Assigné</SelectItem>
              <SelectItem value={AssetStatus.IN_REPAIR}>En réparation</SelectItem>
              <SelectItem value={AssetStatus.RETIRED}>Retraité</SelectItem>
              <SelectItem value={AssetStatus.UNRESOLVED}>Non résolu</SelectItem>
            </SelectContent>
          </Select>
        </div>
        
        <div className="flex-1 min-w-[200px]">
          <Select value={siteFilter} onValueChange={(value: string | null) => setSiteFilter(value ?? "")}>
            <SelectTrigger>
              <SelectValue placeholder="Filtrer par site" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">Tous les sites</SelectItem>
              {uniqueSites.map((site) => (
                <SelectItem key={site} value={site}>
                  {site}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        
        <div className="flex-1 min-w-[200px]">
          <Input
            placeholder="Filtrer par utilisateur..."
            value={userFilter}
            onChange={(e) => setUserFilter(e.target.value)}
          />
        </div>
      </div>

      {/* Result count */}
      <div className="text-slate-400 text-xs px-4">
        {filteredAssets.length} {filteredAssets.length === 1 ? "actif" : "actifs"}
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-slate-700">
              <th className="text-left p-4 text-slate-300 font-medium">Tag</th>
              <th className="text-left p-4 text-slate-300 font-medium">Type</th>
              <th className="text-left p-4 text-slate-300 font-medium">Marque/Modèle</th>
              <th className="text-left p-4 text-slate-300 font-medium">Statut</th>
              <th className="text-left p-4 text-slate-300 font-medium">Utilisateur assigné</th>
              <th className="text-left p-4 text-slate-300 font-medium">Site</th>
              {isAdmin && <th className="text-left p-4 text-slate-300 font-medium">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {filteredAssets.map((asset: RouterOutputs["inventory"]["getAll"][0]) => (
              <tr
                key={asset.id}
                className="border-b border-slate-700 hover:bg-slate-800 cursor-pointer transition-colors"
                onClick={() => onAssetSelect(asset.id)}
              >
                <td className="p-4">
                  <AssetTag tag={asset.tag} />
                </td>
                <td className="p-4 text-slate-200">{asset.type}</td>
                <td className="p-4 text-slate-200">
                  {asset.make} {asset.model}
                </td>
                <td className="p-4">
                  <AssetStatusBadge status={asset.status} />
                </td>
                <td className="p-4 text-slate-200">
                  {assigneeName(asset) ?? (
                    <span className="text-slate-400">Non assigné</span>
                  )}
                </td>
                <td className="p-4 text-slate-200">{asset.site}</td>
                {isAdmin && (
                  <td className="p-4">
                    <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onAssetEdit(asset)}
                        className="h-8 w-8 p-0"
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                      
                      <InlineConfirm
                        message="Supprimer cet actif ? Cette action est irréversible pour les actifs non assignés."
                        onConfirm={() => onAssetDelete(asset.id)}
                        isPending={isDeletePending}
                      >
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 text-red-400 hover:text-red-300"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </InlineConfirm>
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        
        {filteredAssets.length === 0 && (
          <div className="text-center py-8 text-slate-400">
            Aucun actif trouvé
          </div>
        )}
      </div>
    </div>
  );
}

interface SkeletonProps { showActions: boolean }
function AssetTableSkeleton({ showActions }: SkeletonProps) {
  return (
    <div className="space-y-4">
      {/* Filter skeleton */}
      <div className="flex flex-wrap gap-4 p-4 bg-slate-800 rounded-lg">
        <div className="flex-1 h-10 bg-slate-700 rounded animate-pulse" />
        <div className="flex-1 h-10 bg-slate-700 rounded animate-pulse" />
        <div className="flex-1 h-10 bg-slate-700 rounded animate-pulse" />
      </div>
      
      {/* Table skeleton */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-slate-700">
              <th className="text-left p-4 text-slate-300 font-medium">Tag</th>
              <th className="text-left p-4 text-slate-300 font-medium">Type</th>
              <th className="text-left p-4 text-slate-300 font-medium">Marque/Modèle</th>
              <th className="text-left p-4 text-slate-300 font-medium">Statut</th>
              <th className="text-left p-4 text-slate-300 font-medium">Utilisateur assigné</th>
              <th className="text-left p-4 text-slate-300 font-medium">Site</th>
              {showActions && (
                <th className="text-left p-4 text-slate-300 font-medium">Actions</th>
              )}
            </tr>
          </thead>
          <tbody>
            {[...Array(5)].map((_, index) => (
              <tr key={index} className="border-b border-slate-700">
                <td className="p-4">
                  <div className="h-6 w-20 bg-slate-700 rounded animate-pulse" />
                </td>
                <td className="p-4">
                  <div className="h-4 w-24 bg-slate-700 rounded animate-pulse" />
                </td>
                <td className="p-4">
                  <div className="h-4 w-32 bg-slate-700 rounded animate-pulse" />
                </td>
                <td className="p-4">
                  <div className="h-6 w-20 bg-slate-700 rounded animate-pulse" />
                </td>
                <td className="p-4">
                  <div className="h-4 w-24 bg-slate-700 rounded animate-pulse" />
                </td>
                {showActions && (
                <td className="p-4">
                  <div className="h-4 w-16 bg-slate-700 rounded animate-pulse" />
                </td>
                )}
                {showActions && (
                <td className="p-4">
                  <div className="flex gap-2">
                    <div className="h-8 w-8 bg-slate-700 rounded animate-pulse" />
                    <div className="h-8 w-8 bg-slate-700 rounded animate-pulse" />
                  </div>
                </td>
              )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
