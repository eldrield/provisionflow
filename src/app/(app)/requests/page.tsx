"use client";

import { useState } from "react";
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

export default function RequestsPage() {
  const { activeRequestId } = useUIStore();
  const [isCreating, setIsCreating] = useState(false);
  const { data: currentUser } = api.request.getCurrentUser.useQuery();
  const utils = api.useUtils();
  const isManager = currentUser?.role === "MANAGER";

  const handleCreationSuccess = async () => {
    setIsCreating(false);
    await utils.request.list.invalidate();
  };

  const handleCreationCancel = () => {
    setIsCreating(false);
  };

  return (
    <div className="flex h-full">
      {/* List panel — 330px fixed on lg+, full width on smaller viewports */}
      <div className="w-full lg:w-[330px] lg:flex-shrink-0 flex flex-col border-r border-slate-800 overflow-y-auto lg:flex">
        <RequestListPanel
          onStartCreating={() => setIsCreating(true)}
          onCancelCreating={handleCreationCancel}
        />
      </div>

      {/* Detail panel — flex fills remaining space, hidden on smaller viewports */}
      <div className="hidden lg:flex flex-1 flex-col overflow-y-auto">
        {isCreating ? (
          <div className="p-6">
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
