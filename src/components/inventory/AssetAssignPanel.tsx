"use client";

import { useState } from "react";
import { toast } from "sonner";
import { api, type RouterOutputs } from "~/trpc/react";
import { AssetTag } from "./AssetTag";
import { InlineConfirm } from "~/components/requests/InlineConfirm";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
} from "~/components/ui/command";

interface AssetAssignPanelProps {
  requestId: string;
  employeeId: string;
  employeeSite: string;
  requestType: "ONBOARDING" | "DEPARTURE";
}

type AvailableAsset = RouterOutputs["inventory"]["getAvailableForSite"][number];
type AssignedAsset = RouterOutputs["inventory"]["getAssignedByRequest"][number];
type EmployeeAsset = RouterOutputs["inventory"]["getAssignedToEmployee"][number];

export function AssetAssignPanel({
  requestId,
  employeeId,
  employeeSite,
  requestType,
}: AssetAssignPanelProps) {
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [pendingAssetId, setPendingAssetId] = useState<string | null>(null);

  // Check if an asset has been assigned via THIS request (request-scoped, not technician-scoped)
  const { data: assignedAssets, isLoading: assignedLoading } =
    api.inventory.getAssignedByRequest.useQuery(
      { requestId },
      { enabled: !!requestId },
    );
  const hasAssignment = !!assignedAssets && assignedAssets.length > 0;

  // DEPARTURE mode: fetch currently assigned assets for this employee
  const { data: employeeAssets, isLoading: employeeAssetsLoading } =
    api.inventory.getAssignedToEmployee.useQuery(
      { employeeId },
      { enabled: requestType === "DEPARTURE" && !!employeeId },
    );

  // Fetch available assets for this site (ONBOARDING mode)
  const { data: availableAssets, isLoading: availableLoading } =
    api.inventory.getAvailableForSite.useQuery(
      { site: employeeSite },
      { enabled: requestType === "ONBOARDING" && !hasAssignment },
    );

  const utils = api.useUtils();

  // ONBOARDING mode: assign mutation
  const assignMutation = api.inventory.assign.useMutation({
    onSuccess: async () => {
      toast.success("Actif assigné.");
      await utils.inventory.getAssignedByRequest.invalidate({ requestId });
      await utils.inventory.getAvailableForSite.invalidate({
        site: employeeSite,
      });
      await utils.inventory.getAll.invalidate();
    },
    onError: (error: unknown) => {
      toast.error((error as { message: string }).message, { duration: 4000 });
    },
  });

  // DEPARTURE mode: unassign mutation
  const unassignMutation = api.inventory.unassign.useMutation({
    onSuccess: async () => {
      toast.success("Actif désassigné.");
      await utils.inventory.getAssignedToEmployee.invalidate({ employeeId });
      await utils.inventory.getAll.invalidate();
      setPendingAssetId(null);
    },
    onError: (error: unknown) => {
      toast.error((error as { message: string }).message, { duration: 4000 });
      setPendingAssetId(null);
    },
  });

  // Loading state
  if (assignedLoading || (availableLoading && requestType === "ONBOARDING" && !hasAssignment) || (employeeAssetsLoading && requestType === "DEPARTURE")) {
    return <div className="animate-pulse bg-slate-700 h-10 rounded" />;
  }

  // ONBOARDING: Assigned state (assets assigned via this request)
  if (requestType === "ONBOARDING" && hasAssignment) {
    return (
      <div className="space-y-2">
        {assignedAssets.map((asset: AssignedAsset) => (
          <div key={asset.id} className="flex items-center gap-2 p-3 bg-slate-800 rounded-lg">
            <AssetTag tag={asset.tag} />
            <span className="text-slate-200 text-sm">
              {asset.make} {asset.model}
            </span>
          </div>
        ))}
      </div>
    );
  }

  // DEPARTURE mode: show list of assigned assets with unassign buttons
  if (requestType === "DEPARTURE") {
    if (!employeeAssets || employeeAssets.length === 0) {
      return (
        <p className="text-slate-400 text-sm">
          Aucun actif assigné.
        </p>
      );
    }

    return (
      <div className="space-y-2">
        {employeeAssets.map((asset: EmployeeAsset) => (
          <div key={asset.id} className="flex items-center justify-between p-3 bg-slate-800 rounded-lg">
            <div className="flex items-center gap-2">
              <AssetTag tag={asset.tag} />
              <span className="text-slate-200 text-sm">{asset.make} {asset.model}</span>
            </div>
            <InlineConfirm
              message="Désassigner cet actif ? L'inventaire sera mis à jour."
              onConfirm={() => {
                setPendingAssetId(asset.id);
                unassignMutation.mutate({ assetId: asset.id, requestId });
              }}
              confirmText="Confirmer"
              cancelText="Annuler"
              isPending={unassignMutation.isPending && pendingAssetId === asset.id}
            >
              <button className="text-sm text-red-400 hover:text-red-300 px-3 py-1 rounded border border-red-800 hover:border-red-600 transition-colors">
                {unassignMutation.isPending && pendingAssetId === asset.id ? (
                  <div className="w-3 h-3 border-2 border-red-400 border-t-transparent rounded-full animate-spin" />
                ) : (
                  "Désassigner"
                )}
              </button>
            </InlineConfirm>
          </div>
        ))}
      </div>
    );
  }

  // ONBOARDING mode: Unassigned state - assignment UI
  if (requestType === "ONBOARDING") {
    if (!availableAssets || availableAssets.length === 0) {
      return (
        <p className="text-slate-400 text-sm">
          Aucun actif disponible sur ce site.
        </p>
      );
    }

    return (
      <div className="space-y-3">
        {/* Searchable dropdown using Command combobox */}
        <Command className="border rounded-md">
          <CommandInput
            placeholder="Rechercher un actif..."
            disabled={assignMutation.isPending}
          />
          <CommandEmpty>Aucun actif trouvé.</CommandEmpty>
          <CommandGroup className="max-h-56 overflow-y-auto">
            {availableAssets.map((asset: AvailableAsset) => (
              <CommandItem
                key={asset.id}
                value={asset.id}
                onSelect={() => {
                  setSelectedAssetId(asset.id);
                }}
                className={
                  selectedAssetId === asset.id ? "bg-blue-600 text-white" : ""
                }
              >
                {asset.tag} - {asset.make} {asset.model}
              </CommandItem>
            ))}
          </CommandGroup>
        </Command>

        <InlineConfirm
          message="Assigner cet actif à cet employé ? L'inventaire sera mis à jour."
          onConfirm={() => {
            if (selectedAssetId) {
              assignMutation.mutate({
                assetId: selectedAssetId,
                employeeId,
                requestId,
              });
            }
          }}
          confirmText="Assigner"
          cancelText="Annuler"
          isPending={assignMutation.isPending}
        >
          <button
            className="w-full bg-blue-500 hover:bg-blue-600 disabled:bg-slate-600 disabled:cursor-not-allowed text-white px-4 py-2 rounded transition-colors"
            disabled={!selectedAssetId || assignMutation.isPending}
          >
            {assignMutation.isPending ? (
              <div className="flex items-center justify-center gap-2">
                <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Assignation...
              </div>
            ) : (
              "Assigner"
            )}
          </button>
        </InlineConfirm>
      </div>
    );
  }

  // Fallback (should not be reached)
  return null;
}
