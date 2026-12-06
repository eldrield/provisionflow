"use client";

import { api, type RouterOutputs } from "~/trpc/react";
import { TaskStatus, RequestStatus } from "~/server/db";
import { useUIStore } from "~/store/ui";
import { StatusBadge, PriorityBadge } from "./StatusBadge";
import { TaskRow } from "./TaskRow";
import { ProgressHeader } from "./ProgressHeader";
import { RequestDetailSkeleton } from "./RequestDetailSkeleton";
import { InlineConfirm } from "./InlineConfirm";
import { AssetAssignPanel } from "~/components/inventory/AssetAssignPanel";
import { SoftwareLicensePanel } from "~/components/inventory/SoftwareLicensePanel";
import { Button } from "~/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

interface RequestDetailProps {
  requestId: string;
}

type TaskItem = RouterOutputs["task"]["getByRequest"][number];

export function RequestDetail({ requestId }: RequestDetailProps) {
  const utils = api.useUtils();
  const { setActiveRequestId } = useUIStore();
  const { data: request, isLoading: requestLoading } = api.request.getById.useQuery(
    { id: requestId },
    { enabled: !!requestId },
  );
  const { data: tasks, isLoading: tasksLoading } = api.task.getByRequest.useQuery(
    { requestId },
    { enabled: !!requestId },
  );
  const { data: currentUser } = api.request.getCurrentUser.useQuery();
  const { data: technicians } = api.user.getTechnicians.useQuery(
    undefined,
    { enabled: !!currentUser && (currentUser.role === "SUPERVISOR" || currentUser.role === "ADMIN") }
  );

  const closeRequest = api.request.close.useMutation({
    onSuccess: async () => {
      toast.success("Demande clôturée.");
      await utils.request.listForTechnician.invalidate();
      await utils.request.list.invalidate();
      await utils.request.getAll.invalidate();
      setActiveRequestId(null);
    },
    onError: () => {
      toast.error("La demande n'a pas pu être clôturée.", { duration: 4000 });
    },
  });

  const reassignMutation = api.request.reassign.useMutation({
    onSuccess: async () => {
      toast.success("Demande réassignée.");
      await utils.request.getById.invalidate({ id: requestId });
      await utils.request.getAll.invalidate();
      await utils.request.listForTechnician.invalidate();
    },
    onError: () => {
      toast.error("La réassignation a échoué.", { duration: 4000 });
    },
  });

  const isSupervisorRole = currentUser?.role === "SUPERVISOR" || currentUser?.role === "ADMIN";

  if (requestLoading || tasksLoading) {
    return <RequestDetailSkeleton />;
  }

  if (!request) return null;

  const completedCount = tasks?.filter((task: TaskItem) => task.status === TaskStatus.COMPLETE).length ?? 0;
  const totalCount = tasks?.length ?? 0;
  const allTasksComplete = completedCount === totalCount && totalCount > 0;
  const isDepartureRequest = request.type === "DEPARTURE";
  const incompleteTaskCount = totalCount - completedCount;

  const handleCloseRequest = () => {
    closeRequest.mutate({ id: requestId });
  };

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <h2 className="text-xl font-bold text-white">{request.employeeName}</h2>
        <p className="text-slate-400 text-sm mt-1">
          {request.employeeDepartment} • {request.employeeSite}
        </p>
        <div className="flex items-center gap-3 mt-3">
          <span className="text-sm text-slate-400">
            {request.type === "ONBOARDING" ? "Intégration" : "Départ"}
          </span>
          <PriorityBadge priority={request.priority} />
          <StatusBadge status={request.status} />
        </div>
        {request.dueDate && (
          <p className="text-sm text-slate-500 mt-2">
            Échéance :{" "}
            {Intl.DateTimeFormat("fr-CA", { dateStyle: "medium" }).format(
              new Date(request.dueDate)
            )}
          </p>
        )}
        <p className="text-sm text-slate-500 mt-1">
          Technicien :{" "}
          {request.assignedTechnician?.username ?? "Non assigné"}
        </p>
        {request.department && (
          <p className="text-sm text-slate-500 mt-1">
            Département : {request.department.name}
          </p>
        )}
        {request.form && (
          <p className="text-sm text-slate-500 mt-1">
            Formulaire : {request.form.name}
          </p>
        )}
        
        {/* Reassignment UI for Supervisors */}
        {isSupervisorRole && (
          <div className="mt-3 flex items-center gap-2">
            <span className="text-sm text-slate-400">Réassigner :</span>
            <Select
              value={request.assignedTechnicianId ?? "unassigned"}
              onValueChange={(val) => {
                reassignMutation.mutate({
                  requestId,
                  technicianId: val === "unassigned" ? null : val,
                });
              }}
              disabled={reassignMutation.isPending}
            >
              <SelectTrigger className="w-[180px] h-8 text-sm bg-slate-800 border-slate-700">
                <SelectValue placeholder="Non assigné" />
              </SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-700">
                <SelectItem value="unassigned">Non assigné</SelectItem>
                {technicians?.map((t: { id: string; username: string }) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.username}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {reassignMutation.isPending && (
              <Loader2 className="w-3 h-3 animate-spin text-slate-400" />
            )}
          </div>
        )}
      </div>

      {/* Progress header */}
      <ProgressHeader completed={completedCount} total={totalCount} />

      {/* Close request CTA */}
      {request.status !== RequestStatus.COMPLETE && (
        <div className="mb-6">
          <InlineConfirm onConfirm={handleCloseRequest} isPending={closeRequest.isPending}>
            <Button
              size="sm"
              disabled={!allTasksComplete || closeRequest.isPending}
              className={
                allTasksComplete ? "bg-blue-500 hover:bg-blue-600" : "opacity-40 cursor-not-allowed"
              }
              title={
                isDepartureRequest && !allTasksComplete
                  ? `${incompleteTaskCount} tâche(s) non complétée(s)`
                  : undefined
              }
            >
              Clôturer la demande
            </Button>
          </InlineConfirm>
          {!allTasksComplete && totalCount > 0 && (
            <p className="mt-2 text-xs text-slate-400">
              Encore {incompleteTaskCount} tâche{incompleteTaskCount > 1 ? "s" : ""} à compléter avant de pouvoir clôturer la demande.
            </p>
          )}
        </div>
      )}

      {/* Task list */}
      <div className="space-y-2">
        <h3 className="text-sm font-medium text-slate-400 uppercase tracking-wide mb-3">
          Tâches ({tasks?.length ?? 0})
        </h3>
        {tasks?.map((task: TaskItem) => (
          <TaskRow key={task.id} task={task} requestId={requestId} />
        ))}
      </div>

      {/* Asset assignment/unassignment panel */}
      {(request.type === "ONBOARDING" || request.type === "DEPARTURE") &&
        request.status !== RequestStatus.COMPLETE && (
          <div className="mt-6 border-t border-slate-700 pt-6">
            <h3 className="text-sm font-medium text-slate-400 uppercase tracking-wide mb-3">
              {request.type === "ONBOARDING" ? "Assignation du matériel" : "Retour du matériel"}
            </h3>
            <AssetAssignPanel
              requestId={requestId}
              employeeId={request.assignedTechnicianId ?? request.createdById}
              employeeSite={request.employeeSite}
              requestType={request.type}
            />
          </div>
        )}

      {/* Software license assignment/revocation panel */}
      {(request.type === "ONBOARDING" || request.type === "DEPARTURE") &&
        request.status !== RequestStatus.COMPLETE && (
          <div className="mt-6 border-t border-slate-700 pt-6">
            <h3 className="text-sm font-medium text-slate-400 uppercase tracking-wide mb-3">
              {request.type === "ONBOARDING" ? "Licences logicielles" : "Révocation des licences"}
            </h3>
            <SoftwareLicensePanel
              requestId={requestId}
              employeeId={request.assignedTechnicianId ?? request.createdById}
              requestType={request.type}
            />
          </div>
        )}
    </div>
  );
}
