"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useUIStore } from "~/store/ui";
import { api } from "~/trpc/react";
import { RequestListPanel } from "~/components/requests/RequestListPanel";
import { RequestDetail } from "~/components/requests/RequestDetail";
import { ManagerRequestDetail } from "~/components/requests/ManagerRequestDetail";
import { NewRequestFlow } from "~/components/requests/NewRequestFlow";

function EmptyDetailState() {
  return (
    <div className="flex flex-1 items-center justify-center text-slate-500 text-sm">
      Sélectionnez une demande pour voir les détails.
    </div>
  );
}

function RequestsWorkspace() {
  const { activeRequestId, setActiveRequestId } = useUIStore();
  const [isCreating, setIsCreating] = useState(false);
  const { data: currentUser } = api.request.getCurrentUser.useQuery();
  const utils = api.useUtils();
  const isManager = currentUser?.role === "MANAGER";
  const router = useRouter();
  const searchParams = useSearchParams();
  const idFromUrl = searchParams.get("id");

  // Lien direct vers une demande : /requests?id=<id> (tableau de bord, fiche employé)
  useEffect(() => {
    if (idFromUrl) setActiveRequestId(idFromUrl);
  }, [idFromUrl, setActiveRequestId]);

  // Sur mobile, on affiche soit la liste, soit le détail (pas la place pour les deux)
  const showingDetail = isCreating || !!activeRequestId;

  const backToList = () => {
    setIsCreating(false);
    setActiveRequestId(null);
    if (idFromUrl) router.replace("/requests");
  };

  const handleCreationSuccess = async () => {
    setIsCreating(false);
    await utils.request.list.invalidate();
  };

  const handleCreationCancel = () => {
    setIsCreating(false);
  };

  return (
    <div className="flex h-full">
      {/* Liste — 330 px fixes sur grand écran ; pleine largeur sur mobile, masquée quand une demande est ouverte */}
      <div
        className={`${showingDetail ? "hidden" : "flex"} w-full lg:flex lg:w-[330px] lg:flex-shrink-0 flex-col border-r border-slate-800 overflow-y-auto`}
      >
        <RequestListPanel
          onStartCreating={() => setIsCreating(true)}
          onCancelCreating={handleCreationCancel}
        />
      </div>

      {/* Détail — occupe le reste sur grand écran ; plein écran sur mobile quand une demande est ouverte */}
      <div className={`${showingDetail ? "flex" : "hidden"} lg:flex flex-1 flex-col overflow-y-auto`}>
        {showingDetail && (
          <div className="lg:hidden sticky top-0 z-10 border-b border-slate-800 bg-slate-950/95 px-4 py-2 backdrop-blur">
            <button
              type="button"
              onClick={backToList}
              className="text-sm font-medium text-blue-400 hover:text-blue-300"
            >
              ← Demandes
            </button>
          </div>
        )}
        {isCreating ? (
          <div className="p-4 lg:p-6">
            <NewRequestFlow
              onSuccess={handleCreationSuccess}
              onCancel={handleCreationCancel}
            />
          </div>
        ) : activeRequestId && currentUser ? (
          isManager ? (
            <ManagerRequestDetail requestId={activeRequestId} />
          ) : (
            <RequestDetail requestId={activeRequestId} />
          )
        ) : (
          <EmptyDetailState />
        )}
      </div>
    </div>
  );
}

export default function RequestsPage() {
  // useSearchParams doit être sous une frontière Suspense (exigence de Next.js au build)
  return (
    <Suspense fallback={null}>
      <RequestsWorkspace />
    </Suspense>
  );
}
