"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { Plus } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "~/components/ui/tabs";
import { api } from "~/trpc/react";
import { AssetTable } from "~/components/inventory/AssetTable";
import { AssetDetail } from "~/components/inventory/AssetDetail";
import { AssetForm } from "~/components/inventory/AssetForm";
import { UnresolvedAssetPanel } from "~/components/inventory/UnresolvedAssetPanel";
import { EmployeeTab } from "~/components/inventory/EmployeeTab";
import { EmployeeForm } from "~/components/inventory/EmployeeForm";
import type { RouterOutputs } from "~/trpc/react";

export default function InventoryPage() {
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "ADMIN";
  const isSupervisorOrAdmin = session?.user?.role === "SUPERVISOR" || session?.user?.role === "ADMIN";

  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [editingAsset, setEditingAsset] = useState<RouterOutputs["inventory"]["getAll"][0] | null>(null);
  const [isCreateFormOpen, setIsCreateFormOpen] = useState(false);
  
  // Employee form state
  const [isEmployeeFormOpen, setIsEmployeeFormOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<RouterOutputs["employee"]["getAll"][number] | null>(null);

  const {
    data: assets,
    isLoading,
    error,
  } = api.inventory.getAll.useQuery();

  const queryClient = api.useContext();

  const deleteMutation = api.inventory.delete.useMutation({
    onMutate: async ({ id }: { id: string }) => {
      await queryClient.inventory.getAll.cancel();
      const prev = queryClient.inventory.getAll.getData();
      queryClient.inventory.getAll.setData(undefined, (old: RouterOutputs["inventory"]["getAll"] | undefined) =>
        (old ?? []).filter((asset: RouterOutputs["inventory"]["getAll"][number]) => asset.id !== id));

      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.inventory.getAll.setData(undefined, ctx.prev);
    },
    onSettled: () => {
      queryClient.inventory.getAll.invalidate();
      setSelectedAssetId(null);
    },
  });

  const handleAssetSelect = (assetId: string) => {
    setSelectedAssetId(assetId);
  };

  const handleAssetEdit = (asset: RouterOutputs["inventory"]["getAll"][0]) => {
    setEditingAsset(asset);
    setSelectedAssetId(null);
  };

  const handleAssetDelete = async (assetId: string) => {
    await deleteMutation.mutateAsync({ id: assetId });
  };

  const handleDetailClose = () => {
    setSelectedAssetId(null);
  };

  const handleFormSuccess = () => {
    setEditingAsset(null);
    setIsCreateFormOpen(false);
    void queryClient.inventory.getAll.invalidate();
  };

  const handleFormCancel = () => {
    setEditingAsset(null);
    setIsCreateFormOpen(false);
  };

  if (error) {
    return (
      <div className="p-6 text-center">
        <p className="text-red-400">Erreur lors du chargement de l'inventaire.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900">
      <div className="container mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-slate-100">Inventaire des actifs</h1>
          <div className="flex gap-2">
            {isSupervisorOrAdmin && (
              <Button
                onClick={() => setIsEmployeeFormOpen(true)}
                className="bg-green-500 hover:bg-green-600"
              >
                <Plus className="w-4 h-4 mr-2" />
                Nouvel employé
              </Button>
            )}
            {isAdmin && (
              <Button
                onClick={() => setIsCreateFormOpen(true)}
                className="bg-blue-500 hover:bg-blue-600"
              >
                <Plus className="w-4 h-4 mr-2" />
                Nouvel actif
              </Button>
            )}
          </div>
        </div>

        {/* Main content */}
        <Tabs defaultValue="actifs" className="flex-1">
          <TabsList className="mb-4">
            <TabsTrigger value="actifs">Actifs</TabsTrigger>
            <TabsTrigger value="utilisateurs">Utilisateurs</TabsTrigger>
            <TabsTrigger value="non-resolus">Non résolus</TabsTrigger>
          </TabsList>
          
          <TabsContent value="actifs">
            <div className="flex flex-col lg:flex-row gap-6">
              {/* Table panel */}
              <div className="flex-1 lg:w-2/3">
                <AssetTable
                  assets={assets ?? []}
                  isLoading={isLoading}
                  onAssetSelect={handleAssetSelect}
                  onAssetEdit={handleAssetEdit}
                  onAssetDelete={handleAssetDelete}
                  isDeletePending={deleteMutation.isPending}
                />
              </div>

              {/* Detail panel */}
              {selectedAssetId && (
                <div className="lg:w-1/3">
                  <div className="bg-slate-800 rounded-lg">
                    <div className="flex justify-between items-center p-4 border-b border-slate-700">
                      <h2 className="text-lg font-semibold text-slate-100">Détails de l'actif</h2>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleDetailClose}
                        className="text-slate-400 hover:text-slate-200"
                      >
                        ×
                      </Button>
                    </div>
                    <AssetDetail
                      assetId={selectedAssetId}
                      onClose={handleDetailClose}
                    />
                  </div>
                </div>
              )}
            </div>
          </TabsContent>
          
          <TabsContent value="utilisateurs">
            <EmployeeTab
              onEditEmployee={(employee) => {
                setEditingEmployee(employee);
                setIsEmployeeFormOpen(true);
              }}
            />
          </TabsContent>
          
          <TabsContent value="non-resolus">
            {isAdmin ? (
              <UnresolvedAssetPanel />
            ) : (
              <p className="text-slate-400 text-sm py-4">Accès réservé aux administrateurs.</p>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Forms */}
      <>
        {/* Employee forms */}
        {isSupervisorOrAdmin && (
          <>
            {/* Create employee form */}
            <EmployeeForm
              isOpen={isEmployeeFormOpen && !editingEmployee}
              onSuccess={() => {
                setIsEmployeeFormOpen(false);
                setEditingEmployee(null);
              }}
              onCancel={() => {
                setIsEmployeeFormOpen(false);
                setEditingEmployee(null);
              }}
            />
            
            {/* Edit employee form */}
            <EmployeeForm
              employee={editingEmployee}
              isOpen={!!editingEmployee}
              onSuccess={() => {
                setIsEmployeeFormOpen(false);
                setEditingEmployee(null);
              }}
              onCancel={() => {
                setIsEmployeeFormOpen(false);
                setEditingEmployee(null);
              }}
            />
          </>
        )}
        
        {/* Asset forms */}
        {isAdmin && (
          <>
            {/* Create form */}
            <AssetForm
              isOpen={isCreateFormOpen}
              onSuccess={handleFormSuccess}
              onCancel={handleFormCancel}
            />

            {/* Edit form */}
            <AssetForm
              asset={editingAsset ?? undefined}
              isOpen={!!editingAsset}
              onSuccess={handleFormSuccess}
              onCancel={handleFormCancel}
            />
          </>
        )}
      </>
    </div>
  );
}
