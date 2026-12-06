"use client";

import { useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { X, Plus, Trash2 } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "~/components/ui/sheet";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { AssetTag } from "./AssetTag";
import { InlineConfirm } from "~/components/requests/InlineConfirm";
import { StatusBadge } from "~/components/requests/StatusBadge";
import { api } from "~/trpc/react";
import { EmployeeAssetType } from "~/server/db";
import type { RouterOutputs } from "~/trpc/react";
import { toast } from "sonner";

type EmployeeRow = RouterOutputs["employee"]["getAll"][number];

interface EmployeeDetailSheetProps {
  employee: EmployeeRow | null;
  isOpen: boolean;
  onClose: () => void;
}

export function EmployeeDetailSheet({
  employee,
  isOpen,
  onClose,
}: EmployeeDetailSheetProps) {
  const { data: session } = useSession();
  const isSupervisorOrAdmin = session?.user?.role === "SUPERVISOR" || session?.user?.role === "ADMIN";

  const [isChoosingAssetAction, setIsChoosingAssetAction] = useState(false);
  const [assetAction, setAssetAction] = useState<"AVAILABLE" | "VACANT" | "RETIRE">("AVAILABLE");
  const [assetSearchQuery, setAssetSearchQuery] = useState("");
  const [selectedAssetType, setSelectedAssetType] = useState<EmployeeAssetType>("LAPTOP");

  const queryClient = api.useContext();

  // Get request history for this employee
  const { data: requestHistory } = api.request.getByEmployeeContext.useQuery(
    { employeeId: employee?.id ?? "" },
    { enabled: !!employee }
  );

  // Asset search for adding new assets
  const { data: searchResults } = api.inventory.search.useQuery(
    { query: assetSearchQuery },
    { enabled: assetSearchQuery.length > 0 }
  );

  const addAssetMutation = api.employee.addAsset.useMutation({
    onSuccess: () => {
      toast.success("Actif assigné avec succès.");
      setAssetSearchQuery("");
      queryClient.employee.getAll.invalidate();
      queryClient.employee.getById.invalidate({ id: employee?.id ?? "" });
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const removeAssetMutation = api.employee.removeAsset.useMutation({
    onSuccess: () => {
      toast.success("Actif retiré avec succès.");
      queryClient.employee.getAll.invalidate();
      queryClient.employee.getById.invalidate({ id: employee?.id ?? "" });
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const deactivateMutation = api.employee.deactivate.useMutation({
    onSuccess: () => {
      toast.success("Employé désactivé.");
      setIsChoosingAssetAction(false);
      onClose();
      queryClient.employee.getAll.invalidate();
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const formatDate = (date: Date | string | null | undefined) => {
    if (!date) return "—";
    const d = new Date(date);
    return new Intl.DateTimeFormat('fr-CA', { 
      dateStyle: 'medium' 
    }).format(d);
  };

  const handleAddAsset = (assetId: string) => {
    if (!employee) return;
    
    addAssetMutation.mutate({
      employeeId: employee.id,
      assetId,
      assetType: selectedAssetType,
    });
  };

  const handleRemoveAsset = (assetId: string) => {
    if (!employee) return;
    
    removeAssetMutation.mutate({
      employeeId: employee.id,
      assetId,
    });
  };

  const handleDeactivateInit = () => {
    setIsChoosingAssetAction(true);
  };

  const handleDeactivateConfirm = () => {
    if (!employee) return;
    
    deactivateMutation.mutate({
      employeeId: employee.id,
      assetAction,
    });
  };

  const groupAssetsByType = () => {
    if (!employee) return {};
    
    type EmployeeAsset = EmployeeRow["employeeAssets"][number];
    const grouped: Record<string, EmployeeAsset[]> = {};
    for (const ea of employee.employeeAssets as EmployeeAsset[]) {
      if (!grouped[ea.assetType]) {
        grouped[ea.assetType] = [];
      }
      grouped[ea.assetType]!.push(ea);
    }
    return grouped;
  };

  if (!employee) return null;

  const assetsByType = groupAssetsByType();

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent className="w-full sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle className="flex items-center justify-between">
            <span>{employee.firstName} {employee.lastName}</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="text-slate-400 hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </Button>
          </SheetTitle>
        </SheetHeader>

        <div className="space-y-6 mt-6">
          {/* Employee Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-slate-100">Informations</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-slate-400 text-sm">Titre</span>
                <p className="text-slate-200">{employee.title || "—"}</p>
              </div>
              <div>
                <span className="text-slate-400 text-sm">Email</span>
                <p className="text-slate-200">
                  {employee.email ? (
                    <a 
                      href={`mailto:${employee.email}`} 
                      className="text-blue-400 hover:text-blue-300"
                    >
                      {employee.email}
                    </a>
                  ) : (
                    "—"
                  )}
                </p>
              </div>
              <div>
                <span className="text-slate-400 text-sm">Site</span>
                <p className="text-slate-200">{employee.site || "—"}</p>
              </div>
              <div>
                <span className="text-slate-400 text-sm">Département</span>
                <p className="text-slate-200">{employee.department?.name || "—"}</p>
              </div>
              <div>
                <span className="text-slate-400 text-sm">Date d'entrée</span>
                <p className="text-slate-200">{formatDate(employee.startDate)}</p>
              </div>
              <div>
                <span className="text-slate-400 text-sm">Notes</span>
                <p className="text-slate-200">{employee.notes || "—"}</p>
              </div>
            </div>
          </div>

          {/* Assigned Assets */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-100">Équipements assignés</h3>
              {isSupervisorOrAdmin && (
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Rechercher un actif..."
                      value={assetSearchQuery}
                      onChange={(e) => setAssetSearchQuery(e.target.value)}
                      className="px-2 py-1 text-sm bg-slate-700 border border-slate-600 rounded text-slate-200 placeholder-slate-400"
                    />
                    <select
                      value={selectedAssetType}
                      onChange={(e) => setSelectedAssetType(e.target.value as EmployeeAssetType)}
                      className="px-2 py-1 text-sm bg-slate-700 border border-slate-600 rounded text-slate-200"
                    >
                      <option value="LAPTOP">Laptop</option>
                      <option value="PHONE">Téléphone</option>
                      <option value="TABLET">Tablette</option>
                      <option value="OTHER">Autre</option>
                    </select>
                  </div>
                  
                  {/* Asset search results */}
                  {searchResults && searchResults.length > 0 && (
                    <div className="border border-slate-600 rounded bg-slate-800 max-h-32 overflow-y-auto">
                      {searchResults.map((asset: { id: string; tag: string; make: string; model: string; status: string }) => (
                        <div
                          key={asset.id}
                          className="flex items-center justify-between p-2 hover:bg-slate-700"
                        >
                          <span className="text-sm text-slate-200">
                            {asset.tag} - {asset.make} {asset.model}
                          </span>
                          <Button
                            size="sm"
                            onClick={() => handleAddAsset(asset.id)}
                            disabled={addAssetMutation.isPending}
                          >
                            <Plus className="w-3 h-3" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {Object.keys(assetsByType).length === 0 ? (
              <p className="text-slate-400">Aucun équipement assigné.</p>
            ) : (
              <div className="space-y-4">
                {Object.entries(assetsByType).map(([type, assets]) => (
                  <div key={type}>
                    <h4 className="font-medium text-slate-300 mb-2 capitalize">{type.toLowerCase()}s</h4>
                    <div className="space-y-2">
                      {(assets as EmployeeRow["employeeAssets"]).map((ea: EmployeeRow["employeeAssets"][number]) => (
                        <div key={ea.assetId} className="flex items-center justify-between p-3 bg-slate-800 rounded">
                          <div className="flex items-center gap-3">
                            <AssetTag tag={ea.asset.tag} />
                            <div>
                              <p className="text-slate-200">{ea.asset.make} {ea.asset.model}</p>
                              <p className="text-slate-400 text-sm">
                                S/N: {ea.asset.serialNumber || "—"}
                              </p>
                              <div className="flex gap-2 mt-1">
                                <Badge variant="secondary" className="text-xs bg-slate-700 text-slate-400">
                                  AD: —
                                </Badge>
                                <Badge variant="secondary" className="text-xs bg-slate-700 text-slate-400">
                                  RMM: —
                                </Badge>
                                <Badge variant="secondary" className="text-xs bg-slate-700 text-slate-400">
                                  Antivirus : —
                                </Badge>
                              </div>
                            </div>
                          </div>
                          {isSupervisorOrAdmin && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleRemoveAsset(ea.assetId)}
                              disabled={removeAssetMutation.isPending}
                              className="text-red-400 hover:text-red-300"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Request History */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-slate-100">Historique des demandes</h3>
            {requestHistory && requestHistory.length > 0 ? (
              <div className="space-y-2">
                {requestHistory.map((request) => (
                  <div key={request.id} className="flex items-center justify-between p-3 bg-slate-800 rounded">
                    <div>
                      <p className="text-slate-200">{request.type}</p>
                      <p className="text-slate-400 text-sm">
                        {formatDate(request.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={request.status} />
                      <Link href={`/requests?id=${request.id}`}>
                        <Button variant="ghost" size="sm">
                          Voir
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-slate-400">Aucune demande associée.</p>
            )}
          </div>

          {/* Deactivation Section */}
          {isSupervisorOrAdmin && (
            <div className="space-y-4">
              {!isChoosingAssetAction ? (
                <InlineConfirm
                  message="Désactiver cet employé ?"
                  confirmText="Désactiver"
                  cancelText="Annuler"
                  onConfirm={handleDeactivateInit}
                >
                  <Button variant="destructive" className="w-full">
                    Désactiver l'employé
                  </Button>
                </InlineConfirm>
              ) : (
                <div className="space-y-4 p-4 bg-slate-800 rounded">
                  <h4 className="font-medium text-slate-300">Que faire avec les équipements assignés ?</h4>
                  <div className="space-y-2">
                    <label className="flex items-center gap-2">
                      <input
                        type="radio"
                        value="AVAILABLE"
                        checked={assetAction === "AVAILABLE"}
                        onChange={(e) => setAssetAction(e.target.value as "AVAILABLE")}
                        className="text-blue-500"
                      />
                      <span className="text-slate-200">Conserver et marquer Disponible</span>
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="radio"
                        value="VACANT"
                        checked={assetAction === "VACANT"}
                        onChange={(e) => setAssetAction(e.target.value as "VACANT")}
                        className="text-blue-500"
                      />
                      <span className="text-slate-200">Conserver et marquer Vacant</span>
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="radio"
                        value="RETIRE"
                        checked={assetAction === "RETIRE"}
                        onChange={(e) => setAssetAction(e.target.value as "RETIRE")}
                        className="text-blue-500"
                      />
                      <span className="text-slate-200">Marquer À supprimer</span>
                    </label>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      onClick={handleDeactivateConfirm}
                      disabled={deactivateMutation.isPending}
                      className="flex-1"
                    >
                      Confirmer la désactivation
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setIsChoosingAssetAction(false)}
                      disabled={deactivateMutation.isPending}
                    >
                      Annuler
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
