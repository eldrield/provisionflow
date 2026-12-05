"use client";

import { useState } from "react";
import { toast } from "sonner";
import { api, type RouterOutputs } from "~/trpc/react";
import { InlineConfirm } from "~/components/requests/InlineConfirm";
import { AssetForm } from "~/components/inventory/AssetForm";

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium" }).format(
    date instanceof Date ? date : new Date(date),
  );
}

export function UnresolvedAssetPanel() {
  const [creatingForEntry, setCreatingForEntry] = useState<{ id: string; tag: string } | null>(null);
  const [pendingDismissId, setPendingDismissId] = useState<string | null>(null);

  const { data: unresolvedAssets, isLoading } = api.inventory.getUnresolved.useQuery();
  const queryClient = api.useContext();

  const dismissMutation = api.inventory.dismissUnresolved.useMutation({
    onMutate: async ({ id }: { id: string }) => {
      setPendingDismissId(id);
    },
    onSuccess: async () => {
      toast.success("Actif ignoré.");
      await queryClient.inventory.getUnresolved.invalidate();
      setPendingDismissId(null);
    },
    onError: (error) => {
      toast.error("Une erreur est survenue.");
      console.error("Dismiss unresolved asset error:", error);
      setPendingDismissId(null);
    },
  });

  const resolveMutation = api.inventory.resolveUnresolved.useMutation({
    onSuccess: async () => {
      toast.success("Actif créé et résolu.");
      await queryClient.inventory.getUnresolved.invalidate();
      await queryClient.inventory.getAll.invalidate();
      setCreatingForEntry(null);
    },
    onError: (error) => {
      toast.error("Une erreur est survenue lors de la résolution.");
      console.error("Resolve unresolved asset error:", error);
    },
  });

  const handleCreateAsset = (entry: { id: string; tag: string }) => {
    setCreatingForEntry(entry);
  };

  const handleAssetFormSuccess = () => {
    if (creatingForEntry) {
      resolveMutation.mutate({ id: creatingForEntry.id });
    }
  };

  const handleAssetFormCancel = () => {
    setCreatingForEntry(null);
  };

  const handleDismiss = (id: string) => {
    dismissMutation.mutate({ id });
  };

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="bg-slate-700 animate-pulse h-8 rounded" />
        ))}
      </div>
    );
  }

  if (!unresolvedAssets || unresolvedAssets.length === 0) {
    return (
      <p className="text-slate-400 text-sm py-4">
        Aucun actif non résolu.
      </p>
    );
  }

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700">
              <th className="text-left py-2 px-2 font-medium text-slate-300">Tag</th>
              <th className="text-left py-2 px-2 font-medium text-slate-300">Signalé par</th>
              <th className="text-left py-2 px-2 font-medium text-slate-300">Date signalée</th>
              <th className="text-left py-2 px-2 font-medium text-slate-300">Actions</th>
            </tr>
          </thead>
          <tbody>
            {unresolvedAssets.map((item: RouterOutputs["inventory"]["getUnresolved"][number]) => (
              <tr key={item.id} className="border-b border-slate-700">
                <td className="py-2 px-2">
                  <span className="font-mono text-slate-200 text-sm bg-slate-700 px-2 py-1 rounded">
                    {item.tag}
                  </span>
                </td>
                <td className="text-slate-300 text-sm py-2 px-2">
                  {item.reportedBy.username}
                </td>
                <td className="text-slate-400 text-sm py-2 px-2">
                  {formatDate(item.reportedAt)}
                </td>
                <td className="py-2 px-2">
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleCreateAsset({ id: item.id, tag: item.tag })}
                      className="text-sm text-blue-400 hover:text-blue-300 px-3 py-1 rounded border border-blue-700 hover:border-blue-500 transition-colors"
                    >
                      Créer cet actif
                    </button>
                    <InlineConfirm
                      message={`Ignorer l'actif "${item.tag}" ? Il ne réapparaîtra plus dans cette liste.`}
                      onConfirm={() => handleDismiss(item.id)}
                      confirmText="Ignorer"
                      cancelText="Annuler"
                      isPending={dismissMutation.isPending && pendingDismissId === item.id}
                    >
                      <button className="text-sm text-slate-400 hover:text-slate-200 px-3 py-1 rounded border border-slate-700 hover:border-slate-500 transition-colors">
                        Ignorer
                      </button>
                    </InlineConfirm>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Asset Form Modal */}
      {creatingForEntry && (
        <AssetForm
          isOpen={!!creatingForEntry}
          onSuccess={handleAssetFormSuccess}
          onCancel={handleAssetFormCancel}
          initialTag={creatingForEntry.tag}
        />
      )}
    </>
  );
}
