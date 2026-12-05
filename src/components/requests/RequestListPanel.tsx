"use client";

import { useState, useMemo } from "react";
import { useUIStore } from "~/store/ui";
import { useFilterStore } from "~/store/filters";
import { api } from "~/trpc/react";
import { Button } from "~/components/ui/button";
import { RequestCard, RequestCardSkeleton } from "~/components/requests/RequestCard";
import { ManagerRequestCard } from "~/components/requests/ManagerRequestCard";
import { FilterPanel } from "~/components/requests/FilterPanel";
import { RequestStatus } from "~/server/db";
import type { RouterOutputs } from "~/trpc/react";

type SupervisorRequest = RouterOutputs["request"]["getAll"][number];
type HRRequest = RouterOutputs["request"]["list"][number];
type TechRequest = RouterOutputs["request"]["listForTechnician"][number];
type ManagerRequest = RouterOutputs["request"]["getByDepartment"][number];
type AnyRequest = SupervisorRequest | HRRequest | TechRequest | ManagerRequest;

function sortRequests<T extends { id: string; status: string }>(requests: T[]): T[] {
  return [...requests].sort((a, b) => {
    const rank = (s: string) =>
      s === RequestStatus.OVERDUE ? 0 : s === RequestStatus.COMPLETE ? 2 : 1;
    return rank(a.status) - rank(b.status);
  });
}

function computeEffectiveStatus(req: {
  status: RequestStatus;
  dueDate: Date | null;
}): RequestStatus {
  if (
    req.status !== RequestStatus.COMPLETE &&
    req.dueDate &&
    new Date(req.dueDate) < new Date()
  ) {
    return RequestStatus.OVERDUE;
  }
  return req.status;
}

interface RequestListPanelProps {
  onStartCreating?: () => void;
  onCancelCreating?: () => void;
}

export function RequestListPanel({ onStartCreating, onCancelCreating: _onCancelCreating }: RequestListPanelProps = {}) {
  const { activeRequestId, setActiveRequestId } = useUIStore();
  const [filterPanelOpen, setFilterPanelOpen] = useState(false);
  
  const { data: currentUser } = api.request.getCurrentUser.useQuery();
  
  const isHR = currentUser?.role === "HR";
  const isSupervisor = currentUser?.role === "SUPERVISOR" || currentUser?.role === "ADMIN";
  const isTech = currentUser?.role === "TECHNICIAN";
  const isManager = currentUser?.role === "MANAGER";
  
  const { data: hrRequests, isLoading: hrLoading } = api.request.list.useQuery(
    undefined, { enabled: isHR }
  );
  const { data: supervisorRequests, isLoading: supervisorLoading } = api.request.getAll.useQuery(
    undefined, { enabled: isSupervisor }
  );
  const { data: techRequests, isLoading: techLoading } = api.request.listForTechnician.useQuery(
    undefined, { enabled: isTech }
  );
  const { data: managerRequests, isLoading: managerLoading } = api.request.getByDepartment.useQuery(
    undefined, { enabled: !!isManager }
  );
  const { data: departments } = api.department.getAll.useQuery(undefined, {
    enabled: !!currentUser && (currentUser.role === "SUPERVISOR" || currentUser.role === "ADMIN"),
  });
  
  const rawRequests: AnyRequest[] | undefined = isHR
    ? hrRequests
    : isSupervisor
      ? supervisorRequests
      : isManager
        ? managerRequests
        : techRequests;

  const isLoading =
    !currentUser ||
    (isHR
      ? hrLoading
      : isSupervisor
        ? supervisorLoading
        : isManager
          ? managerLoading
          : techLoading);

  // Apply filters for supervisor view
  const { department, technicianId, status, dateFrom } = useFilterStore();

  // Compute effective status BEFORE filtering so OVERDUE filter works correctly
  const requestsWithEffectiveStatus = useMemo(
    () => (rawRequests ?? []).map((r: AnyRequest) => ({ ...r, status: computeEffectiveStatus(r) })),
    [rawRequests],
  );

  const filteredRequests = useMemo(
    () =>
      requestsWithEffectiveStatus.filter((req: AnyRequest) => {
        if (department && req.employeeDepartment !== department)
          return false;
        if (technicianId && (req as SupervisorRequest).assignedTechnician?.id !== technicianId)
          return false;
        if (status && req.status !== status) return false;
        if (dateFrom && req.dueDate && new Date(req.dueDate) < new Date(dateFrom))
          return false;
        return true;
      }),
    [requestsWithEffectiveStatus, department, technicianId, status, dateFrom],
  );

  const requests = useMemo(() => sortRequests(filteredRequests), [filteredRequests]);

  // Extract unique technicians for filter panel (memoized)
  const technicians = useMemo<{ id: string; username: string }[]>(() => {
    if (!supervisorRequests) return [];
    const techMap = new Map<string, { id: string; username: string }>();
    for (const req of supervisorRequests) {
      if (req.assignedTechnician) {
        techMap.set(req.assignedTechnician.id, req.assignedTechnician);
      }
    }
    return Array.from(techMap.values());
  }, [supervisorRequests]);

  const canCreateRequest = currentUser?.role === "HR" || currentUser?.role === "ADMIN";

  const handleRequestSelect = (requestId: string) => {
    setActiveRequestId(requestId);
  };

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Demandes</h1>
          <p className="text-slate-400 mt-1">Suivi des demandes d'intégration et de départ</p>
        </div>
        {canCreateRequest && (
          <Button onClick={onStartCreating}>+ Nouvelle demande</Button>
        )}
      </div>

      <div className="space-y-4">
        {/* Filter Panel for Supervisors */}
        {isSupervisor && (
          <FilterPanel
            technicians={technicians}
            departments={departments?.map((d: { id: string; name: string }) => ({ id: d.id, name: d.name })) ?? []}
            isOpen={filterPanelOpen}
            onToggle={() => setFilterPanelOpen(!filterPanelOpen)}
            count={filteredRequests.length}
          />
        )}
        
        {isLoading ? (
          <>
            <RequestCardSkeleton />
            <RequestCardSkeleton />
            <RequestCardSkeleton />
          </>
        ) : requests && requests.length > 0 ? (
          requests.map((request) =>
            isManager ? (
              <ManagerRequestCard
                key={request.id}
                request={request as ManagerRequest}
                isActive={activeRequestId === request.id}
                onClick={() => handleRequestSelect(request.id)}
              />
            ) : (
              <RequestCard 
                key={request.id} 
                request={request}
                isActive={activeRequestId === request.id}
                onClick={() => handleRequestSelect(request.id)}
              />
            ),
          )
        ) : (
          <div className="text-center py-12">
            <div className="text-slate-400 mb-4">
              {isManager ? (
                <>
                  <p className="text-lg mb-2">Aucune demande en cours pour votre équipe.</p>
                </>
              ) : canCreateRequest ? (
                <>
                  <p className="text-lg mb-2">Aucune demande pour le moment</p>
                  <p>Cliquez sur "+ Nouvelle demande" pour créer votre première demande.</p>
                </>
              ) : (
                <p>Aucune demande trouvée.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
